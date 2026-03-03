import { NextResponse } from 'next/server';

export async function GET() {
    try {
        const repoOwner = 'DeegayuA';
        const repoName = 'AV_SCADA_Configs';
        const path = ''; // Root directory

        const response = await fetch(`https://api.github.com/repos/${repoOwner}/${repoName}/contents/${path}`);

        if (!response.ok) {
            return NextResponse.json({ success: false, message: 'Failed to fetch from GitHub' }, { status: response.status });
        }

        const items = await response.json();

        // Filter for directories only, effectively "Sites"
        const sites = items
            .filter((item: any) => item.type === 'dir')
            .map((item: any) => item.name);

        return NextResponse.json({ success: true, sites });
    } catch (error) {
        console.error('GitHub API error:', error);
        return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
    }
}
