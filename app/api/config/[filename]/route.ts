import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const CONFIG_DIR = path.join(process.cwd(), 'config');

// Ensure config dir exists
if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
}

export async function GET(
    request: Request,
    { params }: { params: Promise<{ filename: string }> }
) {
    try {
        const { filename } = await params;

        // Basic sanitization
        if (!filename || filename.includes('..') || filename.includes('/')) {
            return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
        }

        const filePath = path.join(CONFIG_DIR, `${filename}.json`);

        if (!fs.existsSync(filePath)) {
            // If file doesn't exist, try to return default or empty
            // For now, return 404 to let client handle defaults
            return NextResponse.json({ error: 'Config not found' }, { status: 404 });
        }

        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const json = JSON.parse(fileContent);

        return NextResponse.json(json);
    } catch (error) {
        console.error('Error reading config:', error);
        return NextResponse.json({ error: 'Failed to read config' }, { status: 500 });
    }
}

export async function POST(
    request: Request,
    { params }: { params: Promise<{ filename: string }> }
) {
    try {
        const { filename } = await params;
        const body = await request.json();

        // Basic sanitization
        if (!filename || filename.includes('..') || filename.includes('/')) {
            return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
        }

        const filePath = path.join(CONFIG_DIR, `${filename}.json`);

        fs.writeFileSync(filePath, JSON.stringify(body, null, 2));

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error saving config:', error);
        return NextResponse.json({ error: 'Failed to save config' }, { status: 500 });
    }
}
