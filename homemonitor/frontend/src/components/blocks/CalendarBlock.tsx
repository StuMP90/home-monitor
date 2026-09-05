import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { GetEvents } from '../../../wailsjs/go/main/CalendarService';
import { Calendar as CalendarIcon, Clock } from 'lucide-react';

interface CalendarBlockProps {
    config: main.BlockConfig;
}

const CalendarBlock: React.FC<CalendarBlockProps> = ({ config }) => {
    const [events, setEvents] = useState<main.CalEvent[]>([]);

    useEffect(() => {
        const fetchEvents = async () => {
            try {
                const data = await GetEvents();
                setEvents(data || []);
            } catch (err) {
                console.error("Failed to fetch calendar events:", err);
            }
        };

        fetchEvents();
        const interval = setInterval(fetchEvents, (config.refresh_interval || 3600) * 1000);
        return () => clearInterval(interval);
    }, [config.refresh_interval]);

    const formatEventTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const formatEventDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    };

    return (
        <div className="grid-item-content calendar-block">
            <h3><CalendarIcon size={18} className="text-primary inline-icon" /> Upcoming Events</h3>
            <div className="calendar-content">
                {events.length === 0 ? (
                    <div className="empty-state">No upcoming events</div>
                ) : (
                    <div className="events-list">
                        {events.slice(0, 7).map((event, index) => {
                            const startDate = new Date(event.start);
                            const isToday = startDate.toDateString() === new Date().toDateString();
                            
                            return (
                                <div key={index} className="calendar-event">
                                    <div className="event-time">
                                        <div className={`event-date ${isToday ? 'text-warning' : 'text-muted'}`}>
                                            {isToday ? 'Today' : formatEventDate(event.start)}
                                        </div>
                                        <div className="event-hours">
                                            {formatEventTime(event.start)}
                                        </div>
                                    </div>
                                    <div className="event-details">
                                        <div className="event-summary">{event.summary}</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CalendarBlock;
