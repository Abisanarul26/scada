import React from 'react';
import { Wifi, Activity, Database, Server, Cpu } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useOnboarding } from '@/app/onboarding/OnboardingContext';

export const StatusHeaderPreview = () => {
    const { selectedSources, mqttConfig, snap7Config, externalDevicesConfig, opcUaConfig } = useOnboarding();

    return (
        <div className="flex items-center gap-4 bg-muted/50 p-2 px-4 rounded-full border border-border/50">
            <span className="text-xs font-semibold text-muted-foreground mr-2">SYSTEM STATUS</span>
            <TooltipProvider>
                {/* OPC UA */}
                {selectedSources.includes('opcua') && (
                    <Tooltip>
                        <TooltipTrigger>
                            <div className={`flex items-center gap-2 px-2 py-1 rounded-md ${opcUaConfig.enabled ? 'bg-green-500/10 text-green-600' : 'bg-slate-100 text-slate-400'}`}>
                                <Activity className="h-4 w-4" />
                                <div className="h-2 w-2 rounded-full bg-current animate-pulse" />
                            </div>
                        </TooltipTrigger>
                        <TooltipContent>OPC UA: {opcUaConfig.enabled ? 'Ready' : 'Disabled'}</TooltipContent>
                    </Tooltip>
                )}

                {/* MQTT */}
                {selectedSources.includes('mqtt') && (
                    <Tooltip>
                        <TooltipTrigger>
                            <div className={`flex items-center gap-2 px-2 py-1 rounded-md ${mqttConfig.enabled ? 'bg-blue-500/10 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>
                                <Wifi className="h-4 w-4" />
                                <div className="h-2 w-2 rounded-full bg-current" />
                            </div>
                        </TooltipTrigger>
                        <TooltipContent>MQTT: {mqttConfig.enabled ? 'Ready' : 'Not Configured'}</TooltipContent>
                    </Tooltip>
                )}

                {/* Snap7 (PLC) */}
                {selectedSources.includes('snap7') && (
                    <Tooltip>
                        <TooltipTrigger>
                            <div className={`flex items-center gap-2 px-2 py-1 rounded-md ${snap7Config?.enabled ? 'bg-purple-500/10 text-purple-600' : 'bg-slate-100 text-slate-400'}`}>
                                <Cpu className="h-4 w-4" />
                                <div className="h-2 w-2 rounded-full bg-current" />
                            </div>
                        </TooltipTrigger>
                        <TooltipContent>Snap7 PLC: {snap7Config?.enabled ? 'Ready' : 'Disabled'}</TooltipContent>
                    </Tooltip>
                )}

                {/* External Devices */}
                {selectedSources.includes('external') && (
                    <Tooltip>
                        <TooltipTrigger>
                            <div className={`flex items-center gap-2 px-2 py-1 rounded-md ${externalDevicesConfig.devices.length > 0 ? 'bg-orange-500/10 text-orange-600' : 'bg-slate-100 text-slate-400'}`}>
                                <Server className="h-4 w-4" />
                                <span className="text-xs font-bold">{externalDevicesConfig.devices.length}</span>
                            </div>
                        </TooltipTrigger>
                        <TooltipContent>External Devices: {externalDevicesConfig.devices.length} Configured</TooltipContent>
                    </Tooltip>
                )}

                {/* DB */}
                {selectedSources.includes('db') && (
                    <Tooltip>
                        <TooltipTrigger>
                            <div className="flex items-center gap-2 px-2 py-1 rounded-md bg-slate-100 text-slate-400">
                                <Database className="h-4 w-4" />
                            </div>
                        </TooltipTrigger>
                        <TooltipContent>Database: Config Pending</TooltipContent>
                    </Tooltip>
                )}
            </TooltipProvider>
        </div>
    );
};
