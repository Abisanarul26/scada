import { NextRequest, NextResponse } from 'next/server';
import { handleExternalData } from '@/lib/opcua-server';

export const dynamic = 'force-dynamic'; // Ensure this route is not cached

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        // Default ID for generic endpoint
        const id = "default";

        await handleExternalData(id, body);

        return NextResponse.json({ success: true, message: "Data received and broadcasted." });
    } catch (error) {
        console.error("Error processing external data:", error);
        return NextResponse.json({ success: false, message: "Invalid data format." }, { status: 400 });
    }
}
