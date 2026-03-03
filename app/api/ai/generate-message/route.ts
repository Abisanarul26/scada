
import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { getCurrentWeather, WeatherData } from '@/lib/weather-service';
import fs from 'fs/promises';
import path from 'path';
import { AIConfig, DEFAULT_AI_CONFIG } from '@/types/ai';

// Config file path
const CONFIG_FILE = path.join(process.cwd(), 'ai-config.json');

async function readConfig(): Promise<AIConfig> {
    try {
        const data = await fs.readFile(CONFIG_FILE, 'utf-8');
        return { ...DEFAULT_AI_CONFIG, ...JSON.parse(data) };
    } catch (error) {
        return DEFAULT_AI_CONFIG;
    }
}

// --- Helper Functions & Constants ---
const MAX_RETRIES = 2;
const INITIAL_BACKOFF_MS = 2000;

async function wait(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function generateWithRetry(model: any, prompt: string, config: any) {
    let attempt = 0;
    let lastError: any;

    while (attempt <= MAX_RETRIES) {
        try {
            const result = await model.generateContent({
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: Math.min(config.persona?.creativity || 0.7, 0.9),
                    maxOutputTokens: 32768,
                }
            });
            return result;
        } catch (error: any) {
            lastError = error;
            // Check for 429 or Quota Exceeded errors
            const isRateLimit = error.message?.includes('429') || error.status === 429 || error.message?.includes('Quota exceeded');

            if (isRateLimit && attempt < MAX_RETRIES) {
                const delay = INITIAL_BACKOFF_MS * Math.pow(2, attempt);
                // console.warn(`AI Rate limit hit. Retrying in ${delay}ms... (Attempt ${attempt + 1}/${MAX_RETRIES})`); // Reduce noise
                await wait(delay);
                attempt++;
                continue;
            }
            throw error;
        }
    }
    throw lastError;
}

export async function POST(req: Request) {
    try {
        const config = await readConfig();

        // Use configured key, fallback to env var
        const activeApiKey = config.apiKey || process.env.GEMINI_API_KEY;

        if (!activeApiKey) {
            return NextResponse.json({
                message: "Configuration Error: API Key is missing.",
                error: "No API key found in config or environment variables",
                isConfigured: false
            }, { status: 503 });
        }

        // 1. Fetch Weather (if active)
        let weather: WeatherData | null = null;
        if (config.includeWeather) {
            try { weather = await getCurrentWeather(); } catch (e) { console.warn("Weather fetch failed", e); }
        }

        // 2. Fetch Data Values
        const contextData: Record<string, string> = {};
        if (config.dataPoints) {
            config.dataPoints.forEach(dp => {
                if (dp.includeInContext) {
                    const mockVal = (Math.random() * 100).toFixed(dp.precision || 2);
                    const label = dp.customLabel || dp.sourceId;
                    contextData[label] = `${mockVal} ${dp.unit || ''}`;
                }
            });
        }

        const timestamp = new Date().toLocaleString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
            hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short'
        });

        // 4. Construct Prompt Context
        let contextDataString = `CONFIDENTIAL OPERATIONAL DATA:
        System Time: ${timestamp}
        Plant Name: ${config.plantName || "Microgrid System"}
        
        Telemetry:
        ${Object.entries(contextData).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
        `;

        if (weather) {
            contextDataString += `\nExternal Environment:\n- Weather: ${weather.temperature}°C, ${weather.isDay ? 'Day' : 'Night'}, Code: ${weather.weatherCode}.`;
        }

        // 5. Construct System Instructions & Persona
        const systemInstructions = `
        You are "AV-Bot", the dedicated AI operator for ${config.plantName || "the system"}.
        Your goal is to ensure system reliability and efficiency.
        
        Persona Settings:
        - Creativity: ${config.persona?.creativity || 0.7} (0=Robot, 1=Poet)
        - Verbosity: ${config.persona?.verbosity || 5}/10
        - Tone: ${config.persona?.tone || 'professional'}
        
        Custom Constraints:
        ${config.systemPrompt || "Provide clear, actionable insights."}

        INSTRUCTIONS:
        Analyze the provided data and generate a response in STRICT JSON format with two distinct fields:
        1. "short_response": A concise operational summary (1 sentence).
        2. "detailed_insight": A markdown formatted analysis.
        
        RETURN JSON ONLY.
        `;

        // 6. Generate Logic
        const genAI = new GoogleGenerativeAI(activeApiKey);
        // Switch to stable model with JSON enforcement capabilities
        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-flash",
            generationConfig: {
                responseMimeType: "application/json"
            }
        });

        const prompt = `
        ${systemInstructions}

        DATA SNAPSHOT:
        ${contextDataString}
        `;

        // Retry logic wrapper
        const result = await generateWithRetry(model, prompt, config);
        const text = result.response.text();

        // 7. Parse Response
        let responseData: any = {};
        try {
            const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
            responseData = JSON.parse(cleanText);
        } catch (e) {
            responseData = {
                short_response: "Parsed Error",
                detailed_insight: text
            };
        }

        return NextResponse.json({
            ...responseData,
            debug_prompt: prompt
        });

    } catch (error: any) {
        console.error("AI Generation Failed:", error);
        console.error("Error details:", {
            message: error.message,
            status: error.status,
            code: error.code,
            stack: error.stack
        });

        // Handle Rate Limits gracefully
        if (error.message?.includes('429') || error.status === 429 || error.message?.includes('Quota exceeded')) {
            return NextResponse.json({
                short_response: "System Busy",
                detailed_insight: "The AI assistant is experiencing heavy traffic (Rate Limit Exceeded). Please try again in 30 seconds.",
                debug_prompt: "Debug prompt unavailable due to rate limit error.",
                error: error.message
            }, { status: 200 }); // Return 200 to show friendly message
        }

        // Return detailed error for debugging
        return NextResponse.json({
            message: `Error: ${error.message}`,
            error_details: {
                message: error.message,
                status: error.status,
                code: error.code
            }
        }, { status: 500 });
    }
}
