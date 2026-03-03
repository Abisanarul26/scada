import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { baseUrl, endpoints } = body;

        // Default to localhost:8003 if not provided
        const targetUrl = baseUrl || "http://localhost:8003";
        const readAllPath = endpoints?.readAll || "/read-all";

        const fullUrl = `${targetUrl}${readAllPath}`;

        console.log(`Scanning DB at: ${fullUrl}`);

        const res = await fetch(fullUrl);
        if (!res.ok) {
            throw new Error(`DB API Error: ${res.status} ${res.statusText}`);
        }

        const data = await res.json();

        // Parse the response to extract points
        // The user didn't specify the exact response format of /read-all
        // But usually it's a map of { "node_id": { value: ... } } or list of objects
        // Let's assume keys are IDs or it returns a list.
        // We need to return { points: [{ name: string, id: string, source: 'db' }] }

        let points: any[] = [];

        if (Array.isArray(data)) {
            // [ { id: "ns=4;i=105", value: ... }, ... ]
            points = data.map((item: any) => ({
                name: item.name || item.id || "Unknown Point",
                id: item.id || item.nodeId,
                source: 'db'
            }));
        } else if (typeof data === 'object' && data !== null) {
            // { "ns=4;i=105": { value: 123 }, ... }
            points = Object.keys(data).map(key => ({
                name: key,
                id: key,
                source: 'db'
            }));
        } else {
            // Fallback
            points = [];
        }

        return NextResponse.json({ success: true, points });

    } catch (error: any) {
        console.error("DB Discovery Error:", error);
        return NextResponse.json({
            success: false,
            message: `Failed to fetch from DB API: ${error.message}. Ensure the service is running at ${error.targetUrl || 'target URL'}.`
        }, { status: 500 });
    }
}
