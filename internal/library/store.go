package library

import (
	"database/sql"
	"encoding/json"
	"errors"
	_ "modernc.org/sqlite"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// VaultNote is part of one work. Removing it from display keeps its writing.
type VaultNote struct {
	Active  bool     `json:"active"`
	Date    string   `json:"date"`
	Message string   `json:"message"`
	Impact  string   `json:"impact"`
	Topics  []string `json:"topics"`
	Rank    int      `json:"rank"`
}
type Work struct {
	Vault       *VaultNote `json:"vault,omitempty"`
	Wikidata    string     `json:"wikidata,omitempty"`
	ID          string     `json:"id"`
	Title       string     `json:"title"`
	Original    string     `json:"original"`
	Creator     string     `json:"creator"`
	Year        string     `json:"year"`
	Type        string     `json:"type"`
	State       int        `json:"state"`
	Tags        []string   `json:"tags"`
	Description string     `json:"description"`
	Cover       string     `json:"cover"`
	Created     string     `json:"created"`
	Updated     string     `json:"updated"`
	Favorite    bool       `json:"favorite"`
	Deleted     bool       `json:"deleted"`
}
type Entry struct {
	ID      string   `json:"id"`
	WorkID  string   `json:"workId"`
	Date    string   `json:"date"`
	Created string   `json:"created"`
	Note    string   `json:"note"`
	Score   *float64 `json:"score"`
}
type Data struct {
	Works    []Work  `json:"works"`
	Entries  []Entry `json:"entries"`
	Backup   string  `json:"backup"`
	Revision int     `json:"revision"`
}
type Store struct {
	db  *sql.DB
	dir string
	mu  sync.Mutex
}

const initial = `BEGIN;
CREATE TABLE meta(revision INTEGER NOT NULL, backup TEXT NOT NULL);
INSERT INTO meta VALUES(0,'');
CREATE TABLE works(id TEXT PRIMARY KEY,title TEXT NOT NULL CHECK(length(trim(title))>0), original TEXT,creator TEXT,year TEXT,kind TEXT,state INTEGER CHECK(state BETWEEN 0 AND 3),description TEXT,created TEXT, updated TEXT, favorite INTEGER,deleted INTEGER);
CREATE TABLE covers(work_id TEXT PRIMARY KEY REFERENCES works ON DELETE CASCADE, image TEXT NOT NULL);
CREATE TABLE tags(work_id TEXT REFERENCES works ON DELETE CASCADE, tag TEXT,PRIMARY KEY(work_id,tag));
CREATE TABLE entries(id TEXT PRIMARY KEY,work_id TEXT NOT NULL REFERENCES works ON DELETE CASCADE,day TEXT,created TEXT,note TEXT,score REAL CHECK(score BETWEEN 0 AND 10 AND round(score,1)=score));
PRAGMA user_version=1;
COMMIT;`

func Open(dir string) (*Store, error) {
	if err := os.MkdirAll(dir, 0700); err != nil {
		return nil, err
	}
	return openFile(filepath.Join(dir, "library.sqlite"), true)
}
func openFile(p string, create bool) (*Store, error) {
	_, statErr := os.Stat(p)
	if statErr != nil && (!create || !os.IsNotExist(statErr)) {
		return nil, statErr
	}
	db, err := sql.Open("sqlite", p+"?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	var v int
	err = db.QueryRow("PRAGMA user_version").Scan(&v)
	if err == nil {
		switch {
		case v == 0 && create && os.IsNotExist(statErr):
			_, err = db.Exec(initial)
		case v != 1 && v != 2:
			err = errors.New("不支持的数据版本，原库未改动")
		}
	}
	if err != nil {
		db.Close()
		return nil, err
	}
	return &Store{db: db, dir: filepath.Dir(p)}, nil
}
func (s *Store) Close() { s.db.Close() }
func (s *Store) Previous() (Data, error) {
	paths, err := snapshots(s.dir)
	if err != nil || len(paths) == 0 {
		return Data{}, errors.New("没有副本")
	}
	old, err := openFile(paths[len(paths)-1], false)
	if err != nil {
		return Data{}, err
	}
	defer old.Close()
	return old.Load()
}
func (s *Store) Load() (Data, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	d := Data{Works: []Work{}, Entries: []Entry{}}
	tx, err := s.db.Begin()
	if err != nil {
		return d, err
	}
	defer tx.Rollback()
	if err = tx.QueryRow("SELECT revision,backup FROM meta").Scan(&d.Revision, &d.Backup); err != nil {
		return d, err
	}
	index := map[string]int{}
	// Old libraries and read-only snapshots may not have lookup sources.
	var sources bool
	if err = tx.QueryRow("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='work_sources')").Scan(&sources); err != nil {
		return d, err
	}
	query := "SELECT works.*,coalesce(image,''),'' FROM works LEFT JOIN covers ON works.id=covers.work_id"
	if sources {
		query = "SELECT works.*,coalesce(image,''),coalesce(wikidata,'') FROM works LEFT JOIN covers ON works.id=covers.work_id LEFT JOIN work_sources ON works.id=work_sources.work_id"
	}
	rows, err := tx.Query(query + " ORDER BY works.rowid")
	if err != nil {
		return d, err
	}
	defer rows.Close()
	for rows.Next() {
		w := Work{Tags: []string{}}
		if err = rows.Scan(&w.ID, &w.Title, &w.Original, &w.Creator, &w.Year, &w.Type, &w.State, &w.Description, &w.Created, &w.Updated, &w.Favorite, &w.Deleted, &w.Cover, &w.Wikidata); err != nil {
			return d, err
		}
		index[w.ID] = len(d.Works)
		d.Works = append(d.Works, w)
	}
	if err = rows.Err(); err != nil {
		return d, err
	}

	var version int
	if err = tx.QueryRow("PRAGMA user_version").Scan(&version); err != nil {
		return d, err
	}
	if version == 2 {
		notes, queryErr := tx.Query("SELECT work_id, data FROM vault_notes")
		if queryErr != nil {
			return d, queryErr
		}
		defer notes.Close()
		for notes.Next() {
			var id, raw string
			var note VaultNote
			if err = notes.Scan(&id, &raw); err != nil {
				return d, err
			}
			i, ok := index[id]
			if !ok || json.Unmarshal([]byte(raw), &note) != nil || note.Topics == nil || note.Date == "" || note.Rank < 0 {
				return d, errors.New("典藏手记异常")
			}
			d.Works[i].Vault = &note
		}
		if err = notes.Err(); err != nil {
			return d, err
		}
	}
	rows, err = tx.Query("SELECT work_id,tag FROM tags ORDER BY rowid")
	if err != nil {
		return d, err
	}
	defer rows.Close()
	for rows.Next() {
		var key, tag string
		if err = rows.Scan(&key, &tag); err != nil {
			return d, err
		}
		i, ok := index[key]
		if !ok {
			return d, errors.New("孤立标签")
		}
		d.Works[i].Tags = append(d.Works[i].Tags, tag)
	}
	if err = rows.Err(); err != nil {
		return d, err
	}
	rows, err = tx.Query("SELECT * FROM entries ORDER BY rowid")
	if err != nil {
		return d, err
	}
	defer rows.Close()
	for rows.Next() {
		var e Entry
		if err = rows.Scan(&e.ID, &e.WorkID, &e.Date, &e.Created, &e.Note, &e.Score); err != nil {
			return d, err
		}
		d.Entries = append(d.Entries, e)
	}
	return d, rows.Err()
}
func (s *Store) Save(d Data, restore bool) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	var version int
	if err := s.db.QueryRow("PRAGMA user_version").Scan(&version); err != nil {
		return err
	}
	upgrade := false
	if version == 1 {
		for _, w := range d.Works {
			if w.Vault != nil {
				upgrade = true
				break
			}
		}
	}
	if restore || upgrade {
		p := filepath.Join(s.dir, "before-"+time.Now().UTC().Format("20060102-150405.000000000")+".sqlite")
		if _, err := s.db.Exec("VACUUM INTO ?", p); err != nil {
			return err
		}
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	res, err := tx.Exec("UPDATE meta SET revision=?,backup=? WHERE revision=?", d.Revision, d.Backup, d.Revision-1)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n != 1 {
		return errors.New("版本冲突")
	}
	// Old clients rewrite every work on save. A version guard prevents them from silently losing notes.
	if upgrade {
		if _, err = tx.Exec("CREATE TABLE vault_notes(work_id TEXT PRIMARY KEY REFERENCES works ON DELETE CASCADE, data TEXT NOT NULL); PRAGMA user_version=2;"); err != nil {
			return err
		}
	}
	if _, err = tx.Exec("DELETE FROM works"); err != nil {
		return err
	}
	hasSources := false
	for _, w := range d.Works {
		if _, err = tx.Exec("INSERT INTO works VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", w.ID, w.Title, w.Original, w.Creator, w.Year, w.Type, w.State, w.Description, w.Created, w.Updated, w.Favorite, w.Deleted); err != nil {
			return err
		}
		for _, t := range w.Tags {
			if _, err = tx.Exec("INSERT INTO tags VALUES(?,?)", w.ID, t); err != nil {
				return err
			}
		}
		if w.Vault != nil {
			if w.Vault.Topics == nil || w.Vault.Date == "" || w.Vault.Rank < 0 {
				return errors.New("典藏手记无效")
			}
			b, encodeErr := json.Marshal(w.Vault)
			if encodeErr != nil {
				return encodeErr
			}
			if _, err = tx.Exec("INSERT INTO vault_notes(work_id,data) VALUES(?,?)", w.ID, string(b)); err != nil {
				return err
			}
		}
		if w.Wikidata != "" {
			if !hasSources {
				if _, err = tx.Exec("CREATE TABLE IF NOT EXISTS work_sources(work_id TEXT PRIMARY KEY REFERENCES works ON DELETE CASCADE, wikidata TEXT NOT NULL)"); err != nil {
					return err
				}
				hasSources = true
			}
			if _, err = tx.Exec("INSERT INTO work_sources(work_id,wikidata) VALUES(?,?)", w.ID, w.Wikidata); err != nil {
				return err
			}
		}
		if w.Cover != "" {
			if _, err = tx.Exec("INSERT INTO covers VALUES(?,?)", w.ID, w.Cover); err != nil {
				return err
			}
		}
	}
	for _, e := range d.Entries {
		if _, err = tx.Exec("INSERT INTO entries VALUES(?,?,?,?,?,?)", e.ID, e.WorkID, e.Date, e.Created, e.Note, e.Score); err != nil {
			return err
		}
	}
	return tx.Commit()
}
