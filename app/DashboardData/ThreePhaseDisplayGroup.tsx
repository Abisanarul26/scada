'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { ThreePhaseGroupInfo, NodeData } from './dashboardInterfaces';
import { DataPoint } from '@/config/dataPoints';
import { HelpCircle, Sigma, TrendingUp, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getDeterministicColor, getDeterministicBackground } from '@/lib/colorUtils';
import { formatValueWithPrefix } from '@/lib/formatUtils'; // Use new formatter
import { DataPointDetailsModal } from '@/app/components/dashboard/DataPointDetailsModal';
import { EditDataPointModal } from '@/app/components/modals/EditDataPointModal';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';

// ...

interface ThreePhaseDisplayGroupProps {
    group: ThreePhaseGroupInfo;
    // nodeValues: NodeData; // REMOVED
    isDisabled: boolean;
    currentHoverEffect?: any;
    playNotificationSound: (type: 'success' | 'error' | 'warning' | 'info') => void;
    lastToastTimestamps: React.MutableRefObject<Record<string, number>>;
    sendDataToWebSocket: (nodeId: string, value: any) => void;
    isEditMode: boolean;
}

const ThreePhaseDisplayGroup: React.FC<ThreePhaseDisplayGroupProps> = React.memo(
    ({ group, isDisabled, currentHoverEffect, isEditMode }) => { // removed nodeValues
        const RepresentativeIcon = group.icon || HelpCircle;
        const [selectedPoint, setSelectedPoint] = useState<DataPoint | null>(null);
        const [editingPoint, setEditingPoint] = useState<DataPoint | null>(null);

        // Access global store for modal data
        const allDataPointsRecord = useAppStore(state => state.dataPoints);
        const allPossibleDataPoints = useMemo(() => Object.values(allDataPointsRecord), [allDataPointsRecord]);
        const fullNodeValues = useAppStore(state => state.opcUaNodeValues);

        // Fetch values via hooks
        const valA = useOpcUaNodeValue(group.points.a?.nodeId);
        const valB = useOpcUaNodeValue(group.points.b?.nodeId);
        const valC = useOpcUaNodeValue(group.points.c?.nodeId);

        // Determine calculation type (Sum or Average)
        const calculationType = useMemo(() => {
            const unit = group.unit?.trim().toLowerCase() || '';
            if (
                ['w', 'watt', 'watts', 'kw', 'kilowatt', 'kilowatts', 'kwh', 'kilowatt-hour', 'kilowatt-hours',
                    'wh', 'watt-hour', 'watt-hours', 'ah', 'va', 'kva', 'units'].includes(unit)
            ) {
                return 'sum';
            }
            return 'average';
        }, [group.unit]);

        // Calculate Aggregate
        const aggregatedValueData = useMemo(() => {
            let sum = 0;
            let validPhasesCount = 0;
            const values = { a: valA, b: valB, c: valC };
            const phases: ('a' | 'b' | 'c')[] = ['a', 'b', 'c'];

            phases.forEach(phaseKey => {
                const pointConfig = group.points[phaseKey];
                if (pointConfig) {
                    const rawValue = values[phaseKey];
                    if (typeof rawValue === 'number' && !isNaN(rawValue)) {
                        sum += rawValue * (pointConfig.factor ?? 1);
                        validPhasesCount++;
                    }
                }
            });

            if (validPhasesCount === 0) return { value: undefined };
            return {
                value: calculationType === 'sum' ? sum : sum / validPhasesCount
            };
        }, [group.points, valA, valB, valC, calculationType]);

        // Config for the Aggregate "DataPoint" (virtual)
        const aggregatePoint: DataPoint = useMemo(() => {
            const first = group.points.a || group.points.b || group.points.c;
            return {
                id: `${group.groupKey}-aggregate`,
                nodeId: `${group.groupKey}-aggregate`,
                name: calculationType === 'sum' ? 'Total' : 'Average',
                label: calculationType === 'sum' ? 'Total' : 'Average',
                unit: group.unit || first?.unit || '',
                dataType: 'Float',
                precision: 2,
                category: 'virtual',
                icon: calculationType === 'sum' ? Sigma : TrendingUp
            };
        }, [group, calculationType]);

        // Handlers
        const handlePointClick = (point: DataPoint) => {
            if (!isDisabled) {
                if (isEditMode) {
                    setEditingPoint(point);
                } else {
                    setSelectedPoint(point);
                }
            }
        };

        // Styling
        const groupColor = getDeterministicColor(group.title);
        const groupBg = getDeterministicBackground(group.title);

        return (
            <>
                <motion.div
                    layout
                    whileHover={{ y: -2, transition: { duration: 0.2 } }}
                    className={cn(
                        "relative flex flex-col rounded-xl overflow-hidden shadow-sm transition-all duration-300",
                        "bg-card/40 backdrop-blur-md border border-white/10", // Glassmorphism
                        isDisabled && "opacity-60 grayscale-[0.5]"
                    )}
                >
                    {/* Header */}
                    <div className="flex items-center gap-3 p-3 bg-white/5 border-b border-white/5">
                        <div
                            className="p-1.5 rounded-lg shrink-0 flex items-center justify-center text-white shadow-sm"
                            style={{ backgroundColor: groupColor }}
                        >
                            <RepresentativeIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <h3 className="font-semibold text-sm truncate leading-tight">{group.title}</h3>
                            {group.unit && <p className="text-[10px] text-muted-foreground font-mono opacity-80">{group.unit}</p>}
                        </div>
                    </div>

                    {/* Content Grid */}
                    <div className="grid grid-cols-4 divide-x divide-white/5 p-0">
                        {/* Phases A, B, C */}
                        {(['a', 'b', 'c'] as const).map(phase => {
                            const point = group.points[phase];
                            if (!point) return <div key={phase} className="bg-muted/10" />;

                            // Get value
                            const values = { a: valA, b: valB, c: valC };
                            const raw = values[phase];

                            // APPLY CUSTOM EQUATION OR FACTOR
                            let val = raw;
                            if (typeof raw === 'number' && !isNaN(raw)) {
                                if (point.equation) {
                                    try {
                                        const func = new Function('x', `return ${point.equation}`);
                                        val = func(raw);
                                    } catch (e) {
                                        // console.warn('Equation error in group', e);
                                    }
                                } else {
                                    val = raw * (point.factor ?? 1);
                                }
                            }

                            // Formatting
                            // We use the new utility directly here since we want custom layout not the simple ValueDisplay component
                            const formatted = (typeof val === 'number')
                                ? formatValueWithPrefix(val, '', point.precision || 2).split(' ')
                                : ['-', ''];

                            const [num, suffix] = formatted;
                            // suffix might be "k" or empty if unit was passed empty. 
                            // Actually formatValueWithPrefix(val, unit) -> "25 kW".
                            // If we pass empty unit, we get "25 k".

                            return (
                                <TooltipProvider key={phase}>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <div
                                                onClick={() => handlePointClick(point)}
                                                className={cn(
                                                    "flex flex-col items-center justify-center py-4 px-1 cursor-pointer hover:bg-white/5 transition-colors group/item relative",
                                                    !point.nodeId && "opacity-50 cursor-default"
                                                )}
                                            >
                                                <span className="text-[10px] font-bold text-muted-foreground uppercase mb-1 tracking-wider">
                                                    {phase.toUpperCase()}
                                                </span>
                                                <div className="text-sm font-bold text-foreground flex items-baseline gap-0.5">
                                                    {num}
                                                    {suffix && <span className="text-[10px] font-normal text-muted-foreground">{suffix}</span>}
                                                </div>

                                                {/* Hover Hint */}
                                                <div className="absolute inset-x-0 bottom-1 flex justify-center opacity-0 group-hover/item:opacity-100 transition-opacity">
                                                    {isEditMode ? <Activity className="w-2 h-2 text-primary" /> : <Activity className="w-2 h-2 text-primary/50" />}
                                                </div>
                                            </div>
                                        </TooltipTrigger>
                                        <TooltipContent side="bottom" className="text-xs">
                                            <p className="font-semibold">{point.name}</p>
                                            <p className="text-[10px] text-muted-foreground">{isEditMode ? 'Click to configure' : 'Click for history'}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            );
                        })}

                        {/* Summary Column */}
                        <div className="flex flex-col items-center justify-center py-4 px-1 bg-primary/5">
                            <span className="text-[10px] font-bold text-primary/80 uppercase mb-1 tracking-wider flex items-center gap-1">
                                {calculationType === 'sum' ? <Sigma className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                                {calculationType === 'sum' ? 'TOT' : 'AVG'}
                            </span>
                            {aggregatedValueData.value !== undefined ? (
                                <div className="text-sm font-bold text-primary flex items-baseline gap-0.5">
                                    {formatValueWithPrefix(aggregatedValueData.value, '', 2).split(' ')[0]}
                                    <span className="text-[10px] font-normal opacity-70">
                                        {formatValueWithPrefix(aggregatedValueData.value, '', 2).split(' ')[1]}
                                    </span>
                                </div>
                            ) : (
                                <span className="text-muted-foreground">-</span>
                            )}
                        </div>
                    </div>

                    {/* Footer / Gradient */}
                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-transparent pointer-events-none rounded-xl" />
                </motion.div>

                {/* Modal */}
                {selectedPoint && (
                    <DataPointDetailsModal
                        isOpen={!!selectedPoint}
                        onClose={() => setSelectedPoint(null)}
                        dataPoint={selectedPoint}
                        currentValue={fullNodeValues[selectedPoint.nodeId]}
                        allPossibleDataPoints={allPossibleDataPoints}
                    />
                )}
                {editingPoint && (
                    <EditDataPointModal
                        isOpen={!!editingPoint}
                        onClose={() => setEditingPoint(null)}
                        dataPoint={editingPoint}
                    />
                )}
            </>
        );
    }
);

ThreePhaseDisplayGroup.displayName = 'ThreePhaseDisplayGroup';

export default ThreePhaseDisplayGroup;