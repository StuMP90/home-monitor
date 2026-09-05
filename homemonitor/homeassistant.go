package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

type HAState struct {
	EntityID    string                 `json:"entity_id"`
	State       string                 `json:"state"`
	Attributes  map[string]interface{} `json:"attributes"`
	LastUpdated string                 `json:"last_updated"`
}

type HomeAssistant struct {
	configManager *ConfigManager
	httpClient    *http.Client
}

func NewHomeAssistant(cm *ConfigManager) *HomeAssistant {
	return &HomeAssistant{
		configManager: cm,
		httpClient: &http.Client{
			Timeout: 10 * time.Second,
		},
	}
}

// GetStates fetches all states from Home Assistant for autodiscovery and current values
func (h *HomeAssistant) GetStates() ([]HAState, error) {
	cfg := h.configManager.GetConfig()
	if cfg.HAServer == "" || cfg.HAToken == "" {
		return nil, fmt.Errorf("Home Assistant server or token not configured")
	}

	req, err := http.NewRequest("GET", cfg.HAServer+"/api/states", nil)
	if err != nil {
		return nil, err
	}

	req.Header.Add("Authorization", "Bearer "+cfg.HAToken)
	req.Header.Add("Content-Type", "application/json")

	resp, err := h.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("unexpected status code: %d", resp.StatusCode)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	var states []HAState
	if err := json.Unmarshal(body, &states); err != nil {
		return nil, err
	}

	return states, nil
}

// CallService allows toggling switches, lights, etc.
func (h *HomeAssistant) CallService(domain, service, entityID string) error {
	cfg := h.configManager.GetConfig()
	if cfg.HAServer == "" || cfg.HAToken == "" {
		return fmt.Errorf("Home Assistant server or token not configured")
	}

	url := fmt.Sprintf("%s/api/services/%s/%s", cfg.HAServer, domain, service)
	
	payload := map[string]string{
		"entity_id": entityID,
	}
	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	req, err := http.NewRequest("POST", url, bytes.NewBuffer(payloadBytes))
	if err != nil {
		return err
	}

	req.Header.Add("Authorization", "Bearer "+cfg.HAToken)
	req.Header.Add("Content-Type", "application/json")

	resp, err := h.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("failed to call service, status: %d", resp.StatusCode)
	}

	return nil
}
