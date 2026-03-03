import fs from 'fs';
import path from 'path';
import { WebSocket } from 'ws';

// Define the shape of our External Dev Data Point Mapping
export interface ExternalDeviceDataPoint {
    id: string; // Internal ID used in the dashboard
    nodeId?: string; // OPC UA style NodeId
    sourceId: string; // The device name/ID from the URL (e.g. "generator1")
    jsonPath: string; // Dot-notation path to the value in the JSON payload
    name?: string;
    unit?: string;
    factor?: number; // Multiplier
    dataType?: 'number' | 'string' | 'boolean';
}

const DATAPOINTS_PATH = path.join(process.cwd(), 'config', 'externalDeviceDataPoints.json');

export class ExternalDeviceService {
    private dataPoints: ExternalDeviceDataPoint[] = [];

    private constructor() {
        this.dataPoints = this.loadDataPoints();
    }

    public static getInstance(): ExternalDeviceService {
        const globalWithService = global as typeof globalThis & { _external_device_service?: ExternalDeviceService };

        let instance = globalWithService._external_device_service;

        // Check if instance exists but is stale (missing the new method due to HMR/server restart behavior)
        if (instance && typeof (instance as any).getLastPayload !== 'function') {
            console.warn("ExternalDeviceService instance is stale (missing getLastPayload). Re-initializing...");
            instance = undefined;
        }

        if (!instance) {
            globalWithService._external_device_service = new ExternalDeviceService();
        }
        return globalWithService._external_device_service!;
    }

    private loadDataPoints(): ExternalDeviceDataPoint[] {
        try {
            if (fs.existsSync(DATAPOINTS_PATH)) {
                const fileContent = fs.readFileSync(DATAPOINTS_PATH, 'utf-8');
                return JSON.parse(fileContent);
            }
        } catch (error) {
            console.error("Failed to load External Device data points:", error);
        }
        return [];
    }

    public reloadConfig() {
        console.log("Reloading External Device Configuration...");
        this.dataPoints = this.loadDataPoints();
    }

    private logBuffer: string[] = [];
    public getLogs() { return this.logBuffer; }

    private lastPayloads: Map<string, { payload: any, timestamp: number }> = new Map();

    public processData(sourceId: string, payload: any) {
        try {
            // Store last payload for debugging (valid for 10s or just last known)
            this.lastPayloads.set(sourceId, { payload, timestamp: Date.now() });

            // Add to log buffer
            const msgStr = JSON.stringify(payload);
            const logEntry = `[${new Date().toLocaleTimeString()}] ${sourceId}: ${msgStr.substring(0, 50)}${msgStr.length > 50 ? '...' : ''}`;
            this.logBuffer.unshift(logEntry);
            if (this.logBuffer.length > 5) this.logBuffer.pop();

            // Broadcast raw message for inspector
            this.broadcastRawMessage(sourceId, JSON.stringify(payload));

            const updates: Record<string, any> = {};
            let hasUpdates = false;

            // Filter data points relevant to this sourceId
            const relevantPoints = this.dataPoints.filter(dp => dp.sourceId === sourceId);

            relevantPoints.forEach(dp => {
                const val = this.getValueByPath(payload, dp.jsonPath);

                if (val !== undefined) {
                    let finalVal = val;
                    if (dp.factor && typeof val === 'number') {
                        finalVal = val * dp.factor;
                    }
                    if (dp.dataType === 'number') finalVal = Number(finalVal);
                    if (dp.dataType === 'string') finalVal = String(finalVal);
                    if (dp.dataType === 'boolean') finalVal = Boolean(finalVal);

                    const key = dp.nodeId || dp.id;
                    updates[key] = finalVal;
                    hasUpdates = true;
                }
            });

            if (hasUpdates) {
                this.updateGlobalCacheAndBroadcast(updates);
            }

        } catch (err) {
            console.error(`Error processing data for ${sourceId}:`, err);
        }
    }

    public getLastPayload(sourceId: string): { payload: any, timestamp: number } | undefined {
        return this.lastPayloads.get(sourceId);
    }

    private getValueByPath(obj: any, path: string): any {
        if (!path) return undefined;
        return path.split('.').reduce((acc, part) => {
            if (acc === undefined || acc === null) return undefined;
            // Handle array indices if part is a number (though JS objects handle string keys for arrays fine usually)
            return acc[part];
        }, obj);
    }

    private broadcastRawMessage(sourceId: string, message: string) {
        if (global._opcua_server_state && global._opcua_server_state.wsServer) {
            const msg = JSON.stringify({
                type: 'external-device-message-raw',
                payload: { sourceId, message, timestamp: new Date().toISOString() }
            });
            global._opcua_server_state.wsServer.clients.forEach((client) => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(msg);
                }
            });
        }
    }

    private updateGlobalCacheAndBroadcast(updates: Record<string, any>) {
        if (global._opcua_server_state) {
            // Update cache
            Object.assign(global._opcua_server_state.nodeDataCache, updates);

            // Broadcast to WS clients
            if (global._opcua_server_state.wsServer) {
                const msg = JSON.stringify(updates);
                global._opcua_server_state.wsServer.clients.forEach((client) => {
                    if (client.readyState === WebSocket.OPEN) {
                        client.send(msg);
                    }
                });
            }
        }
    }
}
