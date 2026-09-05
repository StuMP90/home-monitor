package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

type SportsDBService struct {
	configManager *ConfigManager
	httpClient    *http.Client
}

func NewSportsDBService(cm *ConfigManager) *SportsDBService {
	return &SportsDBService{
		configManager: cm,
		httpClient:    &http.Client{Timeout: 10 * time.Second},
	}
}

type SportsEvent struct {
	Event     string `json:"strEvent"`
	Filename  string `json:"strFilename"`
	DateEvent string `json:"dateEvent"`
	Time      string `json:"strTime"`
	Banner    string `json:"strBanner"`
	Thumb     string `json:"strThumb"`
	Poster    string `json:"strPoster"`
	Square    string `json:"strSquare"`
}

type SportsResponse struct {
	Events []SportsEvent `json:"events"`
}

func (s *SportsDBService) GetNextEvents() ([]SportsEvent, error) {
	cfg := s.configManager.GetConfig()
	if cfg.F1APIUrl == "" {
		return nil, fmt.Errorf("F1 API URL not configured")
	}

	req, err := http.NewRequest("GET", cfg.F1APIUrl, nil)
	if err != nil {
		return nil, err
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("SportsDB API returned status: %d", resp.StatusCode)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	var data SportsResponse
	if err := json.Unmarshal(body, &data); err != nil {
		return nil, err
	}

	return data.Events, nil
}
