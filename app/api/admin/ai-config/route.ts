
import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { AIConfig, DEFAULT_AI_CONFIG } from '@/types/ai';

const CONFIG_FILE = path.join(process.cwd(), 'ai-config.json');

// Get config with defaults
async function readConfig(): Promise<AIConfig> {
    try {
        const data = await fs.readFile(CONFIG_FILE, 'utf-8');
        return { ...DEFAULT_AI_CONFIG, ...JSON.parse(data) };
    } catch (error) {
        return DEFAULT_AI_CONFIG;
    }
}

export async function GET() {
    const config = await readConfig();
    return NextResponse.json(config);
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const existing = await readConfig();

        const newConfig: AIConfig = {
            plantName: body.plantName !== undefined ? body.plantName : existing.plantName,
            apiKey: body.apiKey !== undefined ? body.apiKey : existing.apiKey,
            systemPrompt: body.systemPrompt !== undefined ? body.systemPrompt : existing.systemPrompt,

            // New Data Config
            dataPoints: body.dataPoints || existing.dataPoints,
            virtualDataPoints: body.virtualDataPoints || existing.virtualDataPoints,

            includeWeather: body.includeWeather !== undefined ? body.includeWeather : existing.includeWeather,
            predictTomorrow: body.predictTomorrow !== undefined ? body.predictTomorrow : existing.predictTomorrow,
            predictGeneration: body.predictGeneration !== undefined ? body.predictGeneration : existing.predictGeneration,

            // UI/UX
            showOnLogin: body.showOnLogin !== undefined ? body.showOnLogin : existing.showOnLogin,
            showOnDashboard: body.showOnDashboard !== undefined ? body.showOnDashboard : existing.showOnDashboard,
            insightTimeRange: body.insightTimeRange || existing.insightTimeRange,

            // Persona
            persona: body.persona || existing.persona,

            isAiEnabled: body.isAiEnabled !== undefined ? body.isAiEnabled : existing.isAiEnabled,
        };

        await fs.writeFile(CONFIG_FILE, JSON.stringify(newConfig, null, 2));
        return NextResponse.json({ success: true, config: newConfig });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to save config' }, { status: 500 });
    }
}
