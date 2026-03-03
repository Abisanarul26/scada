import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// Helper to parse "constants.ts" style content
function parseConstants(content: string) {
    const config: any = {};
    const extract = (key: string) => {
        const regex = new RegExp(`export const ${key}\\s*=\\s*(["'])(.*?)\\1`);
        const match = content.match(regex);
        if (match) return match[2];
        const numRegex = new RegExp(`export const ${key}\\s*=\\s*([0-9.]+)`);
        const numMatch = content.match(numRegex);
        if (numMatch) return Number(numMatch[1]);
        return null; // Handle objects or arrays if needed later
    };

    config.name = extract('PLANT_NAME') || extract('APP_NAME');
    // Location, Capacity, etc.
    const location = extract('PLANT_LOCATION');
    const capacity = extract('PLANT_CAPACITY'); // String like "25kW"
    const type = extract('PLANT_TYPE');

    if (config.name) {
        // Parse City/Country from "City, Country" format
        let city = '';
        let country = '';
        if (location && typeof location === 'string') {
            const parts = location.split(',').map(s => s.trim());
            if (parts.length >= 2) {
                city = parts[0];
                country = parts.slice(1).join(', '); // Join rest in case of extra commas
            } else {
                city = location; // Fallback
            }
        }

        // Infer/Normalize Plant Type
        let inferredType = type ? String(type).toLowerCase() : '';
        const nameLower = config.name ? String(config.name).toLowerCase() : '';

        // If explicit type is generic or empty, try to guess from name
        if (!inferredType || inferredType === 'other') {
            if (nameLower.includes('solar')) inferredType = 'solar';
            else if (nameLower.includes('wind')) inferredType = 'wind';
            else if (nameLower.includes('mini') && nameLower.includes('grid')) inferredType = 'mini-grid';
            else if (nameLower.includes('micro') && nameLower.includes('grid')) inferredType = 'micro-grid';
            else inferredType = 'other';
        }

        // Map to strict PlantType enum
        if (inferredType.includes('mini') && inferredType.includes('grid')) inferredType = 'mini-grid';
        else if (inferredType.includes('micro') && inferredType.includes('grid')) inferredType = 'micro-grid';
        else if (['solar', 'wind', 'other'].includes(inferredType)) {
            // lawful good
        } else {
            inferredType = 'other';
        }

        config.plant = {
            name: config.name,
            location: location, // Keep raw
            city: city, // Extracted
            country: country, // Extracted
            type: inferredType,
            capacityKw: parseFloat(capacity as string || '0')
        };

        return config.plant ? { plant: config.plant } : {};
    }

    // We can extract more if needed (MQTT, etc.)
    return config.plant ? { plant: config.plant } : {};
}

// Helper to sanitize and parse "dataPoints.ts"
function parseDataPoints(content: string) {
    try {
        // 1. Find the array content: export const dataPoints ... = [ ... ];
        const arrayMatch = content.match(/export const dataPoints.*?=\s*(\[[\s\S]*?\]);/);
        if (!arrayMatch) return [];

        let arrayStr = arrayMatch[1];

        // 2. Sanitize for eval/parsing
        // Remove comments
        arrayStr = arrayStr.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

        // Mock icons: icon: Zap -> icon: "Zap"
        // Regex lookbehind/lookahead approximation: matches "icon: Word,"
        arrayStr = arrayStr.replace(/icon:\s*([A-Za-z0-9_]+)/g, 'icon: "$1"');

        // Quote unquoted keys: id: -> "id":
        arrayStr = arrayStr.replace(/([a-zA-Z0-9_]+):/g, '"$1":');

        // Fix single quotes to double quotes for JSON (if using JSON.parse)
        // usage of 'value' -> "value"
        arrayStr = arrayStr.replace(/'/g, '"');

        // Remove trailing commas (JSON strictness)
        arrayStr = arrayStr.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');

        // However, cleaning it perfectly for JSON.parse is hard. 
        // Let's use Function constructor (eval) with safe scope since we just downloaded trusted code (?) 
        // Wait, "download-site" implies extracting data.

        // Simpler: Use a permissive JSON parser or regex extraction for each item.
        // Let's rely on regex extraction for each object block to be safer and avoid eval.

        const points = [];
        const objectRegex = /\{[\s\S]*?\}/g;
        let match;

        // Helper to extract property from an object block string
        const getProp = (block: string, prop: string) => {
            // Match "prop": "value" or prop: 'value' or prop: 123
            const r = new RegExp(`(?:["']?${prop}["']?)\\s*:\\s*(?:["']([^"']*)["']|([0-9.-]+)|(true|false))`);
            const m = block.match(r);
            if (m) {
                if (m[1] !== undefined) return m[1];
                if (m[2] !== undefined) return Number(m[2]);
                if (m[3] !== undefined) return m[3] === 'true';
            }
            return undefined;
        };

        while ((match = objectRegex.exec(arrayStr)) !== null) {
            const block = match[0];
            const point: any = {};

            // Essential fields
            point.id = getProp(block, 'id');
            point.name = getProp(block, 'name');
            point.nodeId = getProp(block, 'nodeId');
            point.dataType = getProp(block, 'dataType');
            point.unit = getProp(block, 'unit');
            point.uiType = getProp(block, 'uiType');
            point.min = getProp(block, 'min');
            point.max = getProp(block, 'max');

            if (point.id && point.name) {
                points.push(point);
            }
        }

        return points;

    } catch (e) {
        console.error("Error parsing dataPoints.ts", e);
        return [];
    }
}

export async function POST(req: Request) {
    try {
        const { siteName } = await req.json();
        const repoOwner = 'DeegayuA';
        const repoName = 'AV_SCADA_Configs';

        if (!siteName) {
            return NextResponse.json({ success: false, message: 'Site name is required' }, { status: 400 });
        }

        // Helper to fetch file content
        const fetchFile = async (filename: string) => {
            const url = `https://raw.githubusercontent.com/${repoOwner}/${repoName}/main/${siteName}/${filename}`;
            console.log(`Fetching ${url}...`);
            const res = await fetch(url);
            if (!res.ok) {
                console.warn(`Failed to fetch ${filename}: ${res.statusText}`);
                return null;
            }
            return await res.text();
        };

        // Fetch files
        const constantsContent = await fetchFile('constants.ts');
        const dataPointsContent = await fetchFile('dataPoints.ts');
        const configJsonContent = await fetchFile('config.json');

        const configDir = path.join(process.cwd(), 'config');
        let actionsTaken = [];
        let parsedConfig: any = {};

        // 1. Process constants.ts
        if (constantsContent) {
            fs.writeFileSync(path.join(configDir, 'constants.ts'), constantsContent);
            actionsTaken.push('Replaced constants.ts');
            // Extract Plant Config
            const plantConfig = parseConstants(constantsContent);
            parsedConfig = { ...parsedConfig, ...plantConfig };
        }

        // 2. Process dataPoints.ts
        if (dataPointsContent) {
            fs.writeFileSync(path.join(configDir, 'dataPoints.ts'), dataPointsContent);
            actionsTaken.push('Replaced dataPoints.ts');
            // Extract Data Points
            const dps = parseDataPoints(dataPointsContent);
            if (dps.length > 0) {
                parsedConfig.dataPoints = dps;
                // Also infer basic MQTT config if not present, just to enable onboarding
                if (!parsedConfig.mqtt) {
                    parsedConfig.mqtt = {
                        brokerUrl: 'ws://localhost:9001', // Default guess
                        enabled: true,
                        topic: 'scada/data'
                    };
                }
            }
        }

        // 3. Process config.json (Overrides)
        if (configJsonContent) {
            try {
                const jsonConfig = JSON.parse(configJsonContent);
                parsedConfig = { ...parsedConfig, ...jsonConfig };
            } catch (e) {
                console.error("Failed to parse config.json", e);
            }
        }

        if (actionsTaken.length === 0 && !configJsonContent) {
            return NextResponse.json({ success: false, message: 'No configuration files found for this site.' }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            message: `Configuration downloaded. ${actionsTaken.join(', ')}.`,
            config: parsedConfig
        });

    } catch (error) {
        console.error('GitHub Download error:', error);
        return NextResponse.json({ success: false, message: 'Internal Server Error: ' + String(error) }, { status: 500 });
    }
}
