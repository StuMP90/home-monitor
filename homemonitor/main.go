package main

import (
	"context"
	"embed"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	// Create an instance of the app structure
	app := NewApp()
	_ = app.ConfigManager.Load()
	cfg := app.ConfigManager.GetConfig()

	ha := NewHomeAssistant(app.ConfigManager)
	sys := NewSystemStatsService()
	weather := NewWeatherService()
	sports := NewSportsDBService(app.ConfigManager)
	calendar := NewCalendarService(app.ConfigManager)
	dudley := NewDudleyBinService(app.ConfigManager)
	ecoflow := NewEcoflowService(app.ConfigManager)
	ecoflow.Start()
	hildebrand := NewHildebrandService(app.ConfigManager)

	// Create application with options
	err := wails.Run(&options.App{
		Title:  "Home Monitor",
		Width:  cfg.WindowWidth,
		Height: cfg.WindowHeight,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		BackgroundColour: &options.RGBA{R: 27, G: 38, B: 54, A: 1},
		OnStartup: func(ctx context.Context) {
			app.startup(ctx)
			sys.Startup(ctx)
		},
		Bind: []interface{}{
			app,
			ha,
			sys,
			weather,
			sports,
			calendar,
			dudley,
			ecoflow,
			hildebrand,
		},
	})

	if err != nil {
		println("Error:", err.Error())
	}
}
