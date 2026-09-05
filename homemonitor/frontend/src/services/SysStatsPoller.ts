import { GetStats } from '../../wailsjs/go/main/SystemStatsService';
import { main } from '../../wailsjs/go/models';

type Listener = (stats: main.SysStats) => void;
let listeners: Listener[] = [];
let interval: any = null;
let currentStats: main.SysStats | null = null;
let activeInterface: string = "";
let minIntervalMs: number = 2000;

const poll = async () => {
    try {
        const stats = await GetStats(activeInterface);
        currentStats = stats as main.SysStats;
        listeners.forEach(l => l(stats as main.SysStats));
    } catch (err) {
        console.error("Failed to fetch sys stats", err);
    }
};

export const subscribeSysStats = (listener: Listener, networkInterface: string = "", intervalMs: number = 2000) => {
    listeners.push(listener);
    
    // Update active interface if none was set or if a specific one is provided
    if (networkInterface && !activeInterface) {
        activeInterface = networkInterface;
    }
    
    // Use the fastest refresh interval requested
    if (intervalMs < minIntervalMs || listeners.length === 1) {
        minIntervalMs = intervalMs;
        if (interval) clearInterval(interval);
        interval = setInterval(poll, minIntervalMs);
    }

    if (listeners.length === 1) {
        poll(); // initial fetch
    } else if (currentStats) {
        listener(currentStats);
    }
    
    return () => {
        listeners = listeners.filter(l => l !== listener);
        if (listeners.length === 0 && interval) {
            clearInterval(interval);
            interval = null;
            currentStats = null;
            activeInterface = "";
            minIntervalMs = 2000;
        }
    };
};
