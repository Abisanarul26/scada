import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Database,
    Wifi,
    WifiOff,
    HardDrive,
    ServerOff,
    PlugZap,
    Server,
    Activity,
    ChevronLeft,
    ChevronRight,
    MoreHorizontal,
    Bot
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger
} from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { ExternalDeviceStatus } from '@/components/ExternalDeviceStatus';
import MqttConnectionStatus from '@/app/DashboardData/MqttConnectionStatus';
import { useAppStore } from '@/stores/appStore'; // ADDED

interface ConnectivityBarProps {
    plcStatus: 'online' | 'offline' | 'disconnected';
    dbStatus: 'online' | 'offline' | 'disconnected';
    mqttStatus: string;
    aiStatus?: 'online' | 'offline';
    wsConnected: boolean;
    wsDelay: number;
    mqttDelay?: number;
    wsAddress?: string;
    onWsClick?: () => void;
    onDbClick?: () => void;
}

const itemVariants = {
    hidden: { opacity: 0, scale: 0.8, width: 0, margin: 0, padding: 0 },
    visible: { opacity: 1, scale: 1, width: 'auto', margin: 0, padding: '0.375rem 0.75rem' }, // padding matches py-1.5 px-3
    exit: { opacity: 0, scale: 0.8, width: 0, margin: 0, padding: 0 }
};

const StatusPill = ({
    label,
    status,
    icon: Icon,
    detail,
    subDetail,
    onClick,
    className,
    variant
}: {
    label: string,
    status: 'success' | 'warning' | 'error' | 'neutral',
    icon: any,
    detail?: string,
    subDetail?: string,
    onClick?: () => void,
    className?: string,
    variant?: 'plc' | 'db' | 'ws' | 'ai'
}) => {
    const colorStyles = {
        // Distinct Color Palettes (Subtle/Glassmorphism)
        // PLC: Amber/Orange
        plc: {
            success: "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20",
            warning: "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20 animate-pulse",
            error: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
            neutral: "bg-slate-100 text-slate-800 dark:bg-slate-800/60 dark:text-slate-300 border-slate-200 dark:border-slate-700",
        },
        // DB: Blue/Indigo
        db: {
            success: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
            warning: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
            error: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
            neutral: "bg-slate-100 text-slate-800 dark:bg-slate-800/60 dark:text-slate-300 border-slate-200 dark:border-slate-700",
        },
        // WS: Emerald/Teal
        ws: {
            success: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
            warning: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20",
            error: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
        },
        // AI: Violet/Purple
        ai: {
            success: "bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20",
            warning: "bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20 animate-pulse",
            error: "bg-slate-500/10 text-slate-500 border-slate-500/20",
            neutral: "bg-slate-100 text-slate-800 border-slate-200"
        }
    };
    const neutralStyle = "bg-gray-500/10 text-gray-700 dark:text-gray-400 border-gray-500/20";

    const currentPalette = variant ? colorStyles[variant] : colorStyles.ws;
    const styleClass = status === 'neutral'
        ? neutralStyle
        : currentPalette[status as keyof typeof currentPalette] || currentPalette.error;

    return (
        <TooltipProvider delayDuration={200}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <motion.div
                        layout
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8, width: 0, padding: 0 }}
                        className={cn(
                            "flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-help transition-all hover:brightness-95 select-none whitespace-nowrap",
                            styleClass,
                            onClick && "cursor-pointer hover:ring-2 ring-offset-1 ring-offset-background ring-opacity-50",
                            className
                        )}
                        onClick={onClick}
                    >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline-block">{label}</span>
                        {subDetail && <span className="opacity-70 font-mono text-[10px] ml-0.5 border-l pl-2 border-current/20">{subDetail}</span>}
                    </motion.div>
                </TooltipTrigger>
                <TooltipContent className="text-xs" side="bottom">
                    <p className="font-semibold">{label}</p>
                    {detail && <p className="text-muted-foreground mt-1">{detail}</p>}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
};

export const ConnectivityBar: React.FC<ConnectivityBarProps> = ({
    plcStatus,
    dbStatus,
    mqttStatus,
    aiStatus,
    wsConnected,
    wsDelay,
    mqttDelay,
    wsAddress,
    onWsClick,
    onDbClick
}) => {
    const [isCollapsed, setIsCollapsed] = useState(false);
    const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null);
    const collapseTimerRef = useRef<NodeJS.Timeout | null>(null);

    const isMqttVisible = useAppStore(state => state.isMqttVisible);
    const isExternalDevicesVisible = useAppStore(state => state.isExternalDevicesVisible);
    const isPlcVisible = useAppStore(state => state.isPlcVisible);
    const isDbVisible = useAppStore(state => state.isDbVisible);

    // Activity Tracking
    const resetInactivityTimer = () => {
        if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
        // Collapse after 1 minute of inactivity
        inactivityTimerRef.current = setTimeout(() => {
            setIsCollapsed(true);
        }, 60000);
    };

    // Auto-hide expanded state after 10s
    const startCollapseTimer = () => {
        if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
        collapseTimerRef.current = setTimeout(() => {
            setIsCollapsed(true);
        }, 10000); // User requested 10 seconds
    };

    useEffect(() => {
        // Initial timer start
        resetInactivityTimer();

        // Listeners for activity
        const handleActivity = () => {
            resetInactivityTimer();
            if (isCollapsed) return; // If already collapsed, don't auto-expand on move, only on click?
            // Actually, if we just move mouse, we prolong the active state.
        };

        window.addEventListener('mousemove', handleActivity);
        window.addEventListener('click', handleActivity);
        window.addEventListener('keydown', handleActivity);

        return () => {
            window.removeEventListener('mousemove', handleActivity);
            window.removeEventListener('click', handleActivity);
            window.removeEventListener('keydown', handleActivity);
            if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
            if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
        };
    }, [isCollapsed]);

    const handleExpandInteraction = () => {
        setIsCollapsed(false);
        // After expanding, start the 10s timer to auto-hide if they don't interact?
        // User said: "after 10 seconds need to hide all inactive headers"
        startCollapseTimer();
    };

    // Status Logic
    const getPlcState = () => {
        if (plcStatus === 'online') return { status: 'success' as const, label: 'PLC Remote', icon: Server, detail: 'Connected remotely via API' };
        if (plcStatus === 'offline') return { status: 'warning' as const, label: 'PLC Local', icon: HardDrive, detail: 'Connected locally' };
        return { status: 'error' as const, label: 'PLC Off', icon: PlugZap, detail: 'Disconnected' };
    };
    const plcState = getPlcState();

    const getDbState = () => {
        if (dbStatus === 'online') return { status: 'success' as const, label: 'DB Online', icon: Database, detail: 'Database operational' };
        return { status: 'error' as const, label: 'DB Off', icon: ServerOff, detail: 'Database disconnected' };
    };
    const dbState = getDbState();

    const getWsState = () => {
        let displayDelay = '';
        if (wsConnected) {
            displayDelay = wsDelay > 30000 ? '>30s' : `${(wsDelay / 1000).toFixed(1)}s`;
        }
        if (wsConnected) {
            let status: 'success' | 'warning' | 'error' = 'success';
            if (wsDelay > 10000) status = 'error';
            else if (wsDelay > 3000) status = 'warning';
            return {
                status,
                label: 'WS Feed',
                icon: Wifi,
                detail: wsAddress ? `Connected to ${wsAddress}` : 'Connected to WebSocket',
                subDetail: displayDelay
            };
        }
        return { status: 'error' as const, label: 'WS Off', icon: WifiOff, detail: 'WebSocket Disconnected' };
    };
    const wsState = getWsState();

    // Determine overall status for collapsed view
    const isOverallHealthy =
        plcState.status !== 'error' &&
        dbState.status !== 'error' &&
        wsState.status !== 'error' &&
        (isMqttVisible ? mqttStatus?.toLowerCase() === 'connected' : true); // Ignore mqtt if hidden

    return (
        <motion.div
            layout
            className={cn(
                "flex items-center gap-2 p-1.5 bg-background/60 backdrop-blur-md rounded-full border shadow-sm transition-all overflow-hidden",
                // Mobile optimization: Use auto height and wrap if needed, max-width adjustments
                isCollapsed ? "w-auto" : "w-auto max-w-[calc(100vw-2rem)] flex-wrap justify-center sm:justify-start"
            )}
            onMouseEnter={() => {
                // If hovering, reset collapse timer to keep it open
                if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
            }}
            onMouseLeave={() => {
                // If leaving and expanded, start 10s countdown
                if (!isCollapsed) startCollapseTimer();
            }}
        >
            <AnimatePresence mode="wait">
                {isCollapsed ? (
                    <motion.div
                        key="collapsed-icon"
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="cursor-pointer p-1"
                        onClick={handleExpandInteraction}
                        title="Click to expand status"
                    >
                        <div className={cn(
                            "w-8 h-8 rounded-full flex items-center justify-center border shadow-sm transition-colors",
                            isOverallHealthy
                                ? "bg-emerald-100 text-emerald-600 border-emerald-200"
                                : "bg-red-100 text-red-600 border-red-200 animate-pulse"
                        )}>
                            <Activity className="w-4 h-4" />
                        </div>
                    </motion.div>
                ) : (
                    <motion.div
                        key="expanded-content"
                        className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-center"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                    >
                        {isPlcVisible && (
                            <StatusPill {...plcState} variant="plc" className="flex-1 sm:flex-none justify-center" />
                        )}
                        {isDbVisible && (
                            <StatusPill {...dbState} variant="db" onClick={onDbClick} className="flex-1 sm:flex-none justify-center" />
                        )}

                        <Separator orientation="vertical" className="h-4 hidden sm:block" />

                        {/* External Devices */}
                        {isExternalDevicesVisible && ( // ADDED CHECK
                            <div className="flex-1 sm:flex-none flex justify-center scale-95 origin-center">
                                <ExternalDeviceStatus />
                            </div>
                        )}
                        {isExternalDevicesVisible && <Separator orientation="vertical" className="h-4 hidden sm:block" />}


                        {isMqttVisible && ( // ADDED CHECK
                            <div className="flex-1 sm:flex-none flex justify-center">
                                <MqttConnectionStatus status={mqttStatus} onClick={() => {
                                    // Interaction keeps it open
                                    if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
                                }} />
                            </div>
                        )}

                        <StatusPill {...wsState} variant="ws" onClick={onWsClick} className="flex-1 sm:flex-none justify-center" />

                        <div
                            className="bg-muted/50 p-1.5 rounded-full cursor-pointer hover:bg-muted ml-1 hidden sm:block"
                            onClick={() => setIsCollapsed(true)}
                            title="Collapse"
                        >
                            <ChevronRight className="w-3 h-3 text-muted-foreground" />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};
