import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const CONFIG_DIR = path.join(process.cwd(), 'config');

// List of config files we care about
const CONFIG_FILES = [
    'dataPoints',
    'sld',
    'mqtt',
    'externalDevices',
    'notifications',
    'ai',
    'settings'
];

export async function GET() {
    try {
        const backup: Record<string, any> = {};

        for (const key of CONFIG_FILES) {
            const filePath = path.join(CONFIG_DIR, `${key}.json`);
            if (fs.existsSync(filePath)) {
                const content = fs.readFileSync(filePath, 'utf-8');
                try {
                    backup[key] = JSON.parse(content);
                } catch (e) {
                    console.warn(`Failed to parse ${key}.json during backup`);
                }
            }
        }

        return NextResponse.json(backup);
    } catch (error) {
        console.error('Error creating backup:', error);
        return NextResponse.json({ error: 'Failed to create backup' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const backup = await request.json();

        if (!fs.existsSync(CONFIG_DIR)) {
            fs.mkdirSync(CONFIG_DIR, { recursive: true });
        }

        for (const [key, value] of Object.entries(backup)) {
            // Basic validation: ensure key is safe (though CONFIG_FILES checks usually prefer whitelist)
            // Use whitelist approach for safety if desired, or allow dynamic
            // User said "one backup file contanins all", so we probably trust valid keys.
            // But let's stick to known keys or sanitized filenames.

            const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '');
            const filePath = path.join(CONFIG_DIR, `${safeKey}.json`);

            fs.writeFileSync(filePath, JSON.stringify(value, null, 2));
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error restoring backup:', error);
        return NextResponse.json({ error: 'Failed to restore backup' }, { status: 500 });
    }
}
