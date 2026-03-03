import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/stores/appStore';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Loader2, Bot, BrainCircuit } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AiWelcomeMessageProps {
    className?: string;
    variant?: 'card' | 'minimal';
}

export const AiWelcomeMessage: React.FC<AiWelcomeMessageProps> = ({ className, variant = 'card' }) => {
    const message = useAppStore(state => state.aiWelcomeMessage);
    const isLoading = useAppStore(state => state.isAiMessageLoading);
    const fetchMessage = useAppStore(state => state.fetchAiWelcomeMessage);
    const [displayedMessage, setDisplayedMessage] = useState('');

    useEffect(() => {
        // Typing effect
        if (message && !isLoading) {
            let i = 0;
            const timer = setInterval(() => {
                setDisplayedMessage(message.substring(0, i + 1));
                i++;
                if (i === message.length) clearInterval(timer);
            }, 10); // Speed of typing
            return () => clearInterval(timer);
        } else {
            setDisplayedMessage('');
        }
    }, [message, isLoading]);

    useEffect(() => {
        if (!message) {
            fetchMessage();
        }
    }, [message, fetchMessage]);

    if (!message && !isLoading) return null;

    return (
        <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className={cn(
                "relative overflow-hidden transition-all duration-300 group",
                variant === 'card'
                    ? "bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/60 dark:border-slate-800/60 rounded-2xl p-5 shadow-lg hover:shadow-xl hover:border-violet-500/30 dark:hover:border-violet-500/30"
                    : "bg-transparent",
                className
            )}
        >
            <div className="flex items-start gap-4">
                {/* Avatar */}
                <div className="relative">
                    <div className={cn(
                        "rounded-xl p-2.5 flex-shrink-0 transition-all duration-500",
                        isLoading
                            ? "bg-amber-100 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400 rotate-180 scale-90"
                            : "bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-500/20"
                    )}>
                        {isLoading ? <BrainCircuit className="h-5 w-5 animate-pulse" /> : <Bot className="h-5 w-5" />}
                    </div>
                    {/* Status Dot */}
                    <span className={cn(
                        "absolute -bottom-1 -right-1 flex h-3 w-3",
                        isLoading ? "opacity-0" : "opacity-100"
                    )}>
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-white dark:border-slate-900"></span>
                    </span>
                </div>


                <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-col">
                            <h4 className="text-sm font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                AV-Bot
                                {!isLoading && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/30 text-[9px] font-medium text-violet-600 dark:text-violet-300 uppercase tracking-wider border border-violet-200 dark:border-violet-800">
                                        AI Engineer
                                    </span>
                                )}
                            </h4>
                        </div>

                        <button
                            onClick={(e) => { e.stopPropagation(); fetchMessage(); }}
                            disabled={isLoading}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed group/btn"
                            title="Refresh Analysis"
                        >
                            <Loader2 className={cn("h-3.5 w-3.5", isLoading && "animate-spin", !isLoading && "group-hover/btn:rotate-180 transition-transform duration-500")} />
                        </button>
                    </div>

                    <div className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 min-h-[1.5em] font-medium">
                        {isLoading ? (
                            <div className="flex items-center gap-1 text-slate-400 animate-pulse">
                                <span className="text-xs">Analyzing telemetry...</span>
                            </div>
                        ) : (
                            <motion.span
                                key={message} // Re-animate on new message
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="whitespace-pre-wrap block"
                            >
                                {displayedMessage}
                                <span className="inline-block w-1.5 h-3.5 align-middle ml-0.5 bg-violet-500 animate-pulse" />
                            </motion.span>
                        )}
                    </div>
                </div>
            </div>

            {/* Disclaimer Footer */}
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/50 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
                <span className="flex items-center gap-1">
                    <Sparkles className="h-2.5 w-2.5 text-amber-500" />
                    Powered by Gemini 2.5 Flash
                </span>
                <span className="opacity-70">
                    AV-Bot can make mistakes. Verify critical data.
                </span>
            </div>

            {/* Decorative background gradients */}
            {variant === 'card' && (
                <>
                    <div className="absolute top-0 right-0 w-32 h-32 bg-violet-500/5 rounded-full blur-2xl -mr-16 -mt-16 pointer-events-none" />
                    <div className="absolute bottom-0 left-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-xl -ml-12 -mb-12 pointer-events-none" />
                </>
            )}
        </motion.div>
    );
};
