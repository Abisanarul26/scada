import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function GET() {
    try {
        const configPath = path.join(process.cwd(), 'config', 'plant.json');

        try {
            await fs.access(configPath);
            // File exists
            return NextResponse.json({
                configured: true,
                version: '2.1.0' // Mock version or read from package.json
            });
        } catch {
            // File does not exist
            return NextResponse.json({
                configured: false,
                version: '2.1.0'
            });
        }
    } catch (error) {
        console.error("Error checking system status:", error);
        return NextResponse.json({
            configured: false,
            error: String(error)
        }, { status: 500 });
    }
}
