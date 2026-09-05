import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { FetchData } from '../../../wailsjs/go/main/EcoflowService';
import { Battery, Zap, Thermometer, Sun } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface EcoFlowBlockProps {
    config: main.BlockConfig;
}

const EcoFlowBlock: React.FC<EcoFlowBlockProps> = ({ config }) => {
    const [data, setData] = useState<main.EcoflowData | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const result = await FetchData();
                setData(result);
                setErrorMsg(null);
            } catch (err: any) {
                console.error("Failed to fetch EcoFlow data:", err);
                setErrorMsg(err.toString());
            }
        };

        fetchData();
        const interval = setInterval(fetchData, (config.refresh_interval || 10) * 1000);
        return () => clearInterval(interval);
    }, [config.refresh_interval]);

    if (errorMsg) {
        return (
            <div className="grid-item-content ecoflow-block loading">
                <Battery size={24} className="text-danger mb-2" />
                <span className="text-danger" style={{fontSize: '11px'}}>{errorMsg}</span>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="grid-item-content ecoflow-block loading">
                <Battery size={24} className="text-muted mb-2" />
                <span>Loading EcoFlow data...</span>
            </div>
        );
    }

    // Format raw timestamp strings into Date objects for recharts
    const chartData = data.history?.map(p => ({
        ...p,
        timeMs: new Date(p.time).getTime()
    })) || [];

    const formatTime = (tickItem: number) => {
        return new Date(tickItem).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    };

    return (
        <div className="grid-item-content ecoflow-block" style={{ overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <h3 style={{ margin: 0 }}><Battery size={18} className="text-success inline-icon" /> EcoFlow</h3>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', color: 'var(--text-muted)', fontSize: '12px' }}>
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Thermometer size={14} className="text-danger inline-icon" /> {data.temp}°C
                        </div>
                        {data.grid && (data.grid.freq > 0 || data.grid.volts > 0 || data.grid.amps > 0) && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Zap size={12} className="text-info inline-icon" />
                                {data.grid.freq > 0 && `${data.grid.freq > 100 ? (data.grid.freq/10).toFixed(1) : data.grid.freq}Hz`}
                                {data.grid.volts > 0 && ` ${data.grid.volts > 1000 ? (data.grid.volts/10).toFixed(1) : data.grid.volts}V`}
                                {data.grid.amps > 0 && ` ${data.grid.amps > 100 ? (data.grid.amps/10).toFixed(1) : data.grid.amps}A`}
                            </div>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: '12px', fontSize: '11px' }}>
                        {data.pv1 && data.pv1.watts > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Sun size={12} className="text-warning" />
                                PV1: {Math.round(data.pv1.watts)}W
                            </div>
                        )}
                        {data.pv2 && data.pv2.watts > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Sun size={12} className="text-warning" />
                                PV2: {Math.round(data.pv2.watts)}W
                            </div>
                        )}
                    </div>
                </div>
            </div>
            
            <div className="ecoflow-content" style={{ gap: '8px', flex: 1, justifyContent: 'flex-start' }}>
                <div className="power-display">
                    <Zap size={28} className={data.watts > 0 ? "text-warning" : "text-muted"} />
                    <div className="power-value">
                        <span className="value" style={{ fontSize: '32px' }}>{Math.round(data.watts)}</span>
                        <span className="unit">W</span>
                    </div>
                </div>



                {chartData.length > 0 ? (
                    <div style={{ height: '90px', width: '100%', marginTop: '12px' }}>
                        <ResponsiveContainer width="99%" height="100%">
                            <AreaChart data={chartData} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" opacity={0.05} vertical={false} />
                                <XAxis 
                                    dataKey="timeMs" 
                                    type="number"
                                    domain={['dataMin', 'dataMax']}
                                    tickFormatter={formatTime}
                                    stroke="rgba(255,255,255,0.7)"
                                    fontSize={10}
                                    tickMargin={5}
                                />
                                <YAxis 
                                    domain={['auto', 'auto']} 
                                    stroke="rgba(255,255,255,0.7)"
                                    fontSize={10}
                                    width={40}
                                    tickFormatter={(val) => `${val}W`}
                                />
                                <Tooltip 
                                    labelFormatter={(label: any) => new Date(label).toLocaleTimeString()}
                                    formatter={(value: any) => [`${Math.round(Number(value))} W`, 'Power']}
                                    contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '4px', fontSize: '12px' }}
                                />
                                <Area type="monotone" dataKey="watts" stroke="#eab308" strokeWidth={2} fill="#eab308" fillOpacity={0.2} isAnimationActive={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div style={{ height: '90px', width: '100%', marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Waiting for history data...</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default EcoFlowBlock;
