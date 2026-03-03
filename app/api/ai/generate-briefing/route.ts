
import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { getCurrentWeather } from '@/lib/weather-service';
import { AppConfig } from '@/types/config';

// Reusing the config reading logic (simplified for this context)
// In a real scenario, we might import a shared utility
async function getContextData(req: Request) {
    // Expect the frontend to pass the relevant context data in the body
    // similar to the chat endpoint, to avoid complex server-side config reading here
    const body = await req.json();
    return body; // { contextData, aiConfig, plantConfig }
}

export async function POST(req: Request) {
    try {
        const { contextData, aiConfig, plantConfig } = await getContextData(req);

        // 1. Validate
        if (!process.env.GEMINI_API_KEY && !aiConfig?.apiKey) {
            return NextResponse.json({ message: "API Key missing" }, { status: 503 });
        }
        if (aiConfig?.isAiEnabled === false) {
            return NextResponse.json({ message: "AI Disabled" }, { status: 403 });
        }

        const activeApiKey = aiConfig?.apiKey || process.env.GEMINI_API_KEY;

        // 2. Build Context String
        let limitContext = "";
        let weatherContext = "";

        // Add weather if available in context or fetch here if needed
        try {
            const w = await getCurrentWeather();
            if (w) weatherContext = `Weather: ${w.temperature}C, ${w.isDay ? 'Day' : 'Night'}, ${w.weatherCode}`;
        } catch (e) { }

        // Dynamic Context Builder
        let telemetryContext = "";
        if (contextData && typeof contextData === 'object') {
            Object.entries(contextData).forEach(([key, val]: [string, any]) => {
                if (key !== 'plantName' && typeof val === 'object' && val.value !== undefined) {
                    telemetryContext += `- ${key}: ${val.value} ${val.unit || ''}\n`;
                }
            });
        }

        const systemContext = `
        PLANT: ${plantConfig?.name || 'Microgrid'} (${plantConfig?.location || 'Unknown'})
        
        TELEMETRY:
        ${telemetryContext}
        ${weatherContext}
        `;

        // 3. Prompt
        // We need: Greeting, Carousel Slides (5), Short Insight
        const prompt = `
        You are AV-Bot, an expert renewable energy analyst.
        ${aiConfig?.systemPrompt || ""}
        
        Analyze this system status:
        ${systemContext}
        
        Generate a strict JSON response with this structure:
        {
          "greeting": "A warm, dynamic greeting based on the time/status (e.g., 'Good Morning, Energy Pioneer').",
          "carousel_slides": [
             { "title": "Headline 1 (max 5 words)", "content": "Detailed 2-sentence renewable energy fact or specific plant insight." },
             { "title": "Headline 2 (max 5 words)", "content": "Detailed 2-sentence renewable energy fact or specific plant insight." },
             { "title": "Headline 3 (max 5 words)", "content": "Detailed 2-sentence renewable energy fact or specific plant insight." },
             { "title": "Headline 4 (max 5 words)", "content": "Detailed 2-sentence renewable energy fact or specific plant insight." },
             { "title": "Headline 5 (max 5 words)", "content": "Detailed 2-sentence renewable energy fact or specific plant insight." }
          ],
          "short_insight": "A concise, single-line operational status subtitle (e.g., 'Solar output is optimal today.')."
        }
        
        Focus on: ${aiConfig?.promptSettings?.insightFocus || 'Efficiency and Sustainability'}.
        ENSURE content is educational, inspiring, and relevant to a robust off-grid system.
        `;

        // 4. Generate
        const genAI = new GoogleGenerativeAI(activeApiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

        const result = await model.generateContent(prompt);
        const text = result.response.text();

        // 5. Parse
        const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const jsonResponse = JSON.parse(cleanText);

        return NextResponse.json(jsonResponse);

    } catch (error: any) {
        console.error("Briefing Gen Error:", error);
        return NextResponse.json({
            greeting: "Welcome to SolarCtrl",
            carousel_slides: [
                { title: "Sustainable Power", content: "Harnessing the sun to power a greener future for everyone." },
                { title: "Smart Grid", content: "Advanced algorithms optimize energy flow 24/7." },
                { title: "Energy Independence", content: "Reliable off-grid capabilities ensure uptime in any condition." }
            ],
            short_insight: "System is operating normally."
        });
    }
}
