import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { cleanupBackups } from '@/lib/cleanup';
import { glob } from 'glob';

async function getMaintenanceFiles() {
  const maintenanceFiles: any = {
    config: null,
    logs: {},
    images: {},
    previews: {},
  };

  const configPath = path.join(process.cwd(), 'config', 'maintenance.json');
  try {
    maintenanceFiles.config = await fs.readFile(configPath, 'utf-8');
  } catch (error) {
    console.warn('Maintenance config file not found, skipping backup.');
  }

  const logDir = path.join(process.cwd(), 'logs', 'maintenance');
  const imageDir = path.join(process.cwd(), 'logs', 'maintenance_images');

  try {
    const logFiles = await glob(`${logDir}/**/*.notes.log`);
    for (const file of logFiles) {
      const date = path.basename(file, '.notes.log');
      maintenanceFiles.logs[date] = await fs.readFile(file, 'utf-8');
    }

    const allImageFiles = await glob(`${imageDir}/**/*.jpg`);
    for (const file of allImageFiles) {
      const relativePath = path.relative(imageDir, file);
      const isPreview = path.basename(file).startsWith('preview_');
      const storeKey = isPreview ? 'previews' : 'images';
      maintenanceFiles[storeKey][relativePath] = await fs.readFile(file, 'base64');
    }
  } catch (error) {
    console.error("Error reading maintenance files for backup:", error);
  }

  return maintenanceFiles;
}

async function getSystemConfigs() {
  const configs: any = {};
  const configDir = path.join(process.cwd(), 'config');
  const rootDir = process.cwd();

  const filesToBackup = [
    { key: 'serverConfig', path: path.join(configDir, 'server-config.json') },
    { key: 'sldConfig', path: path.join(configDir, 'sld-config.json') },
    { key: 'aiConfig', path: path.join(configDir, 'ai-config.json') },
    { key: 'smtpConfig', path: path.join(configDir, 'smtp.config.json') },
    { key: 'recipientConfig', path: path.join(configDir, 'recipient-settings.json') },
    { key: 'serverRules', path: path.join(rootDir, 'server-rules.json') },
    { key: 'maintenanceNotes', path: path.join(rootDir, 'maintenance-notes.json') },
  ];

  for (const file of filesToBackup) {
    try {
      const content = await fs.readFile(file.path, 'utf-8');
      configs[file.key] = JSON.parse(content);
    } catch (e) {
      // File might not exist, ignore
    }
  }
  return configs;
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeMaintenanceConfig = searchParams.get('includeMaintenanceConfig') === 'true';
    const includeMaintenanceData = searchParams.get('includeMaintenanceData') === 'true';

    const backupData = await request.json();

    // 1. Get System Configs (New Comprehensive Backup)
    const systemConfigs = await getSystemConfigs();
    backupData.systemConfigs = systemConfigs;

    // 2. Get Maintenance Files (Legacy/Detailed files)
    if (includeMaintenanceConfig || includeMaintenanceData) {
      const maintenanceFiles = await getMaintenanceFiles();

      if (includeMaintenanceConfig && maintenanceFiles.config) {
        try {
          const configString = String(maintenanceFiles.config || '').replace(/^\uFEFF/, '').trim();
          if (configString) {
            backupData.maintenanceConfig = JSON.parse(configString);
          } else {
            backupData.maintenanceConfig = {};
          }
        } catch (e) {
          console.error("Failed to parse maintenance config JSON:", e);
          backupData.maintenanceConfig = {};
        }
      }

      if (includeMaintenanceData) {
        backupData.maintenanceData = backupData.maintenanceData || {};
        backupData.maintenanceData.logs = maintenanceFiles.logs;
        backupData.maintenanceData.images = maintenanceFiles.images;
        backupData.maintenanceData.previews = maintenanceFiles.previews;
      }
    }

    const username = backupData.createdBy?.replace(/\s+/g, '_') || 'system';
    const localTime = backupData.localTime;

    if (!localTime) {
      throw new Error("localTime not provided in backup data");
    }

    let prefix = 'backup_';
    if (backupData.backupType === 'manual') {
      prefix = 'manual_backup_';
    } else if (backupData.createdBy === 'auto-backup') {
      prefix = 'auto_backup_';
    }

    const filename = `${prefix}${localTime}_${username}.json`;
    const backupsDir = path.join(process.cwd(), 'backups');

    try {
      await fs.mkdir(backupsDir, { recursive: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
        throw error;
      }
    }

    const filePath = path.join(backupsDir, filename);
    await fs.writeFile(filePath, JSON.stringify(backupData, null, 2));

    cleanupBackups().catch(err => {
      console.error("Backup cleanup process failed:", err);
    });

    return NextResponse.json({ message: 'Backup created successfully', filename }, { status: 201 });
  } catch (error) {
    console.error('Failed to create backup:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return NextResponse.json({ message: 'Failed to create backup', error: errorMessage }, { status: 500 });
  }
}
