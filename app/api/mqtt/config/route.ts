import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { MQTTService } from '@/lib/mqtt-service';

const CONFIG_PATH = path.join(process.cwd(), 'config', 'mqtt.config.json');

export async function GET() {
    try {
        if (fs.existsSync(CONFIG_PATH)) {
            const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
            // Mask password for security
            if (config.password) config.password = '********';
            return NextResponse.json(config);
        }
        return NextResponse.json({ brokerUrl: '', topics: [] });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to load config' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const newConfig = await request.json();

        if (newConfig.init) {
            console.log("Initializing/Reloading MQTT Service via API request...");
            await MQTTService.getInstance().reloadConfig();
            return NextResponse.json({ success: true, message: 'Initialized' });
        }

        // Read existing to preserve password if not changed (sent as mask)
        let existingConfig = {};
        if (fs.existsSync(CONFIG_PATH)) {
            existingConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
        }

        if (newConfig.password === '********') {
            newConfig.password = (existingConfig as any).password;
        }

        fs.writeFileSync(CONFIG_PATH, JSON.stringify(newConfig, null, 2));

        // Reload service
        await MQTTService.getInstance().reloadConfig();

        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to save config' }, { status: 500 });
    }
}
