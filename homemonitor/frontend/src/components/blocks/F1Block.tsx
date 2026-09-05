import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { GetNextEvents } from '../../../wailsjs/go/main/SportsDBService';
import { Flag, CalendarDays, Clock } from 'lucide-react';

interface F1BlockProps {
    config: main.BlockConfig;
}

const F1Block: React.FC<F1BlockProps> = ({ config }) => {
    const [events, setEvents] = useState<main.SportsEvent[]>([]);

    useEffect(() => {
        const fetchEvents = async () => {
            try {
                const data = await GetNextEvents();
                setEvents(data || []);
            } catch (err) {
                console.error("Failed to fetch F1 events:", err);
            }
        };

        fetchEvents();
        // F1 events don't change often, poll every hour
        const interval = setInterval(fetchEvents, (config.refresh_interval || 3600) * 1000);
        return () => clearInterval(interval);
    }, [config.refresh_interval]);

    if (events.length === 0) {
        return (
            <div className="grid-item-content f1-block loading">
                <Flag size={24} className="text-muted mb-2" />
                <span>No upcoming races</span>
            </div>
        );
    }

    const nextEvent = events[0];
    
    // Parse the date to a readable format. SportsDB returns UTC time, so we append 'Z' 
    // to ensure JS converts it to the user's local timezone.
    const timeStr = nextEvent.strTime || "00:00:00";
    const isoString = `${nextEvent.dateEvent}T${timeStr}${timeStr.includes('Z') || timeStr.includes('+') ? '' : 'Z'}`;
    const dateObj = new Date(isoString);
    const isToday = new Date().toDateString() === dateObj.toDateString();

    return (
        <div className="grid-item-content f1-block">
            <h3><Flag size={18} className="text-danger inline-icon" /> F1 Schedule</h3>
            <div className="f1-content">
                {nextEvent.strBanner && (
                    <div className="f1-banner-container">
                        <img src={nextEvent.strBanner} alt={nextEvent.strEvent} className="f1-banner-img" />
                    </div>
                )}
                <div className="next-race-title">
                    {nextEvent.strEvent}
                </div>
                <div className="next-race-details">
                    <div className={`detail-item ${isToday ? 'text-warning' : ''}`}>
                        <CalendarDays size={16} />
                        <span>{dateObj.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
                    </div>
                    <div className={`detail-item ${isToday ? 'text-warning' : ''}`}>
                        <Clock size={16} />
                        <span>{dateObj.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                </div>
                
                {events.length > 1 && (
                    <div className="future-races">
                        <div className="future-race">
                            <span className="future-race-name">{events[1].strEvent.split(' - ')[0]}</span>
                            <span className="future-race-date">{new Date(events[1].dateEvent).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default F1Block;
