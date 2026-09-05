package main

import (
	"fmt"
	"net/http"
	"time"

	"github.com/apognu/gocal"
	"sort"
)

type CalendarService struct {
	configManager *ConfigManager
	httpClient    *http.Client
}

func NewCalendarService(cm *ConfigManager) *CalendarService {
	return &CalendarService{
		configManager: cm,
		httpClient:    &http.Client{Timeout: 10 * time.Second},
	}
}

type CalEvent struct {
	Summary     string    `json:"summary"`
	Description string    `json:"description"`
	Start       time.Time `json:"start"`
	End         time.Time `json:"end"`
}

func (c *CalendarService) GetEvents() ([]CalEvent, error) {
	cfg := c.configManager.GetConfig()
	if cfg.CalendarIcalUrl == "" {
		return nil, fmt.Errorf("Calendar iCal URL not configured")
	}

	req, err := http.NewRequest("GET", cfg.CalendarIcalUrl, nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("Calendar API returned status: %d", resp.StatusCode)
	}

	parser := gocal.NewParser(resp.Body)
	
	// Fetch events for the next year to ensure we have enough to show the next 7
	start, end := time.Now().Truncate(24*time.Hour), time.Now().Add(365*24*time.Hour)
	parser.Start, parser.End = &start, &end

	if err := parser.Parse(); err != nil {
		return nil, err
	}

	var events []CalEvent
	now := time.Now()
	for _, e := range parser.Events {
		// Filter out events that have already completely ended
		if e.End.Before(now) {
			continue
		}
		
		events = append(events, CalEvent{
			Summary:     e.Summary,
			Description: e.Description,
			Start:       *e.Start,
			End:         *e.End,
		})
	}

	// Sort events by Start time ascending
	sort.Slice(events, func(i, j int) bool {
		return events[i].Start.Before(events[j].Start)
	})

	return events, nil
}
