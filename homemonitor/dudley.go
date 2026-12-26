package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"regexp"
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

type DudleyContextTokenResponse struct {
	LookupContextToken string `json:"lookupContextToken"`
}

const (
	dudleyBaseURL  = "https://my.dudley.gov.uk"
	dudleyLookupID = "69a04ac70086b"
	dudleyAppName  = "AF-Renderer::Self"
	// The public "My next waste collection" form
	dudleyFormURI = "sandbox-publish://AF-Process-373f5628-9aae-4e9e-ae09-ea7cd0588201/AF-Stage-3d5dc790-0546-48f4-a16b-7252b4a2aeee/definition.json"
)

var dudleyLoadTicketPattern = regexp.MustCompile(`"lookupLoadTicket"\s*:\s*"([^"]+)"`)

// dudleyRequest performs a request and returns the body, treating any non-200
// status as an error. step describes the call in error messages.
func dudleyRequest(client *http.Client, step, method, path string, query url.Values, body []byte) ([]byte, error) {
	req, err := http.NewRequest(method, dudleyBaseURL+path+"?"+query.Encode(), bytes.NewReader(body))
	if err != nil {
		return nil, fmt.Errorf("dudley %s: %w", step, err)
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}

	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("dudley %s: %w", step, err)
	}
	defer resp.Body.Close()

	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("dudley %s: %w", step, err)
	}

	// Failures are reported as {"error": "..."}; non-JSON bodies are ignored here
	var apiErr struct {
		Error interface{} `json:"error"`
	}
	_ = json.Unmarshal(data, &apiErr)
	hasError := apiErr.Error != nil && apiErr.Error != "" && apiErr.Error != false
	if resp.StatusCode != http.StatusOK || hasError {
		if hasError {
			return nil, fmt.Errorf("dudley %s: HTTP %d: %v", step, resp.StatusCode, apiErr.Error)
		}
		return nil, fmt.Errorf("dudley %s: HTTP %d", step, resp.StatusCode)
	}
	return data, nil
}

func dudleyTimestamp() string {
	return fmt.Sprintf("%d", time.Now().UnixMilli())
}

func (d *DudleyBinService) GetBinCollections() ([]DudleyBinCollection, error) {
	cfg := d.configManager.GetConfig()
	if cfg.DudleyBin.UPRN == "" {
		return nil, fmt.Errorf("Dudley Bin UPRN not configured")
	}

	jar, err := cookiejar.New(nil)
	if err != nil {
		return nil, err
	}
	client := &http.Client{Jar: jar, Timeout: 15 * time.Second}

	// Step 1: Load the public form page, which embeds a short-lived load ticket
	page, err := dudleyRequest(client, "form page", "GET", "/en/AchieveForms/", url.Values{
		"form_uri":           {dudleyFormURI},
		"redirectlink":       {"/en"},
		"cancelRedirectLink": {"/en"},
	}, nil)
	if err != nil {
		return nil, err
	}
	ticket := dudleyLoadTicketPattern.FindSubmatch(page)
	if ticket == nil {
		return nil, fmt.Errorf("dudley form page: no lookup load ticket found")
	}

	// Step 2: Get session ID
	authBody, err := dudleyRequest(client, "session", "GET", "/authapi/isauthenticated", url.Values{
		"uri":             {dudleyBaseURL},
		"hostname":        {"my.dudley.gov.uk"},
		"withCredentials": {"true"},
		"_":               {dudleyTimestamp()},
	}, nil)
	if err != nil {
		return nil, err
	}
	var authData DudleyAuthResponse
	if err := json.Unmarshal(authBody, &authData); err != nil {
		return nil, fmt.Errorf("dudley session: %w", err)
	}
	if authData.AuthSession == "" {
		return nil, fmt.Errorf("dudley session: no session ID returned")
	}
	sid := authData.AuthSession

	// Step 3: Exchange the load ticket for the context token runLookup requires
	tokenBody, err := dudleyRequest(client, "context token", "GET", "/apibroker/issueContextToken", url.Values{
		"ctxType":          {"form"},
		"uri":              {dudleyFormURI},
		"lookupLoadTicket": {string(ticket[1])},
		"app_name":         {dudleyAppName},
		"_":                {dudleyTimestamp()},
		"sid":              {sid},
	}, nil)
	if err != nil {
		return nil, err
	}
	var tokenData DudleyContextTokenResponse
	if err := json.Unmarshal(tokenBody, &tokenData); err != nil {
		return nil, fmt.Errorf("dudley context token: %w", err)
	}
	if tokenData.LookupContextToken == "" {
		return nil, fmt.Errorf("dudley context token: no token returned")
	}

	// Step 4: Fetch collection schedule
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
	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}

	scheduleBody, err := dudleyRequest(client, "schedule", "POST", "/apibroker/runLookup", url.Values{
		"id":                 {dudleyLookupID},
		"repeat_against":     {""},
		"noRetry":            {"true"},
		"getOnlyTokens":      {"undefined"},
		"log_id":             {""},
		"app_name":           {dudleyAppName},
		"_":                  {dudleyTimestamp()},
		"sid":                {sid},
		"lookupContextToken": {tokenData.LookupContextToken},
	}, payloadBytes)
	if err != nil {
		return nil, err
	}

	var apiResponse DudleyAPIResponse
	if err := json.Unmarshal(scheduleBody, &apiResponse); err != nil {
		return nil, fmt.Errorf("dudley schedule: %w", err)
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

	if len(collections) == 0 {
		return nil, fmt.Errorf("dudley schedule: no collection dates returned")
	}

	sort.Slice(collections, func(i, j int) bool {
		return collections[i].Date.Before(collections[j].Date)
	})

	return collections, nil
}
