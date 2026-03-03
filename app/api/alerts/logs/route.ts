import { NextResponse } from 'next/server';
import AlertService from '@/lib/alert-service';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const limit = parseInt(searchParams.get('limit') || '100');

        // Ensure AlertService configuration is loaded (it normally is)
        const logs = await AlertService.getLogs(limit);

        return NextResponse.json(logs);
    } catch (error) {
        console.error("Failed to fetch alert logs:", error);
        return NextResponse.json({ error: "Failed to fetch logs" }, { status: 500 });
    }
}
