import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { dataPoints, apiKey, context } = body;
        // context can include plant type, etc to help AI inference

        // Use provided key or env
        const activeApiKey = apiKey || process.env.GEMINI_API_KEY;

        if (!activeApiKey) {
            return NextResponse.json({ success: false, message: "API Key missing" }, { status: 401 });
        }

        const genAI = new GoogleGenerativeAI(activeApiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

        const plantContext = context ? `Plant Type: ${context.type}, Location: ${context.location}` : "";

        const prompt = `
        You are an expert industrial automation engineer. 
        Your task is to analyze a list of raw telemetry tag names and standardize them for a unified dashboard.
        ${plantContext}

        For each tag:
        1. "label": Create a clean, human-readable English label (Title Case). Remove underscores, technical prefixes (e.g. 'modbus_', 'plc_').
        2. "unit": Infer the physical unit (kW, kWh, V, A, %, °C, Hz, etc.) based on the name. If unknown, use null.
        3. "category": Classify into 'Electrical', 'Environmental', 'Status', 'Generation', 'Consumption', 'Battery', or 'Other'.
        
        Input Tags:
        ${JSON.stringify(dataPoints.map((d: any) => d.name))}

        Return ONLY a JSON array of objects with this structure:
        [
            { "id": "original_tag_name", "label": "Friendly Label", "unit": "unit_symbol", "category": "Category" }
        ]
        `;

        const result = await model.generateContent(prompt);
        const text = result.response.text();
        // Clean markdown
        const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
        let suggestions = [];
        try {
            suggestions = JSON.parse(jsonStr);
        } catch (e) {
            console.error("JSON Parse Error", text);
            // Fallback: try to find array in text
            const match = text.match(/\[[\s\S]*\]/);
            if (match) {
                suggestions = JSON.parse(match[0]);
            } else {
                throw new Error("Failed to parse AI response");
            }
        }

        return NextResponse.json({ success: true, suggestions });

    } catch (error: any) {
        console.error("Batch AI Enhance error", error);
        return NextResponse.json({ success: false, message: error.message || "AI Enhancement Failed" }, { status: 500 });
    }
}
