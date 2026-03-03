import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream';
import { promisify } from 'util';

const streamPipeline = promisify(pipeline);

export async function POST(request: Request) {
    try {
        const { folderPath } = await request.json();

        if (!folderPath) {
            return NextResponse.json({ error: 'Folder path is required' }, { status: 400 });
        }

        // Fetch the contents of the specific folder from GitHub
        const githubApiUrl = `https://api.github.com/repos/DeegayuA/AV_SCADA_Configs/contents/${folderPath}`;
        const response = await fetch(githubApiUrl, {
            headers: {
                'Accept': 'application/vnd.github.v3+json',
                'User-Agent': 'AV-SCADA-Dashboard'
            }
        });

        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
        }

        const files = await response.json();
        const configDir = path.join(process.cwd(), 'config');

        // Ensure config directory exists
        if (!fs.existsSync(configDir)) {
            fs.mkdirSync(configDir, { recursive: true });
        }

        const savedFiles = [];

        // Iterate over files and download them
        for (const file of files) {
            // Only download files, skip subdirectories for now (unless recursive is needed)
            // And strict to .json files as per requirement "store then as json"
            // actually if the source has .ts, we might need to think. user said "website use the dynamic config... store then as json"
            // If the repo has .ts files, simply saving them as .ts won't magically make them json. 
            // AND the user said "no more static config use".
            // Let's assume the repo contains JSONs or we download whatever is there. 
            // If the repo has TS files, these won't be usable as JSON. 
            // BUT if I look at the previous `read_url_content` of the repo root, it had folder names.
            // I will implement generic download first.

            if (file.type === 'file') {
                const fileResponse = await fetch(file.download_url);
                if (!fileResponse.ok) {
                    console.error(`Failed to download ${file.name}`);
                    continue;
                }

                // We will save it to config/
                // If it is a TS file, we might be in trouble if we expect JSON.
                // Let's rely on the user having put the right files there, OR we rename them?
                // No, renaming TS to JSON won't make it valid JSON.
                // I will save the file with its original name for now.
                // The user said "store then as json". This might mean I should CONVERT? 
                // Or simply that the *new* system uses JSON. 
                // Given the task is to "redo the full onboarding", maybe the user *INTENDS* for me to take the *existing* TS configs and somehow use them?
                // But the repo is foreign. 
                // Let's see what's in the folder first (I called read_url_content above).

                const filePath = path.join(configDir, file.name);
                const fileStream = fs.createWriteStream(filePath);
                // @ts-ignore
                await streamPipeline(fileResponse.body, fileStream);
                savedFiles.push(file.name);
            }
        }

        return NextResponse.json({ success: true, savedFiles });
    } catch (error) {
        console.error('Error downloading config:', error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to download config' },
            { status: 500 }
        );
    }
}
