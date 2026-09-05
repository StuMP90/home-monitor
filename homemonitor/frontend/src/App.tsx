import { useState, useEffect, useRef, useMemo } from 'react';
import { Responsive, useContainerWidth } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import './App.css';
import { Settings, Maximize2, Minimize2, Plus, X } from 'lucide-react';
import { main } from '../wailsjs/go/models';
import { GetConfig, SaveConfig } from '../wailsjs/go/main/App';
import BlockRenderer from './components/BlockRenderer';
import SettingsModal from './components/SettingsModal';
import GlobalSettingsModal from './components/GlobalSettingsModal';

function App() {
    const [editMode, setEditMode] = useState(false);
    const [layouts, setLayouts] = useState<any>({ lg: [] });
    const [blocks, setBlocks] = useState<main.BlockConfig[]>([]);
    const [config, setConfig] = useState<main.Config | null>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showGlobalModal, setShowGlobalModal] = useState(false);
    const [editingBlock, setEditingBlock] = useState<main.BlockConfig | null>(null);
    const { width, containerRef, mounted } = useContainerWidth();

    useEffect(() => {
        // Fetch config from backend
        GetConfig().then((cfg: main.Config) => {
            setConfig(cfg);
            if (!cfg.blocks || cfg.blocks.length === 0) {
                // Default layout for testing
                const defaultBlocks = [
                    { id: 'ha_1', type: 'ha_entity', grid_x: 0, grid_y: 0, grid_w: 3, grid_h: 2, refresh_interval: 60, settings: { name: 'Living Room Light' } },
                    { id: 'weather_1', type: 'weather', grid_x: 3, grid_y: 0, grid_w: 3, grid_h: 2, refresh_interval: 1800, settings: {} },
                    { id: 'sys_1', type: 'system_stats', grid_x: 6, grid_y: 0, grid_w: 4, grid_h: 2, refresh_interval: 5, settings: {} }
                ];
                setBlocks(defaultBlocks as main.BlockConfig[]);
                const defaultLayout = defaultBlocks.map(b => ({ i: b.id, x: b.grid_x, y: b.grid_y, w: b.grid_w, h: b.grid_h }));
                setLayouts({ lg: defaultLayout });
            } else {
                setBlocks(cfg.blocks);
                const configLayout = cfg.blocks.map(b => ({ i: b.id, x: b.grid_x, y: b.grid_y, w: b.grid_w, h: b.grid_h }));
                setLayouts({ lg: configLayout });
            }
        });
    }, []);

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => {
                console.error(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
            });
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    };

    const toggleEditMode = () => {
        if (editMode && config) {
            // Save layout on exit edit mode
            // We use the lg layout as the canonical layout for saving
            const canonicalLayout = layouts.lg || [];
            const newBlocks = blocks.map(b => {
                const l = canonicalLayout.find((ly: any) => ly.i === b.id);
                if (l) {
                    b.grid_x = l.x;
                    b.grid_y = l.y;
                    b.grid_w = l.w;
                    b.grid_h = l.h;
                }
                return b;
            });
            const newConfig = { ...config, blocks: newBlocks };
            SaveConfig(newConfig as main.Config).catch(console.error);
        }
        setEditMode(!editMode);
    };

    const onLayoutChange = (currentLayout: any[], allLayouts: any) => {
        setLayouts(allLayouts);
    };

    const handleAddBlock = (newBlock: main.BlockConfig) => {
        const newBlocks = [...blocks, newBlock];
        setBlocks(newBlocks);
        
        // Add to lg layout
        const currentLg = layouts.lg || [];
        setLayouts({
            ...layouts,
            lg: [...currentLg, { i: newBlock.id, x: newBlock.grid_x, y: newBlock.grid_y, w: newBlock.grid_w, h: newBlock.grid_h }]
        });
    };

    const handleSaveBlock = (updatedBlock: main.BlockConfig) => {
        setBlocks(blocks.map(b => b.id === updatedBlock.id ? updatedBlock : b));
        setEditingBlock(null);
    };

    const handleSaveGlobalConfig = (newConfig: main.Config) => {
        // Blocks are managed separately in state, but let's ensure we don't lose them
        newConfig.blocks = blocks;
        setConfig(newConfig);
        SaveConfig(newConfig).catch(console.error);
        setShowGlobalModal(false);
        // Alert user that some settings might require restart
        alert("Settings saved. You may need to restart the application for some changes (like Window Size) to take effect.");
    };

    const handleRemoveBlock = (id: string) => {
        setBlocks(blocks.filter(b => b.id !== id));
        const newLayouts: any = {};
        for (const bp of Object.keys(layouts)) {
            newLayouts[bp] = layouts[bp].filter((l: any) => l.i !== id);
        }
        setLayouts(newLayouts);
    };

    const currentLayouts = useMemo(() => {
        const newLayouts: any = {};
        for (const bp of Object.keys(layouts)) {
            newLayouts[bp] = layouts[bp].map((l: any) => ({ ...l, static: !editMode }));
        }
        return newLayouts;
    }, [layouts, editMode]);

    return (
        <div className={`app-container ${editMode ? 'edit-mode' : ''}`}>
            {editMode && (
                <div className="toolbar">
                    <button className="toolbar-btn" onClick={() => setShowAddModal(true)}>
                        <Plus size={20} /> Add Block
                    </button>
                    <button className="toolbar-btn" onClick={() => setShowGlobalModal(true)}>
                        <Settings size={20} /> App Settings
                    </button>
                    <button className="toolbar-btn" onClick={toggleFullscreen}>
                        {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />} Fullscreen
                    </button>
                    <button className="toolbar-btn save-btn" onClick={toggleEditMode}>
                        Done
                    </button>
                </div>
            )}
            
            {!editMode && (
                <button className="hidden-edit-toggle" onClick={toggleEditMode}>
                    <Settings size={24} />
                </button>
            )}

            <div className="grid-container" ref={containerRef}>
                {mounted && (
                    <Responsive
                        className="layout"
                        layouts={currentLayouts}
                        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
                        cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
                        width={width}
                        rowHeight={100}
                        onLayoutChange={onLayoutChange as any}
                        // @ts-ignore
                        isDraggable={editMode}
                        // @ts-ignore
                        isResizable={editMode}
                        compactType="vertical"
                        containerPadding={[20, 20]}
                    >
                    {blocks.map(block => (
                        <div key={block.id} className="grid-item">
                            {editMode && (
                                <>
                                    <div className="block-controls" style={{ zIndex: 10 }}>
                                        <button 
                                            className="edit-block-btn" 
                                            onClick={() => setEditingBlock(block)}
                                            title="Edit Block"
                                        >
                                            <Settings size={16} />
                                        </button>
                                        <button 
                                            className="remove-block-btn" 
                                            onClick={() => handleRemoveBlock(block.id)}
                                            title="Remove Block"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                </>
                            )}
                            <BlockRenderer config={block} />
                        </div>
                    ))}
                </Responsive>
                )}
            </div>

            {(showAddModal || editingBlock) && (
                <SettingsModal 
                    onClose={() => {
                        setShowAddModal(false);
                        setEditingBlock(null);
                    }} 
                    onSaveBlock={(block) => {
                        if (editingBlock) {
                            handleSaveBlock(block);
                        } else {
                            handleAddBlock(block);
                        }
                        setShowAddModal(false);
                        setEditingBlock(null);
                    }}
                    initialBlock={editingBlock || undefined}
                />
            )}

            {showGlobalModal && config && (
                <GlobalSettingsModal
                    config={config}
                    onClose={() => setShowGlobalModal(false)}
                    onSave={handleSaveGlobalConfig}
                />
            )}
        </div>
    );
}

export default App;
