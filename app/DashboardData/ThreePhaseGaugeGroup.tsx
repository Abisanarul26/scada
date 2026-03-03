'use client';

// src/components/dashboard/ThreePhaseGaugeGroup.tsx
import React, { useState } from 'react';
import { motion } from 'framer-motion';
// import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'; // Replacing
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { ThreePhaseGroupInfo, NodeData } from './dashboardInterfaces';
import CircularGauge from './CircularGauge';
import { useDataPointValue } from '@/hooks/useDataPointValue';
import { HelpCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DataPointDetailsModal } from '@/app/components/dashboard/DataPointDetailsModal';
import { EditDataPointModal } from '@/app/components/modals/EditDataPointModal';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import { DataPoint } from '@/config/dataPoints';

interface ThreePhaseGaugeGroupProps {
    group: ThreePhaseGroupInfo;
    // nodeValues: NodeData; // REMOVED
    isDisabled: boolean;
    isEditMode?: boolean;
}

const ThreePhaseGaugeGroup: React.FC<ThreePhaseGaugeGroupProps> = React.memo(
    ({ group, isDisabled, isEditMode }) => { // removed nodeValues
        const RepresentativeIcon = group.icon || HelpCircle;

        // Modal State
        const [selectedPoint, setSelectedPoint] = useState<DataPoint | null>(null);
        const [editPoint, setEditPoint] = useState<DataPoint | null>(null);

        const allDataPointsRecord = useAppStore(state => state.dataPoints);
        const allPossibleDataPoints = React.useMemo(() => Object.values(allDataPointsRecord), [allDataPointsRecord]);
        const fullNodeValues = useAppStore(state => state.opcUaNodeValues);

        // Fetch values via hooks
        const valA = useOpcUaNodeValue(group.points.a?.nodeId);
        const valB = useOpcUaNodeValue(group.points.b?.nodeId);
        const valC = useOpcUaNodeValue(group.points.c?.nodeId);

        const handleGaugeClick = (point: DataPoint) => {
            if (isEditMode) {
                setEditPoint(point);
            } else if (!isDisabled) {
                setSelectedPoint(point);
            }
        };

        const handleCloseModal = () => {
            setSelectedPoint(null);
            setEditPoint(null);
        };

        return (
            <motion.div
                className="col-span-2 md:col-span-3 h-full"
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
            >
                <div className={cn(
                    "flex flex-col h-full rounded-xl overflow-hidden relative group",
                    // "bg-card/40 backdrop-blur-md border border-white/10 shadow-sm", // REMOVED "Eww" background
                    "bg-transparent", // Transparent container as requested for "Overview" feel
                    isDisabled && "opacity-60 grayscale-[0.5]"
                )}>
                    {/* Header - Minimalist */}
                    <div className="px-1 py-2 flex items-center justify-between border-b border-white/5 mb-2">
                        <div className="flex items-center gap-2">
                            <div className="p-1 rounded-md bg-white/5 text-muted-foreground">
                                <RepresentativeIcon className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-sm font-medium text-muted-foreground uppercase tracking-wide">{group.title}</span>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="flex flex-wrap justify-around items-center gap-4 flex-grow px-2 pb-2">
                        {(['a', 'b', 'c'] as const).map((phase) => {
                            const point = group.points[phase];
                            if (!point) return <div key={`${group.groupKey}-${phase}`} className="w-[100px] h-[100px] flex items-center justify-center text-xs text-muted-foreground opacity-20 border border-dashed border-white/10 rounded-full">N/A</div>;

                            // Calculate Value with Custom Equation/Factor
                            // CircularGauge is now "pure", so we must process value here.
                            const values = { a: valA, b: valB, c: valC };
                            const raw = values[phase];
                            // eslint-disable-next-line react-hooks/rules-of-hooks
                            const processedVal = useDataPointValue(raw, point);
                            const gaugeValue: number | null = typeof processedVal === 'number' ? processedVal : (processedVal ? parseFloat(String(processedVal)) : null);

                            return (
                                <TooltipProvider key={point.id} delayDuration={300}>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <div
                                                onClick={() => handleGaugeClick(point)}
                                                className={cn(
                                                    "cursor-pointer transition-all duration-300",
                                                    "hover:scale-105 active:scale-95",
                                                    // "rounded-lg p-2 hover:bg-white/5", // Clean hover
                                                    isDisabled && "cursor-not-allowed hover:scale-100"
                                                )}
                                            >
                                                <CircularGauge
                                                    value={gaugeValue}
                                                    label={`PHASE ${phase.toUpperCase()}`}
                                                    width={140}
                                                    height={140} // Increased size for visibility
                                                    config={point}
                                                />
                                            </div>
                                        </TooltipTrigger>
                                        <TooltipContent side="bottom" className="text-xs">
                                            <p className="font-semibold">{point.name}</p>
                                            <p>{point.description}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            );
                        })}
                    </div>
                </div>

                {/* Shared Modal */}
                {selectedPoint && (
                    <DataPointDetailsModal
                        isOpen={!!selectedPoint}
                        onClose={handleCloseModal}
                        dataPoint={selectedPoint}
                        currentValue={fullNodeValues[selectedPoint.nodeId]}
                        allPossibleDataPoints={allPossibleDataPoints}
                    />
                )}

                {editPoint && (
                    <EditDataPointModal
                        isOpen={!!editPoint}
                        onClose={handleCloseModal}
                        dataPoint={editPoint}
                    />
                )}
            </motion.div>
        );
    }
);

ThreePhaseGaugeGroup.displayName = 'ThreePhaseGaugeGroup';

export default ThreePhaseGaugeGroup;
