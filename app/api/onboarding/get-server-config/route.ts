
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const CONFIG_FILE_PATH = path.join(process.cwd(), 'config', 'onboarding-config.json');

export async function GET() {
    try {
        if (!fs.existsSync(CONFIG_FILE_PATH)) {
            return NextResponse.json({ error: 'Configuration file not found' }, { status: 404 });
        }

        const fileContent = fs.readFileSync(CONFIG_FILE_PATH, 'utf-8');
        const data = JSON.parse(fileContent);

        return NextResponse.json(data);
    } catch (error) {
        console.error('Error reading configuration:', error);
        return NextResponse.json(
            { error: 'Failed to read configuration from server.' },
            { status: 500 }
        );
    }
}
