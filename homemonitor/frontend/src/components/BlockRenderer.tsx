import React from 'react';
import { main } from '../../wailsjs/go/models';
import WeatherBlock from './blocks/WeatherBlock';
import SystemStatsBlock from './blocks/SystemStatsBlock';
import HomeAssistantBlock from './blocks/HomeAssistantBlock';
import CalendarBlock from './blocks/CalendarBlock';
import F1Block from './blocks/F1Block';
import DudleyBinBlock from './blocks/DudleyBinBlock';
import EcoFlowBlock from './blocks/EcoFlowBlock';
import HildebrandBlock from './blocks/HildebrandBlock';
import Hildebrand12DBlock from './blocks/Hildebrand12DBlock';
import TimeBlock from './blocks/TimeBlock';
import InternetBlock from './blocks/InternetBlock';
import CpuWoprBlock from './blocks/CpuWoprBlock';

interface BlockRendererProps {
    config: main.BlockConfig;
}

const BlockRenderer: React.FC<BlockRendererProps> = ({ config }) => {
    switch (config.type) {
        case 'weather':
            return <WeatherBlock config={config} />;
        case 'system_stats':
            return <SystemStatsBlock config={config} />;
        case 'ha_entity':
            return <HomeAssistantBlock config={config} />;
        case 'calendar':
            return <CalendarBlock config={config} />;
        case 'f1':
            return <F1Block config={config} />;
        case 'bin':
            return <DudleyBinBlock config={config} />;
        case 'ecoflow':
            return <EcoFlowBlock config={config} />;
        case 'hildebrand':
            return <HildebrandBlock config={config} />;
        case 'hildebrand12d':
            return <Hildebrand12DBlock config={config} />;
        case 'time':
            return <TimeBlock config={config} />;
        case 'internet':
            return <InternetBlock config={config} />;
        case 'cpu_wopr':
            return <CpuWoprBlock config={config} />;
        default:
            return (
                <div className="grid-item-content">
                    <h3>{config.type}</h3>
                    <p>Unknown block type</p>
                </div>
            );
    }
};

export default BlockRenderer;
