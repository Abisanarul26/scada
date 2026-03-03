import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const CLOUD_LAYOUT_FILE = path.join(process.cwd(), 'config', 'dashboardLayout.json');

// Ensure config directory exists
const ensureConfigDir = async () => {
    try {
        await fs.mkdir(path.dirname(CLOUD_LAYOUT_FILE), { recursive: true });
    } catch (error) {
        // Ignore EEXIST
    }
};

export async function GET() {
    try {
        await ensureConfigDir();
        try {
            const data = await fs.readFile(CLOUD_LAYOUT_FILE, 'utf-8');
            return NextResponse.json(JSON.parse(data));
        } catch (error) {
            // If file doesn't exist, return empty or specific code to let frontend handle defaults
            return NextResponse.json({ displayedDataPointIds: [] }, { status: 404 });
        }
    } catch (error) {
        console.error("Error reading layout:", error);
        return NextResponse.json({ error: 'Failed to read layout' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        await ensureConfigDir();
        const body = await request.json();

        // Validation: Ensure at least one known key exists to prevent garbage
        if (!body || (!body.displayedDataPointIds && !body.customDataPoints)) {
            return NextResponse.json({ error: 'Invalid layout format. Expected displayedDataPointIds or customDataPoints' }, { status: 400 });
        }

        await fs.writeFile(CLOUD_LAYOUT_FILE, JSON.stringify(body, null, 2));
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error saving layout:", error);
        return NextResponse.json({ error: 'Failed to save layout' }, { status: 500 });
    }
}
