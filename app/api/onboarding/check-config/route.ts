import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const CONFIG_FILE_PATH = path.join(process.cwd(), 'config', 'onboarding-config.json');

export async function GET() {
  try {
    // Check if the config file exists
    const configExists = fs.existsSync(CONFIG_FILE_PATH);

    return NextResponse.json({ configExists });
  } catch (error) {
    console.error('Error checking configuration:', error);
    return NextResponse.json(
      { error: 'An error occurred while checking the configuration.' },
      { status: 500 }
    );
  }
}
