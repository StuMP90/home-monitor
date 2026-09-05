import React, { useEffect, useState } from 'react';
import { main } from '../../../wailsjs/go/models';
import { GetWeather } from '../../../wailsjs/go/main/WeatherService';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Droplets, Moon, Sun, Wind } from 'lucide-react';

interface WeatherBlockProps {
    config: main.BlockConfig;
}

const getWeatherIcon = (symbol: string, size: number) => {
    if (!symbol) return <Cloud size={size} className="weather-icon text-muted" />;
    
    // Basic mapping from met.no symbol_code
    if (symbol.includes('clearsky')) return symbol.includes('night') ? <Moon size={size} className="weather-icon text-info" /> : <Sun size={size} className="weather-icon text-warning" />;
    if (symbol.includes('fair')) return symbol.includes('night') ? <CloudMoon size={size} className="weather-icon text-info" /> : <CloudSun size={size} className="weather-icon text-warning" />;
    if (symbol.includes('partlycloudy')) return symbol.includes('night') ? <CloudMoon size={size} className="weather-icon text-info" /> : <CloudSun size={size} className="weather-icon text-warning" />;
    if (symbol.includes('cloudy')) return <Cloud size={size} className="weather-icon text-muted" />;
    if (symbol.includes('rainshowers')) return <CloudDrizzle size={size} className="weather-icon text-info" />;
    if (symbol.includes('rain')) return <CloudRain size={size} className="weather-icon text-primary" />;
    if (symbol.includes('sleet')) return <CloudRain size={size} className="weather-icon text-info" />;
    if (symbol.includes('snow')) return <CloudSnow size={size} className="weather-icon text-light" />;
    if (symbol.includes('thunder')) return <CloudLightning size={size} className="weather-icon text-danger" />;
    if (symbol.includes('fog')) return <CloudFog size={size} className="weather-icon text-muted" />;
    
    return <Cloud size={size} className="weather-icon text-muted" />;
};

const WeatherBlock: React.FC<WeatherBlockProps> = ({ config }) => {
    const [weatherData, setWeatherData] = useState<main.WeatherData | null>(null);

    useEffect(() => {
        const lat = parseFloat((config.settings?.lat as string) || "51.5072");
        const lon = parseFloat((config.settings?.lon as string) || "0.1276");

        const fetchWeather = async () => {
            try {
                const data = await GetWeather(lat, lon);
                setWeatherData(data as main.WeatherData);
            } catch (err) {
                console.error("Failed to fetch weather data:", err);
            }
        };

        fetchWeather();
        // Default refresh 15 minutes if not set, met.no limits polling to reasonable intervals
        const interval = setInterval(fetchWeather, (config.refresh_interval || 900) * 1000);
        return () => clearInterval(interval);
    }, [config.refresh_interval, config.settings]);

    if (!weatherData || !weatherData.properties || weatherData.properties.timeseries.length === 0) {
        return <div className="grid-item-content weather-block loading">Loading weather...</div>;
    }

    const current = weatherData.properties.timeseries[0].data.instant.details;
    const summary = weatherData.properties.timeseries[0].data.next_1_hours?.summary;

    const temp = current.air_temperature;
    const windSpeed = current.wind_speed;
    const symbolCode = summary?.symbol_code || '';

    // Convert symbol_code string to a readable title (e.g. heavyrainshowers_day -> Heavy Rain Showers)
    const symbolLabel = symbolCode.split('_')[0]
        .replace(/heavy/g, 'heavy ')
        .replace(/light/g, 'light ')
        .replace(/rain/g, 'rain ')
        .replace(/snow/g, 'snow ')
        .replace(/sleet/g, 'sleet ')
        .replace(/showers/g, 'showers ')
        .replace(/thunder/g, 'thunder ')
        .replace(/and/g, ' and ')
        .replace(/partly/g, 'partly ')
        .replace(/clear/g, 'clear ')
        .replace(/sky/g, 'sky ')
        .replace(/\s+/g, ' ') // remove any double spaces
        .trim()
        .split(' ')
        .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');

    return (
        <div className="grid-item-content weather-block">
            <h3>{config.settings?.location_name || 'Weather'}</h3>
            <div className="weather-content">
                <div className="weather-main">
                    {getWeatherIcon(symbolCode, 48)}
                    <div className="weather-temp">
                        <span className="temp-value">{temp !== undefined ? `${temp.toFixed(1)}°C` : '--'}</span>
                        <span className="temp-desc">{symbolLabel}</span>
                    </div>
                </div>
                <div className="weather-details">
                    <div className="detail-item">
                        <Wind size={16} /> <span>{windSpeed !== undefined ? `${windSpeed.toFixed(1)} m/s` : '--'}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default WeatherBlock;
