import { NextResponse } from 'next/server';
import AlertService from '@/lib/alert-service';
import { getServerRules, saveServerRules } from '@/lib/server-side-rules';

export async function GET() {
    try {
        const rules = await getServerRules();
        return NextResponse.json(rules);
    } catch (e) {
        return NextResponse.json([], { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const rules = await req.json();
        await saveServerRules(rules);
        await AlertService.reloadConfig();
        return NextResponse.json({ success: true });
    } catch (e) {
        return NextResponse.json({ error: "Failed to save rules" }, { status: 500 });
    }
}
