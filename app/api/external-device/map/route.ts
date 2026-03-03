import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { ExternalDeviceService } from '@/lib/external-device-service';

const DATAPOINTS_PATH = path.join(process.cwd(), 'config', 'externalDeviceDataPoints.json');

export async function GET() {
    try {
        if (fs.existsSync(DATAPOINTS_PATH)) {
            const points = JSON.parse(fs.readFileSync(DATAPOINTS_PATH, 'utf-8'));
            return NextResponse.json(points);
        }
        return NextResponse.json([]);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to load data points' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const points = await request.json();
        fs.writeFileSync(DATAPOINTS_PATH, JSON.stringify(points, null, 2));

        // Reload service
        ExternalDeviceService.getInstance().reloadConfig();

        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to save data points' }, { status: 500 });
    }
}
