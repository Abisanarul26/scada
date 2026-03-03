// stores/appStore.ts
import { create, StoreApi } from 'zustand';
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware';
import React, { useCallback } from 'react';
import { toast } from 'sonner';
import { v4 as uuidv4 } from 'uuid';

import {
  DataPoint,
  CustomNodeType,
  CustomFlowEdge,
  SLDLayout,
} from '@/types/sld';
import { ActiveAlarm } from '@/types';
import { User, UserRole } from '@/types/auth';
import { exportIdbData } from '@/lib/idb-store';
import { sldLayouts as constantSldLayouts } from '@/config/sldLayouts';
import * as appConstants from '@/config/constants';
import { BackupFileContent } from '@/lib/restore';
import { getFormattedTimestamp } from '@/lib/timeUtils';
import { logActivity } from '@/lib/activityLog';
import {
  ApiConfig,
  ApiDowntimeEvent,
  ApiInstanceConfig,
} from '@/types/apiMonitoring';
import { WebSocketMessageToServer } from '@/hooks/useWebSocketListener';
import { dataPoints as rawDataPoints } from '@/config/dataPoints';
import { AIConfig } from '@/types/ai';

const dataPointsWithIcons = rawDataPoints.map((dp) => ({
  ...dp,
  icon: typeof dp.icon === 'string' ? undefined : dp.icon
}));

const defaultUser: User = {
  email: 'guest@example.com',
  name: 'Guest Viewer',
  role: UserRole.VIEWER,
  redirectPath: '/dashboard',
  avatar: `https://avatar.vercel.sh/guest.png`,
};

// All state that is reactive and/or persisted
interface AppState {
  opcUaNodeValues: Record<string, string | number | boolean>;
  dataPoints: Record<string, DataPoint>;
  isEditMode: boolean;
  currentUser: User | null;
  selectedElementForDetails: CustomNodeType | CustomFlowEdge | null;
  soundEnabled: boolean;
  activeAlarms: ActiveAlarm[];
  apiConfigs: Record<string, ApiConfig>;
  apiDowntimes: ApiDowntimeEvent[];
  isWebSocketConnected: boolean;
  activeWebSocketUrl: string;
  mqttStatus: string;
  lastMqttMessage: { topic: string, message: string, timestamp: string } | null;
  lastWebSocketMessage: { source: 'websocket' | 'mqtt', timestamp: number } | null;
  isMqttVisible: boolean;
  isExternalDevicesVisible: boolean;
  isPlcVisible: boolean;
  isDbVisible: boolean;
  aiConfig: AIConfig | null;
  aiWelcomeMessage: string | null;
  aiFullInsight: string | null;
  lastAiMessageUpdate: number | null;
  aiRequestCount: number;
  aiLastRequestDate: number | null;
  aiRateLimitResetTime: number | null; // New: Timestamp when limit resets
  aiStatus: 'idle' | 'loading' | 'success' | 'rate_limited' | 'error' | 'not_configured';
  isAiMessageLoading: boolean;

  // AI Chat State
  chatHistory: { role: 'user' | 'assistant'; content: string; timestamp: number }[];
  lastChatRequestTime: number | null;
  chatRequestCountLastMinute: number;
  isChatSending: boolean;

  // AI Daily Briefing (Cached)
  aiDailyBriefing: {
    greeting: string;
    carousel_slides: { title: string; content: string }[];
    shortInsight: string;
    detailedReport: string;
    timestamp: number;
  } | null;

  // Historical Data for Pattern Detection (Last 10 snapshots)
  dataHistory: Array<{
    timestamp: number;
    values: Record<string, string | number | boolean>;
  }>;
}

// All functions (actions) for the store
interface AppActions {
  updateOpcUaNodeValues: (updates: Record<string, string | number | boolean>) => void;
  setDataPoints: (dataPoints: Record<string, DataPoint>) => void;
  updateDataPoint: (id: string, updates: Partial<DataPoint>) => void;
  addDataPoint: (dataPoint: DataPoint) => void;
  removeDataPoint: (id: string) => void;
  toggleEditMode: () => void;
  setCurrentUser: (user: User | null) => void;
  logout: () => void;
  setSelectedElementForDetails: (element: CustomNodeType | CustomFlowEdge | null) => void;
  updateNodeConfig: (nodeId: string, config: any, data?: any) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setActiveAlarms: (alarms: ActiveAlarm[]) => void;
  setWebSocketStatus: (isConnected: boolean, url: string) => void;
  addApiConfig: (config: Omit<ApiConfig, 'id' | 'localApi' | 'onlineApi'> & { localUrl: string, onlineUrl: string }) => void;
  updateApiConfig: (configId: string, updates: Partial<ApiConfig>) => void;
  removeApiConfig: (configId: string) => void;
  setApiInstanceStatus: (configId: string, urlType: 'local' | 'online', status: ApiInstanceConfig['status'], timestamp?: Date, error?: string) => void;
  recordApiDowntimeStart: (apiConfigId: string, urlType: 'local' | 'online', urlChecked: string, startTime: Date) => void;
  resolveApiDowntimeEvent: (apiConfigId: string, urlType: 'local' | 'online', endTime: Date) => void;
  loadApiConfigs: (configs: Record<string, ApiConfig>) => void;
  loadApiDowntimes: (downtimes: ApiDowntimeEvent[]) => void;
  clearApiMonitoringData: () => void;
  handleAutoBackup: () => Promise<void>;
  loadDynamicDataPoints: () => Promise<void>;
  setMqttStatus: (status: string, error?: string) => void;
  setLastMqttMessage: (msg: { topic: string, message: string, timestamp: string }) => void;
  setLastWebSocketMessage: (source: 'websocket' | 'mqtt', timestamp: number) => void;
  toggleMqttVisibility: () => void;
  toggleExternalDevicesVisibility: () => void;
  togglePlcVisibility: () => void;
  toggleDbVisibility: () => void;
  setAiConfig: (config: AIConfig) => void;
  toggleAiDashboardVisibility: () => void;
  fetchAiConfig: () => Promise<void>;
  fetchAiWelcomeMessage: () => Promise<void>;
  fetchDailyBriefing: (forceRefresh?: boolean) => Promise<void>;
  toggleSound: () => void;
  fetchActiveAlarms: () => Promise<void>;
  addActiveAlarm: (alarm: ActiveAlarm) => void;
  removeActiveAlarm: (id: string) => void;
  sendChatPrompt: (message: string) => Promise<void>;
  clearChatHistory: () => void;
  sendJsonMessage: (message: WebSocketMessageToServer) => void;
  setSendJsonMessage: (fn: (message: WebSocketMessageToServer) => void) => void;
  requestWithResponse: <T>(message: WebSocketMessageToServer, timeout?: number) => Promise<T>;
  setRequestWithResponse: (fn: <T>(message: WebSocketMessageToServer, timeout?: number) => Promise<T>) => void;
}

// The complete type for our store
type FullStoreState = AppState & AppActions;

const initialState: AppState = {
  opcUaNodeValues: {},
  dataPoints: {},
  isEditMode: false,
  currentUser: defaultUser,
  selectedElementForDetails: null,
  soundEnabled: true,
  activeAlarms: [],
  apiConfigs: {},
  apiDowntimes: [],
  isWebSocketConnected: false,
  activeWebSocketUrl: '',
  mqttStatus: 'disconnected',
  lastMqttMessage: null,
  lastWebSocketMessage: null,
  isMqttVisible: true,
  isExternalDevicesVisible: true,
  isPlcVisible: true,
  isDbVisible: true,
  aiConfig: null,
  aiDailyBriefing: null, // Fixed: Added missing initial state
  aiWelcomeMessage: null,
  aiFullInsight: null, // Added
  lastAiMessageUpdate: null,
  aiRequestCount: 0,
  aiLastRequestDate: null,
  aiRateLimitResetTime: null,
  aiStatus: 'idle',
  isAiMessageLoading: false,
  chatHistory: [],
  lastChatRequestTime: null,
  chatRequestCountLastMinute: 0,
  isChatSending: false,
  dataHistory: [], // Initialize empty history for pattern tracking
};

const safeLocalStorage: StateStorage = typeof window !== 'undefined' ? localStorage : { getItem: () => null, setItem: () => { }, removeItem: () => { } };

export const useAppStore = create<FullStoreState>()(
  persist(
    (set, get) => ({
      ...initialState,

      sendJsonMessage: (message: WebSocketMessageToServer) => {
        console.warn("WebSocket send function not yet initialized. Message ignored:", message);
      },

      setSendJsonMessage: (fn) => {
        set({ sendJsonMessage: fn });
      },

      requestWithResponse: async (message, timeout) => {
        console.warn("WebSocket requestWithResponse not yet initialized.");
        return Promise.reject(new Error("WebSocket not initialized."));
      },

      setRequestWithResponse: (fn) => {
        set({ requestWithResponse: fn });
      },

      setAiConfig: (config) => set({ aiConfig: config }),

      toggleSound: () => set(state => {
        const newState = !state.soundEnabled;
        if (typeof window !== 'undefined') {
          localStorage.setItem('dashboardSoundEnabled', String(newState));
        }
        return { soundEnabled: newState };
      }),

      clearChatHistory: () => set({ chatHistory: [] }),

      sendChatPrompt: async (userMessage: string) => {
        const state = get();
        const now = Date.now();

        // 1. Check Global AI Switch
        if (state.aiConfig && state.aiConfig.isAiEnabled === false) {
          toast.error("AI Assistant Disabled", { description: "Please enable the AI Assistant in settings." });
          return;
        }

        // 2. Daily Rate Limit (configurable based on plan)
        const messageLimit = state.aiConfig?.dailyMessageLimit || 20; // Default to 20 if not set
        let dailyCount = state.aiRequestCount || 0;
        const lastDate = state.aiLastRequestDate ? new Date(state.aiLastRequestDate).toDateString() : '';
        const todayFn = new Date().toDateString();

        if (lastDate !== todayFn) {
          dailyCount = 0;
        }

        // Only check limit if it's defined (undefined = unlimited for pro)
        if (messageLimit !== undefined && dailyCount >= messageLimit) {
          console.warn("AV-Bot: Daily request limit reached.");
          const planType = state.aiConfig?.plan || 'free';
          toast.error("Daily Limit Reached", {
            description: planType === 'free'
              ? `You have used your ${messageLimit} free requests for today. Upgrade to Pro for unlimited access.`
              : `You have reached your daily limit of ${messageLimit} requests.`
          });
          return;
        }

        // 3. Minute Rate Limit (5/min)
        let minuteCount = state.chatRequestCountLastMinute || 0;
        if (state.lastChatRequestTime && (now - state.lastChatRequestTime > 60000)) {
          minuteCount = 0;
        }

        if (minuteCount >= 5) {
          console.warn("AV-Bot: Minute rate limit reached.");
          toast.warning("Slow Down", { description: "Please wait a moment before sending another message." });
          return;
        }

        // 4. Update State (Optimistic User Message)
        const newHistory = [
          ...state.chatHistory,
          { role: 'user' as const, content: userMessage, timestamp: now }
        ];

        set({
          chatHistory: newHistory,
          isChatSending: true,
          chatRequestCountLastMinute: minuteCount + 1,
          lastChatRequestTime: now,
          // We do not increment daily count here, only on success or we count attempts? 
          // Let's count attempts to be safe/strict, or success to be nice? 
          // Let's count success for daily limit (cost), but attempts for rate limit (spam).
        });


        // Prepare Context Data for AI
        const contextData: Record<string, any> = {
          timestamp: new Date().toISOString(),
          plantName: "Microgrid System" // Fixed: Removed invalid aiConfig.plantName
        };

        const getNodeValue = (id: string | undefined) => {
          if (!id) return undefined;
          const dp = state.dataPoints[id];
          if (!dp) return undefined;
          const val = state.opcUaNodeValues[dp.nodeId];
          return val !== undefined ? val : null; // Return null if not found to differentiate
        };

        if (state.aiConfig?.dataPoints) {
          state.aiConfig.dataPoints.forEach((dpConfig) => {
            if (dpConfig.includeInContext && dpConfig.sourceId) {
              const val = getNodeValue(dpConfig.sourceId);
              if (val !== undefined && val !== null) {
                // Apply factor
                const numVal = Number(val) * (dpConfig.factor || 1);
                const originalDataPoint = state.dataPoints[dpConfig.sourceId];
                const label = dpConfig.customLabel || originalDataPoint?.name || dpConfig.sourceId;

                contextData[label] = {
                  value: numVal.toFixed(dpConfig.precision || 2),
                  unit: dpConfig.unit || originalDataPoint?.unit,
                  description: originalDataPoint?.description, // Notes/What it does
                  min: originalDataPoint?.min,
                  max: originalDataPoint?.max
                };
              }
            }
          });
        }

        try {
          const res = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messages: newHistory,
              userPrompt: userMessage,
              contextData,
              aiConfig: state.aiConfig
            })
          });

          if (!res.ok) {
            throw new Error("Failed to send message");
          }

          const data = await res.json();
          const assistantMessage = data.message || "I'm not sure how to respond to that.";

          // Update with response and increment daily count
          set((currentState) => ({
            chatHistory: [
              ...currentState.chatHistory,
              { role: 'assistant', content: assistantMessage, timestamp: Date.now() }
            ],
            aiRequestCount: dailyCount + 1,
            aiLastRequestDate: now,
            isChatSending: false
          }));

        } catch (error) {
          console.error("AI Chat Error:", error);
          toast.error("Message Failed", { description: "Could not connect to AV-Bot." });
          set({ isChatSending: false });
        }
      },



      toggleAiDashboardVisibility: () => set((state) => {
        if (!state.aiConfig) return state;
        const newConfig = { ...state.aiConfig, showOnDashboard: !state.aiConfig.showOnDashboard };
        // Optimistically update, assuming backend sync happens elsewhere or is not strictly required for view-only preference
        // Ideally we should sync this preference to backend too if we want it to survive across devices, 
        // but local store persistence handles this device.
        // Let's also try to fire a background save if possible, but keep it simple for now as per "system wide" (store state).
        return { aiConfig: newConfig };
      }),

      aiDailyBriefing: null, // Initial State

      fetchDailyBriefing: async (forceRefresh = false) => {
        const state = get();
        const now = Date.now();

        // 1. Rate Limit Reset Logic (24-hour window)
        // If current time > reset time, we reset the counter and set a new window
        let currentCount = state.aiRequestCount;
        let resetTime = state.aiRateLimitResetTime;

        if (!resetTime || now > resetTime) {
          console.log("🔄 Resetting AI Daily Rate Limit (New 24h Cycle)");
          currentCount = 0;
          resetTime = now + (24 * 60 * 60 * 1000); // 24 hours from now
          set({ aiRequestCount: 0, aiRateLimitResetTime: resetTime });
        }

        // Check if we have a valid briefing cached
        const lastBriefing = state.aiDailyBriefing;
        const FIVE_MINUTES = 5 * 60 * 1000;
        const cacheAge = lastBriefing ? now - lastBriefing.timestamp : null;

        // Use cache unless force refresh or cache expired
        if (!forceRefresh && lastBriefing && cacheAge && cacheAge < FIVE_MINUTES) {
          console.log(`✅ Cached Briefing Valid`);
          set({ aiStatus: 'success' });
          return;
        }

        // Rate Limit Check
        const messageLimit = state.aiConfig?.dailyMessageLimit || 20;
        if (messageLimit !== undefined && currentCount >= messageLimit) {
          console.warn(`⚠️ Daily limit reached (${currentCount}/${messageLimit})`);
          set({ aiStatus: 'rate_limited' });
          return;
        }

        set({ isAiMessageLoading: true, aiStatus: 'loading' });

        // Gather Context (Same as before)
        const contextData: Record<string, any> = {};
        const getValue = (id: string | undefined) => {
          if (!id) return undefined;
          const dp = state.dataPoints[id];
          if (!dp) return undefined;
          const val = state.opcUaNodeValues[dp.nodeId];
          return val !== undefined ? val : null;
        };

        if (state.aiConfig?.dataPoints) {
          state.aiConfig.dataPoints.forEach((dpConfig) => {
            if (dpConfig.includeInContext && dpConfig.sourceId) {
              const val = getValue(dpConfig.sourceId);
              if (val !== undefined && val !== null) {
                const numVal = Number(val) * (dpConfig.factor || 1);
                const label = dpConfig.customLabel || state.dataPoints[dpConfig.sourceId]?.name || dpConfig.sourceId;
                contextData[label] = {
                  value: numVal.toFixed(dpConfig.precision || 2),
                  unit: dpConfig.unit || state.dataPoints[dpConfig.sourceId]?.unit
                };
              }
            }
          });
        }

        try {
          const res = await fetch('/api/ai/generate-message', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contextData,
              aiConfig: state.aiConfig,
              plantConfig: { name: "Microgrid System", location: "Unknown" }
            })
          });

          if (res.status === 503) {
            set({ aiStatus: 'not_configured', isAiMessageLoading: false });
            return;
          }

          const data = await res.json();

          // Check for soft rate limit (200 OK but "System Busy")
          if (data.short_response === "System Busy") {
            set({ aiStatus: 'rate_limited', isAiMessageLoading: false });
            return;
          }

          if (res.ok) {
            set({
              aiDailyBriefing: {
                greeting: data.greeting || "Hello",
                carousel_slides: data.carousel_slides || [],
                shortInsight: data.short_response || data.short_insight || "AI system active",
                detailedReport: data.detailed_insight || data.detailed_insights || data.detailed_report || "",
                timestamp: Date.now()
              },
              // Update Legacy Fields
              aiWelcomeMessage: data.short_response || data.short_insight,
              aiRequestCount: currentCount + 1,
              aiStatus: 'success'
            });
          } else {
            set({ aiStatus: 'error' });
          }
        } catch (e) {
          console.error("Failed to fetch daily briefing", e);
          set({ aiStatus: 'error' });
        } finally {
          set({ isAiMessageLoading: false });
        }
      },

      fetchAiConfig: async () => {
        try {
          const res = await fetch('/api/admin/ai-config');
          if (res.ok) {
            const config = await res.json();
            // Merge with default to ensure all fields exist (similar to AiConfigModal)
            // We can import DEFAULT_AI_CONFIG but let's just use what we have or rely on API returning it full.
            // API endpoint already merges with default.
            set({ aiConfig: config });
          }
        } catch (e) {
          console.error("Failed to fetch global AI config", e);
        }
      },

      fetchAiWelcomeMessage: async () => {
        // Deprecated, redirect to new one
        get().fetchDailyBriefing();
      },

      fetchActiveAlarms: async () => {
        try {
          const res = await fetch('/api/alerts/active');
          if (res.ok) {
            const logs: any[] = await res.json();
            // Map logs to ActiveAlarm structure
            const activeAlarms: ActiveAlarm[] = logs.map(log => ({
              id: log.id,
              ruleId: log.ruleId,
              triggeredAt: new Date(log.timestamp),
              acknowledged: !!log.acknowledged,
              currentValue: log.value,
              originalRuleDetails: {
                name: log.ruleName,
                severity: log.severity,
                message: log.message,
                thresholdValue: 0, // Placeholder
                condition: '>', // Placeholder
                enabled: true,
                dataPointKey: 'unknown'
              }
            }));
            set({ activeAlarms });
          }
        } catch (e) {
          console.error("Failed to fetch active alarms", e);
        }
      },

      addActiveAlarm: (alarm: ActiveAlarm) => set(state => {
        // Deduplicate
        if (state.activeAlarms.some(a => a.ruleId === alarm.ruleId)) return state;
        return { activeAlarms: [alarm, ...state.activeAlarms] };
      }),

      removeActiveAlarm: (id: string) => set(state => ({
        activeAlarms: state.activeAlarms.filter(a => a.id !== id)
      })),


      updateOpcUaNodeValues: (updates) =>
        set((state) => {
          if (typeof updates !== 'object' || updates === null) {
            console.warn("Zustand (appStore): updateOpcUaNodeValues received non-object data. Ignoring update.", updates);
            return state;
          }
          return { opcUaNodeValues: { ...state.opcUaNodeValues, ...updates } };
        }),

      setDataPoints: (newDataPoints) =>
        set({ dataPoints: newDataPoints }),

      updateDataPoint: (id: string, updates: Partial<DataPoint>) =>
        set((state) => {
          const existing = state.dataPoints[id];
          if (!existing) return state;
          return {
            dataPoints: {
              ...state.dataPoints,
              [id]: { ...existing, ...updates }
            }
          };
        }),

      addDataPoint: (dataPoint: DataPoint) =>
        set((state) => ({
          dataPoints: {
            ...state.dataPoints,
            [dataPoint.id]: dataPoint
          }
        })),

      removeDataPoint: (id: string) =>
        set((state) => {
          const { [id]: _removed, ...remaining } = state.dataPoints;
          return { dataPoints: remaining };
        }),

      toggleEditMode: () => {
        const currentUser = get().currentUser;
        if (currentUser?.role === UserRole.ADMIN) {
          set((state) => ({ isEditMode: !state.isEditMode }));
          toast.info(`Edit Mode ${get().isEditMode ? "Enabled" : "Disabled"}`);
        } else {
          console.warn('Attempt to toggle edit mode by non-admin user:', currentUser?.email);
          toast.error("Access Denied", { description: "You do not have permission to change edit mode." });
        }
      },

      setCurrentUser: (user) => {
        const previousUser = get().currentUser;
        const currentEditMode = get().isEditMode;
        set({
          currentUser: user,
          isEditMode: user?.role === UserRole.ADMIN ? currentEditMode : false
        });
        if (previousUser && user === null) {
          logActivity('LOGOUT', { email: previousUser.email, role: previousUser.role }, typeof window !== 'undefined' ? window.location.pathname : undefined);
        }
      },

      logout: () => {
        const previousUser = get().currentUser;
        if (previousUser && previousUser.email !== defaultUser.email) {
          logActivity('LOGOUT', { email: previousUser.email, role: previousUser.role }, typeof window !== 'undefined' ? window.location.pathname : undefined);
        }
        set({ currentUser: defaultUser, isEditMode: false, selectedElementForDetails: null });
        toast.success("Logged Out", { description: "You have been successfully signed out." });
      },

      setSelectedElementForDetails: (element) =>
        set({ selectedElementForDetails: element }),

      updateNodeConfig: (nodeId, config, data) => {
        console.log('Updating node config for', nodeId, config, data);
        set((state) => state);
      },

      setSoundEnabled: (enabled) => {
        set({ soundEnabled: enabled });
        if (typeof window !== 'undefined') {
          localStorage.setItem('dashboardSoundEnabled', String(enabled));
        }
      },
      setActiveAlarms: (alarms) => set({ activeAlarms: alarms }),

      setWebSocketStatus: (isConnected, url) => set({
        isWebSocketConnected: isConnected,
        activeWebSocketUrl: url
      }),

      addApiConfig: (newConfigPartial) => set((state) => {
        const newId = uuidv4();
        const fullConfig: ApiConfig = { id: newId, name: newConfigPartial.name, type: newConfigPartial.type, localApi: { url: newConfigPartial.localUrl, status: 'pending' }, onlineApi: { url: newConfigPartial.onlineUrl, status: 'pending' }, nodeId: newConfigPartial.nodeId, withFactor: newConfigPartial.withFactor, isEnabled: newConfigPartial.isEnabled !== undefined ? newConfigPartial.isEnabled : true, category: newConfigPartial.category, };
        return { apiConfigs: { ...state.apiConfigs, [newId]: fullConfig } };
      }),

      updateApiConfig: (configId, updates) => set((state) => {
        const existingConfig = state.apiConfigs[configId]; if (!existingConfig) return state;
        let updatedLocalApi = existingConfig.localApi; if (updates.localApi) { updatedLocalApi = { ...existingConfig.localApi, ...updates.localApi }; }
        let updatedOnlineApi = existingConfig.onlineApi; if (updates.onlineApi) { updatedOnlineApi = { ...existingConfig.onlineApi, ...updates.onlineApi }; }
        const updatedConfig = { ...existingConfig, ...updates, localApi: updatedLocalApi, onlineApi: updatedOnlineApi, };
        return { apiConfigs: { ...state.apiConfigs, [configId]: updatedConfig } };
      }),

      removeApiConfig: (configId) => set((state) => {
        const { [configId]: _, ...remainingConfigs } = state.apiConfigs;
        const remainingDowntimes = state.apiDowntimes.filter(dt => dt.apiConfigId !== configId);
        return { apiConfigs: remainingConfigs, apiDowntimes: remainingDowntimes };
      }),

      setApiInstanceStatus: (configId, urlType, status, timestamp, errorMsg) => set(state => {
        const config = state.apiConfigs[configId]; if (!config) return state;
        const nowISO = (timestamp || new Date()).toISOString();
        const updatedInstanceConf: ApiInstanceConfig = { ...(urlType === 'local' ? config.localApi : config.onlineApi), status, lastChecked: nowISO, error: errorMsg || undefined, };
        if (status === 'online' || status === 'disabled') { delete updatedInstanceConf.error; }
        const updatedConfig = { ...config };
        if (urlType === 'local') { updatedConfig.localApi = updatedInstanceConf; } else { updatedConfig.onlineApi = updatedInstanceConf; }
        if (updatedInstanceConf.error) { updatedConfig.lastError = `${urlType === 'local' ? 'Local' : 'Online'} Error: ${updatedInstanceConf.error}`; }
        else { const otherInstance = urlType === 'local' ? updatedConfig.onlineApi : updatedConfig.localApi; if (!otherInstance.error) { delete updatedConfig.lastError; } else { updatedConfig.lastError = `${urlType === 'local' ? 'Online' : 'Local'} Error: ${otherInstance.error}`; } }
        if (status === 'offline' || status === 'error') { if (!updatedInstanceConf.downtimeStart) { updatedInstanceConf.downtimeStart = nowISO; } }
        else if (status === 'online') { if (updatedInstanceConf.downtimeStart) { delete updatedInstanceConf.downtimeStart; delete updatedInstanceConf.currentDowntimeDuration; } }
        return { apiConfigs: { ...state.apiConfigs, [configId]: updatedConfig } };
      }),

      recordApiDowntimeStart: (apiConfigId, urlType, urlChecked, startTime) => set(state => {
        const newDowntime: ApiDowntimeEvent = { id: uuidv4(), apiConfigId, urlType, urlChecked, startTime: startTime.toISOString(), endTime: null, acknowledged: false, };
        const config = state.apiConfigs[apiConfigId];
        if (config) {
          const instanceToUpdate = urlType === 'local' ? config.localApi : config.onlineApi;
          const updatedInstanceConf: ApiInstanceConfig = { ...instanceToUpdate, downtimeStart: startTime.toISOString(), };
          const updatedConfig = { ...config };
          if (urlType === 'local') updatedConfig.localApi = updatedInstanceConf; else updatedConfig.onlineApi = updatedInstanceConf;
          return { apiDowntimes: [...state.apiDowntimes.filter(d => !(d.apiConfigId === apiConfigId && d.urlType === urlType && d.endTime === null)), newDowntime], apiConfigs: { ...state.apiConfigs, [apiConfigId]: updatedConfig } };
        }
        return { apiDowntimes: [...state.apiDowntimes.filter(d => !(d.apiConfigId === apiConfigId && d.urlType === urlType && d.endTime === null)), newDowntime] };
      }),

      resolveApiDowntimeEvent: (apiConfigId, urlType, endTimeDate) => set(state => {
        const endTimeISO = endTimeDate.toISOString(); let downtimeResolved = false;
        const updatedDowntimes = state.apiDowntimes.map(dt => { if (dt.apiConfigId === apiConfigId && dt.urlType === urlType && dt.endTime === null) { const durationMs = endTimeDate.getTime() - new Date(dt.startTime).getTime(); downtimeResolved = true; return { ...dt, endTime: endTimeISO, durationMinutes: Math.round(durationMs / 60000) }; } return dt; });
        if (!downtimeResolved) return state;
        const config = state.apiConfigs[apiConfigId];
        if (config) {
          const instanceConf = urlType === 'local' ? config.localApi : config.onlineApi;
          if (instanceConf.downtimeStart) {
            const updatedInstanceConf = { ...instanceConf }; delete updatedInstanceConf.downtimeStart; delete updatedInstanceConf.currentDowntimeDuration;
            const updatedConfig = { ...config };
            if (urlType === 'local') updatedConfig.localApi = updatedInstanceConf; else updatedConfig.onlineApi = updatedInstanceConf;
            return { apiDowntimes: updatedDowntimes, apiConfigs: { ...state.apiConfigs, [apiConfigId]: updatedConfig } };
          }
        }
        return { apiDowntimes: updatedDowntimes };
      }),

      loadApiConfigs: (configs) => set({ apiConfigs: configs }),
      loadApiDowntimes: (downtimes) => set({ apiDowntimes: downtimes }),
      clearApiMonitoringData: () => set({ apiConfigs: {}, apiDowntimes: [] }),

      handleAutoBackup: async () => {
        console.log("Performing automated hourly backup...");
        const currentUser = get().currentUser;

        try {
          const now = new Date();
          const localTime = getFormattedTimestamp();
          const sldStoragePrefix = 'sldLayout_';
          const allLayouts: Record<string, SLDLayout> = JSON.parse(JSON.stringify(constantSldLayouts));
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith(sldStoragePrefix)) {
              try {
                const rawLayout = localStorage.getItem(key);
                if (rawLayout) {
                  const parsedLayout = JSON.parse(rawLayout) as SLDLayout;
                  if (parsedLayout?.layoutId) {
                    allLayouts[parsedLayout.layoutId] = parsedLayout;
                  }
                }
              } catch (error) {
                console.warn(`AutoBackup: Could not parse SLD layout from localStorage for key: ${key}`, error);
              }
            }
          }

          const idbData = await exportIdbData();
          const localStorageData: Record<string, any> = {};
          const appLocalStorageKeys = [
            `userDashboardLayout_${appConstants.PLANT_NAME.replace(/\s+/g, '_')}_v2`,
            'user-preferences',
            'last-session',
            'theme',
            `weatherCardConfig_v3.5_compact_${appConstants.PLANT_NAME || 'defaultPlant'}`,
            appConstants.WEBSOCKET_CUSTOM_URL_KEY,
          ];
          appLocalStorageKeys.forEach(key => {
            const item = localStorage.getItem(key);
            if (item !== null) {
              try { localStorageData[key] = JSON.parse(item); } catch { localStorageData[key] = item; }
            }
          });

          const backupData: Partial<BackupFileContent> = {
            backupSchemaVersion: "2.0.0",
            createdAt: now.toISOString(),
            createdBy: 'auto-backup',
            localTime: localTime,
            application: { name: appConstants.APP_NAME, version: appConstants.VERSION },
            plant: { name: appConstants.PLANT_NAME, location: appConstants.PLANT_LOCATION, capacity: appConstants.PLANT_CAPACITY },
            configurations: { dataPointDefinitions: JSON.stringify(rawDataPoints) },
            browserStorage: { indexedDB: idbData, localStorage: localStorageData },
            sldLayouts: allLayouts,
          };

          const jsonData = JSON.stringify(backupData, null, 2);

          await fetch('/api/backup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: jsonData,
          });
          console.log("Automated backup successful.");

        } catch (error) {
          console.error("Automated backup failed:", error);
        }

      },

      loadDynamicDataPoints: async () => {
        try {
          const [mqttRes, extRes] = await Promise.all([
            fetch('/api/mqtt/map'),
            fetch('/api/external-device/map')
          ]);

          const dynamicPoints: any[] = [];

          if (mqttRes.ok) {
            const mqttPoints = await mqttRes.json();
            if (Array.isArray(mqttPoints)) dynamicPoints.push(...mqttPoints);
          }

          if (extRes.ok) {
            const extPoints: any[] = await extRes.json();
            if (Array.isArray(extPoints)) {
              // Transform external points to match DataPoint structure if needed, or just push
              // We need to ensure they have the right category structure
              const formattedExtPoints = extPoints.map(ep => ({
                ...ep,
                category: `External - ${ep.sourceId || 'General'}`, // Category per request
                uiType: ep.uiType || 'display', // Default to display
                label: ep.name,
                dataType: ep.dataType || 'string' // Default
              }));
              dynamicPoints.push(...formattedExtPoints);
            }
          }

          if (dynamicPoints.length > 0) {
            set((state) => {
              const newPointsMap = { ...state.dataPoints };
              dynamicPoints.forEach(dp => {
                if (dp.id) {
                  // If it exists, merge; if not, create.
                  // We construct a valid DataPoint here.
                  newPointsMap[dp.id] = {
                    ...newPointsMap[dp.id], // Keep existing if any (e.g. from static)
                    id: dp.id,
                    name: dp.name || dp.id,
                    uiType: dp.uiType || 'display',
                    label: dp.name || dp.id,
                    nodeId: dp.nodeId || dp.topic || dp.id,
                    dataType: dp.dataType || 'Float',
                    category: dp.category || 'MQTT', // Fallback, but overwritten for Ext
                    unit: dp.unit,
                    factor: dp.factor,
                    isWritable: false,
                  } as DataPoint;
                }
              });
              return { dataPoints: newPointsMap };
            });
          }
        } catch (e) {
          console.error("Failed to load dynamic data points", e);
        }
      },

      isMqttVisible: true, // Initial state for MQTT visibility
      isExternalDevicesVisible: true, // Initial state for External Devices visibility

      setMqttStatus: (status, error) => set({ mqttStatus: status }),
      setLastMqttMessage: (msg) => set({ lastMqttMessage: msg }),
      setLastWebSocketMessage: (source, timestamp) => set({ lastWebSocketMessage: { source, timestamp } }),
      toggleMqttVisibility: () => set((state) => ({ isMqttVisible: !state.isMqttVisible })),
      toggleExternalDevicesVisibility: () => set((state) => ({ isExternalDevicesVisible: !state.isExternalDevicesVisible })),

      isPlcVisible: true,
      isDbVisible: true,
      togglePlcVisibility: () => set((state) => ({ isPlcVisible: !state.isPlcVisible })),
      toggleDbVisibility: () => set((state) => ({ isDbVisible: !state.isDbVisible })),

    }),
    {
      name: 'app-user-session-storage',
      storage: createJSONStorage(() => safeLocalStorage),
      // `partialize` tells `persist` what to save. This is the robust fix.
      partialize: (state: FullStoreState) => {
        // This destructuring cleanly separates the persisted state from all functions.
        const {
          // Actions to explicitly ignore
          updateOpcUaNodeValues,
          setDataPoints,
          addDataPoint,
          updateDataPoint,
          removeDataPoint,
          toggleEditMode,
          setCurrentUser,
          logout,
          setSelectedElementForDetails,
          updateNodeConfig,
          setSoundEnabled,
          setActiveAlarms,
          setWebSocketStatus,
          addApiConfig,
          updateApiConfig,
          removeApiConfig,
          setApiInstanceStatus,
          recordApiDowntimeStart,
          resolveApiDowntimeEvent,
          loadApiConfigs,
          loadApiDowntimes,
          clearApiMonitoringData,
          handleAutoBackup,
          sendChatPrompt,
          clearChatHistory,
          // Transient state to explicitly ignore
          sendJsonMessage,
          setSendJsonMessage,
          requestWithResponse,
          setRequestWithResponse,
          // State to explicitly ignore
          opcUaNodeValues,
          mqttStatus,
          lastMqttMessage,
          // ...rest now contains only the AppState we want to save
          ...rest
        } = state;
        return rest;
      },
    }
  )
);

// Convenience hooks (no changes needed)
export const useIsEditMode = () => useAppStore((state) => state.isEditMode);
export const useCurrentUser = () => useAppStore((state) => state.currentUser);
export const useCurrentUserRole = () => useAppStore((state) => state.currentUser?.role);
export const useSelectedElementForDetails = () => useAppStore((state) => state.selectedElementForDetails);
export const useSoundEnabled = () => useAppStore((state) => state.soundEnabled);
export const useActiveAlarms: () => ActiveAlarm[] = () => useAppStore((state) => state.activeAlarms);
export const useApiConfigs = () => useAppStore((state) => state.apiConfigs);
export const useApiDowntimes = () => useAppStore((state) => state.apiDowntimes);
export const useWebSocketStatus = () => useAppStore((state) => ({ isConnected: state.isWebSocketConnected, activeUrl: state.activeWebSocketUrl, }));
export const useSendJsonMessage = () => useAppStore((state) => state.sendJsonMessage);
export const useOpcUaNodeValue = (nodeId: string | undefined): string | number | boolean | undefined =>
  useAppStore(useCallback((state) => nodeId ? state.opcUaNodeValues[nodeId] : undefined, [nodeId]));