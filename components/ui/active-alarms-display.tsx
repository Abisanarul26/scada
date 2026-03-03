
"use client";

import React, { useEffect, useState, useRef } from 'react';
import { useAppStore } from '@/stores/appStore';
import { XCircle, AlertTriangle, CheckCircle2, BellOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

export function ActiveAlarmsDisplay() {
    const { activeAlarms, removeActiveAlarm, soundEnabled } = useAppStore();
    const [criticalAlarms, setCriticalAlarms] = useState<typeof activeAlarms>([]);

    // Audio Ref
    const audioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        // Filter for critical only for this full screen view?
        // Or do we show all unacknowledged? 
        // Plan says "Critical alarm exists -> Show Full Screen".
        const criticals = activeAlarms.filter(a => a.originalRuleDetails.severity?.toLowerCase() === 'critical' && !a.acknowledged);
        setCriticalAlarms(criticals);
    }, [activeAlarms]);

    useEffect(() => {
        if (criticalAlarms.length > 0 && soundEnabled) {
            // Play Loop
            if (!audioRef.current) {
                audioRef.current = new Audio('/sounds/alarm_loop.mp3');
                audioRef.current.loop = true;
            }
            audioRef.current.play().catch(e => console.warn("Alarm audio play failed", e));
        } else {
            // Stop Loop
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }
        }

        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }
        }
    }, [criticalAlarms.length, soundEnabled]);

    const handleAcknowledge = (id: string | number) => {
        removeActiveAlarm(String(id));
    };

    const handleAcknowledgeAll = () => {
        criticalAlarms.forEach(a => removeActiveAlarm(String(a.id)));
    };

    return (
        <AnimatePresence>
            {criticalAlarms.length > 0 && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-red-950/90 backdrop-blur-md p-4"
                >
                    <div className="max-w-3xl w-full bg-background border-4 border-red-600 rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

                        {/* Header */}
                        <div className="bg-red-600 text-white p-6 flex items-center justify-between animate-pulse">
                            <div className="flex items-center gap-4">
                                <AlertTriangle className="w-12 h-12" />
                                <div>
                                    <h1 className="text-3xl font-bold tracking-tight">CRITICAL ALARM(S) ACTIVE</h1>
                                    <p className="text-red-100 font-medium text-lg">Immediate Attention Required</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {!soundEnabled && <BellOff className="w-6 h-6 opacity-75" />}
                                <span className="text-4xl font-black">{criticalAlarms.length}</span>
                            </div>
                        </div>

                        {/* List */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-background">
                            {criticalAlarms.map(alarm => (
                                <div key={alarm.id} className="border-l-4 border-red-500 bg-red-50/50 dark:bg-red-900/10 p-4 rounded-r-md flex flex-col md:flex-row md:items-center justify-between gap-4">
                                    <div className="flex-1">
                                        <h3 className="text-xl font-semibold text-red-700 dark:text-red-400">{alarm.originalRuleDetails.name}</h3>
                                        <p className="text-lg mt-1">{alarm.originalRuleDetails.message}</p>
                                        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                                            <span>Value: <span className="font-mono font-bold text-foreground">{alarm.currentValue}</span></span>
                                            <span>Time: {alarm.triggeredAt.toLocaleTimeString()}</span>
                                        </div>
                                    </div>
                                    <Button
                                        size="lg"
                                        onClick={() => handleAcknowledge(alarm.id)}
                                        className="bg-red-600 hover:bg-red-700 text-white shrink-0"
                                    >
                                        <CheckCircle2 className="w-5 h-5 mr-2" />
                                        Acknowledge
                                    </Button>
                                </div>
                            ))}
                        </div>

                        {/* Footer */}
                        <div className="p-6 bg-muted/50 border-t flex justify-end">
                            <Button
                                variant="destructive"
                                size="lg"
                                className="w-full md:w-auto text-lg py-6"
                                onClick={handleAcknowledgeAll}
                            >
                                <CheckCircle2 className="w-6 h-6 mr-2" />
                                ACKNOWLEDGE ALL & SILENCE
                            </Button>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
