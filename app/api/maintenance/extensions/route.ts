import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const extensionsFilePath = path.join(process.cwd(), 'config', 'maintenance-extensions.json');

export async function GET() {
    try {
        const data = await fs.readFile(extensionsFilePath, 'utf-8');
        return NextResponse.json(JSON.parse(data));
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return NextResponse.json({}); // Return empty object if no file
        }
        console.error('Failed to read maintenance extensions:', error);
        return NextResponse.json({ message: 'Failed to read extensions.' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { date, minutes } = body; // date should be "YYYY-MM-DD"

        if (!date || typeof minutes !== 'number') {
            return NextResponse.json({ message: 'Invalid input. Required: date (string), minutes (number)' }, { status: 400 });
        }

        let extensions: Record<string, number> = {};
        try {
            const data = await fs.readFile(extensionsFilePath, 'utf-8');
            extensions = JSON.parse(data);
        } catch (error) {
            // If file doesn't exist, we start with empty object
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                throw error;
            }
        }

        // Update the extension for the specific date
        extensions[date] = minutes;

        await fs.writeFile(extensionsFilePath, JSON.stringify(extensions, null, 2));

        return NextResponse.json({ success: true, message: 'Maintenance time extended.', extensions });
    } catch (error) {
        console.error('Failed to save maintenance extension:', error);
        return NextResponse.json({ message: 'Failed to save extension.' }, { status: 500 });
    }
}
