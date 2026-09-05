import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { subscribeSysStats } from '../../services/SysStatsPoller';
import './CpuWoprBlock.css';

interface CpuWoprBlockProps {
    config: main.BlockConfig;
}

const CpuWoprBlock: React.FC<CpuWoprBlockProps> = ({ config }) => {
    const [usage, setUsage] = useState<number[]>([]);

    useEffect(() => {
        // We use the shared poller so it stays in sync and updates frequently.
        // Even if config doesn't specify an interval, the poller updates based on the shortest active interval.
        return subscribeSysStats((stats: main.SysStats) => {
            if (stats && stats.cpu && stats.cpu.usage) {
                setUsage(stats.cpu.usage);
            }
        });
    }, []);

    // If height is 1, we save space by hiding the title.
    const hideTitle = config.grid_h === 1;

    // We'll map each core to 10 discrete boxes (each box = 10%)
    const TOTAL_BOXES = 10;

    return (
        <div className="grid-item-content cpu-wopr-block">
            {!hideTitle && <h3 className="cpu-wopr-title">CPU Usage</h3>}
            
            <div className={`cpu-wopr-cores ${hideTitle ? 'no-title' : ''}`}>
                {usage.map((coreUsage, coreIndex) => {
                    const activeBoxes = Math.round((coreUsage / 100) * TOTAL_BOXES);
                    
                    return (
                        <div key={coreIndex} className="cpu-wopr-core-col">
                            {Array.from({ length: TOTAL_BOXES }).map((_, boxIndex) => (
                                <div 
                                    key={boxIndex} 
                                    className={`wopr-box ${boxIndex < activeBoxes ? 'on' : 'off'}`}
                                ></div>
                            ))}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default CpuWoprBlock;
