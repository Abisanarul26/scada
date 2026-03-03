import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { glob } from 'glob';

// Helper to get size of a single file, returns 0 if error.
async function getFileSize(filePath: string): Promise<number> {
  try {
    const stats = await fs.stat(filePath);
    return stats.size;
  } catch (error) {
    // It's okay if a file doesn't exist (e.g., config not created yet), so we don't log an error.
    return 0;
  }
}

// Calculates size of all maintenance files
async function getMaintenanceFilesSize(): Promise<number> {
  let totalSize = 0;
  const logDir = path.join(process.cwd(), 'logs', 'maintenance');
  const imageDir = path.join(process.cwd(), 'public', 'maintenance_image');
  const previewDir = path.join(process.cwd(), 'public', 'maintenance_image_preview');

  const filePatterns = [
    `${logDir}/**/*.json.log`,
    `${imageDir}/**/*.jpg`,
    `${previewDir}/**/*.jpg`,
  ];

  for (const pattern of filePatterns) {
    const files = await glob(pattern, { nodir: true });
    for (const file of files) {
      totalSize += await getFileSize(file);
    }
  }

  return totalSize;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const selections = {
      configurations: searchParams.get('configurations') === 'true',
      ui: searchParams.get('ui') === 'true',
      maintenanceData: searchParams.get('maintenanceData') === 'true',
    };

    const sizes: Record<string, number> = {
      configurations: 0,
      ui: 0,
      maintenanceData: 0,
    };

    if (selections.configurations) {
      const dataPointsPath = path.join(process.cwd(), 'config', 'dataPoints.ts');
      sizes.configurations = await getFileSize(dataPointsPath);
    }

    if (selections.ui) {
      const powerGraphConfigPath = path.join(process.cwd(), 'config', 'power-graph-config.json');
      sizes.ui = await getFileSize(powerGraphConfigPath);
    }

    if (selections.maintenanceData) {
      sizes.maintenanceData = await getMaintenanceFilesSize();
    }

    const total = Object.values(sizes).reduce((acc, size) => acc + size, 0);

    return NextResponse.json({ sizes, total });
  } catch (error) {
    console.error('Failed to estimate backup size:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return NextResponse.json({ message: 'Failed to estimate backup size', error: errorMessage }, { status: 500 });
  }
}
