import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import { promisify } from 'util';

const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const month = searchParams.get('month'); // e.g., "2024-05"

        if (!month) {
            return NextResponse.json({ message: 'Month required' }, { status: 400 });
        }

        const imagesDir = path.join(process.cwd(), 'logs', 'maintenance_images');

        // Ensure directory exists
        try {
            await stat(imagesDir);
        } catch (e) {
            return NextResponse.json({}); // No images directory yet
        }

        const dayDirs = await readdir(imagesDir);

        const stats: Record<string, number> = {};

        // Filter directories starting with the requested month
        const relevantDays = dayDirs.filter(d => d.startsWith(month));

        await Promise.all(relevantDays.map(async (dayDir) => {
            const dayPath = path.join(imagesDir, dayDir);
            try {
                const files = await readdir(dayPath);
                // Filter for image files only to be safe, or just count all
                const imageFiles = files.filter(f => /\.(jpg|jpeg|png|gif|webp)$/i.test(f));
                stats[dayDir] = imageFiles.length;
            } catch (err) {
                // Ignore if not a directory or empty
            }
        }));

        return NextResponse.json(stats);
    } catch (error) {
        console.error("Error fetching image stats:", error);
        return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
    }
}
