import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { Get12DaysData } from '../../../wailsjs/go/main/HildebrandService';
import { Zap } from 'lucide-react';

interface Hildebrand12DBlockProps {
    config: main.BlockConfig;
}

const Hildebrand12DBlock: React.FC<Hildebrand12DBlockProps> = ({ config }) => {
    const [data, setData] = useState<Record<string, any[]> | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const result = await Get12DaysData();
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
                <span>Loading 12D energy data...</span>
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

    const render12Days = () => {
        // elecData should have up to 12 items, one for each day.
        const chunk = elecData;

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', width: '100%', marginBottom: '8px' }}>
                {/* Header row */}
                <div style={{ display: 'flex' }}>
                    <div style={{ width: '40px', fontSize: '11px', flexShrink: 0 }}></div>
                    {chunk.map((elec, i) => {
                        const dt = new Date(elec.timestamp);
                        const isToday = dt.getTime() >= todayMs;
                        // Format as "DD/MM" or just "DD"
                        const dayStr = `${dt.getDate()}/${dt.getMonth() + 1}`;
                        return (
                            <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: '11px', color: isToday ? '#ffa500' : '#ffd700' }}>
                                {dayStr}
                            </div>
                        );
                    })}
                </div>
                
                {/* E kWh */}
                <div style={{ display: 'flex' }}>
                    <div style={{ width: '40px', fontSize: '11px', color: '#00ffff', flexShrink: 0 }}>E kWh</div>
                    {chunk.map((elec, i) => (
                        <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
                            {(elec.kwh || 0).toFixed(1)}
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
                                {(gas?.kwh || 0).toFixed(1)}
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
                <h3 style={{ margin: 0, fontSize: '14px', color: '#ffffff' }}>Energy Usage (12D)</h3>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', width: '100%', flex: 1, overflow: 'hidden' }}>
                {render12Days()}
            </div>
        </div>
    );
};

export default Hildebrand12DBlock;
