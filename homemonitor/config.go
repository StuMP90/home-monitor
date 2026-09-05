package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
)

type Config struct {
	HAServer        string           `json:"ha_server"`
	HAToken         string           `json:"ha_token"`
	Hildebrand      HildebrandConfig `json:"hildebrand"`
	EcoFlow         EcoFlowConfig    `json:"ecoflow"`
	DudleyBin       DudleyBinConfig  `json:"dudley_bin"`
	F1APIUrl        string           `json:"f1_api_url"`
	CalendarIcalUrl string           `json:"calendar_ical_url"`
	WindowWidth     int              `json:"window_width"`
	WindowHeight    int              `json:"window_height"`
	Blocks          []BlockConfig    `json:"blocks"`
}

type HildebrandConfig struct {
	User                             string `json:"user"`
	Pass                             string `json:"pass"`
	ApplicationID                    string `json:"applicationId"`
	Token                            string `json:"token"`
	TokenExp                         int64  `json:"tokenexp"`
	ElectricityCostResourceID        string `json:"electricityCostResourceId"`
	ElectricityConsumptionResourceID string `json:"electricityConsumptionResourceId"`
	GasCostResourceID                string `json:"gasCostResourceId"`
	GasConsumptionResourceID         string `json:"gasConsumptionResourceId"`
}

type EcoFlowConfig struct {
	User         string `json:"user"`
	Pass         string `json:"pass"`
	AccessKey    string `json:"accesskey"`
	SecretKey    string `json:"secretkey"`
	APIHost      string `json:"api_host"`
	MQTTClientID string `json:"mqtt_client_id"`
	Scene        string `json:"scene"`
	Serial       string `json:"serial"`
}

type DudleyBinConfig struct {
	UPRN string `json:"uprn"`
}

type BlockConfig struct {
	ID              string                 `json:"id"`
	Type            string                 `json:"type"` // e.g., "weather", "ha_entity", "ip_list", "system_stats"
	GridX           int                    `json:"grid_x"`
	GridY           int                    `json:"grid_y"`
	GridW           int                    `json:"grid_w"`
	GridH           int                    `json:"grid_h"`
	RefreshInterval int                    `json:"refresh_interval"` // in seconds
	Settings        map[string]interface{} `json:"settings"`         // Block-specific settings
}

type ConfigManager struct {
	sync.RWMutex
	config Config
	path   string
}

func NewConfigManager() *ConfigManager {
	configDir, err := os.UserConfigDir()
	if err != nil {
		configDir = "."
	}
	appConfigDir := filepath.Join(configDir, "homemonitor")
	os.MkdirAll(appConfigDir, 0755)

	return &ConfigManager{
		path: filepath.Join(appConfigDir, "config.json"),
	}
}

func (c *ConfigManager) Load() error {
	c.Lock()
	defer c.Unlock()

	data, err := os.ReadFile(c.path)
	if err != nil {
		if os.IsNotExist(err) {
			// Initialize with empty config
			c.config = Config{
				Blocks: make([]BlockConfig, 0),
			}
			return nil
		}
		return err
	}
	if err := json.Unmarshal(data, &c.config); err != nil {
		return err
	}

	if c.config.WindowWidth == 0 {
		c.config.WindowWidth = 1024
	}
	if c.config.WindowHeight == 0 {
		c.config.WindowHeight = 768
	}

	return nil
}

func (c *ConfigManager) Save() error {
	c.Lock()
	defer c.Unlock()

	data, err := json.MarshalIndent(c.config, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(c.path, data, 0644)
}

func (c *ConfigManager) GetConfig() Config {
	c.RLock()
	defer c.RUnlock()
	return c.config
}

func (c *ConfigManager) SetConfig(config Config) error {
	c.Lock()
	c.config = config
	c.Unlock()
	return c.Save()
}
