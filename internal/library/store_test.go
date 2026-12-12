package library

import (
	"database/sql"
	"path/filepath"
	"reflect"
	"testing"
)

func TestRoundTrip(t *testing.T) {
	dir := t.TempDir()
	open := func(dir string) *Store {
		s, e := Open(dir)
		if e != nil {
			t.Fatal(e)
		}
		return s
	}
	check := func(s *Store, want Data) {
		d, e := s.Load()
		if e != nil || !reflect.DeepEqual(want, d) {
			t.Fatalf("readback failed: %v", e)
		}
	}
	s := open(dir)
	blank := Data{Works: []Work{}, Entries: []Entry{}}
	check(s, blank)
	first, second := 8.5, 9.0
	d := Data{Revision: 1, Works: []Work{{ID: "book", Title: "雪国", Creator: "川端康成", Type: "书籍", Cover: "cover-copy", State: 2, Tags: []string{"冬日", "孤独"}}}, Entries: []Entry{{ID: "one", WorkID: "book", Note: "初读", Score: &first}}}
	if e := s.Save(d, false); e != nil {
		t.Fatal(e)
	}
	s.Close()
	s = open(dir)
	defer s.Close()
	check(s, d)
	d.Revision++
	d.Entries = append(d.Entries, Entry{ID: "two", WorkID: "book", Note: "重读", Score: &second})
	if e := s.Save(d, false); e != nil {
		t.Fatal(e)
	}
	check(s, d)
	bad := d
	bad.Revision++
	bad.Entries = []Entry{{ID: "other", WorkID: "orphan"}}
	if s.Save(bad, false) == nil {
		t.Fatal("orphan accepted")
	}
	check(s, d)
	if s.Save(d, false) == nil {
		t.Fatal("stale revision accepted")
	}
	check(s, d)
	blank.Revision = 3
	if e := s.Save(blank, true); e != nil {
		t.Fatal(e)
	}
	check(s, blank)
	old, e := s.Previous()
	if e != nil || !reflect.DeepEqual(old, d) {
		t.Fatal("snapshot mismatch", e)
	}
	other := open(t.TempDir())
	defer other.Close()
	old.Revision = 1
	if e = other.Save(old, true); e != nil {
		t.Fatal(e)
	}
	check(other, old)
	zero := 0.0
	old.Entries[0].Score = &zero
	old.Entries[1].Score = nil
	old.Revision++
	if e = other.Save(old, false); e != nil {
		t.Fatal(e)
	}
	check(other, old)
}
func TestRejectFutureSchema(t *testing.T) {
	dir := t.TempDir()
	db, err := sql.Open("sqlite", filepath.Join(dir, "library.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec("PRAGMA user_version=9"); err != nil {
		t.Fatal(err)
	}
	db.Close()
	if _, err = Open(dir); err == nil {
		t.Fatal("future schema accepted")
	}
}
func TestSourceRoundtrip(t *testing.T) {
	dir := t.TempDir()
	s, err := Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	d := Data{Revision: 1, Works: []Work{{ID: "film", Title: "样片", Type: "电影", Wikidata: "Q123"}}}
	if err = s.Save(d, false); err != nil {
		t.Fatal(err)
	}
	s.Close()
	s, err = Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	got, err := s.Load()
	if err != nil || len(got.Works) != 1 || got.Works[0].Wikidata != "Q123" {
		t.Fatal(got, err)
	}
	d.Revision++
	d.Works[0].Wikidata = ""
	if err = s.Save(d, true); err != nil {
		t.Fatal(err)
	}
	prev, err := s.Previous()
	if err != nil || prev.Works[0].Wikidata != "Q123" {
		t.Fatal(prev, err)
	}
	got, err = s.Load()
	if err != nil || got.Works[0].Wikidata != "" {
		t.Fatal(got, err)
	}
}
