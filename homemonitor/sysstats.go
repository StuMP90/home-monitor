package main

import (
	"context"
	"strings"
	"sync"
	"time"

	"github.com/shirou/gopsutil/v3/cpu"
	"github.com/shirou/gopsutil/v3/disk"
	"github.com/shirou/gopsutil/v3/host"
	"github.com/shirou/gopsutil/v3/load"
	"github.com/shirou/gopsutil/v3/mem"
	"github.com/shirou/gopsutil/v3/net"
	"io"
	"net/http"
)

type CPUStat struct {
	Usage     []float64 `json:"usage"`
	Model     string    `json:"model"`
	Frequency float64   `json:"frequency"` // MHz
	Load1     float64   `json:"load_1"`
	Load5     float64   `json:"load_5"`
	Load15    float64   `json:"load_15"`
	Temp      float64   `json:"temp"`
}

type MemStat struct {
	Total     uint64  `json:"total"`
	Used      uint64  `json:"used"`
	Available uint64  `json:"available"`
	Free      uint64  `json:"free"`
	Percent   float64 `json:"percent"`
}

type DiskStat struct {
	Mountpoint string  `json:"mountpoint"`
	Total      uint64  `json:"total"`
	Used       uint64  `json:"used"`
	Free       uint64  `json:"free"`
	Percent    float64 `json:"percent"`
}

type NetStat struct {
	Download    uint64 `json:"download"`
	Upload      uint64 `json:"upload"`
	MaxDownload uint64 `json:"max_download"`
	MaxUpload   uint64 `json:"max_upload"`
	IP          string `json:"ip"`
}

type SysStats struct {
	CPU      CPUStat    `json:"cpu"`
	Mem      MemStat    `json:"mem"`
	Disks    []DiskStat `json:"disks"`
	DiskSwap DiskStat   `json:"disk_swap"`
	Network  NetStat    `json:"network"`
	WanIP    string     `json:"wan_ip"`
	Uptime   uint64     `json:"uptime"`
}

type SystemStatsService struct {
	ctx         context.Context
	lastNetStat map[string]net.IOCountersStat
	lastNetTime time.Time
	maxNetDown  uint64
	maxNetUp    uint64

	mu             sync.Mutex
	lastCalcTime   time.Time
	cachedStats    SysStats
	cachedNetStats map[string]NetStat
	cachedWanIP    string
	lastWanIPTime  time.Time
}

func NewSystemStatsService() *SystemStatsService {
	return &SystemStatsService{
		lastNetStat:    make(map[string]net.IOCountersStat),
		cachedNetStats: make(map[string]NetStat),
	}
}

func (s *SystemStatsService) Startup(ctx context.Context) {
	s.ctx = ctx
	counters, _ := net.IOCounters(true)
	for _, c := range counters {
		s.lastNetStat[c.Name] = c
	}
	s.lastNetTime = time.Now()
}

func (s *SystemStatsService) GetNetworkInterfaces() []string {
	interfaces, err := net.Interfaces()
	if err != nil {
		return []string{}
	}
	names := make([]string, 0)
	for _, iface := range interfaces {
		names = append(names, iface.Name)
	}
	return names
}

func (s *SystemStatsService) GetStats(networkInterface string) SysStats {
	s.mu.Lock()
	defer s.mu.Unlock()

	// Update WAN IP in the background if it's been more than 1 hour or is empty
	if s.cachedWanIP == "" || time.Since(s.lastWanIPTime) > 1*time.Hour {
		s.lastWanIPTime = time.Now() // prevent multiple immediate triggers
		go func() {
			resp, err := http.Get("https://api.ipify.org")
			if err == nil {
				defer resp.Body.Close()
				body, _ := io.ReadAll(resp.Body)
				s.mu.Lock()
				s.cachedWanIP = string(body)
				s.mu.Unlock()
			}
		}()
	}

	// If less than 1 second has passed, return the cached stats
	if time.Since(s.lastCalcTime) < 1*time.Second {
		stats := s.cachedStats
		
		// Set the correct network stats for the requested interface
		var selectedInterface string = networkInterface
		if selectedInterface == "" {
			counters, _ := net.IOCounters(true)
			for _, c := range counters {
				if c.Name != "lo" && c.Name != "lo0" {
					selectedInterface = c.Name
					break
				}
			}
		}
		if netStat, ok := s.cachedNetStats[selectedInterface]; ok {
			stats.Network = netStat
		}
		
		return stats
	}

	var stats SysStats

	// CPU
	cpuPercents, _ := cpu.Percent(0, true)
	stats.CPU.Usage = cpuPercents
	if info, err := cpu.Info(); err == nil && len(info) > 0 {
		stats.CPU.Model = info[0].ModelName
		stats.CPU.Frequency = info[0].Mhz
	}
	if loadAvg, err := load.Avg(); err == nil {
		stats.CPU.Load1 = loadAvg.Load1
		stats.CPU.Load5 = loadAvg.Load5
		stats.CPU.Load15 = loadAvg.Load15
	}
	if temps, err := host.SensorsTemperatures(); err == nil {
		for _, temp := range temps {
			if strings.Contains(strings.ToLower(temp.SensorKey), "cpu") || strings.Contains(strings.ToLower(temp.SensorKey), "core") || strings.Contains(strings.ToLower(temp.SensorKey), "package") {
				stats.CPU.Temp = temp.Temperature
				break
			}
		}
	}

	// Memory
	if vmStat, err := mem.VirtualMemory(); err == nil {
		stats.Mem.Total = vmStat.Total
		stats.Mem.Used = vmStat.Used
		stats.Mem.Available = vmStat.Available
		stats.Mem.Free = vmStat.Free
		stats.Mem.Percent = vmStat.UsedPercent
	}

	// Disks
	stats.Disks = make([]DiskStat, 0)
	if partitions, err := disk.Partitions(false); err == nil {
		seen := make(map[string]bool)
		for _, p := range partitions {
			// filter out common loops and unneeded mounts
			if strings.HasPrefix(p.Device, "/dev/loop") || seen[p.Device] {
				continue
			}
			seen[p.Device] = true
			if usage, err := disk.Usage(p.Mountpoint); err == nil {
				stats.Disks = append(stats.Disks, DiskStat{
					Mountpoint: p.Mountpoint,
					Total:      usage.Total,
					Used:       usage.Used,
					Free:       usage.Free,
					Percent:    usage.UsedPercent,
				})
			}
		}
	}

	if swapStat, err := mem.SwapMemory(); err == nil && swapStat.Total > 0 {
		stats.DiskSwap = DiskStat{
			Mountpoint: "Swap",
			Total:      swapStat.Total,
			Used:       swapStat.Used,
			Free:       swapStat.Free,
			Percent:    swapStat.UsedPercent,
		}
	}

	// Network
	counters, _ := net.IOCounters(true)
	now := time.Now()
	duration := now.Sub(s.lastNetTime).Seconds()

	if duration > 0 {
		for _, currentNet := range counters {
			lastNet, ok := s.lastNetStat[currentNet.Name]
			
			var down, up uint64
			if ok {
				down = uint64(float64(currentNet.BytesRecv-lastNet.BytesRecv) / duration)
				up = uint64(float64(currentNet.BytesSent-lastNet.BytesSent) / duration)
			}
			s.lastNetStat[currentNet.Name] = currentNet

			if down > s.maxNetDown {
				s.maxNetDown = down
			}
			if up > s.maxNetUp {
				s.maxNetUp = up
			}

			var ip string
			if interfaces, err := net.Interfaces(); err == nil {
				for _, iface := range interfaces {
					if iface.Name == currentNet.Name {
						for _, addr := range iface.Addrs {
							ipStr := strings.Split(addr.Addr, "/")[0]
							if !strings.Contains(ipStr, ":") {
								ip = ipStr
								break
							}
						}
						break
					}
				}
			}

			s.cachedNetStats[currentNet.Name] = NetStat{
				Download:    down,
				Upload:      up,
				MaxDownload: s.maxNetDown,
				MaxUpload:   s.maxNetUp,
				IP:          ip,
			}
		}
	}
	s.lastNetTime = now

	// Uptime
	if hostStat, err := host.Info(); err == nil {
		stats.Uptime = hostStat.Uptime
	}
	
	// Set WanIP before caching
	stats.WanIP = s.cachedWanIP

	// Cache the overall stats
	s.cachedStats = stats
	s.lastCalcTime = now

	// Return the requested interface's stats
	var selectedInterface string = networkInterface
	if selectedInterface == "" {
		for _, c := range counters {
			if c.Name != "lo" && c.Name != "lo0" {
				selectedInterface = c.Name
				break
			}
		}
	}
	if netStat, ok := s.cachedNetStats[selectedInterface]; ok {
		stats.Network = netStat
	}

	return stats
}
