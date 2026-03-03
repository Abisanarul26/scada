import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { format, parse } from 'date-fns';
import crypto from 'crypto';
import { getEncryptionKey, decrypt } from '@/lib/maintenance-crypto';
import { MaintenanceNote } from '@/types/maintenance-note';
import sharp from 'sharp';
import { PLANT_LOCATION } from '@/config/constants';

const logDir = path.join(process.cwd(), 'logs', 'maintenance');
const IV_LENGTH = 16;

function encrypt(text: string, key: Buffer) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

export async function POST(request: Request) {
  try {
    const encryptionKey = await getEncryptionKey();
    if (!encryptionKey) {
      return NextResponse.json({ message: 'Encryption key is not set up on the server.' }, { status: 500 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const deviceId = formData.get('deviceId') as string;
    const itemName = formData.get('itemName') as string;
    const itemNumber = formData.get('itemNumber') as string;
    const username = formData.get('username') as string;
    const tags = formData.get('tags') as string;
    const text = formData.get('text') as string;
    const isScheduledCheck = formData.get('isScheduledCheck') === 'true';
    const customTimestampRaw = formData.get('customTimestamp') as string;

    let date = new Date();
    if (customTimestampRaw) {
      const parsed = new Date(customTimestampRaw);
      if (!isNaN(parsed.getTime())) {
        date = parsed;
      }
    }

    const dateString = format(date, 'yyyy-MM-dd');
    const dateTimeString = format(date, 'yyyyMMdd_HHmmss');

    let filename: string | undefined = formData.get('imageFilename') as string || undefined;

    if (file) {
      const imageDir = path.join(process.cwd(), 'logs', 'maintenance_images', dateString);
      await fs.mkdir(imageDir, { recursive: true });

      filename = `${PLANT_LOCATION}_${itemName.replace(/ /g, '_')}_${itemNumber.replace(/ /g, '_')}_${dateTimeString}_${username.replace(/ /g, '_')}.jpg`;
      const buffer = Buffer.from(await file.arrayBuffer());

      // Save the original image
      await fs.writeFile(path.join(imageDir, filename), buffer);

      // Create and save a preview image
      const previewFilename = `preview_${filename}`;
      await sharp(buffer)
        .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
        .toFile(path.join(imageDir, previewFilename));
    }

    const note: MaintenanceNote = {
      id: crypto.randomUUID(),
      timestamp: date.toISOString(),
      deviceId,
      itemNumber: parseInt(itemNumber, 10),
      tags: tags ? tags.split(',') : [],
      text,
      author: username,
      imageFilename: filename,
      isScheduledCheck,
      isRead: false,
    };

    await fs.mkdir(logDir, { recursive: true });
    const logFilePath = path.join(logDir, `${dateString}.notes.log`);
    const encryptedLogData = encrypt(JSON.stringify(note), encryptionKey);
    await fs.appendFile(logFilePath, encryptedLogData + '\n');

    return NextResponse.json({ message: 'Note saved successfully.', note });
  } catch (error) {
    console.error('Failed to save note:', error);
    return NextResponse.json({ message: 'Failed to save note.' }, { status: 500 });
  }
}

export async function GET() {
  const encryptionKey = await getEncryptionKey();
  if (!encryptionKey) {
    return NextResponse.json({ message: 'Encryption key is not set up on the server.' }, { status: 500 });
  }

  let logFiles;
  try {
    logFiles = await fs.readdir(logDir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return NextResponse.json([]);
    }
    console.error('Failed to read log directory:', error);
    return NextResponse.json({ message: 'Failed to read log directory.' }, { status: 500 });
  }

  const allNotes: MaintenanceNote[] = [];
  for (const logFile of logFiles) {
    if (!logFile.endsWith('.notes.log')) continue;

    const logFilePath = path.join(logDir, logFile);
    try {
      const fileContent = await fs.readFile(logFilePath, 'utf-8');
      const encryptedLogs = fileContent.trim().split('\n');

      for (const encryptedLog of encryptedLogs) {
        if (!encryptedLog) continue;
        try {
          const decryptedLog = decrypt(encryptedLog, encryptionKey);
          if (decryptedLog) {
            allNotes.push(JSON.parse(decryptedLog));
          }
        } catch (e) {
          console.error(`Failed to parse decrypted log from ${logFile}:`, e);
        }
      }
    } catch (error) {
      console.error(`Failed to read or process log file ${logFile}:`, error);
    }
  }

  allNotes.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // Scan for orphaned images
  const imageDir = path.join(process.cwd(), 'logs', 'maintenance_images');
  try {
    const dateDirs = await fs.readdir(imageDir);
    for (const dateDir of dateDirs) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateDir)) continue;
      const dateDirPath = path.join(imageDir, dateDir);

      let files;
      try {
        files = await fs.readdir(dateDirPath);
      } catch (e) {
        continue;
      }

      for (const file of files) {
        if (file.startsWith('preview_')) continue;
        if (!file.match(/\.(jpg|jpeg|png|gif)$/i)) continue;

        const noteExists = allNotes.some(note => note.imageFilename === file);
        if (!noteExists) {
          // Default values
          let itemName = 'Unknown Item';
          let itemNumber = 0;
          let username = 'Manual Upload';
          let timestamp = new Date(dateDir); // Default to directory date
          let deviceId = 'manual_upload';
          let text = `Manually uploaded image: ${file}`;

          // Format: LOCATION_ItemName_ItemNumber_YYYYMMDD_HHmmss_Username.jpg
          const nameWithoutExt = file.substring(0, file.lastIndexOf('.'));
          const parts = nameWithoutExt.split('_');

          // Intelligent Parsing using Date/Time Anchor
          // We look for the YYYYMMDD part (8 digits)
          const dateIndex = parts.findIndex(p => /^\d{8}$/.test(p));

          if (dateIndex !== -1 && parts[dateIndex + 1] && /^\d{6}$/.test(parts[dateIndex + 1])) {
            // Found Anchor: parts[dateIndex] is Date, parts[dateIndex+1] is Time
            const datePart = parts[dateIndex];
            const timePart = parts[dateIndex + 1];

            // 1. Parse Timestamp
            try {
              // Parse local time from filename 
              // year, monthIndex, day, hour, minute, second
              const year = parseInt(datePart.substring(0, 4));
              const month = parseInt(datePart.substring(4, 6)) - 1;
              const day = parseInt(datePart.substring(6, 8));
              const hour = parseInt(timePart.substring(0, 2));
              const min = parseInt(timePart.substring(2, 4));
              const sec = parseInt(timePart.substring(4, 6));

              const parsedTs = new Date(year, month, day, hour, min, sec);
              if (!isNaN(parsedTs.getTime())) {
                timestamp = parsedTs;
              }
            } catch (e) {
              // Keep default directory date
            }

            // 2. Parse Username (After Time)
            // Everything after timePart is the username (joined by underscores originally)
            // We replace underscores with spaces for display
            if (parts.length > dateIndex + 2) {
              username = parts.slice(dateIndex + 2).join(' ');
            } else {
              username = "System";
            }

            // 3. Parse Item Info (Before Date)
            // Structure: LOCATION_Name_Parts_Number
            // We assume the last part before date MIGHT be the item number
            const preDateParts = parts.slice(0, dateIndex);

            if (preDateParts.length > 0) {
              const lastPart = preDateParts[preDateParts.length - 1];

              if (/^\d+$/.test(lastPart)) {
                // It's a number
                itemNumber = parseInt(lastPart, 10);
                // Item Name is everything before number
                // We also typically ignore the first part if it's the PLANT_LOCATION, 
                // but for safety we can include it or try to skip it if it looks like a location code (uppercase?)
                // Let's just join them for now to be safe and "show all info"
                // Replacing underscores with spaces happens naturally via join(' ')
                itemName = preDateParts.slice(0, -1).join(' ');
              } else {
                // No number?
                itemName = preDateParts.join(' ');
              }
            }

            // Update text to be more descriptive based on parsed data
            text = `${itemName} ${itemNumber > 0 ? `#${itemNumber}` : ''} maintenance check`;
            // Add location tag if available?
            deviceId = itemName.toLowerCase().replace(/\s+/g, '_'); // Generate a stable device ID
          }

          const orphanedNote: MaintenanceNote = {
            id: crypto.randomUUID(),
            timestamp: timestamp.toISOString(),
            deviceId: deviceId,
            itemNumber: itemNumber,
            tags: ['manual-upload', 'orphaned', 'recovered'],
            text: text,
            author: username,
            imageFilename: file,
            isScheduledCheck: true,
            isRead: true,
          };
          allNotes.push(orphanedNote);
        }
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Error scanning for orphaned images:', error);
    }
  }

  allNotes.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return NextResponse.json(allNotes);
}