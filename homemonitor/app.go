package main

import (
	"context"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// App struct
type App struct {
	ctx           context.Context
	ConfigManager *ConfigManager
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{
		ConfigManager: NewConfigManager(),
	}
}

// startup is called when the app starts. The context is saved
// so we can call the runtime methods
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
}

// GetConfig returns the current configuration to the frontend
func (a *App) GetConfig() Config {
	return a.ConfigManager.GetConfig()
}

// SaveConfig saves the updated configuration from the frontend
func (a *App) SaveConfig(config Config) error {
	oldConfig := a.ConfigManager.GetConfig()
	
	err := a.ConfigManager.SetConfig(config)
	if err != nil {
		return err
	}

	if oldConfig.WindowWidth != config.WindowWidth || oldConfig.WindowHeight != config.WindowHeight {
		if config.WindowWidth > 0 && config.WindowHeight > 0 {
			runtime.WindowSetSize(a.ctx, config.WindowWidth, config.WindowHeight)
		}
	}
	
	return nil
}
