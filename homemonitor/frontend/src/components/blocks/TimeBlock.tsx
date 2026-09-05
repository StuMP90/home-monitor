import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import './TimeBlock.css';

interface TimeBlockProps {
    config: main.BlockConfig;
}

const TimeBlock: React.FC<TimeBlockProps> = ({ config }) => {
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        let timeoutId: ReturnType<typeof setTimeout>;
        let intervalId: ReturnType<typeof setInterval>;

        const syncClock = () => {
            const now = new Date();
            const msUntilNextSecond = 1000 - now.getMilliseconds();
            
            timeoutId = setTimeout(() => {
                setCurrentTime(new Date());
                intervalId = setInterval(() => {
                    setCurrentTime(new Date());
                }, 1000);
            }, msUntilNextSecond);
        };

        syncClock();

        return () => {
            clearTimeout(timeoutId);
            clearInterval(intervalId);
        };
    }, []);

    const locationName = config.settings?.location_name || 'Local Time';
    const timezone = config.settings?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
    const format = config.settings?.format || '24';
    const is12Hour = format === '12';

    // Format the time string
    const timeOptions: Intl.DateTimeFormatOptions = { 
        timeZone: timezone, 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: is12Hour 
    };
    
    // Format the date string
    const dateOptions: Intl.DateTimeFormatOptions = {
        timeZone: timezone,
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    };

    // Format the short timezone string (e.g. BST, EST)
    const tzOptions: Intl.DateTimeFormatOptions = {
        timeZone: timezone,
        timeZoneName: 'short'
    };

    let formattedTime = 'Loading...';
    let formattedDate = '';
    let shortTz = '';
    let isDST = false;

    try {
        formattedTime = new Intl.DateTimeFormat('en-US', timeOptions).format(currentTime);
        // Clean up AM/PM if 12-hour format so we can style it differently if we want, but default format is fine.
        
        formattedDate = new Intl.DateTimeFormat('en-GB', dateOptions).format(currentTime);
        
        // Extract just the short timezone name by formatting with just the timeZoneName
        const tzParts = new Intl.DateTimeFormat('en-US', tzOptions).formatToParts(currentTime);
        const tzNamePart = tzParts.find(part => part.type === 'timeZoneName');
        shortTz = tzNamePart ? tzNamePart.value : '';

        // Robust DST Check: compare current offset to standard offset.
        // Get the numerical offset (in minutes) for a given date in this timezone.
        const getOffset = (d: Date) => {
            const parts = new Intl.DateTimeFormat('en-US', {
                timeZone: timezone,
                timeZoneName: 'shortOffset'
            }).formatToParts(d);
            
            const part = parts.find(p => p.type === 'timeZoneName');
            if (!part || part.value === 'GMT') return 0;
            
            const match = part.value.match(/GMT([+-])(\d+)(?::(\d+))?/);
            if (!match) return 0;
            
            const sign = match[1] === '-' ? -1 : 1;
            const hours = parseInt(match[2], 10);
            const minutes = match[3] ? parseInt(match[3], 10) : 0;
            
            return sign * (hours * 60 + minutes);
        };

        const currentYear = currentTime.getFullYear();
        const jan1 = new Date(Date.UTC(currentYear, 0, 1));
        const jul1 = new Date(Date.UTC(currentYear, 6, 1));
        
        const currentOffset = getOffset(currentTime);
        const standardOffset = Math.min(getOffset(jan1), getOffset(jul1));
        
        isDST = currentOffset > standardOffset;

    } catch (e) {
        formattedTime = "Invalid Timezone";
    }

    return (
        <div className="grid-item-content time-block">
            <h3 className="time-location">{locationName}</h3>
            
            <div className="time-display-container">
                <div className="time-display">
                    {formattedTime}
                </div>
                <div className="time-meta-row">
                    <span className="time-tz-badge" title={isDST ? 'Daylight Saving Time' : 'Standard Time'}>
                        {shortTz}
                    </span>
                    {isDST && <span className="time-dst-indicator">DST Active</span>}
                </div>
            </div>
            
            <div className="time-date">
                {formattedDate}
            </div>
        </div>
    );
};

export default TimeBlock;
