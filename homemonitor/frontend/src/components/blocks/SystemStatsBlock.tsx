import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { GetStats } from '../../../wailsjs/go/main/SystemStatsService';
import { subscribeSysStats } from '../../services/SysStatsPoller';
import './SystemStatsBlock.css';

interface SystemStatsBlockProps {
    config: main.BlockConfig;
}

const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

const formatBitsSpeed = (bytesPerSec: number, decimals = 2) => {
    if (bytesPerSec === 0) return '0 bps';
    const bits = bytesPerSec * 8;
    const k = 1000;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['bps', 'Kbps', 'Mbps', 'Gbps', 'Tbps'];
    const i = Math.floor(Math.log(bits) / Math.log(k));
    return parseFloat((bits / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

const formatUptime = (seconds: number) => {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (d > 0) return `${d}d ${h}h ${m}m`;
    return `${h}h ${m}m`;
};

const SystemStatsBlock: React.FC<SystemStatsBlockProps> = ({ config }) => {
    const [stats, setStats] = useState<main.SysStats | null>(null);

    useEffect(() => {
        const iface = config.settings?.network_interface || "";
        const intervalMs = (config.refresh_interval || 2) * 1000;
        
        return subscribeSysStats((stats: main.SysStats) => {
            setStats(stats);
        }, iface, intervalMs);
    }, [config.refresh_interval, config.settings?.network_interface]);

    if (!stats) {
        return <div className="grid-item-content sysstats-block loading">Loading stats...</div>;
    }

    const cpu = stats.cpu;
    const mem = stats.mem;
    const network = stats.network;

    return (
        <div className="grid-item-content sysstats-block">
            <div className="sysstats-header">
                <h3>Local Server</h3>
                <span className="sysstats-uptime">Uptime: {formatUptime(stats.uptime)}</span>
            </div>
            
            <div className="sysstats-columns">
                {/* CPU Column */}
                <div className="sysstats-col">
                    <h4 className="col-header cpu-header">CPU</h4>
                    
                    <div className="stat-row title-row">Load Avg (1/5/15):</div>
                    <div className="stat-row value-row">{cpu.load_1?.toFixed(2)} / {cpu.load_5?.toFixed(2)} / {cpu.load_15?.toFixed(2)}</div>
                    
                    <div className="stat-row title-row mt-2">Frequency:</div>
                    <div className="stat-row value-row">{cpu.frequency?.toFixed(0)} MHz</div>

                    {cpu.temp > 0 && (
                        <>
                            <div className="stat-row title-row mt-2">Temperature:</div>
                            <div className="stat-row value-row">{cpu.temp?.toFixed(1)} °C</div>
                        </>
                    )}
                    
                    {cpu.usage?.length > 0 && (
                        <>
                            <div className="stat-row title-row mt-2">Usage:</div>
                            <div className="stat-row value-row">{cpu.usage[0]?.toFixed(1)}%</div>
                        </>
                    )}
                </div>

                {/* Memory Column */}
                <div className="sysstats-col">
                    <h4 className="col-header mem-header">Memory</h4>
                    
                    <div className="stat-row title-row">Total: <span className="value-row">{formatBytes(mem.total)}</span></div>
                    <div className="stat-row title-row">Used: <span className="value-row">{formatBytes(mem.used)}</span></div>
                    <div className="stat-row title-row">Avail: <span className="value-row">{formatBytes(mem.available)}</span></div>
                    <div className="stat-row title-row">Free: <span className="value-row">{formatBytes(mem.free)}</span></div>
                    <div className="stat-row title-row mt-2">Used %: <span className="value-row">{mem.percent?.toFixed(1)}%</span></div>
                    <div className="stat-row title-row mt-1">Avail %: <span className="value-row">{mem.total ? ((mem.available / mem.total) * 100).toFixed(1) : 0}%</span></div>
                </div>

                {/* Disk Column */}
                <div className="sysstats-col disk-col">
                    <h4 className="col-header disk-header">Disk</h4>
                    
                    {stats.disks?.map((disk, idx) => (
                        <div key={idx} className="disk-item">
                            <div className="stat-row title-row">{disk.mountpoint}: <span className="value-row">{formatBytes(disk.used)} / {formatBytes(disk.total)}</span></div>
                            <div className="stat-row title-row" style={{ paddingLeft: '8px' }}>Free: <span className="value-row">{formatBytes(disk.free)}</span> ({disk.percent?.toFixed(1)}% Used)</div>
                        </div>
                    ))}

                    {stats.disk_swap && stats.disk_swap.total > 0 && (
                        <div className="disk-item mt-2">
                            <div className="stat-row title-row">Swap: <span className="value-row">{formatBytes(stats.disk_swap.used)} / {formatBytes(stats.disk_swap.total)}</span></div>
                            <div className="stat-row title-row" style={{ paddingLeft: '8px' }}>Free: <span className="value-row">{formatBytes(stats.disk_swap.free)}</span> ({stats.disk_swap.percent?.toFixed(1)}% Used)</div>
                        </div>
                    )}
                </div>

                {/* Network Column */}
                <div className="sysstats-col">
                    <h4 className="col-header net-header">Network</h4>
                    
                    <div className="stat-row title-row">Download:</div>
                    <div className="stat-row value-row">{formatBitsSpeed(network.download)}</div>
                    
                    <div className="stat-row title-row mt-1">Upload:</div>
                    <div className="stat-row value-row">{formatBitsSpeed(network.upload)}</div>

                    <div className="stat-row title-row mt-2">Max DL:</div>
                    <div className="stat-row value-row">{formatBitsSpeed(network.max_download)}</div>
                    
                    <div className="stat-row title-row mt-1">Max UL:</div>
                    <div className="stat-row value-row">{formatBitsSpeed(network.max_upload)}</div>

                    <div className="stat-row title-row mt-2">IP:</div>
                    <div className="stat-row value-row">{network.ip || "Unknown"}</div>

                    {stats.wan_ip && (
                        <>
                            <div className="stat-row title-row mt-2">WAN IP:</div>
                            <div className="stat-row value-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                {stats.wan_ip}
                                {config.settings?.expected_wan_ip && config.settings.expected_wan_ip !== stats.wan_ip && (
                                    <span title={`Expected: ${config.settings.expected_wan_ip}`} style={{ color: '#ff4444', fontSize: '1.2em', cursor: 'help' }}>⚠️</span>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SystemStatsBlock;
