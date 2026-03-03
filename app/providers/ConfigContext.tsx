'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { AppConfig } from '@/types/config';

interface ConfigContextType {
    config: AppConfig | null;
    isLoading: boolean;
    error: string | null;
    refreshConfig: () => Promise<void>;
}

const ConfigContext = createContext<ConfigContextType | undefined>(undefined);

export const ConfigProvider = ({ children }: { children: ReactNode }) => {
    const [config, setConfig] = useState<AppConfig | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchConfig = async () => {
        setIsLoading(true);
        try {
            const response = await fetch('/api/config/backup'); // Fetch unified backup as the full config
            if (!response.ok) {
                throw new Error('Failed to load configuration');
            }
            const data = await response.json();
            setConfig(data);
            setError(null);
        } catch (err) {
            console.error('Error loading config:', err);
            setError(err instanceof Error ? err.message : 'Unknown error');
            // Fallback or empty config could be set here if needed
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchConfig();
    }, []);

    return (
        <ConfigContext.Provider value={{ config, isLoading, error, refreshConfig: fetchConfig }}>
            {children}
        </ConfigContext.Provider>
    );
};

export const useConfig = () => {
    const context = useContext(ConfigContext);
    if (context === undefined) {
        throw new Error('useConfig must be used within a ConfigProvider');
    }
    return context;
};
