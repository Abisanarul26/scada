'use client';
import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { toast } from 'sonner';
import { isOnboardingComplete, saveOnboardingData as saveIdbOnboardingData } from '@/lib/idb-store';
import { useRouter } from 'next/navigation';
import { AppConfig, DataPointConfig, MqttConfig, ExternalDevicesConfig, NotificationConfig, AiConfig, PlantConfig, DbApiConfig, OpcUaConfig, PlantType, WeatherConfig, PowerGraphConfig, Snap7Config } from '@/types/config';
import { PLANT_NAME, PLANT_LOCATION, PLANT_TYPE, PLANT_CAPACITY_WATTS } from '@/config/constants';

// Define the new steps enum based on approved plan
export enum OnboardingStep {
  WelcomeSource = 0,
  SystemConfig = 1, // Merged Plant Info
  SourceSelection = 2, // NEW: Checkbox selection
  // Dynamic steps follow...
  // We'll handle dynamic routing in the Client component, 
  // but we need a fixed end anchor or just use number logic.
  // Let's keep the Enum primarily for the fixed start/end, or generic "ConfigSteps".
  // Actually, standardizing on a linear index is better if steps are dynamic.
  // But for compatibility with existing code, let's keep the Enum keys but rely on `totalSteps` calculated dynamically.
  ConnectivityHub = 3, // Legacy name, will become dynamic
  DataDiscovery = 4,
  AiSetup = 5,
  WeatherSetup = 6, // New
  SldSetup = 7, // New
  PowerGraphSetup = 8, // New
  FinalOverview = 9,
}

export interface OnboardingContextType {
  currentStep: number; // Changed to number for dynamic flexibility
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (step: number) => void;
  totalSteps: number;
  onboardingData: AppConfig;

  // Wizard State
  sourceType: 'fresh' | 'github' | 'import' | null;
  setSourceType: (type: 'fresh' | 'github' | 'import') => void;

  selectedSources: string[];
  setSelectedSources: (sources: string[]) => void;
  toggleSource: (source: string) => void;

  // Config Parts
  plantConfig: PlantConfig;
  setPlantConfig: (config: PlantConfig) => void;

  dataPointsConfig: DataPointConfig[];
  setDataPointsConfig: (config: DataPointConfig[]) => void;

  // Enhanced MQTT Config
  mqttConfig: MqttConfig;
  setMqttConfig: (config: MqttConfig) => void;

  externalDevicesConfig: ExternalDevicesConfig;
  setExternalDevicesConfig: (config: ExternalDevicesConfig) => void;

  notificationsConfig: NotificationConfig;
  setNotificationsConfig: (config: NotificationConfig) => void;

  aiConfig: AiConfig;
  setAiConfig: (config: AiConfig) => void;

  // DB API Config
  dbApiConfig: DbApiConfig;
  setDbApiConfig: (config: DbApiConfig) => void;

  // OPC UA Config
  opcUaConfig: OpcUaConfig;
  setOpcUaConfig: (config: OpcUaConfig) => void;

  // Snap7 Config
  snap7Config: Snap7Config;
  setSnap7Config: (config: Snap7Config) => void;

  // New Configs
  weatherConfig: WeatherConfig;
  setWeatherConfig: (config: WeatherConfig) => void;

  powerGraphConfig: PowerGraphConfig;
  setPowerGraphConfig: (config: PowerGraphConfig) => void;

  // Actions
  downloadFromGithub: (folderPath: string) => Promise<void>;
  importBackup: (file: File) => Promise<void>;
  loadBackup: (backupname: string) => Promise<void>;
  completeOnboarding: () => Promise<void>;

  // Edit Mode
  isEditMode: boolean;
  setIsEditMode: (mode: boolean) => void;
  loadConfigIntoState: (config: AppConfig) => void;

  isSaving: boolean;

  // Dynamic Calculation helper
  dynamicTotalSteps: number;
  setDynamicTotalSteps: (num: number) => void;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export const OnboardingProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [dynamicTotalSteps, setDynamicTotalSteps] = useState(6);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);

  const [sourceType, setSourceType] = useState<'fresh' | 'github' | 'import' | null>(null);
  const [selectedSources, setSelectedSources] = useState<string[]>(['opcua']); // Default to OPC UA

  const toggleSource = (source: string) => {
    setSelectedSources(prev =>
      prev.includes(source) ? prev.filter(s => s !== source) : [...prev, source]
    );
  };

  // State for configs
  // Helper to parse location from constant
  const parseLocation = (loc: string) => {
    if (!loc) return { city: '', country: '' };
    const parts = loc.split(',').map(s => s.trim());
    return {
      city: parts[0] || '',
      country: parts.slice(1).join(', ') || ''
    };
  };

  // Helper to infer plant type
  const inferPlantType = (typeRaw: string, nameRaw: string): PlantType => {
    let t = typeRaw ? typeRaw.toLowerCase() : '';
    const n = nameRaw ? nameRaw.toLowerCase() : '';

    if (t.includes('mini') && t.includes('grid')) return 'mini-grid';
    if (t.includes('micro') && t.includes('grid')) return 'micro-grid';
    if (t === 'solar' || t === 'wind') return t as PlantType;

    // Fallback to name
    if (n.includes('solar')) return 'solar';
    if (n.includes('wind')) return 'wind';
    if (n.includes('mini') && n.includes('grid')) return 'mini-grid';
    if (n.includes('micro') && n.includes('grid')) return 'micro-grid';

    return 'other';
  };

  const initialLocation = parseLocation(PLANT_LOCATION);
  const initialType = inferPlantType(PLANT_TYPE, PLANT_NAME);

  const [plantConfig, setPlantConfig] = useState<PlantConfig>({
    name: PLANT_NAME || 'My Generic Plant',
    city: initialLocation.city || 'Unknown',
    country: initialLocation.country || 'Unknown',
    type: initialType,
    capacityKw: PLANT_CAPACITY_WATTS ? (PLANT_CAPACITY_WATTS / 1000) : 100
  });

  const [dataPointsConfig, setDataPointsConfig] = useState<DataPointConfig[]>([]);

  // Enhanced MQTT State
  const [mqttConfig, setMqttConfig] = useState<MqttConfig>({
    brokerUrl: 'mqtt://localhost',
    port: 1883,
    topic: 'scada/data',
    topics: ['scada/data'],
    username: '',
    password: '',
    enabled: true
  });

  const [externalDevicesConfig, setExternalDevicesConfig] = useState<ExternalDevicesConfig>({ devices: [] });

  const [notificationsConfig, setNotificationsConfig] = useState<NotificationConfig>({
    email: { enabled: false, recipients: [] },
    sms: { enabled: false, phoneNumbers: [] }
  });

  const [aiConfig, setAiConfig] = useState<AiConfig>({
    enabled: false,
    assets: { solar: false, wind: false, battery: false, grid: false, generator: false },
    mappings: { generationIds: [], usageIds: [] },
    pointOverrides: {},
    features: { anomalyDetection: false, forecasting: false, chatbot: false },
    promptSettings: { maxSentences: 5, insightFocus: 'today' }
  });

  const [dbApiConfig, setDbApiConfig] = useState<DbApiConfig>({
    baseUrl: 'http://localhost:8003',
    enabled: false,
    endpoints: {
      readOne: '/read-one',
      readAll: '/read-all',
      readRange: '/read-range',
      writeNode: '/write-node',
      status: '/db-status'
    }
  });

  const [opcUaConfig, setOpcUaConfig] = useState<OpcUaConfig>({
    endpointUrl: 'opc.tcp://localhost:4840',
    enabled: false,
    securityMode: 'None'
  });

  const [snap7Config, setSnap7Config] = useState<Snap7Config>({
    enabled: false,
    ip: '192.168.1.10',
    rack: 0,
    slot: 2,
    interval: 1000
  });

  const [weatherConfig, setWeatherConfig] = useState<WeatherConfig>({
    enabled: false,
    provider: 'openweather'
  });

  const [powerGraphConfig, setPowerGraphConfig] = useState<PowerGraphConfig>({
    enabled: true,
    mainLineColor: '#3b82f6',
    secondaryLineColor: '#10b981',
    showGrid: true,
    generationPoints: [],
    loadPoints: []
  });

  const nextStep = () => setCurrentStep(prev => prev + 1);
  const prevStep = () => setCurrentStep(prev => prev - 1);
  const goToStep = (step: number) => setCurrentStep(step);

  const downloadFromGithub = useCallback(async (folderPath: string) => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/onboarding/github/download', {
        method: 'POST',
        body: JSON.stringify({ folderPath })
      });
      if (!res.ok) throw new Error('Download failed');
      toast.success(`Downloaded config from ${folderPath}`);
      nextStep();
    } catch (e) {
      toast.error('Failed to download config');
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  }, []);

  const loadConfigIntoState = useCallback((config: AppConfig) => {
    setPlantConfig(config.plant || {});
    setMqttConfig(config.mqtt || {});
    setExternalDevicesConfig(config.externalDevices || { devices: [] });
    setNotificationsConfig(config.notifications || { email: { enabled: false, recipients: [] }, sms: { enabled: false, phoneNumbers: [] } });
    setAiConfig(config.ai || { enabled: false, assets: {}, mappings: { generationIds: [], usageIds: [] }, pointOverrides: {}, features: {}, promptSettings: { maxSentences: 5, insightFocus: 'today' } });
    setDataPointsConfig(config.dataPoints || []);
    if (config.weather) setWeatherConfig(config.weather);
    if (config.powerGraph) setPowerGraphConfig(config.powerGraph);
    if (config.snap7) setSnap7Config(config.snap7);

    // Auto-select sources based on config presence/enabled
    const sources = ['opcua'];
    if (config.mqtt?.enabled) sources.push('mqtt');
    if (config.externalDevices?.devices?.length > 0) sources.push('external');
    if (config.snap7?.enabled) sources.push('snap7');
    if (config.settings?.dbEnabled) sources.push('db'); // Mock check
    setSelectedSources(sources);

    setIsEditMode(true);
  }, []);

  const loadBackup = useCallback(async (backupName: string) => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/onboarding/backups?name=${backupName}`);
      if (!res.ok) throw new Error("Failed to fetch backup");
      const config = await res.json();
      loadConfigIntoState(config);
    } catch (e) {
      toast.error("Error loading backup");
    } finally {
      setIsSaving(false);
    }
  }, [loadConfigIntoState]);

  const importBackup = useCallback(async (file: File) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const content = JSON.parse(e.target?.result as string);
        loadConfigIntoState(content);
        setSourceType('import');
        toast.success('Backup loaded. You can now edit the configuration.');
        nextStep();
      } catch (err) {
        toast.error('Invalid backup file');
      }
    };
    reader.readAsText(file);
  }, [loadConfigIntoState, nextStep]);

  const completeOnboarding = useCallback(async () => {
    setIsSaving(true);
    let successCount = 0;
    const errors: string[] = [];

    try {
      const masterConfig = {
        plantName: plantConfig.name,
        plantLocation: `${plantConfig.city}, ${plantConfig.country}` || 'Unknown',
        plantType: plantConfig.type,
        plantCapacity: String(plantConfig.capacityKw),
        opcUaEndpointOffline: opcUaConfig.endpointUrl,
        configuredDataPoints: dataPointsConfig,
        onboardingCompleted: true,
        version: '2.1.0',
        updatedAt: new Date().toISOString(),
        weather: weatherConfig,
        powerGraph: powerGraphConfig
      };

      const results = await Promise.allSettled([
        fetch('/api/config/plant', { method: 'POST', body: JSON.stringify(plantConfig) }).then(async r => { if (!r.ok) throw new Error("Plant Config: " + r.statusText); }),
        fetch('/api/config/mqtt', { method: 'POST', body: JSON.stringify(mqttConfig) }).then(async r => { if (!r.ok) throw new Error("MQTT Config: " + r.statusText); }),
        fetch('/api/config/externalDevices', { method: 'POST', body: JSON.stringify(externalDevicesConfig) }).then(async r => { if (!r.ok) throw new Error("External Devices: " + r.statusText); }),
        fetch('/api/config/notifications', { method: 'POST', body: JSON.stringify(notificationsConfig) }).then(async r => { if (!r.ok) throw new Error("Notifications: " + r.statusText); }),
        fetch('/api/config/ai', { method: 'POST', body: JSON.stringify(aiConfig) }).then(async r => { if (!r.ok) throw new Error("AI Agent: " + r.statusText); }),
        fetch('/api/config/snap7', { method: 'POST', body: JSON.stringify(snap7Config) }).then(async r => { if (!r.ok) throw new Error("Snap7 Config: " + r.statusText); }),
        fetch('/api/config/dataPoints', { method: 'POST', body: JSON.stringify(dataPointsConfig) }).then(async r => { if (!r.ok) throw new Error("Data Points: " + r.statusText); }),
        fetch('/api/onboarding/save-config', { method: 'POST', body: JSON.stringify(masterConfig) }).then(async r => { if (!r.ok) throw new Error("Master Config: " + r.statusText); }),
        // New endpoints for weather/graph? Or just assume they're in masterConfig's big file?
        // Ideally individual files check if we need them.
        // For now, saving them to masterConfig is "saving". 
        // But the app might read them from specific JSONs too.
        // Let's create dummy fetches for specific if needed, but masterConfig should be enough for "AppConfig".
      ]);

      results.forEach((result) => {
        if (result.status === 'fulfilled') {
          successCount++;
        } else {
          errors.push(result.reason.message || "Unknown error");
        }
      });

      if (errors.length > 0) {
        console.error("Onboarding Save Errors:", errors);
        toast.error("Some configurations failed to save", {
          description: errors.join(", "),
          duration: 5000
        });
        if (errors.some(e => e.includes("Plant Config"))) return;
        return;
      }


      // Ensure local state is also updated immediately (redundancy for current device)
      // We strip the completed flag as saveOnboardingData adds it
      const { onboardingCompleted, ...localSaveData } = masterConfig;
      await saveIdbOnboardingData(localSaveData as any);

      toast.success("Configuration Completed Successfully!");
      await new Promise(r => setTimeout(r, 500));
      router.push('/dashboard');
    } catch (e) {
      console.error("Critical onboarding error:", e);
      toast.error("Critical Failure", { description: "An unexpected error occurred during save." });
    } finally {
      setIsSaving(false);
    }
  }, [plantConfig, mqttConfig, externalDevicesConfig, notificationsConfig, aiConfig, dataPointsConfig, opcUaConfig, weatherConfig, powerGraphConfig, router]);

  return (
    <OnboardingContext.Provider value={{
      currentStep, nextStep, prevStep, goToStep,
      sourceType, setSourceType,
      selectedSources, setSelectedSources, toggleSource,
      plantConfig, setPlantConfig,
      dataPointsConfig, setDataPointsConfig,
      mqttConfig, setMqttConfig,
      externalDevicesConfig, setExternalDevicesConfig,
      notificationsConfig, setNotificationsConfig,
      aiConfig, setAiConfig,
      dbApiConfig, setDbApiConfig,
      opcUaConfig, setOpcUaConfig,
      snap7Config, setSnap7Config,
      weatherConfig, setWeatherConfig,
      powerGraphConfig, setPowerGraphConfig,
      downloadFromGithub, importBackup, loadBackup, completeOnboarding, isSaving,
      isEditMode, setIsEditMode, loadConfigIntoState,
      totalSteps: dynamicTotalSteps,
      dynamicTotalSteps, setDynamicTotalSteps,
      onboardingData: {
        plant: plantConfig,
        mqtt: mqttConfig,
        externalDevices: externalDevicesConfig,
        snap7: snap7Config,
        notifications: notificationsConfig,
        ai: aiConfig,
        dataPoints: dataPointsConfig || [],
        sld: { nodes: [], edges: [] },
        weather: weatherConfig,
        powerGraph: powerGraphConfig,
        settings: {}
      }
    }}>
      {children}
    </OnboardingContext.Provider>
  );
};

export const useOnboarding = () => {
  const context = useContext(OnboardingContext);
  if (context === undefined) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
};
