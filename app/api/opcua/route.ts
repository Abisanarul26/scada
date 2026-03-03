import { NextRequest, NextResponse } from 'next/server';
import { WS_PORT } from "@/config/constants";
import { ensureWebSocketServerInitialized, getOpcuaSession } from '@/lib/opcua-server';

export async function GET(req: NextRequest) {
    await ensureWebSocketServerInitialized();
    
    const upgradeHeader = req.headers.get('upgrade');

    if (upgradeHeader?.toLowerCase() === 'websocket') {
        return new NextResponse("WebSocket upgrade must be initiated on the WebSocket port.", { status: 426 });
    }

    let hostname = req.nextUrl.hostname;

    if (hostname === '0.0.0.0' || hostname === '::') {
        hostname = 'localhost';
    }

    const wsProtocol = "ws";
    const webSocketUrl = `${wsProtocol}://${hostname}:${WS_PORT}`;

    console.log(`Responding with dynamically determined WebSocket URL: ${webSocketUrl}`);

    const opcuaSession = getOpcuaSession();

    return NextResponse.json({
        message: "OPC UA WebSocket service is active. Use the provided URL to connect.",
        status: opcuaSession ? "OPC-UA Connected" : "OPC-UA Not Connected",
        webSocketUrl: webSocketUrl,
    });
}
