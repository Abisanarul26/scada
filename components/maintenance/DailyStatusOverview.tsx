"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { format } from "date-fns";
import { Info, CheckCircle, XCircle, Clock, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MaintenanceNote } from '@/types/maintenance-note';

// Define the type for the processed data structure
// Since we don't have a shared type for this specific ReturnType of processDailyStatus easily available without inferring,
// I will define an interface matching the structure.
interface DailyStatusSlot {
    time: string;
    status: 'completed' | 'missed' | 'pending' | 'active';
    note: MaintenanceNote | null;
}

interface DailyStatusItem {
    id: string;
    name: string;
    color?: string;
    slots: DailyStatusSlot[];
}

interface DailyStatusOverviewProps {
    data: DailyStatusItem[]; // We can cast the output of processDailyStatus to this
    onSlotClick?: (note: MaintenanceNote) => void;
}

export const DailyStatusOverview: React.FC<DailyStatusOverviewProps> = ({ data, onSlotClick }) => {
    if (data.length === 0) {
        return (
            <Card className="border-dashed">
                <CardContent className="p-8 text-center text-muted-foreground flex flex-col items-center">
                    <Info className="h-8 w-8 mb-2 opacity-50" />
                    No maintenance items configured for today.
                </CardContent>
            </Card>
        );
    }

    const statusStyles = {
        completed: 'bg-green-500 text-white hover:bg-green-600 shadow-green-500/20',
        missed: 'bg-red-500 text-white hover:bg-red-600 shadow-red-500/20',
        active: 'bg-blue-500 text-white hover:bg-blue-600 animate-pulse shadow-blue-500/20',
        pending: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400',
    };

    const getIcon = (status: string) => {
        switch (status) {
            case 'completed': return <CheckCircle className="h-3 w-3 mr-1" />;
            case 'missed': return <XCircle className="h-3 w-3 mr-1" />;
            case 'active': return <Clock className="h-3 w-3 mr-1 animate-spin" />;
            default: return null;
        }
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {data.map((item) => (
                <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                >
                    <Card className="h-full overflow-hidden hover:shadow-md transition-shadow">
                        <CardHeader className="py-3 px-4 bg-muted/30">
                            <CardTitle className="flex items-center text-base">
                                <div className="w-3 h-3 rounded-full mr-2 shadow-sm" style={{ backgroundColor: item.color || '#000000' }} />
                                <span className="truncate" title={item.name}>{item.name}</span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4">
                            <div className="flex flex-wrap gap-2">
                                {item.slots.map((slot) => {
                                    const isClickable = onSlotClick && slot.status === 'completed' && slot.note;

                                    // Safe casting for style
                                    const styleKey = slot.status as keyof typeof statusStyles;

                                    const slotElement = (
                                        <div
                                            className={`
                        flex items-center px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm transition-all
                        ${statusStyles[styleKey] || statusStyles.pending}
                        ${isClickable ? 'cursor-pointer hover:scale-105 active:scale-95' : ''}
                      `}
                                            onClick={() => isClickable && slot.note && onSlotClick(slot.note)}
                                        >
                                            {getIcon(slot.status)}
                                            {slot.time}
                                        </div>
                                    );

                                    return (
                                        <TooltipProvider key={slot.time}>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    {slotElement}
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    <p className="font-semibold capitalize flex items-center gap-2">
                                                        {slot.status === 'missed' && <AlertTriangle className="h-3 w-3 text-red-500" />}
                                                        {slot.status}
                                                    </p>
                                                    {slot.note && (
                                                        <div className="text-xs mt-1">
                                                            <p>Uploaded at: {format(new Date(slot.note.timestamp), "HH:mm:ss")}</p>
                                                            <p>By: {slot.note.author}</p>
                                                        </div>
                                                    )}
                                                </TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                    )
                                })}
                                {item.slots.length === 0 && (
                                    <p className="text-sm text-muted-foreground italic">No time slots.</p>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>
            ))}
        </div>
    );
};
