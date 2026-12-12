package library

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestMoveLegacyLibrary(t *testing.T) {
	root := t.TempDir()
	source := filepath.Join(root, "Data")
	s, err := Open(source)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	d := Data{Revision: 1, Works: []Work{{ID: "1", Title: "测试", Type: "电影", Tags: []string{"冬"}, Cover: "image", Deleted: true}}, Entries: []Entry{{ID: "2", WorkID: "1", Note: "冬日"}}}
	if err = s.Save(d, false); err != nil {
		t.Fatal(err)
	}
	next := d
	next.Revision++
	if err = s.Save(next, true); err != nil {
		t.Fatal(err)
	}
	s.Close()
	old, dir, err := OpenCurrent(root)
	if err != nil || dir != source {
		t.Fatal(dir, err)
	}
	defer old.Close()
	target := filepath.Join(t.TempDir(), "我的 典藏 [一]")
	if err = os.Mkdir(target, 0700); err != nil {
		t.Fatal(err)
	}
	moved, err := old.Relocate(root, target, 2)
	if err != nil {
		t.Fatal(err)
	}
	defer moved.Close()
	if prev, err := moved.Previous(); err != nil || !reflect.DeepEqual(prev, d) {
		t.Fatal(prev, err)
	}
	next.Revision++
	next.Backup = "updated"
	if err = moved.Save(next, false); err != nil {
		t.Fatal(err)
	}
	moved.Close()
	if original, err := old.Load(); err != nil || original.Revision != 2 || original.Backup != "" {
		t.Fatal(original, err)
	}
	restarted, path, err := OpenCurrent(root)
	if err != nil || path != target {
		t.Fatal(path, err)
	}
	defer restarted.Close()
	if data, err := restarted.Load(); err != nil || !reflect.DeepEqual(data, next) {
		t.Fatal(data, err)
	}
}

func TestMissingAndReconnect(t *testing.T) {
	root := t.TempDir()
	s, dir, err := OpenCurrent(root)
	if err != nil {
		t.Fatal(err)
	}
	s.Close()
	relocated := filepath.Join(root, "moved")
	if err = os.Rename(dir, relocated); err != nil {
		t.Fatal(err)
	}
	if store, path, err := OpenCurrent(root); err == nil || path != dir || store != nil {
		t.Fatal("silently opened missing database")
	}
	if _, err = os.Stat(dir); !os.IsNotExist(err) {
		t.Fatal("recreated directory")
	}
	if _, err = Reconnect(root, t.TempDir()); err == nil {
		t.Fatal("accepted empty folder")
	}
	if p, err := os.ReadFile(filepath.Join(root, locationFile)); err != nil || string(p) != dir {
		t.Fatal("lost previous location")
	}
	s, err = Reconnect(root, relocated)
	if err != nil {
		t.Fatal(err)
	}
	s.Close()
	s, path, err := OpenCurrent(root)
	if err != nil || path != relocated {
		t.Fatal(path, err)
	}
	s.Close()
}

func TestMoveGuards(t *testing.T) {
	root := t.TempDir()
	s, dir, err := OpenCurrent(root)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	conflict := t.TempDir()
	existing := filepath.Join(conflict, "library.sqlite")
	if err = os.WriteFile(existing, []byte("keep"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Relocate(root, conflict, 0); err == nil {
		t.Fatal("accepted occupied directory")
	}
	if b, err := os.ReadFile(existing); err != nil || string(b) != "keep" {
		t.Fatal("overwrote file")
	}
	target := t.TempDir()
	if _, err = s.Relocate(root, target, 1); err == nil {
		t.Fatal("accepted stale revision")
	}
	if _, err = s.Relocate(existing, target, 0); err == nil {
		t.Fatal("accepted invalid config path")
	}
	if files, err := os.ReadDir(target); err != nil || len(files) != 0 {
		t.Fatal(files, err)
	}
	if p, err := os.ReadFile(filepath.Join(root, locationFile)); err != nil || string(p) != dir {
		t.Fatal("changed location despite failure")
	}
	fresh, err := s.Relocate(root, target, 0)
	if err != nil {
		t.Fatal(err)
	}
	fresh.Close()
}
