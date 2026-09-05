package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/cookiejar"
	"sort"
	"time"
)

type DudleyBinService struct {
	configManager *ConfigManager
}

func NewDudleyBinService(cm *ConfigManager) *DudleyBinService {
	return &DudleyBinService{
		configManager: cm,
	}
}

type DudleyBinCollection struct {
	Date time.Time `json:"date"`
	Type string    `json:"type"`
	Icon string    `json:"icon"`
}

type DudleyAPIResponse struct {
	Integration struct {
		Transformed struct {
			RowsData map[string]map[string]interface{} `json:"rows_data"`
		} `json:"transformed"`
	} `json:"integration"`
}

type DudleyAuthResponse struct {
	AuthSession string `json:"auth-session"`
}

func (d *DudleyBinService) GetBinCollections() ([]DudleyBinCollection, error) {
	cfg := d.configManager.GetConfig()
	if cfg.DudleyBin.UPRN == "" {
		return nil, fmt.Errorf("Dudley Bin UPRN not configured")
	}

	const baseURL = "https://my.dudley.gov.uk"
	const lookupID = "69a04ac70086b"

	jar, err := cookiejar.New(nil)
	if err != nil {
		return nil, err
	}
	client := &http.Client{Jar: jar, Timeout: 15 * time.Second}

	// Step 1: Get session ID
	timestamp := time.Now().UnixNano() / 1000000
	authURL := fmt.Sprintf("%s/authapi/isauthenticated?uri=%s&hostname=my.dudley.gov.uk&withCredentials=true&_=%d",
		baseURL, baseURL, timestamp)

	authReq, err := http.NewRequest("GET", authURL, nil)
	if err != nil {
		return nil, err
	}
	authReq.Header.Set("User-Agent", "Mozilla/5.0")

	authResp, err := client.Do(authReq)
	if err != nil {
		return nil, err
	}
	defer authResp.Body.Close()

	var authData DudleyAuthResponse
	if err := json.NewDecoder(authResp.Body).Decode(&authData); err != nil {
		return nil, err
	}
	sid := authData.AuthSession

	// Step 2: Fetch collection schedule
	now := time.Now()
	fromDate := now.Format("2006-01-02")
	toDate := now.AddDate(0, 0, 60).Format("2006-01-02")

	payload := map[string]interface{}{
		"formValues": map[string]interface{}{
			"Section 1": map[string]interface{}{
				"uprnToCheck": map[string]interface{}{
					"value": cfg.DudleyBin.UPRN,
				},
				"NextCollectionFromDate": map[string]interface{}{
					"value": fromDate,
				},
				"NextCollectionToDate": map[string]interface{}{
					"value": toDate,
				},
			},
		},
	}
	payloadBytes, _ := json.Marshal(payload)
	
	timestamp = time.Now().UnixNano() / 1000000
	scheduleURL := fmt.Sprintf("%s/apibroker/runLookup?id=%s&repeat_against=&noRetry=true&getOnlyTokens=undefined&log_id=&app_name=AF-Renderer::Self&_=%d&sid=%s",
		baseURL, lookupID, timestamp, sid)

	scheduleReq, err := http.NewRequest("POST", scheduleURL, bytes.NewBuffer(payloadBytes))
	if err != nil {
		return nil, err
	}
	scheduleReq.Header.Set("User-Agent", "Mozilla/5.0")
	scheduleReq.Header.Set("Content-Type", "application/json")

	scheduleResp, err := client.Do(scheduleReq)
	if err != nil {
		return nil, err
	}
	defer scheduleResp.Body.Close()

	var apiResponse DudleyAPIResponse
	if err := json.NewDecoder(scheduleResp.Body).Decode(&apiResponse); err != nil {
		return nil, err
	}

	var collections []DudleyBinCollection
	collectionTypes := map[string]string{
		"recyclingDate": "Recycling",
		"foodDate":      "Food",
		"refuseDate":    "Refuse",
	}
	iconMap := map[string]string{
		"Recycling": "mdi:recycle",
		"Food":      "mdi:food",
		"Refuse":    "mdi:trash-can",
	}

	for _, row := range apiResponse.Integration.Transformed.RowsData {
		for dateKey, wasteType := range collectionTypes {
			if dateStr, ok := row[dateKey].(string); ok && dateStr != "" {
				date, err := time.Parse("02/01/2006", dateStr)
				if err != nil {
					continue
				}
				collections = append(collections, DudleyBinCollection{
					Date: date,
					Type: wasteType,
					Icon: iconMap[wasteType],
				})
			}
		}
	}

	sort.Slice(collections, func(i, j int) bool {
		return collections[i].Date.Before(collections[j].Date)
	})

	return collections, nil
}
