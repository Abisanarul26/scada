import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function POST(req: Request) {
    try {
        const { filename } = await req.json();
        if (!filename) {
            return NextResponse.json({ success: false, message: 'Filename is required' }, { status: 400 });
        }

        // Validate filename to prevent directory traversal
        if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
            return NextResponse.json({ success: false, message: 'Invalid filename' }, { status: 400 });
        }

        const backupDir = path.join(process.cwd(), 'backups');
        const filePath = path.join(backupDir, filename);

        if (!fs.existsSync(filePath)) {
            return NextResponse.json({ success: false, message: 'Backup file not found' }, { status: 404 });
        }

        const fileContent = fs.readFileSync(filePath, 'utf-8');
        // Parse to JSON to ensure it's valid and send as JSON object, or send as string?
        // Sending as JSON object is safer for client to handle if it expects JSON.
        const jsonContent = JSON.parse(fileContent);

        return NextResponse.json({ success: true, data: jsonContent });

    } catch (error) {
        console.error('Get Backup Content error:', error);
        return NextResponse.json({ success: false, message: 'Failed to read backup file' }, { status: 500 });
    }
}
