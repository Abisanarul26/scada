import { NextResponse } from 'next/server';
import ReportingService from '@/lib/reporting-service';

export async function POST(req: Request) {
    try {
        const body = await req.json();
        // Body is the full report object to test
        const success = await ReportingService.testReport(body);
        if (success) {
            return NextResponse.json({ success: true });
        } else {
            return NextResponse.json({ error: 'Report generation failed' }, { status: 500 });
        }
    } catch (e) {
        return NextResponse.json({ error: 'Test failed' }, { status: 500 });
    }
}
