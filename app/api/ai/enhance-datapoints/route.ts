import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { dataPoints, apiKey } = body;

        // Use provided key or env
        const activeApiKey = apiKey || process.env.GEMINI_API_KEY;

        if (!activeApiKey) {
            return NextResponse.json({ success: false, message: "API Key missing" }, { status: 401 });
        }

        const genAI = new GoogleGenerativeAI(activeApiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

        const prompt = `
        Analyze the following industrial data point names and suggest a cleaner "User Friendly Label" and a "Unit" for each.
        Return JSON array of objects with keys: "id" (original name), "label", "unit".

        Data Points:
        ${dataPoints.map((d: any) => d.name).join(', ')}

        Output JSON:
        `;

        const result = await model.generateContent(prompt);
        const text = result.response.text();
        const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const suggestions = JSON.parse(jsonStr);

        return NextResponse.json({ success: true, suggestions });

    } catch (error: any) {
        console.error("AI Enhance error", error);
        return NextResponse.json({ success: false, message: error.message || "AI Enhancement Failed" }, { status: 500 });
    }
}
