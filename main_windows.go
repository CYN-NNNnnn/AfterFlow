package main

import (
	"afterglow/internal/library"
	"context"
	"embed"
	"encoding/base64"
	"errors"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"
	"os"
	"path/filepath"
	"time"
)

//go:embed all:frontend/dist
var assets embed.FS

type App struct {
	ctx   context.Context
	store *library.Store
	dir   string
}

var failure = errors.New("本地读写失败")

func (a *App) Directory() string { return a.dir }
func (a *App) Load() (library.Data, error) {
	if a.store == nil {
		return library.Data{}, failure
	}
	return a.store.Load()
}
func (a *App) Previous() (library.Data, error) {
	if a.store == nil {
		return library.Data{}, failure
	}
	return a.store.Previous()
}
func (a *App) Save(d library.Data, restore bool) error {
	if a.store == nil || a.store.Save(d, restore) != nil {
		return failure
	}
	return nil
}
func (a *App) Export(kind, encoded string) (bool, error) {
	if kind != "zip" && kind != "csv" {
		return false, failure
	}
	data, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		return false, failure
	}
	name, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{Title: "保存到本机", DefaultFilename: "余映-" + time.Now().Format("20060102-150405") + "." + kind, Filters: []runtime.FileFilter{{DisplayName: kind, Pattern: "*." + kind}}})
	if err != nil || name == "" {
		return false, err
	}
	if filepath.Ext(name) != "."+kind {
		name += "." + kind
	}
	file, err := os.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return false, failure
	}
	_, err = file.Write(data)
	closeErr := file.Close()
	if err != nil || closeErr != nil {
		os.Remove(name)
		return false, failure
	}
	return true, nil
}
func main() {
	a := &App{}
	err := wails.Run(&options.App{
		Title: "余映 Afterglow", Width: 1366, Height: 850, MinWidth: 720, MinHeight: 540,
		BackgroundColour: options.NewRGB(16, 17, 20), AssetServer: &assetserver.Options{Assets: assets},
		OnStartup: func(ctx context.Context) {
			a.ctx = ctx
			if base := os.Getenv("LOCALAPPDATA"); base != "" {
				a.dir = filepath.Join(base, "Afterglow", "Data")
				a.store, _ = library.Open(a.dir)
			}
		},
		OnShutdown: func(_ context.Context) {
			if a.store != nil {
				a.store.Close()
			}
		},
		SingleInstanceLock: &options.SingleInstanceLock{UniqueId: "00b4b09a-9b4f-458e-a213-f0c31719c85a", OnSecondInstanceLaunch: func(_ options.SecondInstanceData) {
			if a.ctx != nil {
				runtime.WindowUnminimise(a.ctx)
				runtime.WindowShow(a.ctx)
			}
		}},
		Windows: &windows.Options{Theme: windows.Dark, IsZoomControlEnabled: true}, Bind: []interface{}{a},
	})
	if err != nil {
		panic("余映启动失败，请检查 WebView2。")
	}
}
