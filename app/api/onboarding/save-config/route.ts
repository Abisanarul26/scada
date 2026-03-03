
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const CONFIG_FILE_PATH = path.join(process.cwd(), 'config', 'onboarding-config.json');

export async function POST(req: Request) {
    try {
        const data = await req.json();

        // Basic validation
        if (!data || typeof data !== 'object') {
            return NextResponse.json({ error: 'Invalid configuration data' }, { status: 400 });
        }

        // Ensure the config directory exists
        const configDir = path.dirname(CONFIG_FILE_PATH);
        if (!fs.existsSync(configDir)) {
            fs.mkdirSync(configDir, { recursive: true });
        }

        // Write to file
        fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(data, null, 2));

        return NextResponse.json({ success: true, message: 'Configuration saved to server.' });
    } catch (error) {
        console.error('Error saving configuration:', error);
        return NextResponse.json(
            { error: 'Failed to save configuration to server.' },
            { status: 500 }
        );
    }
}
