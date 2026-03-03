import mqtt, { MqttClient, IClientOptions } from 'mqtt';
import fs from 'fs';
import path from 'path';
import { WebSocket } from 'ws';
import AlertService from './alert-service';

// Define the shape of our MQTT Configuration
export interface MQTTConfig {
    brokerUrl: string;
    username?: string;
    password?: string;
    clientId?: string;
    topics: string[];
}

// Define the shape of our Data Point Mapping
export interface MQTTDataPoint {
    id: string; // Internal ID used in the dashboard
    nodeId?: string; // OPC UA style NodeId (e.g. ns=mqtt;i=1)
    topic: string; // The topic this data comes from
    jsonPath: string; // Dot-notation path to the value in the JSON payload (e.g., "energy.current")
    name?: string;
    unit?: string;
    factor?: number; // Multiplier
    dataType?: 'number' | 'string' | 'boolean';
}

const CONFIG_PATH = path.join(process.cwd(), 'config', 'mqtt.config.json');
const DATAPOINTS_PATH = path.join(process.cwd(), 'config', 'mqttDataPoints.json');

export class MQTTService {
    private client: any = null;
    private config: MQTTConfig;
    private dataPoints: MQTTDataPoint[] = [];
    private currentStatus: string = 'Disconnected';
    private currentError?: string;

    private constructor() {
        this.config = this.loadConfig();
        this.dataPoints = this.loadDataPoints();
    }

    private logBuffer: string[] = [];

    public getStatus() {
        return {
            status: this.currentStatus,
            error: this.currentError,
            logs: this.logBuffer
        };
    }

    public static getInstance(): MQTTService {
        const globalWithMqtt = global as typeof globalThis & { _mqtt_service?: MQTTService };
        if (!globalWithMqtt._mqtt_service) {
            globalWithMqtt._mqtt_service = new MQTTService();
        }
        return globalWithMqtt._mqtt_service;
    }

    private loadConfig(): MQTTConfig {
        try {
            if (fs.existsSync(CONFIG_PATH)) {
                const fileContent = fs.readFileSync(CONFIG_PATH, 'utf-8');
                return JSON.parse(fileContent);
            }
        } catch (error) {
            console.error("Failed to load MQTT config:", error);
        }
        return { brokerUrl: '', topics: [] };
    }

    private loadDataPoints(): MQTTDataPoint[] {
        try {
            if (fs.existsSync(DATAPOINTS_PATH)) {
                const fileContent = fs.readFileSync(DATAPOINTS_PATH, 'utf-8');
                return JSON.parse(fileContent);
            }
        } catch (error) {
            console.error("Failed to load MQTT data points:", error);
        }
        return [];
    }

    public connect() {
        if (this.client) {
            this.client.end();
        }

        if (!this.config.brokerUrl) {
            console.log("MQTT Broker URL not configured. Skipping connection.");
            return;
        }

        const options: IClientOptions = {
            username: this.config.username,
            password: this.config.password,
            clientId: this.config.clientId || `av-dashboard-${Math.random().toString(16).substr(2, 8)}`,
            reconnectPeriod: 5000,
        };

        console.log(`Connecting to MQTT Broker: ${this.config.brokerUrl}`);
        try {
            this.client = mqtt.connect(this.config.brokerUrl, options);

            this.client.on('connect', () => {
                console.log('MQTT Client Connected');
                this.currentStatus = 'Connected';
                this.currentError = undefined;
                this.subscribeToTopics();
                this.broadcastStatus('Connected');
            });

            this.client.on('error', (err: Error) => {
                console.error('MQTT Connection Error:', err);
                this.currentStatus = 'Error';
                this.currentError = err.message;
                this.broadcastStatus('Error', err.message);
            });

            this.client.on('offline', () => {
                console.log('MQTT Client Offline');
                this.currentStatus = 'Disconnected';
                this.broadcastStatus('Disconnected');
            });

            this.client.on('message', (topic: string, message: Buffer) => {
                this.handleMessage(topic, message);
            });
        } catch (err: any) {
            console.error("Failed to initialize MQTT client:", err);
            this.currentStatus = 'Error';
            this.currentError = err.message;
            this.broadcastStatus('Error', err.message);
        }

    }

    private subscribeToTopics() {
        if (!this.client || !this.client.connected) return;

        // Subscribe to configured topics
        if (this.config.topics && this.config.topics.length > 0) {
            this.client.subscribe(this.config.topics, (err: Error | null) => {
                if (err) console.error("MQTT Subscribe Error:", err);
                else console.log(`Subscribed to topics: ${this.config.topics.join(', ')}`);
            });
        }

        // Also subscribe to topics from data points definitions if not already covered
        const dpTopics = new Set(this.dataPoints.map(dp => dp.topic));
        dpTopics.forEach(t => {
            if (!this.config.topics.includes(t)) {
                this.client?.subscribe(t);
            }
        });
    }

    public async reloadConfig() {
        console.log("Reloading MQTT Configuration...");
        this.config = this.loadConfig();
        this.dataPoints = this.loadDataPoints();
        this.connect();
    }

    public publish(topic: string, message: string | object) {
        if (!this.client || !this.client.connected) {
            console.warn("Cannot publish: MQTT client not connected.");
            return;
        }
        const payload = typeof message === 'string' ? message : JSON.stringify(message);
        this.client.publish(topic, payload, (err: Error | undefined) => {
            if (err) console.error(`Failed to publish to ${topic}:`, err);
            else console.log(`Published to ${topic}: ${payload}`);
        });
    }

    private handleMessage(topic: string, message: Buffer) {
        try {
            const messageStr = message.toString();

            // Add to log buffer
            const logEntry = `[${new Date().toLocaleTimeString()}] ${topic}: ${messageStr.substring(0, 50)}${messageStr.length > 50 ? '...' : ''}`;
            this.logBuffer.unshift(logEntry);
            if (this.logBuffer.length > 5) this.logBuffer.pop();

            this.broadcastRawMessage(topic, messageStr);

            let payload: any;
            try {
                payload = JSON.parse(messageStr);
            } catch (e) {
                return;
            }

            const updates: Record<string, any> = {};
            let hasUpdates = false;

            this.dataPoints.forEach(dp => {
                const wildcardMatches = this.extractWildcardMatches(dp.topic, topic);
                if (wildcardMatches !== null) {
                    const val = this.getValueByPath(payload, dp.jsonPath);
                    if (val !== undefined) {
                        let finalVal = val;
                        if (dp.factor && typeof val === 'number') {
                            finalVal = val * dp.factor;
                        }
                        if (dp.dataType === 'number') finalVal = Number(finalVal);
                        if (dp.dataType === 'string') finalVal = String(finalVal);
                        if (dp.dataType === 'boolean') finalVal = Boolean(finalVal);

                        let key = dp.nodeId || dp.id;

                        // Dynamic NodeId Generation: Substitute placeholders
                        // Supported: {0}, {1}... for wildcard matches. {topic} for full topic.
                        if (key.includes('{')) {
                            key = key.replace(/\{topic\}/g, topic);
                            wildcardMatches.forEach((match, index) => {
                                key = key.replace(new RegExp(`\\{${index}\\}`, 'g'), match);
                            });
                            // {+} is an alias for {0} (first match)
                            if (wildcardMatches.length > 0) {
                                key = key.replace(/\{\+\}/g, wildcardMatches[0]);
                            }
                        }

                        updates[key] = finalVal;
                        hasUpdates = true;
                    }
                }
            });

            if (hasUpdates) {
                this.updateGlobalCacheAndBroadcast(updates);
            }

        } catch (err) {
            console.error("Error handling MQTT message:", err);
        }
    }

    private extractWildcardMatches(pattern: string, topic: string): string[] | null {
        // If exact match
        if (pattern === topic) return [];

        const patternParts = pattern.split('/');
        const topicParts = topic.split('/');

        // Basic length check optim - but # can match multiple or zero levels? 
        // MQTT spec: # must be last. matches any number of levels.
        // + matches exactly one level.

        const matches: string[] = [];

        for (let i = 0; i < patternParts.length; i++) {
            const p = patternParts[i];

            if (p === '#') {
                // # matches the rest of the topic
                matches.push(topicParts.slice(i).join('/'));
                return matches;
            }

            if (i >= topicParts.length) return null; // Pattern is longer than topic

            const t = topicParts[i];

            if (p === '+') {
                matches.push(t);
            } else if (p !== t) {
                return null; // Mismatch
            }
        }

        if (patternParts.length === topicParts.length) {
            return matches;
        }

        return null;
    }

    private getValueByPath(obj: any, path: string): any {
        return path.split('.').reduce((acc, part) => acc && acc[part], obj);
    }

    private broadcastStatus(status: string, error?: string) {
        if (global._opcua_server_state && global._opcua_server_state.wsServer) {
            const msg = JSON.stringify({
                type: 'mqtt-status',
                payload: { status, error }
            });
            global._opcua_server_state.wsServer.clients.forEach((client) => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(msg);
                }
            });
        }
    }

    private broadcastRawMessage(topic: string, message: string) {
        if (global._opcua_server_state && global._opcua_server_state.wsServer) {
            const msg = JSON.stringify({
                type: 'mqtt-message-raw',
                payload: { topic, message, timestamp: new Date().toISOString() }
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
