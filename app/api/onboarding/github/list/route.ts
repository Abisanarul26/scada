import { NextResponse } from 'next/server';

export async function GET() {
    try {
        const response = await fetch('https://api.github.com/repos/DeegayuA/AV_SCADA_Configs/contents', {
            headers: {
                'Accept': 'application/vnd.github.v3+json',
                'User-Agent': 'AV-SCADA-Dashboard'
            }
        });

        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();

        // Filter for directories only
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const folders = data.filter((item: any) => item.type === 'dir').map((item: any) => ({
            name: item.name,
            path: item.path,
            url: item.url,
            sha: item.sha
        }));

        return NextResponse.json(folders);
    } catch (error) {
        console.error('Error fetching GitHub configs:', error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to fetch configurations' },
            { status: 500 }
        );
    }
}
