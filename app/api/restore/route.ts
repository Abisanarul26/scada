import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

export async function POST(request: Request) {
    try {
        let backupData;
        const contentType = request.headers.get('content-type') || '';

        if (contentType.includes('application/json')) {
            backupData = await request.json();
        } else if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();
            const file = formData.get('file') as File;

            if (!file) {
                return NextResponse.json({ message: 'No file uploaded' }, { status: 400 });
            }
            const buffer = Buffer.from(await file.arrayBuffer());
            try {
                backupData = JSON.parse(buffer.toString('utf-8'));
            } catch (e) {
                return NextResponse.json({ message: 'Invalid JSON file' }, { status: 400 });
            }
        } else {
            return NextResponse.json({ message: 'Unsupported Content-Type' }, { status: 400 });
        }

        const configDir = path.join(process.cwd(), 'config');
        const rootDir = process.cwd();

        const restoredItems = [];

        // 1. Maintaince/System Configs logic follows...
        if (backupData.systemConfigs) {
            const configs = backupData.systemConfigs;

            const fileMapping = [
                { key: 'serverConfig', path: path.join(configDir, 'server-config.json'), name: 'Server Config' },
                { key: 'sldConfig', path: path.join(configDir, 'sld-config.json'), name: 'SLD Layout' },
                { key: 'aiConfig', path: path.join(configDir, 'ai-config.json'), name: 'AI Settings' },
                { key: 'smtpConfig', path: path.join(configDir, 'smtp.config.json'), name: 'SMTP Settings' },
                { key: 'recipientConfig', path: path.join(configDir, 'recipient-settings.json'), name: 'Notification Recipients' },
                { key: 'serverRules', path: path.join(rootDir, 'server-rules.json'), name: 'Alert Rules' },
                { key: 'maintenanceNotes', path: path.join(rootDir, 'maintenance-notes.json'), name: 'Maintenance Notes' },
            ];

            for (const map of fileMapping) {
                if (configs[map.key]) {
                    try {
                        await fs.writeFile(map.path, JSON.stringify(configs[map.key], null, 2));
                        restoredItems.push(map.name);
                    } catch (e) {
                        console.error(`Failed to restore ${map.name}:`, e);
                    }
                }
            }
        }

        // 2. Restore Maintenance Logs/Images (Legacy structure if present)
        if (backupData.maintenanceData) {
            // Restore Logs
            if (backupData.maintenanceData.logs) {
                const logsDir = path.join(process.cwd(), 'logs', 'maintenance');
                await fs.mkdir(logsDir, { recursive: true });
                for (const [filename, content] of Object.entries(backupData.maintenanceData.logs)) {
                    await fs.writeFile(path.join(logsDir, `${filename}.notes.log`), content as string);
                }
                restoredItems.push("Maintenance Logs");
            }
            // Restore Images? (Base64 to file)
            // Implementation of image restore from base64 if needed
            // For now, let's focus on configs as primary goal.
        }

        return NextResponse.json({
            message: 'System restored successfully',
            restoredItems
        });

    } catch (error) {
        console.error('Restore failed:', error);
        return NextResponse.json({ message: 'Restore failed', error: String(error) }, { status: 500 });
    }
}
