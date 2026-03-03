import { NextResponse } from 'next/server';
import ReportingService from '@/lib/reporting-service';

export async function GET() {
    try {
        const reports = ReportingService.getReports();
        return NextResponse.json(reports);
    } catch (e) {
        return NextResponse.json({ error: 'Failed to fetch reports' }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        ReportingService.updateReports(body);
        return NextResponse.json({ success: true });
    } catch (e) {
        return NextResponse.json({ error: 'Failed to save reports' }, { status: 500 });
    }
}
