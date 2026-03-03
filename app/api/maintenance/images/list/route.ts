import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import { promisify } from 'util';

const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const date = searchParams.get('date'); // e.g., "2024-05-20"

        if (!date) {
            return NextResponse.json({ message: 'Date required' }, { status: 400 });
        }

        const dayDir = path.join(process.cwd(), 'logs', 'maintenance_images', date);

        try {
            await stat(dayDir);
        } catch (e) {
            return NextResponse.json([]); // No directory for this date
        }

        const files = await readdir(dayDir);
        const imageFiles = files.filter(f => /\.(jpg|jpeg|png|gif|webp)$/i.test(f));

        return NextResponse.json(imageFiles);
    } catch (error) {
        console.error("Error listing images:", error);
        return NextResponse.json({ error: "Failed to list images" }, { status: 500 });
    }
}
