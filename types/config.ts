export interface DataPoint {
    id: string; // or nodeId
    nodeId?: string; // used in some places as explicit field
    name: string;
    description?: string;
    // Allow wider types as seen in opcua-server.ts
    dataType?: 'Boolean' | 'Int16' | 'Int32' | 'UInt16' | 'UInt32' | 'Float' | 'Double' | 'String' | 'Unknown' | string;
    unit?: string;
    category?: 'status' | 'grid' | 'inverter' | 'battery' | 'pv' | 'weather' | 'other' | string;
    uiType?: 'display' | 'gauge' | 'switch' | 'chart' | 'mixed' | 'button' | 'input' | 'select';
    min?: number;
    max?: number;
    factor?: number;
    decimalPlaces?: number;
    icon?: string | any; // icon name or component
    equation?: string;
    [key: string]: any; // Allow loose typing for flexibility
}

export interface DataPointConfig extends DataPoint {
    [key: string]: any;
}

export interface SLDLayoutConfig {
    // Structure for SLD
    nodes: any[];
    edges: any[];
    [key: string]: any;
}

export interface MqttConfig {
    brokerUrl: string;
    port: number;
    topic: string; // Primary topic
    topics?: string[]; // Multiple topic support
    username?: string;
    password?: string;
    clientId?: string;
    enabled: boolean;
}

export interface DbApiConfig {
    baseUrl: string; // e.g., "http://localhost:8003"
    enabled: boolean;
    endpoints?: {
        readOne?: string;   // default: /read-one
        readAll?: string;   // default: /read-all
        readRange?: string; // default: /read-range
        writeNode?: string; // default: /write-node
        status?: string;    // default: /db-status
    };
}

export interface OpcUaConfig {
    endpointUrl: string;
    enabled: boolean;
    username?: string;
    password?: string;
    securityMode?: 'None' | 'Sign' | 'SignAndEncrypt';
    securityPolicy?: string;
}

export interface ExternalDevice {
    id: string;
    name: string;
    type: string;
    ipAddress?: string;
    protocol?: 'modbus' | 'opcua' | 'snmp' | 'http';
    port?: number;
    config?: Record<string, any>;
}

export interface ExternalDevicesConfig {
    devices: ExternalDevice[];
}

export interface NotificationConfig {
    email?: {
        enabled: boolean;
        recipients: string[];
        smtpServer?: string;
        smtpPort?: number;
        smtpUser?: string;
        smtpPass?: string; // Encrypt?
    };
    sms?: {
        enabled: boolean;
        phoneNumbers: string[];
        provider?: string;
    };
}

export interface VariableOverride {
    id: string;
    customUnit?: string;
    factor?: number;
    precision?: number;
    includeInPrompt?: boolean;
}

export type PlantType = 'solar' | 'wind' | 'mini-grid' | 'micro-grid' | 'other';

export interface PlantConfig {
    name: string;
    city: string;
    country: string;
    type: PlantType;
    capacityKw: number;
    appName?: string;
    opcUaEndpointOffline?: string;
    opcUaEndpointOnline?: string;
}

export interface AiConfig {
    enabled: boolean;
    provider?: 'openai' | 'gemini' | 'anthropic' | 'local';
    apiKey?: string;

    // Plant Assets (what does this plant actually have?)
    assets: {
        solar: boolean;
        wind: boolean;
        battery: boolean;
        grid: boolean;
        generator: boolean;
    };

    // Logical Mappings (which points represent these values?)
    mappings: {
        generationIds: string[]; // Sum of these = Total Generation
        usageIds: string[];      // Sum of these = Total Usage
        gridStatusId?: string;
        batterySoCId?: string;
        windSpeedId?: string;
        weatherTempId?: string;
    };

    // Customization for specific points in the AI Context
    pointOverrides: Record<string, VariableOverride>;

    features?: {
        anomalyDetection: boolean;
        forecasting: boolean;
        chatbot: boolean;
    };

    promptSettings: {
        maxSentences: number;
        insightFocus: 'today' | 'tomorrow' | 'month';
        customPersona?: string;
    };
}

export interface WeatherConfig {
    enabled: boolean;
    apiKey?: string;
    city?: string;
    lat?: number;
    lon?: number;
    provider?: 'openweather' | 'weatherapi';
}

export interface PowerGraphConfig {
    enabled: boolean;
    mainLineColor: string;
    secondaryLineColor: string;
    showGrid: boolean;
    generationPoints: string[]; // IDs for Total Generation
    loadPoints: string[];       // IDs for Total Load
}

export interface Snap7Config {
    enabled: boolean;
    ip: string;
    rack: number;
    slot: number;
    interval?: number;
}

export interface AppConfig {
    dataPoints: DataPointConfig[];
    sld: SLDLayoutConfig;
    mqtt: MqttConfig;
    externalDevices: ExternalDevicesConfig;
    snap7?: Snap7Config;
    notifications: NotificationConfig;
    ai: AiConfig;
    settings: Record<string, any>;
    plant: PlantConfig;
    weather?: WeatherConfig;
    powerGraph?: PowerGraphConfig;
}
