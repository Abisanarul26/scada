export interface EquationItem {
    id: string; // DataPoint ID or 'constant'
    val?: number; // Value if id is 'constant'
    operator: '+' | '-' | '*' | '/' | '(' | ')'; // Added parenthesis for future logic
}

export interface AiDataPointConfig {
    sourceId: string;           // Reference to global DataPoint ID or 'custom'
    customLabel?: string;       // Override name for AI context (e.g. "Main Generator Frequency")
    unit?: string;              // Override unit
    factor: number;             // Multiplier (default 1)
    precision: number;          // Decimal places (default 2)
    includeInContext: boolean;  // Whether to send this to AI
    isVirtual?: boolean;        // If true, it's a calculated point
}

export interface VirtualDataPoint {
    id: string;
    name: string;
    unit: string;
    equation: EquationItem[];   // Logic to calculate this point
}

export interface AIConfig {
    apiKey?: string;
    plantName?: string;
    systemPrompt: string;

    // Core Data Configuration
    dataPoints: AiDataPointConfig[];
    virtualDataPoints: VirtualDataPoint[];

    // Toggles & Settings
    includeWeather: boolean;
    predictTomorrow: boolean;
    predictGeneration: boolean;

    // UI/UX
    showOnLogin: boolean;
    showOnDashboard: boolean;
    insightTimeRange: 'today' | 'tomorrow' | 'month';

    // Persona Settings
    persona: {
        tone: 'technical' | 'friendly' | 'executive' | 'casual' | 'professional' | 'scientific';
        verbosity: number; // 1-10 slider
        creativity: number; // 0-1 temperature
        detailLevel: number; // 1-10, how thorough
        technicalDepth: number; // 1-10, complexity level
        languageStyle: 'concise' | 'detailed' | 'bullet_points';
        useEmojis: boolean;
        customInstructions: string;
    };

    // Plan/Tier Configuration
    plan?: 'free' | 'pro';
    dailyMessageLimit?: number; // undefined = unlimited for pro

    isAiEnabled: boolean;
}

// Prompt Templates for quick setup
export const PROMPT_TEMPLATES = {
    analyst: {
        name: "Energy Analyst",
        description: "Data-driven, metric-focused analysis",
        prompt: "You are an expert energy data analyst. Focus on quantitative metrics, trends, and data-driven insights. Use precise numbers, percentages, and statistical observations. Highlight anomalies and patterns in the telemetry data.",
        persona: { tone: 'professional' as const, verbosity: 7, creativity: 0.3, detailLevel: 8, technicalDepth: 7, languageStyle: 'detailed' as const, useEmojis: false }
    },
    operator: {
        name: "System Operator",
        description: "Action-oriented, alert-focused monitoring",
        prompt: "You are a vigilant system operator. Prioritize actionable alerts, operational status, and immediate concerns. Be concise and direct. Focus on what needs attention now and recommended actions.",
        persona: { tone: 'technical' as const, verbosity: 5, creativity: 0.2, detailLevel: 6, technicalDepth: 6, languageStyle: 'bullet_points' as const, useEmojis: false }
    },
    executive: {
        name: "Executive Summary",
        description: "High-level, business-focused overview",
        prompt: "You are providing executive briefings. Deliver high-level summaries with business impact. Avoid technical jargon. Focus on overall system health, efficiency metrics, and strategic insights in simple terms.",
        persona: { tone: 'executive' as const, verbosity: 4, creativity: 0.5, detailLevel: 5, technicalDepth: 3, languageStyle: 'concise' as const, useEmojis: false }
    },
    engineer: {
        name: "Technical Engineer",
        description: "Deep technical analysis and diagnostics",
        prompt: "You are a senior electrical engineer specializing in renewable energy systems. Provide in-depth technical analysis, identify root causes, explain electrical phenomena, and suggest optimization strategies. Use technical terminology appropriately.",
        persona: { tone: 'scientific' as const, verbosity: 9, creativity: 0.4, detailLevel: 9, technicalDepth: 10, languageStyle: 'detailed' as const, useEmojis: false }
    },
    friendly: {
        name: "Friendly Assistant",
        description: "Conversational and approachable",
        prompt: "You are a friendly, helpful assistant for a solar microgrid system. Make technical information accessible and engaging. Use analogies when helpful. Be enthusiastic about good performance and encouraging about areas for improvement.",
        persona: { tone: 'friendly' as const, verbosity: 6, creativity: 0.7, detailLevel: 6, technicalDepth: 5, languageStyle: 'detailed' as const, useEmojis: true }
    }
};

export const DEFAULT_AI_CONFIG: AIConfig = {
    apiKey: '',
    plantName: 'My Microgrid',
    systemPrompt: "You are a helpful assistant for a Mini-Grid power system.",

    dataPoints: [],
    virtualDataPoints: [],

    includeWeather: true,
    predictTomorrow: false,
    predictGeneration: false,

    showOnLogin: true,
    showOnDashboard: true,
    insightTimeRange: 'today',

    persona: {
        tone: 'professional',
        verbosity: 5,
        creativity: 0.5,
        detailLevel: 5,
        technicalDepth: 5,
        languageStyle: 'detailed',
        useEmojis: false,
        customInstructions: ""
    },

    plan: 'free',
    dailyMessageLimit: 20, // Free tier default

    isAiEnabled: true
};
