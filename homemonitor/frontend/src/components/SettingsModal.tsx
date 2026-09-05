import React, { useState, useEffect } from 'react';
import { main } from '../../wailsjs/go/models';
import { GetStates } from '../../wailsjs/go/main/HomeAssistant';
import { GetNetworkInterfaces } from '../../wailsjs/go/main/SystemStatsService';
import { X } from 'lucide-react';
import './SettingsModal.css';

interface SettingsModalProps {
    onClose: () => void;
    onSaveBlock: (block: main.BlockConfig) => void;
    initialBlock?: main.BlockConfig;
}

const blockTypes = [
    { type: 'weather', label: 'Weather', requiresSettings: false },
    { type: 'system_stats', label: 'System Stats', requiresSettings: false },
    { type: 'internet', label: 'Internet Speeds', requiresSettings: true },
    { type: 'cpu_wopr', label: 'CPU Usage (WOPR)', requiresSettings: false },
    { type: 'ha_entity', label: 'Home Assistant Entity', requiresSettings: true },
    { type: 'time', label: 'Time', requiresSettings: true },
    { type: 'calendar', label: 'Calendar', requiresSettings: false },
    { type: 'f1', label: 'F1 Schedule', requiresSettings: false },
    { type: 'bin', label: 'Bin Collection', requiresSettings: false },
    { type: 'ecoflow', label: 'EcoFlow', requiresSettings: false },
    { type: 'hildebrand', label: 'Hildebrand Energy', requiresSettings: false },
    { type: 'hildebrand12d', label: 'Hildebrand Energy 12D', requiresSettings: false },
];

const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, onSaveBlock, initialBlock }) => {
    const [selectedType, setSelectedType] = useState(initialBlock ? initialBlock.type : blockTypes[0].type);
    const [settings, setSettings] = useState<any>(initialBlock ? initialBlock.settings : {});
    const [refreshInterval, setRefreshInterval] = useState(initialBlock ? initialBlock.refresh_interval : 60);
    const [haEntities, setHaEntities] = useState<main.HAState[]>([]);
    const [networkInterfaces, setNetworkInterfaces] = useState<string[]>([]);
    
    useEffect(() => {
        if (selectedType === 'ha_entity') {
            GetStates()
                .then(states => setHaEntities(states || []))
                .catch(err => console.error("Error fetching HA entities:", err));
        } else if (selectedType === 'system_stats') {
            GetNetworkInterfaces()
                .then(interfaces => setNetworkInterfaces(interfaces || []))
                .catch(err => console.error("Error fetching network interfaces:", err));
        }
    }, [selectedType]);

    const selectedBlockInfo = blockTypes.find(b => b.type === selectedType);

    const handleSave = () => {
        const block = initialBlock || new main.BlockConfig();
        if (!initialBlock) {
            block.id = `${selectedType}_${Date.now()}`;
            let w = 2, h = 2;
            if (selectedType === 'weather') { w = 2; h = 2; }
            else if (selectedType === 'system_stats') { w = 4; h = 3; }
            else if (selectedType === 'ha_entity') { 
                w = settings.display_type?.startsWith('small_') ? 2 : 3;
                h = settings.display_type?.startsWith('small_') ? 1 : 2;
            }
            else if (selectedType === 'weather' || selectedType === 'system_stats') { w = 2; h = 2; }
            else if (selectedType === 'internet') { w = 1; h = 2; }
            else if (selectedType === 'cpu_wopr') { w = 4; h = 1; }
            else if (selectedType === 'calendar') { w = 2; h = 2; }
            
            block.grid_w = w;
            block.grid_h = h;
            block.grid_x = 0;
            block.grid_y = 999; // Place at the bottom
        }
        block.type = selectedType;
        block.refresh_interval = refreshInterval;
        block.settings = settings;

        onSaveBlock(block);
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h2>{initialBlock ? 'Edit Block' : 'Add Block'}</h2>
                    <button className="close-btn" onClick={onClose}><X size={24} /></button>
                </div>
                
                <div className="modal-body">
                    <div className="form-group">
                        <label>Block Type</label>
                        <select 
                            value={selectedType} 
                            onChange={(e) => {
                                setSelectedType(e.target.value);
                                setSettings({});
                            }}
                            className="form-control"
                            disabled={!!initialBlock}
                        >
                            {blockTypes.map(bt => (
                                <option key={bt.type} value={bt.type}>{bt.label}</option>
                            ))}
                        </select>
                    </div>

                    {selectedBlockInfo?.type === 'ha_entity' && (
                        <>
                            <div className="form-group">
                                <label>Display Name</label>
                                <input 
                                    type="text" 
                                    className="form-control"
                                    value={settings.name || ''} 
                                    onChange={e => setSettings({...settings, name: e.target.value})}
                                    placeholder="e.g. Living Room Light"
                                />
                            </div>
                            <div className="form-group">
                                <label>Entity</label>
                                {haEntities.length > 0 ? (
                                    <>
                                        <input 
                                            type="text" 
                                            list="ha-entities-list"
                                            className="form-control"
                                            value={settings.entity_id || ''}
                                            onChange={e => setSettings({...settings, entity_id: e.target.value})}
                                            placeholder="Search or select an entity..."
                                        />
                                        <datalist id="ha-entities-list">
                                            {haEntities.map(entity => (
                                                <option key={entity.entity_id} value={entity.entity_id}>
                                                    {entity.attributes?.friendly_name || entity.entity_id}
                                                </option>
                                            ))}
                                        </datalist>
                                    </>
                                ) : (
                                    <input 
                                        type="text" 
                                        className="form-control"
                                        value={settings.entity_id || ''} 
                                        onChange={e => setSettings({...settings, entity_id: e.target.value})}
                                        placeholder="e.g. light.living_room (loading entities...)"
                                    />
                                )}
                            </div>
                            <div className="form-group">
                                <label>Display Type</label>
                                <select 
                                    className="form-control"
                                    value={settings.display_type || 'medium_switch'}
                                    onChange={e => setSettings({...settings, display_type: e.target.value})}
                                >
                                    <option value="medium_switch">Medium Switch (Default)</option>
                                    <option value="small_switch">Small Switch (Half Size)</option>
                                    <option value="medium_info">Medium Info (Value Only)</option>
                                    <option value="small_info">Small Info (Half Size, Value Only)</option>
                                </select>
                            </div>
                        </>
                    )}

                    {selectedBlockInfo?.type === 'weather' && (
                        <>
                            <div className="form-group">
                                <label>Location Name</label>
                                <input 
                                    type="text" 
                                    className="form-control"
                                    value={settings.location_name || ''} 
                                    onChange={e => setSettings({...settings, location_name: e.target.value})}
                                    placeholder="e.g. London"
                                />
                            </div>
                            <div className="form-group">
                                <label>Latitude</label>
                                <input 
                                    type="text" 
                                    className="form-control"
                                    value={settings.lat || ''} 
                                    onChange={e => setSettings({...settings, lat: e.target.value})}
                                    placeholder="e.g. 51.5072"
                                />
                            </div>
                            <div className="form-group">
                                <label>Longitude</label>
                                <input 
                                    type="text" 
                                    className="form-control"
                                    value={settings.lon || ''} 
                                    onChange={e => setSettings({...settings, lon: e.target.value})}
                                    placeholder="e.g. 0.1276"
                                />
                            </div>
                        </>
                    )}

                    {selectedBlockInfo?.type === 'system_stats' && (
                        <>
                            <div className="form-group">
                                <label>Network Interface</label>
                                <select 
                                    className="form-control"
                                    value={settings.network_interface || ''}
                                    onChange={e => setSettings({...settings, network_interface: e.target.value})}
                                >
                                    <option value="">Default Route (Auto-detect)</option>
                                    {networkInterfaces.map(iface => (
                                        <option key={iface} value={iface}>{iface}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Expected WAN IP (Warning if different)</label>
                                <input 
                                    type="text" 
                                    className="form-control"
                                    value={settings.expected_wan_ip || ''}
                                    onChange={e => setSettings({...settings, expected_wan_ip: e.target.value})}
                                    placeholder="Leave blank to disable warning"
                                />
                            </div>
                        </>
                    )}

                    {selectedBlockInfo?.type === 'internet' && (
                        <>
                            <div className="form-group">
                                <label>Network Interface</label>
                                <select 
                                    className="form-control"
                                    value={settings.network_interface || ''}
                                    onChange={e => setSettings({...settings, network_interface: e.target.value})}
                                >
                                    <option value="">Default Route (Auto-detect)</option>
                                    {networkInterfaces.map(iface => (
                                        <option key={iface} value={iface}>{iface}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Max Speed (Mbps)</label>
                                <input 
                                    type="number" 
                                    className="form-control"
                                    value={settings.max_speed || 1000} 
                                    onChange={e => setSettings({...settings, max_speed: parseInt(e.target.value) || 1000})}
                                    min="1"
                                />
                            </div>
                        </>
                    )}

                    {selectedBlockInfo?.type === 'time' && (
                        <>
                            <div className="form-group">
                                <label>Location Name</label>
                                <input 
                                    type="text" 
                                    className="form-control"
                                    value={settings.location_name || ''} 
                                    onChange={e => setSettings({...settings, location_name: e.target.value})}
                                    placeholder="e.g. Tokyo Office"
                                />
                            </div>
                            <div className="form-group">
                                <label>Timezone</label>
                                <select 
                                    className="form-control"
                                    value={settings.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone}
                                    onChange={e => setSettings({...settings, timezone: e.target.value})}
                                >
                                    {Intl.supportedValuesOf('timeZone').map(tz => (
                                        <option key={tz} value={tz}>{tz}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Time Format</label>
                                <select 
                                    className="form-control"
                                    value={settings.format || '24'}
                                    onChange={e => setSettings({...settings, format: e.target.value})}
                                >
                                    <option value="12">12-Hour (AM/PM)</option>
                                    <option value="24">24-Hour</option>
                                </select>
                            </div>
                        </>
                    )}

                    {selectedBlockInfo?.type !== 'time' && (
                        <div className="form-group">
                            <label>Refresh Interval (seconds)</label>
                            <input 
                                type="number" 
                                className="form-control"
                                value={refreshInterval} 
                                onChange={e => setRefreshInterval(parseInt(e.target.value) || 60)}
                                min="1"
                            />
                        </div>
                    )}
                    
                </div>
                
                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave}>{initialBlock ? 'Save Block' : 'Add Block'}</button>
                </div>
            </div>
        </div>
    );
};

export default SettingsModal;
