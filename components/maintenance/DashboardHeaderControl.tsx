"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { Clock } from "lucide-react";
import { useRouter } from 'next/navigation';

import { PLANT_NAME } from '@/config/constants';
import PlcConnectionStatus from '@/app/DashboardData/PlcConnectionStatus';
import WebSocketStatus from '@/app/DashboardData/WebSocketStatus';
import DatabaseStatus from "@/app/DashboardData/DatabaseStatus";
import SoundToggle from '@/app/DashboardData/SoundToggle';
import ThemeToggle from '@/app/DashboardData/ThemeToggle';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

interface DashboardHeaderControlProps {
    plcStatus: 'online' | 'offline' | 'disconnected';
    dbStatus: 'online' | 'offline' | 'disconnected';
    isConnected: boolean;
    connectWebSocket: () => void;
    onClickWsStatus: () => void;
    currentTime: string;
    delay: number;
    version?: string;
}

export const DashboardHeaderControl: React.FC<DashboardHeaderControlProps> = React.memo(
    ({
        plcStatus,
        dbStatus,
        isConnected,
        connectWebSocket,
        onClickWsStatus,
        currentTime,
        delay,
        version,
    }) => {
        // const router = useRouter(); // Removed unused

        return (
            <header className="mb-6">
                <motion.div
                    className="flex flex-col sm:flex-row justify-between items-center mb-2 md:mb-4 gap-4 pt-3"
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                >
                    <div className="flex items-center gap-2">
                        <div className="md:hidden">
                            <SidebarTrigger className="-ml-1" />
                        </div>
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-center sm:text-left bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
                            {PLANT_NAME}
                        </h1>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-center">
                        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                            <PlcConnectionStatus status={plcStatus} />
                        </motion.div>
                        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                            <DatabaseStatus status={dbStatus} />
                        </motion.div>
                        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                            <WebSocketStatus
                                isConnected={isConnected}
                                onClick={onClickWsStatus}
                                delay={delay}
                            />
                        </motion.div>
                        <div className="bg-muted/50 p-1 rounded-full flex items-center gap-1">
                            <SoundToggle />
                            <ThemeToggle />
                        </div>
                    </div>
                </motion.div>

                <motion.div
                    className="text-xs text-muted-foreground mb-4 flex flex-col sm:flex-row justify-between items-center gap-2 border-b pb-4"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2, duration: 0.5 }}
                >
                    <div className="flex items-center gap-2">
                        <Clock className="h-3 w-3" />
                        <span className="font-mono">{currentTime}</span>
                        <div className="h-3 w-[1px] bg-border mx-1" />

                        {isConnected ? (
                            <TooltipProvider delayDuration={100}>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <span
                                            className={`font-mono cursor-default px-1.5 py-0.5 rounded text-xs transition-colors ${delay < 3000
                                                ? "text-green-700 bg-green-100 dark:text-green-300 dark:bg-green-900/50"
                                                : delay < 10000
                                                    ? "text-yellow-700 bg-yellow-100 dark:text-yellow-300 dark:bg-yellow-900/50"
                                                    : "text-red-700 bg-red-100 dark:text-red-300 dark:bg-red-900/50"
                                                }`}
                                        >
                                            {delay > 30000
                                                ? ">30s lag"
                                                : `${(delay / 1000).toFixed(1)}s lag`}
                                        </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>Last data received {delay} ms ago</p>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        ) : (
                            <Button
                                variant="link"
                                size="sm"
                                className="px-0 py-0 h-auto text-xs text-red-500 hover:text-red-600"
                                onClick={() => connectWebSocket()}
                                title="Attempt manual WebSocket reconnection"
                            >
                                Disconnected (Retry)
                            </Button>
                        )}
                    </div>
                    <span className="font-mono text-[10px] opacity-50">v{version || "1.0.0"}</span>
                </motion.div>
            </header>
        );
    }
);
DashboardHeaderControl.displayName = 'DashboardHeaderControl';
