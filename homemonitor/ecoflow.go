package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/tls"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"io"
	"log"
	"math/rand"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
)

type EcoflowService struct {
	configManager *ConfigManager

	mu          sync.RWMutex
	currentData       EcoflowData
	lastHistoryRecord time.Time
	history           []PowerPoint
	connected         bool
	errStr      string
}

func NewEcoflowService(cm *ConfigManager) *EcoflowService {
	return &EcoflowService{
		configManager: cm,
	}
}

type PVData struct {
	Watts float64 `json:"watts"`
	Volts float64 `json:"volts"`
	Amps  float64 `json:"amps"`
}

type GridData struct {
	Freq  float64 `json:"freq"`
	Volts float64 `json:"volts"`
	Amps  float64 `json:"amps"`
}

type PowerPoint struct {
	Time  time.Time `json:"time"`
	Watts float64   `json:"watts"`
}

type EcoflowData struct {
	Watts   float64                `json:"watts"`
	Temp    float64                `json:"temp"`
	PV1     PVData                 `json:"pv1"`
	PV2     PVData                 `json:"pv2"`
	Grid    GridData               `json:"grid"`
	History []PowerPoint           `json:"history"`
	RawData map[string]interface{} `json:"raw_data"`
}

type EcoflowCertResponse struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Data    struct {
		URL                 string `json:"url"`
		Port                string `json:"port"`
		Protocol            string `json:"protocol"`
		CertificateAccount  string `json:"certificateAccount"`
		CertificatePassword string `json:"certificatePassword"`
	} `json:"data"`
}

func ecoflowSign(accessKey, secretKey, nonce, timestamp, queryParams string) string {
	target := "accessKey=" + accessKey + "&nonce=" + nonce + "&timestamp=" + timestamp
	if queryParams != "" {
		target = queryParams + "&" + target
	}
	h := hmac.New(sha256.New, []byte(secretKey))
	h.Write([]byte(target))
	return hex.EncodeToString(h.Sum(nil))
}

func stableEcoflowClientIDSuffix(user, serial string) string {
	sum := sha256.Sum256([]byte(user + ":" + serial))
	return strings.ToUpper(hex.EncodeToString(sum[:]))[:16]
}

func ecoflowReconnectDelay(attempts, backoffFactor int) time.Duration {
	const baseDelay = 5 * time.Second
	const maxDelay = 5 * time.Minute
	delay := baseDelay
	for i := 0; i < attempts; i++ {
		delay *= time.Duration(backoffFactor)
		if delay > maxDelay {
			return maxDelay
		}
	}
	return delay
}

func ecoflowAPIBase(cfg EcoFlowConfig) string {
	host := cfg.APIHost
	if host == "" {
		host = "https://api-e.ecoflow.com" // Default to EU
	}
	if !strings.HasPrefix(host, "http://") && !strings.HasPrefix(host, "https://") {
		host = "https://" + host
	}
	return host
}

func (s *EcoflowService) FetchData() (*EcoflowData, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if !s.connected {
		if s.errStr != "" {
			return nil, fmt.Errorf("EcoFlow not connected: %s", s.errStr)
		}
		return nil, fmt.Errorf("EcoFlow connecting...")
	}

	// Return a copy of the current data
	data := s.currentData
	return &data, nil
}

func (s *EcoflowService) ecoflowCertify(cfg EcoFlowConfig) (*EcoflowCertResponse, error) {
	nonce := strconv.Itoa(100000 + rand.Intn(900000))
	timestamp := strconv.FormatInt(time.Now().UnixMilli(), 10)
	sign := ecoflowSign(cfg.AccessKey, cfg.SecretKey, nonce, timestamp, "")

	req, err := http.NewRequest("GET", ecoflowAPIBase(cfg)+"/iot-open/sign/certification", nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create certification request: %v", err)
	}
	req.Header.Set("accessKey", cfg.AccessKey)
	req.Header.Set("nonce", nonce)
	req.Header.Set("timestamp", timestamp)
	req.Header.Set("sign", sign)

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("certification request failed: %v", err)
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	log.Printf("EcoFlow: certification response: %s", string(body))

	var certResp EcoflowCertResponse
	if err := json.Unmarshal(body, &certResp); err != nil {
		return nil, fmt.Errorf("failed to decode certification response: %v", err)
	}

	if certResp.Data.CertificateAccount == "" {
		return nil, fmt.Errorf("certification failed: %s (code %s)", certResp.Message, certResp.Code)
	}

	return &certResp, nil
}

var ecoflowPowerFieldNames = []string{"gridConnectionPower", "powGetPv2", "invOutputWatts", "inv.outputWatts", "outputWatts", "permanentWatts", "pvPwr"}

func extractEcoflowWattsFromMap(data map[string]interface{}) (float64, bool, string) {
	for _, key := range ecoflowPowerFieldNames {
		if v, ok := data[key]; ok {
			var watts float64
			switch val := v.(type) {
			case float64:
				watts = val
			case int:
				watts = float64(val)
			case int64:
				watts = float64(val)
			case json.Number:
				w, _ := val.Float64()
				watts = w
			default:
				continue
			}
			return watts, true, key
		}
	}
	return 0, false, ""
}

func extractFloatFromMap(data map[string]interface{}, keys ...string) float64 {
	for _, k := range keys {
		if v, ok := data[k]; ok {
			switch val := v.(type) {
			case float64: return val
			case int: return float64(val)
			case int64: return float64(val)
			case json.Number: 
				f, _ := val.Float64()
				return f
			}
		}
	}
	return 0
}

func (s *EcoflowService) handleMessage(payload []byte) {
	var flatData map[string]interface{}
	var wrapped struct {
		Param  map[string]interface{} `json:"param"`
		Params map[string]interface{} `json:"params"`
	}
	if err := json.Unmarshal(payload, &flatData); err != nil {
		return
	}

	data := flatData
	if err := json.Unmarshal(payload, &wrapped); err == nil {
		if wrapped.Param != nil {
			data = wrapped.Param
		} else if wrapped.Params != nil {
			data = wrapped.Params
		}
	}
	if data == nil {
		return
	}

	s.mu.Lock()
	if watts, ok, _ := extractEcoflowWattsFromMap(data); ok {
		s.currentData.Watts = watts
	}
	
	// Try to grab PV fields (updating individually to handle partial payloads)
	if pv1W := extractFloatFromMap(data, "powGetPv1", "pv1InputWatts", "pv1Pwr", "pv1_power", "mppt.inWatts", "pv1Watts"); pv1W > 0 {
		s.currentData.PV1.Watts = pv1W
	}
	if pv1V := extractFloatFromMap(data, "pv1OpVolt", "pv1Volt", "pv1_volts", "mppt.inVolts"); pv1V > 0 {
		s.currentData.PV1.Volts = pv1V
	}
	if pv1A := extractFloatFromMap(data, "pv1OpAmp", "pv1Amp", "pv1_amps", "mppt.inAmps"); pv1A > 0 {
		s.currentData.PV1.Amps = pv1A
	}

	if pv2W := extractFloatFromMap(data, "powGetPv2", "pv2InputWatts", "pv2Pwr", "pv2_power", "mppt.inWatts2", "pv2Watts"); pv2W > 0 {
		s.currentData.PV2.Watts = pv2W
	}
	if pv2V := extractFloatFromMap(data, "pv2OpVolt", "pv2Volt", "pv2_volts", "mppt.inVolts2"); pv2V > 0 {
		s.currentData.PV2.Volts = pv2V
	}
	if pv2A := extractFloatFromMap(data, "pv2OpAmp", "pv2Amp", "pv2_amps", "mppt.inAmps2"); pv2A > 0 {
		s.currentData.PV2.Amps = pv2A
	}

	if temp, ok := data["invNtcTemp3"]; ok {
		if tempFloat, ok := temp.(float64); ok {
			s.currentData.Temp = tempFloat
		}
	}

	if gridF := extractFloatFromMap(data, "invFreq", "acInFreq", "bpAcInFreq", "invOutFreq", "gridFreq", "gridConnectionFreq"); gridF > 0 {
		s.currentData.Grid.Freq = gridF
	}
	if gridV := extractFloatFromMap(data, "invVol", "acInVol", "bpAcInVol", "invOutVol", "gridVol", "gridConnectionVolts", "gridConnectionVol"); gridV > 0 {
		s.currentData.Grid.Volts = gridV
	}
	if gridA := extractFloatFromMap(data, "invAmp", "acInAmp", "bpAcInAmp", "invOutAmp", "gridAmp", "gridConnectionAmps", "gridConnectionAmp"); gridA > 0 {
		s.currentData.Grid.Amps = gridA
	}
	
	s.currentData.RawData = data
	
	// Debug dump for identifying PV2 fields (append as jsonl)
	if b, err := json.Marshal(data); err == nil {
		f, _ := os.OpenFile("ecoflow_debug.jsonl", os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0644)
		if f != nil {
			f.Write(append(b, '\n'))
			f.Close()
		}
	}

	// Track history (downsample to 1 point per minute)
	now := time.Now()
	if now.Sub(s.lastHistoryRecord) >= time.Minute {
		s.history = append(s.history, PowerPoint{Time: now, Watts: s.currentData.Watts})
		s.lastHistoryRecord = now

		// Prune older than 6 hours
		cutoff := now.Add(-6 * time.Hour)
		var keep []PowerPoint
		for _, pt := range s.history {
			if pt.Time.After(cutoff) {
				keep = append(keep, pt)
			}
		}
		s.history = keep
	}
	s.currentData.History = s.history

	s.connected = true
	s.errStr = ""
	s.mu.Unlock()
}

func (s *EcoflowService) Start() {
	go s.runMQTT()
}

func (s *EcoflowService) setError(msg string) {
	s.mu.Lock()
	s.errStr = msg
	s.connected = false
	s.mu.Unlock()
}

func (s *EcoflowService) runMQTT() {
	cfg := s.configManager.GetConfig().EcoFlow
	if cfg.Serial == "" {
		s.setError("EcoFlow Serial not configured")
		return
	}
	if cfg.User == "" && cfg.AccessKey == "" {
		s.setError("EcoFlow credentials not configured")
		return
	}

	timeout := 60 * time.Second
	backoffFactor := 2
	reconnectAttempts := 0

	for {
		// Re-fetch config to get latest updates
		cfg = s.configManager.GetConfig().EcoFlow

		var mqttUser, mqttPass, mqttURL, mqttPort string

		if cfg.User != "" {
			// Direct mode
			mqttUser = cfg.User
			mqttPass = cfg.Pass
			mqttURL = cfg.APIHost
			if mqttURL == "" || !strings.Contains(mqttURL, "mqtt") {
				mqttURL = "mqtt-e.ecoflow.com" // Default to EU direct MQTT
				if cfg.APIHost != "" && strings.Contains(cfg.APIHost, "api.ecoflow.com") {
					mqttURL = "mqtt.ecoflow.com" // US
				}
			} else {
				// Strip http/https
				mqttURL = strings.TrimPrefix(mqttURL, "https://")
				mqttURL = strings.TrimPrefix(mqttURL, "http://")
			}
			mqttPort = "8883"
		} else {
			// Open API Mode
			cert, err := s.ecoflowCertify(cfg)
			if err != nil {
				log.Printf("EcoFlow: certification failed: %v", err)
				s.setError(fmt.Sprintf("certification failed: %v", err))
				delay := ecoflowReconnectDelay(reconnectAttempts, backoffFactor)
				reconnectAttempts++
				time.Sleep(delay)
				continue
			}
			mqttUser = cert.Data.CertificateAccount
			mqttPass = cert.Data.CertificatePassword
			mqttURL = cert.Data.URL
			mqttPort = cert.Data.Port
		}

		lastMessageTime := time.Now()
		watchdogDone := make(chan struct{})
		disconnected := make(chan struct{})
		var disconnectOnce sync.Once

		clientID := cfg.MQTTClientID
		if clientID == "" {
			clientID = fmt.Sprintf("ANDROID_%s", stableEcoflowClientIDSuffix(mqttUser, cfg.Serial))
		}

		var deviceTopic string
		if cfg.User != "" {
			deviceTopic = "/app/device/property/" + cfg.Serial
		} else {
			deviceTopic = fmt.Sprintf("/open/%s/%s/quota", mqttUser, cfg.Serial)
		}

		opts := mqtt.NewClientOptions()
		brokerURL := fmt.Sprintf("tls://%s:%s", mqttURL, mqttPort)
		opts.AddBroker(brokerURL)
		opts.SetClientID(clientID)
		opts.SetUsername(mqttUser)
		opts.SetPassword(mqttPass)
		opts.SetTLSConfig(&tls.Config{InsecureSkipVerify: true})
		opts.SetAutoReconnect(false)
		opts.SetConnectTimeout(15 * time.Second)
		opts.SetKeepAlive(30 * time.Second)

		log.Printf("EcoFlow: connecting to MQTT broker %s as clientID=%s, user=%s, topic=%s", brokerURL, clientID, mqttUser, deviceTopic)

		go func() {
			ticker := time.NewTicker(10 * time.Second)
			defer ticker.Stop()
			for {
				select {
				case <-ticker.C:
					if time.Since(lastMessageTime) > timeout {
						log.Printf("EcoFlow: no message for %v, forcing reconnect", timeout)
						s.setError("timeout waiting for data")
						disconnectOnce.Do(func() { close(disconnected) })
						return
					}
				case <-watchdogDone:
					return
				}
			}
		}()

		opts.SetOnConnectHandler(func(c mqtt.Client) {
			lastMessageTime = time.Now()
			s.mu.Lock()
			s.connected = true
			s.errStr = ""
			s.mu.Unlock()
			log.Printf("EcoFlow: MQTT connected, subscribing to %s", deviceTopic)

			if subToken := c.Subscribe(deviceTopic, 0, func(_ mqtt.Client, msg mqtt.Message) {
				lastMessageTime = time.Now()
				reconnectAttempts = 0
				s.handleMessage(msg.Payload())
			}); subToken.Wait() && subToken.Error() != nil {
				log.Printf("EcoFlow: subscribe failed: %v", subToken.Error())
				s.setError(fmt.Sprintf("subscribe failed: %v", subToken.Error()))
			}
		})

		opts.SetConnectionLostHandler(func(_ mqtt.Client, err error) {
			log.Printf("EcoFlow: MQTT connection lost: %v", err)
			s.setError(fmt.Sprintf("connection lost: %v", err))
			disconnectOnce.Do(func() { close(disconnected) })
		})

		client := mqtt.NewClient(opts)
		if connToken := client.Connect(); connToken.Wait() && connToken.Error() != nil {
			log.Printf("EcoFlow: MQTT connect failed: %v", connToken.Error())
			s.setError(fmt.Sprintf("mqtt connect failed: %v", connToken.Error()))
			close(watchdogDone)
			delay := ecoflowReconnectDelay(reconnectAttempts, backoffFactor)
			reconnectAttempts++
			time.Sleep(delay)
			continue
		}

		<-disconnected
		close(watchdogDone)
		client.Disconnect(250)
		delay := ecoflowReconnectDelay(reconnectAttempts, backoffFactor)
		reconnectAttempts++
		time.Sleep(delay)
	}
}
