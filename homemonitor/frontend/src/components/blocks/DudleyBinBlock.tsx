import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { GetBinCollections } from '../../../wailsjs/go/main/DudleyBinService';
import { Trash2 } from 'lucide-react';

interface DudleyBinBlockProps {
    config: main.BlockConfig;
}

const getBinColor = (type: string) => {
    const lower = type.toLowerCase();
    if (lower.includes('refuse')) return '#333333';
    if (lower.includes('recycling')) return '#00aa00';
    if (lower.includes('garden')) return '#663300';
    return '#888888';
};

const DudleyBinBlock: React.FC<DudleyBinBlockProps> = ({ config }) => {
    const [collections, setCollections] = useState<main.DudleyBinCollection[]>([]);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const fetchCollections = async () => {
            try {
                const data = await GetBinCollections();
                setCollections(data || []);
                setFailed(false);
            } catch (err) {
                console.error("Failed to fetch bin collections:", err);
                // Keep the last known schedule, minus any dates that have passed
                const today = new Date().setHours(0, 0, 0, 0);
                setCollections(prev => prev.filter(c => new Date(c.date).getTime() >= today));
                setFailed(true);
            }
        };

        fetchCollections();
        // Polling once every 12 hours is enough
        const interval = setInterval(fetchCollections, (config.refresh_interval || 43200) * 1000);
        return () => clearInterval(interval);
    }, [config.refresh_interval]);

    if (collections.length === 0) {
        return (
            <div className="grid-item-content bin-block loading">
                <Trash2 size={24} className="text-muted mb-2" />
                <span>{failed ? 'Bin schedule unavailable' : 'Loading bin schedule...'}</span>
            </div>
        );
    }

    const nextCollection = collections[0];
    const dateObj = new Date(nextCollection.date);
    const isTomorrow = new Date(new Date().setDate(new Date().getDate() + 1)).toDateString() === dateObj.toDateString();
    const isToday = new Date().toDateString() === dateObj.toDateString();

    let dateText = dateObj.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
    if (isToday) dateText = 'Today';
    else if (isTomorrow) dateText = 'Tomorrow';

    return (
        <div className="grid-item-content bin-block">
            <h3><Trash2 size={18} className="text-muted inline-icon" /> Bin Collection</h3>
            <div className="bin-content">
                <div className={`next-collection-date ${isToday || isTomorrow ? 'text-warning' : ''}`}>
                    {dateText}
                </div>
                <div className="bins-to-put-out">
                    {collections.filter(c => new Date(c.date).toDateString() === dateObj.toDateString()).map((bin, index) => (
                        <div key={index} className="bin-item" style={{ borderLeftColor: getBinColor(bin.type) }}>
                            <div className="bin-icon" style={{ color: getBinColor(bin.type) }}>
                                <Trash2 size={24} />
                            </div>
                            <span className="bin-type">{bin.type}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default DudleyBinBlock;
