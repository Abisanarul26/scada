
import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { format } from 'date-fns';
import { PLANT_LOCATION } from '@/config/constants';
import sharp from 'sharp';

export async function POST(request: Request) {
    try {
        const formData = await request.formData();
        const file = formData.get('file') as File | null;
        const dateStr = formData.get('date') as string || format(new Date(), 'yyyy-MM-dd');

        if (!file) {
            return NextResponse.json({ message: 'No file uploaded' }, { status: 400 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const timestamp = format(new Date(), 'yyyyMMdd_HHmmss');
        const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');

        // Generate a standard filename
        const filename = `${PLANT_LOCATION}_SpecialTask_${timestamp}_${sanitizedName}`;

        // Ensure directory exists
        const imageDir = path.join(process.cwd(), 'logs', 'maintenance_images', dateStr);
        await fs.mkdir(imageDir, { recursive: true });

        // Save original
        await fs.writeFile(path.join(imageDir, filename), buffer);

        // Create preview
        const previewFilename = `preview_${filename}`;
        try {
            await sharp(buffer)
                .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
                .toFile(path.join(imageDir, previewFilename));
        } catch (e) {
            console.error("Failed to create preview", e);
            // Continue even if preview fails
        }

        return NextResponse.json({
            success: true,
            filename: filename,
            path: `/api/maintenance/image/${dateStr}/${filename}`
        });
    } catch (error) {
        console.error('Upload error:', error);
        return NextResponse.json({ message: 'Upload failed' }, { status: 500 });
    }
}
