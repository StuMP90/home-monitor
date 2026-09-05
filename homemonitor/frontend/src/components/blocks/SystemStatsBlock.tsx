import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { GetStats } from '../../../wailsjs/go/main/SystemStatsService';
import { Activity, Cpu, HardDrive, Network } from 'lucide-react';

interface SystemStatsBlockProps {
    config: main.BlockConfig;
}

const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

const SystemStatsBlock: React.FC<SystemStatsBlockProps> = ({ config }) => {
    const [stats, setStats] = useState<main.SysStats | null>(null);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const data = await GetStats();
                setStats(data as main.SysStats);
            } catch (err) {
                console.error("Failed to fetch system stats:", err);
            }
        };

        fetchStats();
        // Default refresh 5 seconds if not set
        const interval = setInterval(fetchStats, (config.refresh_interval || 5) * 1000);
        return () => clearInterval(interval);
    }, [config.refresh_interval]);

    if (!stats) {
        return <div className="grid-item-content system-stats-block loading">Loading stats...</div>;
    }

    const cpuPercent = stats.cpu_usage && stats.cpu_usage.length > 0 ? stats.cpu_usage[0] : 0;
    const memTotal = stats.mem_total || 1;
    const diskPercent = stats.disk_root ? stats.disk_root.usedPercent : 0;

    return (
        <div className="grid-item-content system-stats-block">
            <h3>System Stats</h3>
            <div className="stats-grid">
                <div className="stat-item">
                    <Cpu size={24} className={cpuPercent > 80 ? "text-danger" : "text-accent"} />
                    <div className="stat-info">
                        <span className="stat-label">CPU</span>
                        <span className="stat-value">{cpuPercent.toFixed(1)}%</span>
                    </div>
                </div>
                <div className="stat-item">
                    <Activity size={24} className={stats.mem_percent > 80 ? "text-warning" : "text-success"} />
                    <div className="stat-info">
                        <span className="stat-label">Memory</span>
                        <span className="stat-value">{formatBytes(stats.mem_used)}</span>
                    </div>
                </div>
                <div className="stat-item">
                    <HardDrive size={24} className={diskPercent > 80 ? "text-danger" : "text-warning"} />
                    <div className="stat-info">
                        <span className="stat-label">Disk</span>
                        <span className="stat-value">{diskPercent.toFixed(1)}%</span>
                    </div>
                </div>
                <div className="stat-item">
                    <Network size={24} className="text-info" />
                    <div className="stat-info">
                        <span className="stat-label">Net DL/UL</span>
                        <span className="stat-value" style={{ fontSize: '0.8rem' }}>
                            {formatBytes(stats.net_download)}/s
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SystemStatsBlock;
