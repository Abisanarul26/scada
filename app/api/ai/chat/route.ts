
import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { AppConfig } from '@/types/config';

export async function POST(req: Request) {
    let body: any;
    try {
        body = await req.json();
        const { messages, userPrompt, contextData, aiConfig } = body;

        // 1. Validate Config & Key
        // Try getting key from payload config, then env
        const apiKey = aiConfig?.apiKey || process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return NextResponse.json({
                message: "I can't access my brain right now. Please check the AI configuration/API Key."
            }, { status: 503 }); // 503 to indicate temp failure
        }

        if (aiConfig?.isAiEnabled === false) {
            return NextResponse.json({ message: "I am currently disabled by the administrator." });
        }

        // 2. Construct System Context
        // 2. Construct System Context
        const plantInfo = "Microgrid System";
        // Use new systemPrompt field
        const customInstructions = aiConfig?.systemPrompt || "";
        const personaSettings = aiConfig?.persona || { creativity: 0.7, verbosity: 5, tone: 'professional' };

        // Format Context Data for LLM (Dynamic)
        let telemetryContext = "CURRENT SYSTEM TELEMETRY:\n";
        if (contextData && typeof contextData === 'object') {
            // Dynamic iteration over all keys sent by the store
            Object.entries(contextData).forEach(([key, val]: [string, any]) => {
                if (key === 'timestamp') {
                    telemetryContext += `Timestamp: ${val}\n`;
                } else if (key !== 'plantName' && typeof val === 'object' && val.value !== undefined) {
                    telemetryContext += `- ${key}: ${val.value} ${val.unit || ''}`;
                    if (val.min !== undefined || val.max !== undefined) {
                        telemetryContext += ` (Range: ${val.min ?? '?'} - ${val.max ?? '?'})`;
                    }
                    if (val.description) {
                        telemetryContext += ` [Note: ${val.description}]`;
                    }
                    telemetryContext += `\n`;
                }
            });
        }

        const systemPrompt = `
        You are AV-Bot, an advanced AI operator for a renewable energy microgrid.
        
        SYSTEM CONTEXT:
        ${telemetryContext}

        USER PERSONA SETTINGS:
        - Verbosity: ${personaSettings.verbosity}/10
        - Tone: ${personaSettings.tone}
        
        CUSTOM INSTRUCTIONS:
        ${customInstructions}

        INSTRUCTIONS:
        - Provide helpful, concise answers based on the telemetry.
        - If the user asks about maintenance, degradation, or future predictions, interpret the current data and give a plausible (but safe) analysis.
        - Do not hallucinate values if they are missing; state "data unavailable".
        - Format using Markdown (bold key values).
        `;

        // 3. Call AI
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

        // Build history - exclude last message (current user prompt) and ensure first is 'user'
        let chatHistory = messages.slice(0, -1).map((m: any) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }]
        }));

        // Ensure first message is 'user' role (Google API requirement)
        if (chatHistory.length > 0 && chatHistory[0].role !== 'user') {
            // If first message is not from user, remove it or start fresh
            chatHistory = chatHistory.filter((msg: any, idx: number) => idx === 0 ? msg.role === 'user' : true);
        }

        const chat = model.startChat({
            history: chatHistory,
            generationConfig: {
                temperature: personaSettings.creativity || 0.7,
                maxOutputTokens: 4096,
            }
        });

        const result = await chat.sendMessage(`${systemPrompt}\n\nUser Question: ${userPrompt}`);
        const response = result.response.text();

        return NextResponse.json({ message: response });

    } catch (error: any) {
        console.error("=== Chat API Error ===");
        console.error("Error message:", error.message);
        console.error("Error stack:", error.stack);
        console.error("Request body was:", {
            hasMessages: !!body?.messages,
            messageCount: body?.messages?.length,
            hasUserPrompt: !!body?.userPrompt,
            hasContextData: !!body?.contextData,
            hasAiConfig: !!body?.aiConfig
        });
        return NextResponse.json({
            message: "I'm having trouble connecting to the neural network.",
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }, { status: 500 });
    }

}

