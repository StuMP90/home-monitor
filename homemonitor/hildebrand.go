package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

type HildebrandService struct {
	configManager *ConfigManager
	httpClient    *http.Client
}

func NewHildebrandService(cm *ConfigManager) *HildebrandService {
	return &HildebrandService{
		configManager: cm,
		httpClient:    &http.Client{Timeout: 15 * time.Second},
	}
}

type HildebrandAuthResponse struct {
	Valid     bool   `json:"valid"`
	Token     string `json:"token"`
	Exp       int64  `json:"exp"`
	AccountID string `json:"accountId"`
}

type HildebrandVirtualEntity struct {
	VeID      string `json:"veId"`
	Name      string `json:"name"`
	Resources []struct {
		ResourceID   string `json:"resourceId"`
		ResourceType string `json:"resourceType"`
		Name         string `json:"name"`
		Classifier   string `json:"classifier"`
	} `json:"resources"`
}

type HildebrandReadingData struct {
	Timestamp time.Time `json:"timestamp"`
	KWh       float64   `json:"kwh"`
	Cost      float64   `json:"cost"`
}

const glowAPIBase = "https://api.glowmarkt.com/api/v0-1"

func (h *HildebrandService) authenticate() error {
	cfg := h.configManager.GetConfig()
	if cfg.Hildebrand.User == "" || cfg.Hildebrand.Pass == "" {
		return fmt.Errorf("Hildebrand credentials missing")
	}

	payload := map[string]string{
		"username": cfg.Hildebrand.User,
		"password": cfg.Hildebrand.Pass,
	}
	payloadBytes, _ := json.Marshal(payload)

	req, err := http.NewRequest("POST", glowAPIBase+"/auth", bytes.NewBuffer(payloadBytes))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("applicationId", cfg.Hildebrand.ApplicationID)

	resp, err := h.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("auth failed %d: %s", resp.StatusCode, string(body))
	}

	var authResp HildebrandAuthResponse
	if err := json.NewDecoder(resp.Body).Decode(&authResp); err != nil {
		return err
	}
	if !authResp.Valid {
		return fmt.Errorf("invalid token")
	}

	cfg.Hildebrand.Token = authResp.Token
	cfg.Hildebrand.TokenExp = authResp.Exp
	return h.configManager.SetConfig(cfg)
}

func (h *HildebrandService) fetchResources() error {
	cfg := h.configManager.GetConfig()

	req, err := http.NewRequest("GET", glowAPIBase+"/virtualentity", nil)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("applicationId", cfg.Hildebrand.ApplicationID)
	req.Header.Set("token", cfg.Hildebrand.Token)

	resp, err := h.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		return fmt.Errorf("fetch VE failed %d", resp.StatusCode)
	}

	var entities []HildebrandVirtualEntity
	if err := json.NewDecoder(resp.Body).Decode(&entities); err != nil {
		return err
	}
	if len(entities) == 0 {
		return fmt.Errorf("no virtual entities found")
	}

	for _, resource := range entities[0].Resources {
		switch resource.Name {
		case "electricity consumption":
			cfg.Hildebrand.ElectricityConsumptionResourceID = resource.ResourceID
		case "electricity cost":
			cfg.Hildebrand.ElectricityCostResourceID = resource.ResourceID
		case "gas consumption":
			cfg.Hildebrand.GasConsumptionResourceID = resource.ResourceID
		case "gas cost":
			cfg.Hildebrand.GasCostResourceID = resource.ResourceID
		}
	}
	return h.configManager.SetConfig(cfg)
}

func (h *HildebrandService) fetchReadings(resourceID string, from, to time.Time, period string) ([]HildebrandReadingData, error) {
	if resourceID == "" {
		return nil, nil
	}
	cfg := h.configManager.GetConfig()

	fromStr := from.Truncate(time.Hour).Format("2006-01-02T15:04:05")
	toStr := to.Truncate(time.Hour).Format("2006-01-02T15:04:05")

	url := fmt.Sprintf("%s/resource/%s/readings?from=%s&to=%s&period=%s&function=sum", glowAPIBase, resourceID, fromStr, toStr, period)
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("applicationId", cfg.Hildebrand.ApplicationID)
	req.Header.Set("token", cfg.Hildebrand.Token)

	resp, err := h.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("readings failed %d", resp.StatusCode)
	}

	var apiResp struct {
		Data [][]interface{} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&apiResp); err != nil {
		return nil, err
	}

	var readings []HildebrandReadingData
	for _, dp := range apiResp.Data {
		if len(dp) < 2 {
			continue
		}
		timestampSec, ok1 := dp[0].(float64)
		value, ok2 := dp[1].(float64)
		if ok1 && ok2 {
			readings = append(readings, HildebrandReadingData{
				Timestamp: time.Unix(int64(timestampSec), 0).Local(),
				KWh:       value,
			})
		}
	}
	return readings, nil
}

func (h *HildebrandService) GetData() (map[string][]HildebrandReadingData, error) {
	cfg := h.configManager.GetConfig()
	if cfg.Hildebrand.Token == "" || cfg.Hildebrand.TokenExp < time.Now().Unix()+300 {
		if err := h.authenticate(); err != nil {
			return nil, err
		}
		cfg = h.configManager.GetConfig()
	}

	if cfg.Hildebrand.ElectricityConsumptionResourceID == "" {
		if err := h.fetchResources(); err != nil {
			return nil, err
		}
		cfg = h.configManager.GetConfig()
	}

	// Exclude current and previous hour due to data lag
	endTime := time.Now().Truncate(time.Hour).Add(-1 * time.Hour)
	startTime := endTime.Add(-24 * time.Hour)
	from, to := startTime.UTC(), endTime.UTC()

	result := make(map[string][]HildebrandReadingData)

	if elec, err := h.fetchReadings(cfg.Hildebrand.ElectricityConsumptionResourceID, from, to, "PT1H"); err == nil {
		if elecCost, err := h.fetchReadings(cfg.Hildebrand.ElectricityCostResourceID, from, to, "PT1H"); err == nil {
			for i := range elec {
				for _, c := range elecCost {
					if elec[i].Timestamp.Equal(c.Timestamp) {
						elec[i].Cost = c.KWh
						break
					}
				}
			}
		}
		result["electricity"] = elec
	}
	time.Sleep(1 * time.Second)
	if gas, err := h.fetchReadings(cfg.Hildebrand.GasConsumptionResourceID, from, to, "PT1H"); err == nil {
		if gasCost, err := h.fetchReadings(cfg.Hildebrand.GasCostResourceID, from, to, "PT1H"); err == nil {
			for i := range gas {
				for _, c := range gasCost {
					if gas[i].Timestamp.Equal(c.Timestamp) {
						gas[i].Cost = c.KWh
						break
					}
				}
			}
		}
		result["gas"] = gas
	}

	return result, nil
}

func (h *HildebrandService) Get12DaysData() (map[string][]HildebrandReadingData, error) {
	cfg := h.configManager.GetConfig()
	if cfg.Hildebrand.Token == "" || cfg.Hildebrand.TokenExp < time.Now().Unix()+300 {
		if err := h.authenticate(); err != nil {
			return nil, err
		}
		cfg = h.configManager.GetConfig()
	}

	if cfg.Hildebrand.ElectricityConsumptionResourceID == "" {
		if err := h.fetchResources(); err != nil {
			return nil, err
		}
		cfg = h.configManager.GetConfig()
	}

	// Exclude today due to data lag
	endTime := time.Now().Truncate(24 * time.Hour) // Midnight today
	startTime := endTime.Add(-12 * 24 * time.Hour)
	from, to := startTime.UTC(), endTime.UTC()

	result := make(map[string][]HildebrandReadingData)

	if elec, err := h.fetchReadings(cfg.Hildebrand.ElectricityConsumptionResourceID, from, to, "P1D"); err == nil {
		if elecCost, err := h.fetchReadings(cfg.Hildebrand.ElectricityCostResourceID, from, to, "P1D"); err == nil {
			for i := range elec {
				for _, c := range elecCost {
					if elec[i].Timestamp.Equal(c.Timestamp) {
						elec[i].Cost = c.KWh
						break
					}
				}
			}
		}
		result["electricity"] = elec
	}
	time.Sleep(1 * time.Second)
	if gas, err := h.fetchReadings(cfg.Hildebrand.GasConsumptionResourceID, from, to, "P1D"); err == nil {
		if gasCost, err := h.fetchReadings(cfg.Hildebrand.GasCostResourceID, from, to, "P1D"); err == nil {
			for i := range gas {
				for _, c := range gasCost {
					if gas[i].Timestamp.Equal(c.Timestamp) {
						gas[i].Cost = c.KWh
						break
					}
				}
			}
		}
		result["gas"] = gas
	}

	return result, nil
}
