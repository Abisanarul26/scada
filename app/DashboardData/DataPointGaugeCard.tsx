// src/components/dashboard/DataPointGaugeCard.tsx
'use client';
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DataPoint as DataPointConfig } from '@/config/dataPoints';
import { NodeData } from './dashboardInterfaces';
import { HelpCircle, Zap, Thermometer, Droplet, Percent, X } from 'lucide-react';

// actually line 17 has useAppStore AND useOpcUaNodeValue. So I should remove line 9.
import { useDataPointColor } from '@/hooks/useDataPointColor';
import { cn } from '@/lib/utils';
import CircularGauge from './CircularGauge';
import { DataPointDetailsModal } from '@/app/components/dashboard/DataPointDetailsModal';
import { EditDataPointModal } from '@/app/components/modals/EditDataPointModal';
import { useDataPointValue } from '@/hooks/useDataPointValue';

import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore'; // ensure useOpcUaNodeValue is imported

// ...

interface DataPointGaugeCardProps {
    point: DataPointConfig;
    // nodeValue: NodeData[string]; // REMOVED
    isDisabled: boolean;
    isEditMode?: boolean;
    onRemoveItem?: (id: string) => void;
}

const getIconForPoint = (point: DataPointConfig): React.ElementType => {
    if (point.icon && typeof point.icon !== 'string') return point.icon;
    if (point.unit === 'V' || point.unit === 'A' || point.unit === 'W') return Zap;
    if (point.unit === '°C' || point.unit === '°F') return Thermometer;
    if (point.unit === '%') return Percent;
    if (point.name?.toLowerCase().includes('humidity')) return Droplet;
    return HelpCircle;
};

// ...

const DataPointGaugeCard: React.FC<DataPointGaugeCardProps> = React.memo(
    ({ point, isDisabled, isEditMode, onRemoveItem }) => { // removed nodeValue

        // ...

        const PointIcon = getIconForPoint(point);

        const nodeValue = useOpcUaNodeValue(point.nodeId); // ADDED
        const rawValue = typeof nodeValue === 'number' ? nodeValue : (nodeValue === null ? null : undefined);
        const value = useDataPointValue(rawValue, point);

        const [isModalOpen, setIsModalOpen] = useState(false);
        const [isEditModalOpen, setIsEditModalOpen] = useState(false);
        const allDataPointsRecord = useAppStore((state: any) => state.dataPoints);
        const allPossibleDataPoints = React.useMemo(() => Object.values(allDataPointsRecord) as DataPointConfig[], [allDataPointsRecord]);


        const { color: statusColor, isCritical } = useDataPointColor(value, point);

        const statusStyles = {
            green: "bg-card/40 border-white/10 shadow-sm",
            yellow: "bg-yellow-500/10 border-yellow-500/50 shadow-yellow-500/20",
            orange: "bg-orange-500/10 border-orange-500/50 shadow-orange-500/20",
            red: "bg-red-500/10 border-red-500/50 shadow-red-500/20",
            unknown: "bg-card/40 border-white/10 shadow-sm"
        };

        const cardBaseStyle = statusStyles[statusColor as keyof typeof statusStyles] || statusStyles.unknown;

        return (
            <>
                <motion.div
                    whileHover={!isDisabled ? { y: -2, transition: { duration: 0.2 } } : undefined}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="w-full h-full"
                >
                    <TooltipProvider delayDuration={150}>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <div
                                    onClick={() => {
                                        if (isEditMode) {
                                            setIsEditModalOpen(true);
                                        } else if (!isDisabled) {
                                            setIsModalOpen(true);
                                        }
                                    }}
                                    className={cn(
                                        "flex flex-col items-center justify-between p-3 h-full min-h-[190px]",
                                        "backdrop-blur-md rounded-xl transition-all duration-300",
                                        cardBaseStyle,
                                        !isDisabled && "cursor-pointer hover:shadow-lg hover:border-primary/20",
                                        isDisabled && "opacity-50 cursor-not-allowed grayscale-[0.5]",
                                        isCritical && "animate-pulse border-red-500 ring-2 ring-red-500/30"
                                    )}
                                >
                                    <div className="flex flex-col items-center gap-1 w-full text-center">
                                        <PointIcon
                                            className="w-5 h-5 text-primary mb-1"
                                            strokeWidth={1.5}
                                        />
                                        <span className="text-xs font-semibold text-muted-foreground truncate uppercase tracking-wider max-w-[130px]" title={point.name}>
                                            {point.name}
                                        </span>
                                        {(point.min !== undefined || point.max !== undefined) && (
                                            <div className="text-[10px] text-muted-foreground/70">
                                                ({point.min ?? '–'} to {point.max ?? '–'})
                                            </div>
                                        )}
                                    </div>

                                    {/* Edit Mode Remove Button */}
                                    {isEditMode && onRemoveItem && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onRemoveItem(point.id);
                                            }}
                                            className="absolute top-3 right-3 bg-destructive text-destructive-foreground rounded-full p-1.5 shadow-md z-50 hover:bg-destructive/90 transition-all duration-200"
                                        >
                                            <X className="w-3 h-3" />
                                        </button>
                                    )}

                                    <div className="w-full flex-grow flex items-center justify-center p-2 relative">
                                        <div className="relative w-[110px] h-[110px]">
                                            <CircularGauge
                                                value={value}
                                                // @ts-ignore
                                                width={110}
                                                // @ts-ignore
                                                height={110}
                                                config={point}
                                            />
                                        </div>
                                    </div>

                                    {/* Background Decoration */}
                                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-transparent pointer-events-none rounded-xl" />
                                </div>
                            </TooltipTrigger>
                            <TooltipContent
                                side="bottom"
                                className="text-xs max-w-[200px]"
                            >
                                <p className="font-semibold">{point.name}</p>
                                <p>{point.description ?? 'No description.'}</p>
                                <p className="opacity-70 mt-1 font-mono">
                                    ID: {point.nodeId}
                                    {point.unit && <span>, Unit: {point.unit}</span>}
                                </p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                </motion.div>

                <DataPointDetailsModal
                    isOpen={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    dataPoint={point}
                    currentValue={value}
                    allPossibleDataPoints={allPossibleDataPoints}
                />

                <EditDataPointModal
                    isOpen={isEditModalOpen}
                    onClose={() => setIsEditModalOpen(false)}
                    dataPoint={point}
                />
            </>
        );
    }
);

DataPointGaugeCard.displayName = 'DataPointGaugeCard';
export default DataPointGaugeCard;