import React, { useState } from 'react';
import { useAppStore } from '@/stores/appStore';
import { motion } from 'framer-motion';
import { Bot, RefreshCw, FileText, Sparkles, Loader2, ChevronRight, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import ReactMarkdown from 'react-markdown';
import { AIFullscreenChat } from './AIFullscreenChat';

interface AiStatusBannerProps {
    className?: string;
    onExpand?: () => void;
    customMessage?: string;
}

export const AiStatusBanner: React.FC<AiStatusBannerProps> = ({ className, onExpand, customMessage }) => {
    const aiDailyBriefing = useAppStore(state => state.aiDailyBriefing);
    const isLoading = useAppStore(state => state.isAiMessageLoading);
    const fetchDailyBriefing = useAppStore(state => state.fetchDailyBriefing);
    const aiStatus = useAppStore(state => state.aiStatus);
    const aiConfig = useAppStore(state => state.aiConfig);
    const aiRequestCount = useAppStore(state => state.aiRequestCount);

    const [showDetailedInsights, setShowDetailedInsights] = useState(false);
    const [showFullscreenChat, setShowFullscreenChat] = useState(false);

    // Determine what to display based on Status
    let shortInsight = customMessage || aiDailyBriefing?.shortInsight || "Enable AI to receive system insights.";
    let detailedReport = aiDailyBriefing?.detailedReport || "No detailed insights available.";
    let greeting = aiDailyBriefing?.greeting || "Welcome";
    let statusColor = "bg-gradient-to-br from-violet-600 to-indigo-600";
    let badgeText: string = "Active";
    let badgeVariant: "default" | "secondary" | "destructive" | "outline" = "default";

    if (aiStatus === 'not_configured') {
        shortInsight = "AI Assistant not configured.";
        detailedReport = "Please set up the API Key in Admin Settings.";
        badgeText = "Setup Req";
        statusColor = "bg-gradient-to-br from-slate-400 to-slate-500";
        badgeVariant = "destructive";
    } else if (aiStatus === 'rate_limited') {
        shortInsight = "System Busy (Daily Limit Reached)";
        detailedReport = "The AI assistant is experiencing heavy traffic or your daily limit has been reached. Please try again later.";
        badgeText = "Busy";
        statusColor = "bg-gradient-to-br from-amber-500 to-orange-600";
        badgeVariant = "secondary";
    } else if (aiStatus === 'error') {
        shortInsight = "Connection Error";
        badgeText = "Error";
        statusColor = "bg-gradient-to-br from-red-500 to-rose-600";
        badgeVariant = "destructive";
    } else if (isLoading) {
        badgeText = "Thinking";
        statusColor = "bg-gradient-to-br from-amber-400 to-orange-500 animate-pulse";
    }

    const hasDetailedReport = !!aiDailyBriefing?.detailedReport && aiStatus === 'success';

    // Check if AI is actually enabled
    const isAiEnabled = aiConfig?.isAiEnabled ?? false;
    const messageLimit = aiConfig?.dailyMessageLimit || 20;
    const remainingMessages = messageLimit - aiRequestCount;

    return (
        <>
            <motion.div
                className={cn(
                    "relative overflow-hidden rounded-lg",
                    "bg-gradient-to-br from-white/90 via-violet-50/50 to-indigo-50/30",
                    "dark:from-slate-900/90 dark:via-violet-900/20 dark:to-indigo-900/10",
                    "border border-violet-200/60 dark:border-violet-500/30",
                    "shadow-lg shadow-violet-100/50 dark:shadow-violet-900/20",
                    "transition-all duration-300 hover:shadow-xl",
                    className
                )}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
            >
                {/* Accent gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-r from-violet-500/10 via-transparent to-indigo-500/10 pointer-events-none" />

                {/* Main Content - Optimized Spacing */}
                <div className="relative z-10 p-2.5 sm:p-3">
                    <div className="flex items-center gap-2 sm:gap-3">
                        {/* Compact Avatar */}
                        <div className={cn(
                            "flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center shadow-md transition-all",
                            statusColor
                        )}>
                            {isLoading ? (
                                <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 text-white animate-spin" />
                            ) : (
                                <Bot className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                            )}
                        </div>

                        {/* Content - Optimized Text */}
                        <div className="flex-1 min-w-0 pr-2">
                            <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">AV-Bot</span>
                                <Badge
                                    variant={badgeVariant}
                                    className={cn(
                                        "text-[9px] h-4 px-1.5",
                                        badgeVariant === 'default' && "bg-emerald-500 hover:bg-emerald-600 text-white"
                                    )}
                                >
                                    {badgeText}
                                </Badge>
                            </div>

                            {/* Compact Insight - Full text visible */}
                            <div className="text-[11px] sm:text-xs text-slate-700 dark:text-slate-300 leading-tight">
                                {isLoading ? (
                                    <span className="animate-pulse">Analyzing system telemetry...</span>
                                ) : (
                                    <div className="prose-sm [&>p]:m-0 [&>p]:leading-snug">
                                        {shortInsight}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Compact Action Buttons */}
                        <div className="flex items-center gap-0.5 sm:gap-1">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg hover:bg-violet-100 dark:hover:bg-violet-900/30"
                                onClick={(e) => { e.stopPropagation(); fetchDailyBriefing(true); }}
                                disabled={isLoading}
                                title="Refresh"
                            >
                                <RefreshCw className={cn("h-3 w-3 sm:h-3.5 sm:w-3.5 text-violet-600 dark:text-violet-400", isLoading && "animate-spin")} />
                            </Button>

                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg hover:bg-violet-100 dark:hover:bg-violet-900/30"
                                onClick={() => setShowDetailedInsights(true)}
                                title="Details"
                            >
                                <FileText className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-violet-600 dark:text-violet-400" />
                            </Button>

                            {onExpand && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg hover:bg-violet-100 dark:hover:bg-violet-900/30"
                                    onClick={() => setShowFullscreenChat(true)}
                                    title="Chat"
                                >
                                    <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-violet-600 dark:text-violet-400" />
                                </Button>
                            )}

                            {/* Compact Counter */}
                            {isAiEnabled && (
                                <div className="hidden sm:flex items-center gap-1 pl-1.5 ml-1 border-l border-slate-200 dark:border-slate-700">
                                    <div className="w-10 h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                        <div
                                            className={cn(
                                                "h-full transition-all",
                                                remainingMessages > 10 ? "bg-emerald-500" :
                                                    remainingMessages > 5 ? "bg-amber-500" : "bg-red-500"
                                            )}
                                            style={{ width: `${(aiRequestCount / messageLimit) * 100}%` }}
                                        />
                                    </div>
                                    <span className="text-[9px] font-mono font-semibold text-slate-600 dark:text-slate-400">
                                        {aiRequestCount}/{messageLimit}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* Detailed Insights Dialog */}
            <Dialog open={showDetailedInsights} onOpenChange={setShowDetailedInsights}>
                <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-3 text-xl">
                            <div className="p-2 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg">
                                <Bot className="h-5 w-5" />
                            </div>
                            <div>
                                <div>Detailed AI Analysis</div>
                                <p className="text-sm font-normal text-muted-foreground mt-1">
                                    Comprehensive system insights
                                </p>
                            </div>
                        </DialogTitle>
                    </DialogHeader>
                    <ScrollArea className="flex-1 pr-4 mt-4">
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                            <ReactMarkdown>{detailedReport}</ReactMarkdown>
                        </div>
                    </ScrollArea>
                </DialogContent>
            </Dialog>

            {/* Fullscreen Chat */}
            <AIFullscreenChat
                isOpen={showFullscreenChat}
                onClose={() => setShowFullscreenChat(false)}
            />
        </>
    );
};
