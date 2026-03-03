// /api/opcua/status/route.ts

import { getOpcuaSession } from '@/lib/opcua-server';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const testedEndpointUrl = searchParams.get('testedClientSideEndpoint');

    console.log(`GET /api/opcua/status. Tested URL: ${testedEndpointUrl || "(main status request)"}`);

    if (testedEndpointUrl) {
        // This functionality is problematic and the source of the rogue connections.
        // It will be disabled for now.
        return NextResponse.json({
            connectionStatus: 'disconnected',
            message: 'Endpoint testing is disabled.',
            testedEndpoint: testedEndpointUrl,
        }, { status: 403 });

    } else {
        // --- Return status of the MAIN, persistent client ---
        try {
            const opcuaSession = getOpcuaSession();
            const connectionStatus = opcuaSession ? 'online' : 'disconnected';
            console.log(`API (main client status) returning: ${connectionStatus}`);
            return NextResponse.json({ connectionStatus });
        } catch (error: any) {
            console.error("Critical error in GET /api/opcua/status (main client status branch):", error.message, error.stack);
            return NextResponse.json(
                { connectionStatus: 'disconnected', error: "Internal server error while checking main OPC UA client status.", details: error.message },
                { status: 500 }
            );
        }
    }
}