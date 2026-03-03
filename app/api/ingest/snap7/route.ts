import { NextRequest, NextResponse } from 'next/server';
import { ExternalDeviceService } from '@/lib/external-device-service';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        // Body format from Python script:
        // { timestamp: number, source: string, data: [ { name, value, i, ns, ... } ] }

        if (!body.data || !Array.isArray(body.data)) {
            return NextResponse.json({ error: "Invalid payload format" }, { status: 400 });
        }

        // Flatten the data array into a key-value map for easier consumption
        const flattenedData: Record<string, any> = {
            timestamp: body.timestamp,
            source: body.source
        };

        body.data.forEach((item: any) => {
            if (item.name) {
                flattenedData[item.name] = item.value;
                // We could also store detailed metadata if needed, 
                // but for mapping to dashboard ID, name is key.
            }
        });

        // Use the source name from payload, or default to 'snap7-gateway'
        const sourceId = body.source || 'snap7-gateway';

        // Reuse ExternalDeviceService for now as it handles "Push Data" pattern perfectly
        // In the future, if we use direct node-snap7, we'd use Snap7Service.
        ExternalDeviceService.getInstance().processData(sourceId, flattenedData);

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error processing Snap7 data:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
