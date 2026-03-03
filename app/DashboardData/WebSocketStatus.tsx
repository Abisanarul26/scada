'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Wifi, WifiOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
interface WebSocketStatusProps {
    isConnected: boolean;
    onClick: () => void;
    wsAddress?: string;
    delay: number;
}

const WebSocketStatus: React.FC<WebSocketStatusProps> = React.memo(({ isConnected, onClick, wsAddress, delay }) => {
    const validDelay = typeof delay === 'number' && !isNaN(delay) ? delay : 0;

    const getTitle = () => {
        const addressInfo = wsAddress || "address not available";
        if (isConnected) {
            return `Live Data Feed (WebSocket Connected)\nServer: ${addressInfo}\nLast data received ${validDelay} ms ago.`;
        }
        return `Connection Offline. Click to manage.\nTarget Server: ${addressInfo}`;
    };
    const lagText = validDelay > 30000 ? '>30s' : `${(validDelay / 1000).toFixed(1)}s`;

    const getStatusInfo = () => {
        if (isConnected) {
            let lagColor = 'text-green-800 dark:text-green-300';
            if (validDelay >= 10000) lagColor = 'text-red-800 dark:text-red-300';
            else if (validDelay >= 3000) lagColor = 'text-yellow-800 dark:text-yellow-300';

            return {
                text: 'WS: Live',
                Icon: Wifi,
                className: `bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300 cursor-pointer hover:bg-green-200 dark:hover:bg-green-800/60`,
                lagColor: lagColor,
                pulsate: true,
            };
        }
        return {
            text: 'WS: Off',
            Icon: WifiOff,
            className: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300 cursor-pointer hover:bg-red-200 dark:hover:bg-red-800/60',
            lagColor: '',
            pulsate: false,
        };
    };

    const { text, Icon, className, lagColor, pulsate } = getStatusInfo();

    return (
        <Popover>
            <PopoverTrigger asChild>
                <div
                    onClick={(e) => {
                        // If connected, open popover. If disconnected, user might want to reconnect via button inside popover?
                        // Or keep existing behavior? Existing behavior: onClick calls onClick prop.
                        // But PopoverTrigger handles onClick.
                        // I'll leave onClick on div but remove it if it conflicts. 
                        // Actually, PopoverTrigger wraps the div. Interaction opens popover.
                        // Inside popover, we can have a "Reconnect" button that calls onClick if !isConnected.
                    }}
                    className={cn(
                        'flex items-center gap-2 pl-2 pr-3 py-1 rounded-full text-xs sm:text-sm font-medium transition-colors cursor-pointer',
                        className
                    )}
                >
                    <motion.div
                        animate={pulsate ? { scale: [1, 1.1, 1], opacity: [0.7, 1, 0.7], transition: { duration: 2.5, repeat: Infinity } } : {}}
                    >
                        <Icon className="h-4 w-4" />
                    </motion.div>
                    <span>{text}</span>
                    {isConnected && (
                        <span className={cn("font-mono text-xs", lagColor)}>
                            {lagText}
                        </span>
                    )}
                </div>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0">
                <div className="p-3 border-b bg-muted/50">
                    <h4 className="font-medium text-sm">WebSocket Status</h4>
                    <p className="text-xs text-muted-foreground">
                        {isConnected ? (
                            <span className="text-green-600 font-semibold">{text}</span>
                        ) : (
                            <span className="text-red-500 font-semibold">Offline</span>
                        )}
                    </p>
                </div>
                <div className="p-3 text-xs space-y-3">
                    <div>
                        <span className="font-semibold block mb-1">Server Address</span>
                        <code className="bg-muted p-1 px-2 rounded block break-all">{wsAddress || 'Unknown'}</code>
                    </div>
                    {(() => {
                        const { lastWebSocketMessage } = require('@/stores/appStore').useAppStore.getState();
                        if (lastWebSocketMessage) {
                            const timeSince = Date.now() - lastWebSocketMessage.timestamp;
                            const seconds = Math.floor(timeSince / 1000);
                            const timeText = seconds > 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds}s`;

                            return (
                                <div>
                                    <span className="font-semibold block mb-1">Last Message</span>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={cn("inline-block w-2 h-2 rounded-full", validDelay < 3000 ? "bg-green-500" : "bg-red-500")}></span>
                                        <span>{timeText} ago</span>
                                    </div>
                                    <div className="text-muted-foreground">
                                        Source: <span className="font-mono capitalize">{lastWebSocketMessage.source}</span>
                                    </div>
                                </div>
                            );
                        }
                        return (
                            <div>
                                <span className="font-semibold block mb-1">Last Data Packet</span>
                                <div className="flex items-center gap-2">
                                    <span className={cn("inline-block w-2 h-2 rounded-full", validDelay < 3000 ? "bg-green-500" : "bg-red-500")}></span>
                                    <span>{validDelay} ms ago</span>
                                </div>
                            </div>
                        );
                    })()}
                    <div className="pt-2 border-t mt-2">
                        <Button
                            size="sm"
                            variant="outline"
                            className="w-full text-xs h-7"
                            onClick={(e) => {
                                onClick();
                            }}
                        >
                            {isConnected ? 'Configure Connection' : 'Reconnect / Configure'}
                        </Button>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
});

WebSocketStatus.displayName = 'WebSocketStatus';

export default WebSocketStatus;