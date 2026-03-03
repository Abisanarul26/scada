
import { NextRequest, NextResponse } from 'next/server';
import { handleExternalData, ensureWebSocketServerInitialized, getExternalDevicesState } from '@/lib/opcua-server';

import { ExternalDeviceService } from '@/lib/external-device-service';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ sourceId: string }> }
) {
  try {
    const { sourceId } = await params;
    const state = getExternalDevicesState();
    const device = Array.isArray(state.devices) ? state.devices.find(d => d.id === sourceId) : undefined;
    const lastData = ExternalDeviceService.getInstance().getLastPayload(sourceId);

    const result: any = {
      success: true,
      deviceStatus: device || 'not-connected'
    };

    if (lastData) {
      const ageMs = Date.now() - lastData.timestamp;
      // User requested "show for like 10 seconds"
      if (ageMs < 12000) { // Giving a slight buffer 12s
        result.lastReceivedData = {
          payload: lastData.payload,
          timestamp: new Date(lastData.timestamp).toISOString(),
          ageSeconds: Math.round(ageMs / 100) / 10
        };
      }
    }

    if (!device && !result.lastReceivedData) {
      return NextResponse.json({ success: false, message: 'Device not found or no recent data' }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// Handle POST requests for external data injection
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sourceId: string }> }
) {
  try {
    // Only initialize if not already running to avoid EADDRINUSE
    if (!(global as any)._wsServer) {
      await ensureWebSocketServerInitialized();
    }
    const { sourceId } = await params;

    // Parse the JSON body
    let body;
    try {
      body = await req.json();
    } catch (e) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    // Call the shared handler in the library
    const result = handleExternalData(sourceId, body);

    return NextResponse.json({
      success: true,
      message: 'Data received and forwarded',
      processed: result
    });
  } catch (error: any) {
    console.error('Error processing external data:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}
