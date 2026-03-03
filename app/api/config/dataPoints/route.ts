import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function POST(req: Request) {
    try {
        const dataPoints = await req.json();

        if (!Array.isArray(dataPoints)) {
            return NextResponse.json({ message: 'Invalid format. Expected array.' }, { status: 400 });
        }

        const configDir = path.join(process.cwd(), 'config');
        const filePath = path.join(configDir, 'dataPoints.ts');

        // Create TS file content
        const content = `import { DataPoint } from '@/types/config';

export const dataPoints: DataPoint[] = ${JSON.stringify(dataPoints, null, 2)};
`;

        await fs.writeFile(filePath, content, 'utf-8');

        // Also save as JSON for easier parsing by other tools if needed?
        // Using dataPoints.json might be safer/easier for runtime reloads without rebuilds?
        // But the app imports from .ts. 
        // If the app relies on build-time constants, this won't update the running app without a rebuild/restart 
        // unless the app uses a dynamic loader.
        // Let's ALSO save to dataPoints.json and checking if the app loader favors json.

        await fs.writeFile(path.join(configDir, 'dataPoints.json'), JSON.stringify(dataPoints, null, 2), 'utf-8');

        return NextResponse.json({ success: true, message: 'Data points saved' });
    } catch (error) {
        console.error('Failed to save data points:', error);
        return NextResponse.json({ message: 'Failed to save', error: String(error) }, { status: 500 });
    }
}
