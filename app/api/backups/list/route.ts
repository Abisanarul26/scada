import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
    try {
        const backupDir = path.join(process.cwd(), 'backups');

        if (!fs.existsSync(backupDir)) {
            // Try 'data/backups' if 'backups' doesn't exist? Or just return empty.
            return NextResponse.json({ success: true, backups: [] });
        }

        const files = fs.readdirSync(backupDir).filter(file => file.endsWith('.json'));

        // Sort by date desc (if possible from filename) or stats
        const backups = files.map(file => {
            const stats = fs.statSync(path.join(backupDir, file));
            return {
                name: file,
                date: stats.mtime,
                size: stats.size
            };
        }).sort((a, b) => b.date.getTime() - a.date.getTime());

        return NextResponse.json({ success: true, backups });

    } catch (error) {
        console.error('List Backups error:', error);
        return NextResponse.json({ success: false, message: 'Failed to list backups' }, { status: 500 });
    }
}
