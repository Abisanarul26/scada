'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MoreHorizontal, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface StatusToolbarProps {
    children: React.ReactNode;
    forceExpanded?: boolean; // If true (e.g. error state), prevent collapsing
    autoHideDuration?: number; // ms, default 30000
    className?: string;
}

const StatusToolbar: React.FC<StatusToolbarProps> = ({
    children,
    forceExpanded = false,
    autoHideDuration = 30000,
    className
}) => {
    const [isExpanded, setIsExpanded] = useState(true);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    const expand = () => {
        setIsExpanded(true);
        resetTimer();
    };

    const resetTimer = () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        if (!forceExpanded) {
            timerRef.current = setTimeout(() => {
                setIsExpanded(false);
            }, autoHideDuration);
        }
    };

    useEffect(() => {
        if (forceExpanded) {
            setIsExpanded(true);
            if (timerRef.current) clearTimeout(timerRef.current);
        } else {
            resetTimer();
        }
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [forceExpanded, autoHideDuration]);

    return (
        <div
            className={cn("flex items-center relative", className)}
            onMouseEnter={expand}
            onMouseLeave={resetTimer}
        >
            <AnimatePresence mode="popLayout" initial={false}>
                {isExpanded ? (
                    <motion.div
                        key="toolbar"
                        initial={{ opacity: 0, scale: 0.9, x: 20 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.9, x: 20 }}
                        transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                        className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end p-1 rounded-xl bg-background/50 backdrop-blur-sm border border-border/50 shadow-sm"
                    >
                        {children}
                        {/* Option to create a manual collapse button could go here, but auto-hide satisfies requirements */}
                    </motion.div>
                ) : (
                    <motion.div
                        key="dot"
                        initial={{ opacity: 0, scale: 0 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0 }}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                    >
                        <TooltipProvider delayDuration={100}>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={expand}
                                        className="h-8 w-8 rounded-full bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80 shadow-sm border border-border/50"
                                    >
                                        <Activity className="h-4 w-4 animate-pulse" />
                                        <span className="sr-only">Show Status</span>
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent side="left">
                                    <p>System Status (All Systems Nominal)</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default StatusToolbar;
