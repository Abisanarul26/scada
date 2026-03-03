"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Info, X, AlertTriangle, Clock } from "lucide-react";
import { SpecialTask } from '@/types/special-task';
import { SpecialTaskCard } from './SpecialTaskCard';

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { MaintenanceItem } from '@/types/maintenance';
import { MaintenanceNote } from '@/types/maintenance-note';
import { User } from '@/types/auth';
import { MaintenanceItemCard } from './MaintenanceItemCard';
import { MaintenanceStats } from './MaintenanceStats';
import { NoteDialog } from './NoteDialog';
import { MissedCheckDialog } from './MissedCheckDialog';

interface OperatorViewProps {
    items: MaintenanceItem[];
    totalDailyChecks: number;
    todaysCompletedChecks: number;
    maintenanceNotes: MaintenanceNote[];
    onNoteSubmitted: (newNote: MaintenanceNote) => void;
    serverTime: Date | null;
    currentUser: User | null;
    extensions?: Record<string, number>;
    specialTasks?: SpecialTask[];
    onUpdateSpecialTasks?: (tasks: SpecialTask[]) => void;
    selectedDate?: Date; // Add prop
}

export const OperatorView: React.FC<OperatorViewProps> = ({
    items,
    totalDailyChecks,
    todaysCompletedChecks,
    maintenanceNotes,
    onNoteSubmitted,
    serverTime,
    currentUser,
    extensions,
    specialTasks = [],
    onUpdateSpecialTasks,
    selectedDate
}) => {
    const [showInstructions, setShowInstructions] = useState(true);

    // Filter special tasks: Show if scheduled for today OR if pending and scheduled for past (overdue)
    // Also show completed tasks if completed TODAY
    const relevantSpecialTasks = specialTasks.filter(task => {
        const scheduledDate = new Date(task.scheduledDate);
        const today = new Date();
        const isToday = scheduledDate.toDateString() === today.toDateString();
        const isOverdue = task.status === 'pending' && scheduledDate < today;
        const isCompletedToday = task.status === 'completed' && task.completedAt && new Date(task.completedAt).toDateString() === today.toDateString();

        return isToday || isOverdue || isCompletedToday;
    });

    const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

    const handleUpdateTask = (updatedTask: SpecialTask) => {
        if (!onUpdateSpecialTasks) return;
        const newTasks = specialTasks.map(t => t.id === updatedTask.id ? updatedTask : t);
        onUpdateSpecialTasks(newTasks);
    };

    const toggleTask = (taskId: string) => {
        setExpandedTaskId(prev => prev === taskId ? null : taskId);
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-20">
            {/* Headers ... */}

            {/* Special Tasks Section */}
            {relevantSpecialTasks.length > 0 && (
                <div className="space-y-4">
                    <h2 className="text-xl font-semibold flex items-center gap-2 text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="h-5 w-5" />
                        Special Tasks Required
                        <span className="text-sm font-normal text-muted-foreground ml-2 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
                            {relevantSpecialTasks.filter(t => t.status === 'pending').length} Pending
                        </span>
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
                        {relevantSpecialTasks.map(task => (
                            <SpecialTaskCard
                                key={task.id}
                                task={task}
                                currentUser={currentUser}
                                onUpdateTask={handleUpdateTask}
                                isExpanded={expandedTaskId === task.id}
                                onToggleExpand={() => toggleTask(task.id)}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* Maintenance Items Grid */}
            <div className="space-y-4">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                    Daily Checklist
                    <span className="text-sm font-normal text-muted-foreground ml-2 px-2 py-0.5 rounded-full bg-secondary">
                        {items.reduce((acc, i) => acc + i.quantity, 0)} Items
                    </span>
                </h2>

                {items.length === 0 ? (
                    <div className="text-center py-20 bg-muted/20 rounded-xl border border-dashed">
                        <p className="text-muted-foreground">No maintenance items configured.</p>
                    </div>
                ) : (
                    <motion.div
                        layout
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
                    >
                        <AnimatePresence>
                            {items.flatMap(item =>
                                Array.from({ length: item.quantity }, (_, i) => {
                                    const number = i + 1;
                                    const key = `${item.id}-${number}`;
                                    return (
                                        <motion.div
                                            key={key}
                                            layout
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.9 }}
                                            transition={{ duration: 0.2 }}
                                        >
                                            <MaintenanceItemCard
                                                item={item}
                                                number={number}
                                                serverTime={serverTime || new Date()}
                                                maintenanceNotes={maintenanceNotes}
                                                onNoteSubmitted={onNoteSubmitted}
                                                extensions={extensions}
                                                selectedDate={selectedDate} // Pass selectedDate
                                            />
                                        </motion.div>
                                    );
                                })
                            )}
                        </AnimatePresence>
                    </motion.div>
                )}
            </div>
        </div>
    );
};
