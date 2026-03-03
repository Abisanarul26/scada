"use client";

import * as React from "react";
import { Cpu, Server, Activity } from "lucide-react";
import { useWebSocket } from "@/hooks/useWebSocketListener";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { motion } from "framer-motion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface ExternalDevice {
  id: string;
  status: 'connected' | 'disconnected';
  lastActive: number;
}

const INCOMING_ANIMATION_DURATION = 500; // ms
const DISCONNECTED_TIMEOUT = 15000; // ms, mark as disconnected after inactivity
const HIDDEN_TIMEOUT = 30000; // ms, hide after disconnection

export function ExternalDeviceStatus() {
  const { lastJsonMessage, sendJsonMessage, isConnected } = useWebSocket();
  const [devices, setDevices] = React.useState<ExternalDevice[]>([]);
  const [lastMessages, setLastMessages] = React.useState<Record<string, { message: any, timestamp: string }>>({});
  const [isOpen, setIsOpen] = React.useState(false);
  const [displayState, setDisplayState] = React.useState<'hidden' | 'disconnected' | 'connected' | 'incoming'>('disconnected');
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const incomingRef = React.useRef<NodeJS.Timeout | null>(null);

  // Request initial status
  React.useEffect(() => {
    if (isConnected) sendJsonMessage({ type: 'get-external-device-status' });
  }, [isConnected, sendJsonMessage]);

  // Handle incoming messages
  React.useEffect(() => {
    if (!lastJsonMessage) return;
    const msg = lastJsonMessage as any;

    if (msg.type === 'external-devices-status') {
      const payload: { devices: ExternalDevice[], count: number } = msg.payload;
      setDevices(prev => {
        const isSame = JSON.stringify(prev) === JSON.stringify(payload.devices);
        return isSame ? prev : payload.devices;
      });

      const hasConnected = payload.devices.some(d => d.status === 'connected');
      if (hasConnected) {
        setDisplayState(prev => {
          if (prev === 'incoming' || prev === 'connected') return prev;
          return 'incoming';
        });
        if (incomingRef.current) clearTimeout(incomingRef.current);
        incomingRef.current = setTimeout(() => {
          setDisplayState('connected');
        }, INCOMING_ANIMATION_DURATION);
      } else {
        setDisplayState('disconnected');
      }

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      // Removed auto-hide logic to keep it visible like other headers
      if (!hasConnected) {
        setDisplayState('disconnected');
      }
    }

    if (msg.type === 'external-device-message-raw') {
      const { sourceId, message, timestamp } = msg.payload;
      let parsed = message;
      if (typeof message === 'string') {
        try { parsed = JSON.parse(message); } catch { }
      }
      setLastMessages(prev => ({
        ...prev,
        [sourceId]: { message: parsed, timestamp }
      }));
    }
  }, [lastJsonMessage]);

  const connectedCount = devices.filter(d => d.status === 'connected').length;

  // Always render


  const colorStyles = {
    connected: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    incoming: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 animate-pulse",
    disconnected: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
  };

  // Determine summary status
  const summaryStyle = displayState === 'incoming' ? colorStyles.incoming
    : connectedCount > 0 ? colorStyles.connected
      : colorStyles.disconnected;

  // Find most recent message time
  const latestMessageTime = React.useMemo(() => {
    let maxTime = 0;
    Object.values(lastMessages).forEach(msg => {
      const t = new Date(msg.timestamp).getTime();
      if (t > maxTime) maxTime = t;
    });
    return maxTime > 0 ? maxTime : null;
  }, [lastMessages]);

  return (
    <TooltipProvider>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  "flex items-center gap-2 pl-2 pr-3 py-1 rounded-full border text-xs sm:text-sm font-medium cursor-pointer transition-colors select-none",
                  summaryStyle
                )}
              >
                <div className="relative">
                  <Activity className="w-4 h-4" />
                  {connectedCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full bg-primary text-[8px] text-primary-foreground font-bold leading-none">
                      {connectedCount}
                    </span>
                  )}
                </div>
                <span>Ext {connectedCount}</span>
                {latestMessageTime && (
                  <span className="opacity-70 font-mono text-[10px] ml-1 pl-2 border-l border-current/20 hidden sm:inline-block">
                    {new Date(latestMessageTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                )}
              </button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {devices.length === 0 ? "No Devices Configured" : (
              <div className="flex flex-col gap-1">
                {devices.map((d, i) => (
                  <span key={d.id} className="flex items-center gap-2">
                    <span className="opacity-50">#{i + 1}</span>
                    <span className={d.status === 'connected' ? 'text-emerald-500' : 'text-red-500'}>
                      {d.id}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </TooltipContent>
        </Tooltip>

        <PopoverContent className="w-96 p-0 shadow-lg" side="bottom" align="center">
          <div className="p-3 border-b bg-muted/50 flex justify-between items-center">
            <div>
              <h4 className="font-medium text-sm">External Devices</h4>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                {connectedCount} Online / {devices.length} Total
              </p>
            </div>
          </div>
          <div className="p-0">
            <ScrollArea className="h-[300px] w-full">
              {devices.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <p className="text-xs italic">No devices detected.</p>
                </div>
              ) : (
                <div className="divide-y">
                  {devices.map((device, index) => {
                    const lastMsg = lastMessages[device.id];
                    return (
                      <div key={device.id} className="px-4 py-3 text-xs hover:bg-muted/50 transition-colors">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {/* Number Icon */}
                            <div className="flex items-center justify-center w-5 h-5 rounded-full bg-muted border text-[10px] font-mono font-bold">
                              {index + 1}
                            </div>
                            <div className={cn("w-2 h-2 rounded-full", device.status === 'connected' ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "bg-red-500/30")} />
                            <span className="font-semibold text-primary">{device.id}</span>
                          </div>
                          <span className="text-[10px] text-muted-foreground">
                            {device.status === 'connected' ? 'Active' : 'Last seen ' + Math.floor((Date.now() - device.lastActive) / 1000) + 's ago'}
                          </span>
                        </div>

                        {lastMsg ? (
                          <div className="space-y-2 ml-7">
                            <div className="rounded bg-muted/50 p-2 border">
                              <span className="font-mono text-muted-foreground text-[10px] block mb-1">PATH (ID)</span>
                              <div className="font-mono font-medium text-xs break-all text-primary">{device.id}</div>
                            </div>
                            <div className="rounded bg-muted/50 p-2 border">
                              <div className="flex justify-between mb-1 opacity-70">
                                <span className="font-mono text-muted-foreground text-[10px]">PAYLOAD</span>
                                <span className="font-mono text-muted-foreground text-[10px]">{new Date(lastMsg.timestamp).toLocaleTimeString()}</span>
                              </div>
                              <div className="text-foreground/80 whitespace-pre-wrap font-mono text-[10px] overflow-x-auto">
                                {JSON.stringify(lastMsg.message, null, 2)}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-[10px] text-muted-foreground italic pl-7">
                            No recent data
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </ScrollArea>
          </div>
        </PopoverContent>
      </Popover>
    </TooltipProvider>
  );
}