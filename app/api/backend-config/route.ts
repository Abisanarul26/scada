import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

const CONFIG_PATH = path.join(process.cwd(), "config", "backend-config.json");

export async function GET(request: NextRequest) {
  try {
    let config = { host: null };
    try {
      const fileContent = await fs.readFile(CONFIG_PATH, "utf-8");
      config = JSON.parse(fileContent);
    } catch (e) {
      // File might not exist or be invalid, ignore and return default
    }
    return NextResponse.json(config);
  } catch (error) {
    return NextResponse.json({ error: "Failed to load config" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const newConfig = {
      host: body.host || null
    };

    await fs.writeFile(CONFIG_PATH, JSON.stringify(newConfig, null, 2));

    return NextResponse.json({ success: true, config: newConfig });
  } catch (error) {
    return NextResponse.json({ error: "Failed to save config" }, { status: 500 });
  }
}
