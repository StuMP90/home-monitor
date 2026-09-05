package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

type WeatherService struct {
	httpClient *http.Client
}

func NewWeatherService() *WeatherService {
	return &WeatherService{
		httpClient: &http.Client{Timeout: 10 * time.Second},
	}
}

type WeatherData struct {
	Properties struct {
		Timeseries []struct {
			Time string `json:"time"`
			Data struct {
				Instant struct {
					Details map[string]float64 `json:"details"`
				} `json:"instant"`
				Next1Hours struct {
					Summary struct {
						SymbolCode string `json:"symbol_code"`
					} `json:"summary"`
				} `json:"next_1_hours"`
			} `json:"data"`
		} `json:"timeseries"`
	} `json:"properties"`
}

func (w *WeatherService) GetWeather(lat, lon float64) (*WeatherData, error) {
	url := fmt.Sprintf("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=%.4f&lon=%.4f", lat, lon)
	
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	
	req.Header.Set("User-Agent", "HomeMonitor/1.0 github.com/smgithub/home-monitor")
	
	resp, err := w.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("weather API returned status: %d", resp.StatusCode)
	}
	
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	
	var data WeatherData
	if err := json.Unmarshal(body, &data); err != nil {
		return nil, err
	}
	
	return &data, nil
}
