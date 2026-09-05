import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { GetData } from '../../../wailsjs/go/main/HildebrandService';
import { Zap } from 'lucide-react';

interface HildebrandBlockProps {
    config: main.BlockConfig;
}

const HildebrandBlock: React.FC<HildebrandBlockProps> = ({ config }) => {
    const [data, setData] = useState<Record<string, any[]> | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const result = await GetData();
                setData(result);
            } catch (err) {
                console.error("Failed to fetch energy data:", err);
            }
        };

        fetchData();
        // Poll every 30 minutes
        const interval = setInterval(fetchData, (config.refresh_interval || 1800) * 1000);
        return () => clearInterval(interval);
    }, [config.refresh_interval]);

    if (!data) {
        return (
            <div className="grid-item-content hildebrand-block loading">
                <Zap size={24} className="text-muted mb-2" />
                <span>Loading energy data...</span>
            </div>
        );
    }

    const elecData = data['electricity'] || [];
    const gasData = data['gas'] || [];

    if (elecData.length === 0) {
        return (
            <div className="grid-item-content hildebrand-block loading">
                <span className="text-muted" style={{ fontSize: '12px' }}>No energy data available</span>
            </div>
        );
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();

    const getGas = (timestamp: string) => {
        return gasData.find(g => new Date(g.timestamp).getTime() === new Date(timestamp).getTime());
    };

    const render12Hours = (startIdx: number, endIdx: number) => {
        const chunk = elecData.slice(startIdx, endIdx);
        if (chunk.length === 0) return null;

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', width: '100%', marginBottom: '8px' }}>
                {/* Header row */}
                <div style={{ display: 'flex' }}>
                    <div style={{ width: '40px', fontSize: '11px', flexShrink: 0 }}></div>
                    {chunk.map((elec, i) => {
                        const dt = new Date(elec.timestamp);
                        const isToday = dt.getTime() >= todayMs;
                        return (
                            <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: '11px', color: isToday ? '#ffa500' : '#ffd700' }}>
                                {dt.getHours().toString().padStart(2, '0')}
                            </div>
                        );
                    })}
                </div>
                
                {/* E kWh */}
                <div style={{ display: 'flex' }}>
                    <div style={{ width: '40px', fontSize: '11px', color: '#00ffff', flexShrink: 0 }}>E kWh</div>
                    {chunk.map((elec, i) => (
                        <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
                            {(elec.kwh || 0).toFixed(2)}
                        </div>
                    ))}
                </div>

                {/* E £ */}
                <div style={{ display: 'flex' }}>
                    <div style={{ width: '40px', fontSize: '11px', color: '#ff4444', flexShrink: 0 }}>E £</div>
                    {chunk.map((elec, i) => (
                        <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
                            {((elec.cost || 0) / 100).toFixed(2)}
                        </div>
                    ))}
                </div>

                {/* G kWh */}
                <div style={{ display: 'flex' }}>
                    <div style={{ width: '40px', fontSize: '11px', color: '#ffaa00', flexShrink: 0 }}>G kWh</div>
                    {chunk.map((elec, i) => {
                        const gas = getGas(elec.timestamp);
                        return (
                            <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
                                {(gas?.kwh || 0).toFixed(2)}
                            </div>
                        );
                    })}
                </div>

                {/* G £ */}
                <div style={{ display: 'flex' }}>
                    <div style={{ width: '40px', fontSize: '11px', color: '#aaff00', flexShrink: 0 }}>G £</div>
                    {chunk.map((elec, i) => {
                        const gas = getGas(elec.timestamp);
                        return (
                            <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
                                {((gas?.cost || 0) / 100).toFixed(2)}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className="grid-item-content hildebrand-block" style={{ padding: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '14px', color: '#ffffff' }}>Energy Usage (24h)</h3>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', width: '100%', flex: 1, overflow: 'hidden' }}>
                {render12Hours(0, 12)}
                {render12Hours(12, 24)}
            </div>
        </div>
    );
};

export default HildebrandBlock;
