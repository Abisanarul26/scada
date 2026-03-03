import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Radio, Wifi, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAppStore } from '@/stores/appStore';
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from '@/components/ui/button';

interface MqttConnectionStatusProps {
    status: string; // 'Connected', 'Disconnected', 'Reconnecting', etc.
    error?: string;
    onClick?: () => void; // Allow parent to trigger expand/interact tracking
}

const MqttConnectionStatus: React.FC<MqttConnectionStatusProps> = React.memo(({ status, error, onClick }) => {
    const lastMessage = useAppStore((state) => state.lastMqttMessage);
    const [isOpen, setIsOpen] = useState(false);

    const getStatusInfo = () => {
        // Status string from MQTTService
        const s = status?.toLowerCase() || 'disconnected';

        if (s === 'connected') {
            return {
                text: 'MQTT On',
                Icon: Radio,
                statusColor: 'success' as const,
                title: 'MQTT Broker Connected',
                pulsate: true,
            };
        } else if (s.includes('reconnect') || s === 'connecting') {
            return {
                text: 'MQTT ...',
                Icon: Wifi,
                statusColor: 'warning' as const,
                title: `Connecting... ${error ? `(${error})` : ''}`,
                pulsate: true,
            };
        } else {
            return {
                text: 'MQTT Off',
                Icon: WifiOff,
                statusColor: 'error' as const,
                title: error ? `Error: ${error}` : 'MQTT Disconnected',
                pulsate: false,
            };
        }
    };

    const { text, Icon, statusColor, title, pulsate } = getStatusInfo();

    // Purple/Violet Palette for MQTT
    const colorStyles = {
        success: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20",
        warning: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20 animate-pulse",
        error: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
    };

    // Use Wifi icon for all states to match user request "like wifi"
    // And add numbering next to it
    const DisplayIcon = Wifi;

    return (
        <TooltipProvider>
            <Popover open={isOpen} onOpenChange={(open) => {
                setIsOpen(open);
                if (open && onClick) onClick();
            }}>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <PopoverTrigger asChild>
                            <div
                                className={cn(
                                    "flex items-center gap-2 pl-2 pr-3 py-1 rounded-full border text-xs sm:text-sm font-medium cursor-pointer transition-colors select-none",
                                    colorStyles[statusColor]
                                )}
                                onClick={onClick}
                            >
                                <motion.div
                                    animate={pulsate ? { scale: [1, 1.1, 1], opacity: [0.7, 1, 0.7], transition: { duration: 2.5, repeat: Infinity } } : {}}
                                >
                                    <DisplayIcon className="w-3.5 h-3.5" />
                                </motion.div>
                                <span className="hidden sm:inline ml-1 font-semibold">{text}</span>
                                {/* Restore Time Display if Connected */}
                                {statusColor === 'success' && lastMessage && (
                                    <span className="opacity-70 font-mono text-[10px] ml-1 pl-2 border-l border-current/20 hidden sm:inline-block">
                                        {new Date(lastMessage.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                    </span>
                                )}
                            </div>
                        </PopoverTrigger>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                        <p>Topic: {lastMessage?.topic || 'No Data'}</p>
                    </TooltipContent>
                </Tooltip>
                <PopoverContent className="w-80 p-0 shadow-lg" side="bottom" align="center">
                    <div className="p-3 border-b bg-muted/50 flex justify-between items-center">
                        <div>
                            <h4 className="font-medium text-sm">MQTT Status</h4>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                                {status}
                            </p>
                        </div>
                    </div>
                    <div className="p-3">
                        <div className="flex items-center justify-between mb-2">
                            <h5 className="text-xs font-semibold">Last Message</h5>
                            {lastMessage && <span className="text-[10px] text-muted-foreground">{new Date(lastMessage.timestamp).toLocaleTimeString()}</span>}
                        </div>

                        {lastMessage ? (
                            <div className="text-xs space-y-2">
                                <div className="rounded bg-muted/50 p-2 border">
                                    <span className="font-mono text-muted-foreground text-[10px] block mb-1">TOPIC</span>
                                    <div className="font-mono font-medium text-xs break-all text-primary">{lastMessage.topic}</div>
                                </div>
                                <div className="rounded bg-muted/50 p-2 border">
                                    <span className="font-mono text-muted-foreground text-[10px] block mb-1">PAYLOAD</span>
                                    <ScrollArea className="h-24 w-full">
                                        <pre className="font-mono text-[10px] break-all whitespace-pre-wrap text-foreground/80">
                                            {lastMessage.message}
                                        </pre>
                                    </ScrollArea>
                                </div>
                            </div>
                        ) : (
                            <div className="py-8 text-center text-muted-foreground">
                                <Radio className="w-8 h-8 opacity-20 mx-auto mb-2" />
                                <p className="text-xs italic">No messages received yet.</p>
                            </div>
                        )}

                        {status !== 'Connected' && (
                            <div className="mt-3 pt-2 border-t">
                                <p className="text-xs text-destructive flex items-center gap-1">
                                    <WifiOff className="w-3 h-3" /> Broker Disconnected
                                </p>
                            </div>
                        )}
                    </div>
                </PopoverContent>
            </Popover>
        </TooltipProvider >
    );
});

MqttConnectionStatus.displayName = 'MqttConnectionStatus';

export default MqttConnectionStatus;

