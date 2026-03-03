
import { PLANT_LOCATION } from "@/config/constants"; // Assuming this might have location string, or we default

// Default to Colombo, Sri Lanka if not specified (Matches PLANT_NAME context)
// 6.9271° N, 79.8612° E
const DEFAULT_LAT = 6.9271;
const DEFAULT_LON = 79.8612;

export interface WeatherData {
    temperature: number;
    weatherCode: number;
    isDay: boolean;
    windSpeed: number;
    time: string;
}

export async function getCurrentWeather(): Promise<WeatherData | null> {
    try {
        // Open-Meteo API (Free, no key required)
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${DEFAULT_LAT}&longitude=${DEFAULT_LON}&current=temperature_2m,is_day,weather_code,wind_speed_10m&timezone=auto`;

        const response = await fetch(url, { next: { revalidate: 300 } }); // Cache for 5 mins
        if (!response.ok) {
            throw new Error(`Weather API failed: ${response.statusText}`);
        }

        const data = await response.json();
        const current = data.current;

        return {
            temperature: current.temperature_2m,
            weatherCode: current.weather_code,
            isDay: !!current.is_day,
            windSpeed: current.wind_speed_10m,
            time: current.time
        };
    } catch (error) {
        console.error("Failed to fetch weather:", error);
        return null;
    }
}
