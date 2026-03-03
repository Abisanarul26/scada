import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const BACKUP_DIR = path.join(process.cwd(), 'backups');

// Ensure backup dir exists
async function ensureDir() {
    try {
        await fs.access(BACKUP_DIR);
    } catch {
        await fs.mkdir(BACKUP_DIR, { recursive: true });
    }
}

export async function GET(req: NextRequest) {
    await ensureDir();
    const { searchParams } = new URL(req.url);
    const name = searchParams.get('name');

    try {
        if (name) {
            // Validate filename to prevent path traversal
            if (!/^[a-zA-Z0-9_\-\.]+$/.test(name)) {
                return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
            }

            const filePath = path.join(BACKUP_DIR, name);
            const content = await fs.readFile(filePath, 'utf-8');
            return NextResponse.json(JSON.parse(content));
        } else {
            // List backups
            const files = await fs.readdir(BACKUP_DIR);
            const jsonFiles = files.filter(f => f.endsWith('.json'));
            return NextResponse.json({ backups: jsonFiles });
        }
    } catch (error) {
        console.error("Backup API Error:", error);
        return NextResponse.json({ error: "Failed to read backups" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    await ensureDir();
    try {
        const body = await req.json();
        const { name, content } = body;

        if (!name || !content) {
            return NextResponse.json({ error: "Missing name or content" }, { status: 400 });
        }

        // Simple sanitization
        const safeName = name.endsWith('.json') ? name : `${name}.json`;
        if (!/^[a-zA-Z0-9_\-\.]+$/.test(safeName)) {
            return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
        }

        const filePath = path.join(BACKUP_DIR, safeName);
        await fs.writeFile(filePath, JSON.stringify(content, null, 2));

        return NextResponse.json({ success: true, message: `Backup ${safeName} saved` });
    } catch (error) {
        console.error("Backup Save Error:", error);
        return NextResponse.json({ error: "Failed to save backup" }, { status: 500 });
    }
}
