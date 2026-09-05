import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { GetStates, CallService } from '../../../wailsjs/go/main/HomeAssistant';
import { Lightbulb, ToggleLeft, ToggleRight } from 'lucide-react';

interface HomeAssistantBlockProps {
    config: main.BlockConfig;
}

const HomeAssistantBlock: React.FC<HomeAssistantBlockProps> = ({ config }) => {
    const [state, setState] = useState<main.HAState | null>(null);
    const [isOn, setIsOn] = useState(false);
    
    const entityId = (config.settings?.entity_id as string) || '';

    useEffect(() => {
        if (!entityId) return;

        const fetchState = async () => {
            try {
                const states = await GetStates();
                const entityState = states.find((s: any) => s.entity_id === entityId);
                if (entityState) {
                    setState(entityState);
                    setIsOn(entityState.state === 'on');
                }
            } catch (err) {
                console.error("Failed to fetch HA states:", err);
            }
        };

        fetchState();
        const interval = setInterval(fetchState, (config.refresh_interval || 10) * 1000);
        return () => clearInterval(interval);
    }, [config.refresh_interval, entityId]);

    const toggleDevice = async () => {
        if (!entityId) return;
        
        // Optimistic UI update
        const newState = !isOn;
        setIsOn(newState);
        
        try {
            const domain = entityId.split('.')[0] || 'light';
            const service = newState ? 'turn_on' : 'turn_off';
            await CallService(domain, service, entityId);
        } catch (err) {
            console.error("Failed to call HA service:", err);
            // Revert on failure
            setIsOn(!newState);
        }
    };

    const friendlyName = config.settings?.name || state?.attributes?.friendly_name || 'HA Device';
    const displayType = config.settings?.display_type || 'medium_switch';
    const isSmall = displayType.startsWith('small_');
    const isInfo = displayType.endsWith('_info');
    const displayValue = state ? `${state.state}${state.attributes?.unit_of_measurement ? ' ' + state.attributes.unit_of_measurement : ''}` : 'Loading...';

    if (!entityId) {
        return (
            <div className="grid-item-content ha-block">
                <h3>{friendlyName}</h3>
                <div className="ha-content loading">
                    <span>No entity_id configured</span>
                </div>
            </div>
        );
    }

    if (isSmall) {
        return (
            <div className={`grid-item-content ha-block small-block ${displayType} ${isOn && !isInfo ? 'active' : ''}`}>
                <div className="ha-header-small">
                    <span className="ha-title-small" title={friendlyName}>{friendlyName}</span>
                    {isInfo ? (
                        <span className="ha-value-small">{displayValue}</span>
                    ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className={`ha-state-text ${isOn ? 'text-warning' : 'text-muted'}`} style={{ fontSize: '14px' }}>
                                {isOn ? 'ON' : 'OFF'}
                            </span>
                            <button className="ha-toggle-btn small" onClick={toggleDevice}>
                                {isOn ? <ToggleRight size={32} className="text-warning" /> : <ToggleLeft size={32} className="text-muted" />}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Medium layouts
    return (
        <div className={`grid-item-content ha-block medium-block ${displayType}`}>
            <h3>{friendlyName}</h3>
            <div className="ha-content">
                {isInfo ? (
                    <div className="ha-value-large">
                        {displayValue}
                    </div>
                ) : (
                    <>
                        <div className={`ha-icon-wrapper ${isOn ? 'active' : ''}`}>
                            <Lightbulb size={48} className={isOn ? 'text-warning' : 'text-muted'} />
                        </div>
                        <div className="ha-controls">
                            <button className="ha-toggle-btn" onClick={toggleDevice}>
                                {isOn ? <ToggleRight size={32} className="text-accent" /> : <ToggleLeft size={32} className="text-muted" />}
                            </button>
                            <span className="ha-state-text">{isOn ? 'ON' : 'OFF'}</span>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default HomeAssistantBlock;
