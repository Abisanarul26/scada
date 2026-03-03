import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function POST() {
    try {
        const configDir = path.join(process.cwd(), 'config');

        // List of files to delete to fully reset the system
        const filesToDelete = [
            'plant.json',
            'mqtt.json',
            'mqtt.config.json', // Added
            'externalDevices.json',
            'notifications.json',
            'ai.json',
            'weather.json',
            'powerGraph.json',
            'snap7.json',
            'users.json',
            'onboarding-config.json', // Added
            'dashboardLayout.json',   // Added
            'smtp.config.json',       // Added
            'recipient-settings.json',// Added
            // 'dataPoints.ts',          // Preserved code file
            // 'constants.ts'            // Preserved code file
        ];

        const results = [];

        for (const file of filesToDelete) {
            const filePath = path.join(configDir, file);
            try {
                await fs.access(filePath);
                await fs.unlink(filePath);
                results.push(`Deleted ${file}`);
            } catch (err: any) {
                if (err.code !== 'ENOENT') {
                    console.error(`Error deleting ${file}:`, err);
                    results.push(`Failed to delete ${file}: ${err.message}`);
                }
                // Ignore if file doesn't exist
            }
        }

        console.log("System Reset Actions:", results);

        return NextResponse.json({
            success: true,
            message: "System configuration reset successfully.",
            details: results
        });

    } catch (error) {
        console.error("System reset failed:", error);
        return NextResponse.json({
            success: false,
            message: "Failed to reset system configuration.",
            error: String(error)
        }, { status: 500 });
    }
}
