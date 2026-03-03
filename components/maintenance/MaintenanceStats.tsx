"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, AlertCircle } from "lucide-react";

interface MaintenanceStatsProps {
    totalDailyChecks: number;
    todaysCompletedChecks: number;
}

export const MaintenanceStats: React.FC<MaintenanceStatsProps> = ({ totalDailyChecks, todaysCompletedChecks }) => {
    const progressPercentage = totalDailyChecks > 0 ? (todaysCompletedChecks / totalDailyChecks) * 100 : 0;
    const isComplete = progressPercentage === 100 && totalDailyChecks > 0;

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
        >
            <Card className="mb-6 overflow-hidden border-none shadow-lg bg-gradient-to-br from-white/80 to-white/40 dark:from-slate-900/80 dark:to-slate-900/40 backdrop-blur-md">
                <CardHeader className="pb-2">
                    <CardTitle className="text-xl font-bold flex items-center justify-between">
                        <span>Today&apos;s Progress</span>
                        {isComplete ? (
                            <motion.div
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ type: "spring", stiffness: 200, damping: 10 }}
                            >
                                <CheckCircle2 className="h-6 w-6 text-green-500" />
                            </motion.div>
                        ) : (
                            <span className="text-sm font-normal text-muted-foreground">
                                {todaysCompletedChecks} of {totalDailyChecks} Completed
                            </span>
                        )}
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                            <span>0%</span>
                            <span>50%</span>
                            <span>100%</span>
                        </div>
                        <div className="relative h-4 w-full overflow-hidden rounded-full bg-secondary">
                            <motion.div
                                className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 dark:from-blue-400 dark:to-indigo-500"
                                initial={{ width: 0 }}
                                animate={{ width: `${progressPercentage}%` }}
                                transition={{ duration: 1, ease: "easeOut" }}
                            />
                        </div>
                        <div className="flex justify-end pt-1">
                            <span className="text-2xl font-bold text-foreground">
                                {Math.round(progressPercentage)}%
                            </span>
                        </div>
                    </div>

                    {totalDailyChecks === 0 && (
                        <div className="flex items-center mt-4 p-3 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 rounded-lg text-sm">
                            <AlertCircle className="h-4 w-4 mr-2" />
                            No maintenance checks scheduled for today.
                        </div>
                    )}
                </CardContent>
            </Card>
        </motion.div>
    );
};
