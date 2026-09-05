import React, { useState } from 'react';
import { main } from '../../wailsjs/go/models';
import { X } from 'lucide-react';
import './SettingsModal.css'; // Reuse modal styles

interface GlobalSettingsModalProps {
    config: main.Config;
    onClose: () => void;
    onSave: (newConfig: main.Config) => void;
}

const GlobalSettingsModal: React.FC<GlobalSettingsModalProps> = ({ config, onClose, onSave }) => {
    const [localConfig, setLocalConfig] = useState<main.Config>(new main.Config(config as any));

    // Handle nested updates
    const updateField = (field: keyof main.Config, value: any) => {
        setLocalConfig(prev => ({ ...prev, [field]: value } as main.Config));
    };

    const updateNestedField = (parent: keyof main.Config, field: string, value: any) => {
        setLocalConfig(prev => ({
            ...prev,
            [parent]: {
                ...(prev[parent] as any),
                [field]: value
            }
        } as main.Config));
    };

    const handleSave = () => {
        onSave(localConfig);
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content" style={{ width: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
                <div className="modal-header">
                    <h2>Global Settings</h2>
                    <button className="close-btn" onClick={onClose}><X size={24} /></button>
                </div>
                
                <div className="modal-body">
                    {/* General UI Settings */}
                    <h3 style={{ margin: '0 0 10px 0', borderBottom: '1px solid #333', paddingBottom: '5px' }}>Window Settings</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div className="form-group">
                            <label>Initial Window Width</label>
                            <input 
                                type="number" 
                                className="form-control"
                                value={localConfig.window_width || 1024} 
                                onChange={e => updateField('window_width', parseInt(e.target.value) || 1024)}
                            />
                        </div>
                        <div className="form-group">
                            <label>Initial Window Height</label>
                            <input 
                                type="number" 
                                className="form-control"
                                value={localConfig.window_height || 768} 
                                onChange={e => updateField('window_height', parseInt(e.target.value) || 768)}
                            />
                        </div>
                    </div>

                    {/* Home Assistant */}
                    <h3 style={{ margin: '20px 0 10px 0', borderBottom: '1px solid #333', paddingBottom: '5px' }}>Home Assistant</h3>
                    <div className="form-group">
                        <label>Server URL (e.g. http://homeassistant.local:8123)</label>
                        <input 
                            type="text" 
                            className="form-control"
                            value={localConfig.ha_server || ''} 
                            onChange={e => updateField('ha_server', e.target.value)}
                        />
                    </div>
                    <div className="form-group">
                        <label>Long-Lived Access Token</label>
                        <input 
                            type="password" 
                            className="form-control"
                            value={localConfig.ha_token || ''} 
                            onChange={e => updateField('ha_token', e.target.value)}
                        />
                    </div>

                    {/* APIs and URLs */}
                    <h3 style={{ margin: '20px 0 10px 0', borderBottom: '1px solid #333', paddingBottom: '5px' }}>Data Sources</h3>
                    <div className="form-group">
                        <label>Calendar iCal URL</label>
                        <input 
                            type="text" 
                            className="form-control"
                            value={localConfig.calendar_ical_url || ''} 
                            onChange={e => updateField('calendar_ical_url', e.target.value)}
                        />
                    </div>
                    <div className="form-group">
                        <label>F1 API URL</label>
                        <input 
                            type="text" 
                            className="form-control"
                            value={localConfig.f1_api_url || ''} 
                            onChange={e => updateField('f1_api_url', e.target.value)}
                        />
                    </div>

                    <div className="form-group">
                        <label>Dudley Bin UPRN</label>
                        <input 
                            type="text" 
                            className="form-control"
                            value={localConfig.dudley_bin?.uprn || ''} 
                            onChange={e => updateNestedField('dudley_bin', 'uprn', e.target.value)}
                        />
                    </div>

                    {/* EcoFlow */}
                    <h3 style={{ margin: '20px 0 10px 0', borderBottom: '1px solid #333', paddingBottom: '5px' }}>EcoFlow</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div className="form-group">
                            <label>Access Key</label>
                            <input 
                                type="text" 
                                className="form-control"
                                value={localConfig.ecoflow?.accesskey || ''} 
                                onChange={e => updateNestedField('ecoflow', 'accesskey', e.target.value)}
                            />
                        </div>
                        <div className="form-group">
                            <label>Secret Key</label>
                            <input 
                                type="password" 
                                className="form-control"
                                value={localConfig.ecoflow?.secretkey || ''} 
                                onChange={e => updateNestedField('ecoflow', 'secretkey', e.target.value)}
                            />
                        </div>
                        <div className="form-group">
                            <label>Device Serial</label>
                            <input 
                                type="text" 
                                className="form-control"
                                value={localConfig.ecoflow?.serial || ''} 
                                onChange={e => updateNestedField('ecoflow', 'serial', e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Hildebrand */}
                    <h3 style={{ margin: '20px 0 10px 0', borderBottom: '1px solid #333', paddingBottom: '5px' }}>Hildebrand Energy</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div className="form-group">
                            <label>Username</label>
                            <input 
                                type="text" 
                                className="form-control"
                                value={localConfig.hildebrand?.user || ''} 
                                onChange={e => updateNestedField('hildebrand', 'user', e.target.value)}
                            />
                        </div>
                        <div className="form-group">
                            <label>Password</label>
                            <input 
                                type="password" 
                                className="form-control"
                                value={localConfig.hildebrand?.pass || ''} 
                                onChange={e => updateNestedField('hildebrand', 'pass', e.target.value)}
                            />
                        </div>
                        <div className="form-group">
                            <label>App ID</label>
                            <input 
                                type="text" 
                                className="form-control"
                                value={localConfig.hildebrand?.applicationId || ''} 
                                onChange={e => updateNestedField('hildebrand', 'applicationId', e.target.value)}
                            />
                        </div>
                    </div>
                </div>
                
                <div className="modal-footer" style={{ borderTop: '1px solid var(--panel-border)', background: 'var(--bg)', position: 'sticky', bottom: 0 }}>
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave}>Save Settings</button>
                </div>
            </div>
        </div>
    );
};

export default GlobalSettingsModal;
