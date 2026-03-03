
import { NextResponse } from 'next/server';
import AlertService from '@/lib/alert-service';
import { getNotificationConfig, saveNotificationConfig } from '@/lib/server-side-rules';

export async function GET() {
    try {
        const config = await getNotificationConfig();
        // Mask password!
        const safeConfig = config ? {
            ...config,
            smtp: {
                ...config.smtp,
                pass: config.smtp.pass ? '********' : ''
            }
        } : null;
        return NextResponse.json(safeConfig || {});
    } catch (e) {
        return NextResponse.json({}, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const newConfig = await req.json();

        // Handle Password Masking: If password is '********', keep the old one
        const currentConfig = await getNotificationConfig();
        if (newConfig.smtp?.pass === '********' && currentConfig?.smtp?.pass) {
            newConfig.smtp.pass = currentConfig.smtp.pass;
        }

        await saveNotificationConfig(newConfig);
        await AlertService.reloadConfig();
        return NextResponse.json({ success: true });
    } catch (e) {
        return NextResponse.json({ error: "Failed to save notification settings" }, { status: 500 });
    }
}
