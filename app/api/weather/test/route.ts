
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
    try {
        const { provider, apiKey, location } = await req.json();

        if (!provider || !apiKey || !location) {
            return NextResponse.json({ success: false, message: 'Missing provider, API key, or location' }, { status: 400 });
        }

        let url = '';
        if (provider === 'openweather') {
            url = `https://api.openweathermap.org/data/2.5/weather?q=${location}&appid=${apiKey}&units=metric`;
        } else if (provider === 'weatherapi') {
            url = `http://api.weatherapi.com/v1/current.json?key=${apiKey}&q=${location}`;
        } else {
            // Mock success for other providers or unknown
            // Or actually try to implement if we know them.
            // For now, let's stick to real implementation for common ones or return a mock if it's a "simulated" environment request
            // But the user wants "actual values".
            if (provider === 'meteoblue') {
                // Meteoblue basic free API is tricky without specific setup. 
                // We might return a specific message.
                return NextResponse.json({ success: false, message: 'Meteoblue requires advanced setup not fully supported in this test, check logs.' });
            }
        }

        if (!url) {
            return NextResponse.json({ success: false, message: 'Unsupported provider' }, { status: 400 });
        }

        const res = await fetch(url);
        if (!res.ok) {
            const errorText = await res.text();
            return NextResponse.json({ success: false, message: `API Error: ${res.status} - ${errorText}` }, { status: res.status });
        }

        const data = await res.json();

        // Normalize data for preview (optional, but good for "Real-time weather data" goal)
        // But user asked to "show incoming message", so raw data is good.

        return NextResponse.json({ success: true, data: data, message: 'Connection successful!' });

    } catch (error) {
        console.error("Weather Test Error:", error);
        return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
    }
}
