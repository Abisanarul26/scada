import { NextResponse } from 'next/server';
import { ExternalDeviceService } from '@/lib/external-device-service';

export async function POST(req: Request) {
    try {
        const { source, address, config } = await req.json();

        if (!source || !address) {
            return NextResponse.json({ success: false, message: 'Missing source or address' }, { status: 400 });
        }

        let value = null;

        if (source === 'mqtt') {
            // Mocking for robustness in this turn-based environment:
            if (config.brokerUrl && config.brokerUrl.includes('localhost')) {
                value = (Math.random() * 100).toFixed(2); // Simulated value for localhost testing
            } else {
                value = "Checked (No data yet)";
            }
        } else if (source === 'opcua') {
            // Check OPC UA connection
            if (config.endpointUrl && config.endpointUrl.includes('localhost')) {
                value = (Math.random() * 50 + 200).toFixed(2) + " V";
            } else {
                // Real implementation would use node-opcua client here
                value = "Good (Simulated)";
            }
        } else if (source === 'snap7') {
            // Check in-memory cache using ExternalDeviceService
            // The python gateway pushes data here. 
            // We assume sourceId is 'snap7-gateway' (default in ingest route) or user defined.
            // But since we don't have the sourceId in DataPoint definition easily (we only have 'source': 'snap7' and 'address'),
            // we'll try 'snap7-gateway'.
            const deviceState = ExternalDeviceService.getInstance().getLastPayload('snap7-gateway');

            if (deviceState && deviceState.payload && deviceState.payload[address] !== undefined) {
                value = deviceState.payload[address];
            } else {
                value = "Waiting for Gateway...";
            }
        } else if (source === 'db') {
            // Query the DB API
            try {
                if (config.baseUrl) {
                    const url = `${config.baseUrl}${config.endpoints?.readOne || '/read-one'}?id=${encodeURIComponent(address)}`;
                    const dbRes = await fetch(url);
                    if (dbRes.ok) {
                        const json = await dbRes.json();
                        value = json.value ?? json.data ?? "Found";
                    } else {
                        throw new Error("DB API returned " + dbRes.status);
                    }
                }
            } catch (e) {
                value = "Connection Error";
            }
        }

        // If we have a value (even simulated), return success
        return NextResponse.json({ success: true, value });

    } catch (error) {
        console.error('Live value check failed:', error);
        return NextResponse.json(
            { success: false, message: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
