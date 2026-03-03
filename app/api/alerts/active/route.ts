
import { NextResponse } from 'next/server';
import AlertService from '@/lib/alert-service';

export async function GET() {
    try {
        const activeList = AlertService.getActiveAlarms();

        return NextResponse.json(activeList);
    } catch (e) {
        return NextResponse.json([], { status: 500 });
    }
}
