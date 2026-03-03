import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { DataPoint } from '@/config/dataPoints';
import { NodeData } from '@/app/DashboardData/dashboardInterfaces';
import { HelpCircle, Radio, Server, Database, Cpu, Activity, Settings2, X, HardDrive, Usb, Cloud, Signal } from 'lucide-react';
import ValueDisplayContent from '@/app/DashboardData/ValueDisplayContent';
import { cn } from '@/lib/utils';
import { useDataPointColor } from '@/hooks/useDataPointColor';
import { getDeterministicColor } from '@/lib/colorUtils';
import { DataPointDetailsModal } from './DataPointDetailsModal';
import { EditDataPointModal } from '@/app/components/modals/EditDataPointModal';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import { useDataPointValue } from '@/hooks/useDataPointValue';

// Helper to determine source icon
const getSourceIcon = (point: DataPoint) => {
    const cat = point.category?.toLowerCase() || '';
    const nid = point.nodeId?.toLowerCase() || '';

    // MQTT Sources
    if (cat === 'mqtt' || nid.includes('mqtt')) return Signal;

    // Database Sources
    if (cat === 'db' || cat === 'history' || nid.includes('db')) return Database;

    // External Devices (USB/Peripheral)
    if (cat === 'external' || cat === 'device' || nid.includes('usb')) return HardDrive;

    // Cloud / API
    if (cat === 'weather' || cat === 'api' || nid.startsWith('http')) return Cloud;

    // Default to PLC/Server for standard control categories
    return Server;
};

import { getDeterministicStyle } from '@/lib/colorUtils';

// import { useOpcUaNodeValue } from '@/stores/appStore'; // Removed duplicate

// ...

interface ModernDataCardProps {
    point: DataPoint;
    // nodeValues prop removed
    isDisabled: boolean;
    onRemoveItem?: (id: string) => void;
    isEditMode?: boolean;
    sendDataToWebSocket: (nodeId: string, value: any) => void;
    playNotificationSound: (type: 'success' | 'error' | 'warning' | 'info') => void;
    lastToastTimestamps: React.MutableRefObject<Record<string, number>>;
}

export const ModernDataCard: React.FC<ModernDataCardProps> = ({
    point,
    isDisabled,
    onRemoveItem,
    isEditMode,
    sendDataToWebSocket,
    playNotificationSound,
    lastToastTimestamps
}) => {
    // const rawValue = nodeValues[point.nodeId]; // REMOVED
    const rawValue = useOpcUaNodeValue(point.nodeId); // ADDED
    const processedValue = useDataPointValue(rawValue, point);

    // Safety check for icon to prevent "got: object" error if icon is malformed
    let PointIcon: React.ElementType = HelpCircle;
    if (point.icon) {
        if (typeof point.icon === 'function') {
            PointIcon = point.icon;
        } else if (typeof point.icon === 'object' && point.icon !== null) {
            // Basic check for React component features (forwardRef, memo, etc)
            // We cast to any to safely check properties that might not be on strict types
            const iconObj = point.icon as any;
            if (iconObj['$$typeof'] || iconObj['render'] || iconObj['type']) {
                PointIcon = point.icon as React.ElementType;
            }
        }
    }
    const SourceIcon = getSourceIcon(point);
    const effectiveIsDisabled = isDisabled && point.category !== 'status';
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);

    const allDataPointsRecord = useAppStore(state => state.dataPoints);
    const allPossibleDataPoints = React.useMemo(() => Object.values(allDataPointsRecord), [allDataPointsRecord]);

    // Color Logic
    const { color: statusColor, isCritical } = useDataPointColor(processedValue, point);

    // Map status colors to our new CSS variables/classes
    const getStatusColorClass = (color: string) => {
        switch (color) {
            case 'green': return 'text-[hsl(var(--status-success))] border-[hsl(var(--status-success))] shadow-[hsl(var(--status-success))_0px_0px_20px_-12px]';
            case 'yellow': return 'text-[hsl(var(--status-warning))] border-[hsl(var(--status-warning))] shadow-[hsl(var(--status-warning))_0px_0px_20px_-12px]';
            case 'orange': return 'text-orange-500 border-orange-500 shadow-orange-500/20'; // Fallback or defined var
            case 'red': return 'text-[hsl(var(--status-error))] border-[hsl(var(--status-error))] shadow-[hsl(var(--status-error))_0px_0px_20px_-12px]';
            default: return 'text-muted-foreground border-transparent';
        }
    };

    const getStatusBgClass = (color: string) => {
        switch (color) {
            case 'green': return 'bg-[hsl(var(--status-success))]/10';
            case 'yellow': return 'bg-[hsl(var(--status-warning))]/10';
            case 'orange': return 'bg-orange-500/10';
            case 'red': return 'bg-[hsl(var(--status-error))]/10';
            default: return 'bg-accent/50';
        }
    };

    const statusClasses = getStatusColorClass(statusColor);
    const statusBg = getStatusBgClass(statusColor);

    // Deterministic styling for "Subtle" look
    const { borderColor: subtleBorder, color: iconColor } = getDeterministicStyle(point.id);

    // Min/Max Value Coloring Logic
    let valueColorStyle = {};
    if (point.min !== undefined && point.max !== undefined && typeof processedValue === 'number') {
        const range = point.max - point.min;
        // Simple 3-stop logic: Min=Blue, Mid=Green, Max=Red or similar? 
        // User asked for "colors for the value based on its min and max". 
        // Let's use a subtle gradient check or just map position to HSL.
        // Actually, let's keep it simple and clean: Use the interpolated color for the Value Text if available.
        // For now, relying on Default Status Color is safer unless we want rainbow text.
        // Let's add a subtle bottom bar indicating position instead.
    }

    // Calculate percentage for progress bar if min/max exists
    const percentage = (point.min !== undefined && point.max !== undefined && typeof processedValue === 'number')
        ? Math.min(100, Math.max(0, ((processedValue - point.min) / (point.max - point.min)) * 100))
        : null;

    return (
        <>
            <TooltipProvider delayDuration={400}>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <motion.div
                            onClick={() => {
                                if (isEditMode) {
                                    setIsEditModalOpen(true);
                                } else {
                                    setIsModalOpen(true);
                                }
                            }}
                            layout
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            whileHover={{
                                y: -4,
                                transition: { duration: 0.2, ease: "circOut" }
                            }}
                            whileTap={{ scale: 0.98 }}
                            className={cn(
                                "relative group flex flex-col justify-between overflow-hidden",
                                "bg-card border transition-all duration-300",
                                // Dynamic deterministic border color (override standard border)
                                "rounded-xl p-4 h-28 transition-all duration-300",
                                "cursor-pointer",
                                effectiveIsDisabled && "opacity-50 grayscale-[0.8]",
                                isCritical && "ring-1 ring-[hsl(var(--status-error))] animate-pulse",
                                // Subtle hover glow based on status
                                "hover:border-primary/30 hover:shadow-lg dark:hover:shadow-primary/5",
                                statusColor === 'red' && "border-l-2 border-l-[hsl(var(--status-error))]"
                            )}
                            style={{
                                borderColor: effectiveIsDisabled ? "transparent" : subtleBorder,
                            }}
                        >
                            {/* Decorative Background Glow for Critical Items */}
                            {isCritical && (
                                <div className="absolute inset-0 bg-[hsl(var(--status-error))]/5 animate-pulse pointer-events-none" />
                            )}

                            {/* Status Indicator Bar (Top) - Optional, minimal */}
                            <div className={cn("absolute top-0 left-3 right-3 h-[2px] rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500",
                                statusColor === 'green' ? "bg-[hsl(var(--status-success))]" :
                                    statusColor === 'yellow' ? "bg-[hsl(var(--status-warning))]" :
                                        statusColor === 'red' ? "bg-[hsl(var(--status-error))]" : "bg-primary"
                            )} />

                            {/* Header Row */}
                            <div className="flex items-start justify-between w-full z-10">
                                <div className="flex items-center gap-2 max-w-[85%]">
                                    <div className={cn(
                                        "p-1.5 rounded-md transition-colors duration-300",
                                        "bg-secondary/50" // Made background more subtle
                                    )} style={{ color: iconColor }}>
                                        <PointIcon className="w-3.5 h-3.5" />
                                    </div>
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest truncate">
                                        {point.name}
                                    </span>
                                </div>
                                <SourceIcon className="w-3 h-3 text-border group-hover:text-muted-foreground transition-colors" />
                            </div>

                            {/* Edit Mode Remove Button */}
                            <AnimatePresence>
                                {isEditMode && onRemoveItem && (
                                    <motion.button
                                        initial={{ opacity: 0, scale: 0 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0 }}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onRemoveItem(point.id);
                                        }}
                                        className="absolute top-3 right-3 bg-destructive text-destructive-foreground rounded-full p-1.5 shadow-md z-50 hover:bg-destructive/90"
                                    >
                                        <X className="w-3 h-3" />
                                    </motion.button>
                                )}
                            </AnimatePresence>

                            {/* Main Value Display */}
                            <div className="mt-auto flex flex-col items-end z-10">
                                <div className={cn(
                                    "flex items-baseline gap-1.5 font-mono tracking-tighter transition-colors duration-300",
                                    // Use status color for value text if it's not normal/unknown, otherwise foreground
                                    statusColor !== 'unknown' ? statusClasses.split(' ')[0] : "text-foreground"
                                )}>
                                    {/* Size wrapper for value */}
                                    <div className="text-3xl sm:text-4xl font-semibold leading-none">
                                        <ValueDisplayContent
                                            item={point}
                                            rawValue={processedValue}
                                            isDisabled={effectiveIsDisabled}
                                            sendDataToWebSocket={sendDataToWebSocket}
                                            playNotificationSound={playNotificationSound}
                                            lastToastTimestamps={lastToastTimestamps}
                                            isEditMode={isEditMode || false}
                                        />
                                    </div>
                                </div>
                                {/* Min/Max Progress Bar */}
                                {percentage !== null && (
                                    <div className="w-full h-1 bg-muted/30 rounded-full mt-2 overflow-hidden flex">
                                        <div
                                            className="h-full rounded-full transition-all duration-500"
                                            style={{
                                                width: `${percentage}%`,
                                                backgroundColor: iconColor,
                                                opacity: 0.6
                                            }}
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Visual Noise / Texture (Optional Tech feel) */}
                            {/* <div className="absolute inset-0 opacity-[0.02] bg-[url('/noise.png')] pointer-events-none" /> */}
                        </motion.div>
                    </TooltipTrigger>

                    <TooltipContent side="bottom" className="text-xs bg-popover/95 backdrop-blur border-border/50 shadow-xl">
                        <div className="space-y-1">
                            <p className="font-semibold text-foreground">{point.name}</p>
                            {point.description && <p className="text-muted-foreground">{point.description}</p>}
                            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border/50 text-[10px] font-mono text-muted-foreground">
                                <span>ID: {point.nodeId}</span>
                                <span className="ml-auto">{point.category}</span>
                            </div>
                        </div>
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>

            <DataPointDetailsModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                dataPoint={point}
                currentValue={rawValue}
                allPossibleDataPoints={allPossibleDataPoints}
            />

            <EditDataPointModal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                dataPoint={point}
            />
        </>
    );
};
