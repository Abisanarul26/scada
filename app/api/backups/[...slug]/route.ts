import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  try {
    const { slug } = await params;
    if (!slug || slug.length === 0) {
      return NextResponse.json({ message: 'File not specified' }, { status: 400 });
    }

    const filename = slug.join('/');
    const backupsDir = path.join(process.cwd(), 'backups');
    const filePath = path.join(backupsDir, filename);

    // Security check to prevent path traversal
    if (path.dirname(filePath) !== backupsDir) {
        return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    const fileBuffer = await fs.readFile(filePath);

    return new NextResponse(fileBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${path.basename(filePath)}"`
      }
    });
  } catch (error) {
    console.error('Failed to fetch backup:', error);

    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return NextResponse.json({ message: 'Backup file not found' }, { status: 404 });
    }

    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return NextResponse.json({ message: 'Failed to fetch backup', error: errorMessage }, { status: 500 });
  }
}
