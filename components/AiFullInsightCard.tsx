"use client";

import React, { useEffect } from 'react';
import { useAppStore } from '@/stores/appStore';
import { Card } from "@/components/ui/card";
import { Sparkles, BarChart, Calendar, Target } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export const AiFullInsightCard = () => {
    const { aiConfig, aiFullInsight, isAiMessageLoading, fetchAiWelcomeMessage } = useAppStore();

    // Re-fetch only if it's been a while or not loaded
    useEffect(() => {
        if (!aiFullInsight && !isAiMessageLoading) {
            fetchAiWelcomeMessage();
        }
    }, [fetchAiWelcomeMessage, aiFullInsight, isAiMessageLoading]);

    if (!aiConfig?.showOnDashboard) return null;

    // Determine title based on configured range
    const range = aiConfig?.insightTimeRange || 'today';
    const titleMap = {
        'today': "Today's Operational Outlook",
        'tomorrow': "Predictive Outlook (Tomorrow)",
        'month': "Monthly Performance Overview"
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="w-full"
        >
            <Card className="w-full relative overflow-hidden bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-900/50 border-violet-100 dark:border-violet-900/20 shadow-md">
                {/* Decorative background elements */}
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                    <Sparkles className="w-32 h-32 text-violet-600" />
                </div>

                <div className="p-6 md:p-8 flex flex-col md:flex-row gap-6 items-start">
                    {/* Icon Column */}
                    <div className="shrink-0 rounded-2xl bg-violet-100 dark:bg-violet-900/30 p-4 flex items-center justify-center text-violet-600 dark:text-violet-400">
                        {range === 'today' && <BarChart className="h-8 w-8" />}
                        {range === 'tomorrow' && <Target className="h-8 w-8" />}
                        {range === 'month' && <Calendar className="h-8 w-8" />}
                    </div>

                    {/* Content Column */}
                    <div className="flex-1 space-y-4">
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                                {titleMap[range] || titleMap['today']}
                            </h3>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-sm">
                                AV-BOT INSIGHT
                            </span>
                        </div>

                        <div className="text-sm md:text-base leading-relaxed text-slate-700 dark:text-slate-300 min-h-[60px] whitespace-pre-wrap">
                            {isAiMessageLoading && !aiFullInsight ? (
                                <div className="flex items-center gap-2 text-muted-foreground animate-pulse">
                                    <Sparkles className="h-4 w-4" />
                                    Analyzing plant data points...
                                </div>
                            ) : (
                                aiFullInsight || "No detailed insight available at the moment."
                            )}
                        </div>

                        <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2 border-t border-slate-100 dark:border-slate-800">
                            <span className="flex items-center gap-1">
                                <span className="block h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                Live Inference
                            </span>
                            <span>•</span>
                            <span>•</span>
                            <span>Sources: {aiConfig?.dataPoints?.filter(d => d.includeInContext).length || 0} Data Points</span>
                            {aiConfig?.virtualDataPoints && aiConfig.virtualDataPoints.length > 0 && (
                                <>
                                    <span>•</span>
                                    <span>Custom Logic Active</span>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </Card>
        </motion.div>
    );
};
