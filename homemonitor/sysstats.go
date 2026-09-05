package main

import (
	"context"
	"time"

	"github.com/shirou/gopsutil/v3/cpu"
	"github.com/shirou/gopsutil/v3/disk"
	"github.com/shirou/gopsutil/v3/host"
	"github.com/shirou/gopsutil/v3/mem"
	"github.com/shirou/gopsutil/v3/net"
)

type SysStats struct {
	CPUUsage    []float64           `json:"cpu_usage"`
	MemTotal    uint64              `json:"mem_total"`
	MemUsed     uint64              `json:"mem_used"`
	MemPercent  float64             `json:"mem_percent"`
	DiskRoot    *disk.UsageStat     `json:"disk_root"`
	DiskSwap    *mem.SwapMemoryStat `json:"disk_swap"`
	NetDownload uint64              `json:"net_download"`
	NetUpload   uint64              `json:"net_upload"`
	Uptime      uint64              `json:"uptime"`
}

type SystemStatsService struct {
	ctx         context.Context
	lastNetStat []net.IOCountersStat
	lastNetTime time.Time
}

func NewSystemStatsService() *SystemStatsService {
	return &SystemStatsService{}
}

func (s *SystemStatsService) Startup(ctx context.Context) {
	s.ctx = ctx
	s.lastNetStat, _ = net.IOCounters(false) // all interfaces combined
	s.lastNetTime = time.Now()
}

func (s *SystemStatsService) GetStats() SysStats {
	var stats SysStats

	// CPU
	cpuPercents, _ := cpu.Percent(0, true)
	stats.CPUUsage = cpuPercents

	// Memory
	vmStat, _ := mem.VirtualMemory()
	if vmStat != nil {
		stats.MemTotal = vmStat.Total
		stats.MemUsed = vmStat.Used
		stats.MemPercent = vmStat.UsedPercent
	}

	// Disk
	diskUsage, _ := disk.Usage("/")
	stats.DiskRoot = diskUsage

	swapStat, _ := mem.SwapMemory()
	stats.DiskSwap = swapStat

	// Network
	currentNet, _ := net.IOCounters(false)
	now := time.Now()
	duration := now.Sub(s.lastNetTime).Seconds()

	if len(currentNet) > 0 && len(s.lastNetStat) > 0 && duration > 0 {
		stats.NetDownload = uint64(float64(currentNet[0].BytesRecv-s.lastNetStat[0].BytesRecv) / duration)
		stats.NetUpload = uint64(float64(currentNet[0].BytesSent-s.lastNetStat[0].BytesSent) / duration)
	}
	s.lastNetStat = currentNet
	s.lastNetTime = now

	// Uptime
	hostStat, _ := host.Info()
	if hostStat != nil {
		stats.Uptime = hostStat.Uptime
	}

	return stats
}
