import { NextRequest, NextResponse } from 'next/server';
import AlertService from '@/lib/alert-service';

export async function POST(req: NextRequest) {
    try {
        const { ruleId } = await req.json();
        if (!ruleId) {
            return NextResponse.json({ error: 'Rule ID is required' }, { status: 400 });
        }

        AlertService.forceTestRule(ruleId);
        return NextResponse.json({ success: true, message: 'Test alert triggered' });
    } catch (e) {
        console.error("Test rule failed", e);
        return NextResponse.json({ error: 'Failed to test rule' }, { status: 500 });
    }
}
