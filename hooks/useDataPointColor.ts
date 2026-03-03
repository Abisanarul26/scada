import { useMemo } from 'react';
import { DataPoint } from '@/types/config';

export type StatusColor = 'green' | 'yellow' | 'orange' | 'red' | 'unknown';

export const useDataPointColor = (value: any, config: DataPoint): { color: StatusColor, isCritical: boolean } => {
    return useMemo(() => {
        if (value === null || value === undefined) {
            return { color: 'unknown', isCritical: false };
        }

        // Boolean/String Logic
        if (typeof value === 'boolean') {
            return { color: value ? 'green' : 'red', isCritical: false };
        }

        if (typeof value === 'string') {
            const upper = value.toUpperCase();
            if (['ON', 'TRUE', 'NOMINAL', 'RUNNING', 'ONLINE'].includes(upper)) return { color: 'green', isCritical: false };
            if (['OFF', 'FALSE', 'TRIPPED', 'STOPPED', 'OFFLINE'].includes(upper)) return { color: 'red', isCritical: false };
            if (['FAULT', 'ERROR', 'ALARM', 'CRITICAL'].includes(upper)) return { color: 'red', isCritical: true };
            if (['WARNING', 'HIGH', 'LOW'].includes(upper)) return { color: 'orange', isCritical: false };

            const num = parseFloat(value);
            if (isNaN(num)) return { color: 'unknown', isCritical: false };
            value = num; // Continue as number
        }

        // Numeric Logic
        if (typeof value === 'number') {
            const numVal = value;
            // Simple Threshold Logic for Demo/MVP
            // In a real app, we'd parse specific rules from the config or use `min`/`max` intelligently

            // If explicit error thresholds existed in DataPoint, we'd use them.
            // For now, let's assume if it's strictly outside min/max it's "orange/red"
            if (config.min !== undefined && config.max !== undefined) {
                if (numVal < config.min || numVal > config.max) {
                    return { color: 'yellow', isCritical: false };
                }
            }

            // Default to green for valid numbers within range (or if no range)
            return { color: 'green', isCritical: false };
        }

        return { color: 'unknown', isCritical: false };
    }, [value, config]);
};
