'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Radio, Wifi } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWebSocket } from '@/hooks/useWebSocketListener';

interface ExternalDeviceStatus {
    id: string;
    active: boolean;
}

const ExternalDataStatus: React.FC = () => {
    const { lastJsonMessage } = useWebSocket();
    const [activeDevices, setActiveDevices] = useState<Set<string>>(new Set());

    useEffect(() => {
        if (lastJsonMessage && typeof lastJsonMessage === 'object' && 'type' in lastJsonMessage) {
            const msg = lastJsonMessage as any;
            if (msg.type === 'external-device-status' && msg.payload) {
                const { id, active } = msg.payload;
                setActiveDevices(prev => {
                    const newSet = new Set(prev);
                    if (active) {
                        newSet.add(id);
                    } else {
                        newSet.delete(id);
                    }
                    return newSet;
                });
            }
        }
    }, [lastJsonMessage]);

    if (activeDevices.size === 0) {
        return null; // Hide if no active devices
    }

    const deviceList = Array.from(activeDevices).join(', ');
    const deviceCount = activeDevices.size;

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
            <TooltipProvider delayDuration={100}>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <div
                            className={cn(
                                'flex items-center gap-2 pl-2 pr-3 py-1 rounded-full text-xs sm:text-sm font-medium transition-colors',
                                'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300'
                            )}
                        >
                            <motion.div
                                animate={{ scale: [1, 1.2, 1], opacity: [1, 0.8, 1] }}
                                transition={{ duration: 1.5, repeat: Infinity }}
                            >
                                <Radio className="h-4 w-4" />
                            </motion.div>
                            <span>Ext. Data ({deviceCount})</span>
                        </div>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>Receiving data from external devices:</p>
                        <p className="font-mono text-xs mt-1">{deviceList}</p>
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
        </motion.div>
    );
};

export default ExternalDataStatus;
