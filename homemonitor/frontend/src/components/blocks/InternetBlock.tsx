import React, { useEffect, useState } from 'react';
import { GetStats } from '../../../wailsjs/go/main/SystemStatsService';
import { main } from '../../../wailsjs/go/models';
import { ArrowDown, ArrowUp } from 'lucide-react';
import './InternetBlock.css';

interface InternetBlockProps {
    config: main.BlockConfig;
}

const InternetBlock: React.FC<InternetBlockProps> = ({ config }) => {
    const [dlSpeed, setDlSpeed] = useState<number>(0);
    const [ulSpeed, setUlSpeed] = useState<number>(0);
    const [error, setError] = useState<string>('');

    const interfaceName = config.settings?.network_interface || '';
    const maxSpeed = config.settings?.max_speed || 1000; // in Mbps
    const refreshInterval = config.settings?.refresh_interval || 2;

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const stats = await GetStats(interfaceName);
                
                // stats.Network.Download / Upload are in bytes per second.
                // Convert to Megabits per second: (bytes * 8) / 1,000,000
                const dlMbps = (stats.network.download * 8) / 1000000;
                const ulMbps = (stats.network.upload * 8) / 1000000;
                
                setDlSpeed(dlMbps);
                setUlSpeed(ulMbps);
                setError('');
            } catch (err) {
                console.error("Failed to fetch internet stats:", err);
                setError('Failed to fetch data');
            }
        };

        fetchStats();
        const interval = setInterval(fetchStats, refreshInterval * 1000);
        return () => clearInterval(interval);
    }, [interfaceName, refreshInterval]);

    if (error) {
        return (
            <div className="grid-item-content internet-block error">
                <p>{error}</p>
            </div>
        );
    }

    const calcHeight = (speed: number) => {
        let pct = (speed / maxSpeed) * 100;
        if (pct > 100) pct = 100;
        if (pct < 0) pct = 0;
        return `${pct}%`;
    };

    const formatSpeed = (speedMbps: number) => {
        const bps = speedMbps * 1000000;
        if (bps === 0) return { val: '0', unit: 'bps' };
        const k = 1000;
        const sizes = ['bps', 'Kbps', 'Mbps', 'Gbps', 'Tbps'];
        const i = Math.floor(Math.log(bps) / Math.log(k));
        let val = bps / Math.pow(k, i);
        
        if (val >= 100) return { val: Math.round(val).toString(), unit: sizes[i] };
        if (val >= 10) return { val: val.toFixed(1), unit: sizes[i] };
        return { val: val.toFixed(2), unit: sizes[i] };
    };

    const dlFmt = formatSpeed(dlSpeed);
    const ulFmt = formatSpeed(ulSpeed);

    return (
        <div className="grid-item-content internet-block">
            <h3 className="internet-title">Internet</h3>
            
            <div className="gauges-container">
                {/* Download Gauge */}
                <div className="gauge-wrapper">
                    <div className="gauge-icon-wrapper dl-icon">
                        <ArrowDown size={14} strokeWidth={3} />
                    </div>
                    <div className="gauge-track">
                        <div 
                            className="gauge-fill dl-fill" 
                            style={{ height: calcHeight(dlSpeed) }}
                        ></div>
                    </div>
                    <div className="gauge-value dl-value">
                        <span className="val">{dlFmt.val}</span>
                        <span className="unit">{dlFmt.unit}</span>
                    </div>
                </div>

                {/* Upload Gauge */}
                <div className="gauge-wrapper">
                    <div className="gauge-icon-wrapper ul-icon">
                        <ArrowUp size={14} strokeWidth={3} />
                    </div>
                    <div className="gauge-track">
                        <div 
                            className="gauge-fill ul-fill" 
                            style={{ height: calcHeight(ulSpeed) }}
                        ></div>
                    </div>
                    <div className="gauge-value ul-value">
                        <span className="val">{ulFmt.val}</span>
                        <span className="unit">{ulFmt.unit}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default InternetBlock;
