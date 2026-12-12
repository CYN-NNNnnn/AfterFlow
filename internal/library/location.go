package library

import (
	"crypto/sha256"
	"errors"
	"io"
	"os"
	"path/filepath"
	"reflect"
	"strings"
)

const locationFile = "library.path"

// OpenCurrent creates a database only on the first run without a saved location.
func OpenCurrent(root string) (*Store, string, error) {
	if !filepath.IsAbs(root) {
		return nil, "", errors.New("无效的应用数据目录")
	}
	path := filepath.Join(root, locationFile)
	raw, err := os.ReadFile(path)
	if os.IsNotExist(err) {
		dir := filepath.Join(root, "Data")
		s, err := Open(dir)
		if err == nil {
			if err = remember(root, dir); err != nil {
				s.Close()
				return nil, dir, err
			}
		}
		return s, dir, err
	}
	if err != nil {
		return nil, path, err
	}
	dir := string(raw)
	if !filepath.IsAbs(dir) {
		return nil, path, errors.New("无效的数据目录配置")
	}
	s, err := openFile(filepath.Join(dir, "library.sqlite"), false)
	return s, dir, err
}

func remember(root, dir string) error {
	f, err := os.CreateTemp(root, ".location-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if _, err = f.WriteString(dir); err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), filepath.Join(root, locationFile))
}

func snapshots(dir string) ([]string, error) {
	files, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	var paths []string
	for _, file := range files {
		name := file.Name()
		if strings.HasPrefix(name, "before-") && strings.HasSuffix(name, ".sqlite") {
			if !file.Type().IsRegular() {
				return nil, errors.New("无法读取恢复副本")
			}
			paths = append(paths, filepath.Join(dir, name))
		}
	}
	return paths, nil
}

// Only publish an existing library after it can be read and verified.
func openChecked(dir string) (*Store, Data, error) {
	s, err := openFile(filepath.Join(dir, "library.sqlite"), false)
	if err != nil {
		return nil, Data{}, err
	}
	var check string
	err = s.db.QueryRow("PRAGMA integrity_check").Scan(&check)
	if err == nil && check != "ok" {
		err = errors.New("数据库完整性检查失败")
	}
	if err == nil {
		var invalid bool
		err = s.db.QueryRow("SELECT EXISTS(SELECT 1 FROM pragma_foreign_key_check)").Scan(&invalid)
		if err == nil && invalid {
			err = errors.New("记录关联检查失败")
		}
	}
	var data Data
	if err == nil {
		data, err = s.Load()
	}
	if err != nil {
		s.Close()
		return nil, Data{}, err
	}
	return s, data, nil
}

func Reconnect(root, dir string) (*Store, error) {
	s, _, err := openChecked(dir)
	if err != nil {
		return nil, err
	}
	if err = remember(root, dir); err != nil {
		s.Close()
		return nil, err
	}
	return s, nil
}

func copyVerified(source, target string) error {
	in, err := os.Open(source)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(target, os.O_CREATE|os.O_EXCL|os.O_RDWR, 0600)
	if err != nil {
		return err
	}
	defer func() {
		out.Close()
		if err != nil {
			os.Remove(target)
		}
	}()
	original := sha256.New()
	copied := sha256.New()
	if _, err = io.Copy(io.MultiWriter(out, original), in); err != nil {
		return err
	}
	if err = out.Sync(); err != nil {
		return err
	}
	if _, err = out.Seek(0, io.SeekStart); err != nil {
		return err
	}
	if _, err = io.Copy(copied, out); err != nil {
		return err
	}
	if !reflect.DeepEqual(original.Sum(nil), copied.Sum(nil)) {
		err = errors.New("副本校验失败")
	}
	return err
}

// The desktop app holds its store lock through the copy and the live switch.
func (s *Store) Relocate(root, dir string, revision int) (*Store, error) {
	files, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	if len(files) != 0 {
		return nil, errors.New("请选择空文件夹")
	}
	original, err := s.Load()
	if err != nil {
		return nil, err
	}
	if revision != original.Revision {
		return nil, errors.New("典藏已更新，请重试")
	}
	paths, err := snapshots(s.dir)
	if err != nil {
		return nil, err
	}
	staging, err := os.MkdirTemp(dir, ".afterglow-*")
	if err != nil {
		return nil, err
	}
	defer os.Remove(staging)
	dbCopy := filepath.Join(staging, "library.sqlite")
	defer os.Remove(dbCopy)
	if _, err = s.db.Exec("VACUUM INTO ?", dbCopy); err != nil {
		return nil, err
	}

	var created []string
	committed := false
	defer func() {
		if !committed {
			for _, p := range created {
				os.Remove(p)
			}
		}
	}()
	// Publish the main database last. Never replace files at the destination.
	for _, src := range append(paths, dbCopy) {
		dest := filepath.Join(dir, filepath.Base(src))
		if err = copyVerified(src, dest); err != nil {
			return nil, err
		}
		created = append(created, dest)
	}
	next, data, err := openChecked(dir)
	if err != nil {
		return nil, err
	}
	if !reflect.DeepEqual(original, data) {
		next.Close()
		return nil, errors.New("典藏内容不一致")
	}
	if err = remember(root, dir); err != nil {
		next.Close()
		return nil, err
	}
	committed = true
	return next, nil
}
