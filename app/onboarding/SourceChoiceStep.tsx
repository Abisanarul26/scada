'use client';

import React from 'react';
import { useOnboarding } from './OnboardingContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Wifi, Activity, Database, Server, Cpu, CloudSun, Sparkles, Network, ActivitySquare } from 'lucide-react';
import { motion } from 'framer-motion';

const SourceActionCard = ({
    id,
    title,
    description,
    icon: Icon,
    selected,
    onToggle,
    disabled = false,
    comingSoon = false
}: any) => {
    return (
        <Card
            className={`relative p-4 cursor-pointer transition-all border-2 
            ${selected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
            `}
            onClick={() => !disabled && onToggle(id)}
        >
            <div className="flex items-start gap-4">
                <div className={`p-3 rounded-xl ${selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                    <Icon className="h-6 w-6" />
                </div>
                <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-center">
                        <h3 className="font-semibold">{title}</h3>
                        <Checkbox checked={selected} onCheckedChange={() => !disabled && onToggle(id)} disabled={disabled} />
                    </div>
                    <p className="text-sm text-muted-foreground leading-snug">
                        {description}
                    </p>
                    {comingSoon && <span className="text-xs bg-muted px-2 py-0.5 rounded text-muted-foreground mr-2">Coming Soon</span>}
                </div>
            </div>
        </Card>
    );
};


const SourceChoiceStep = () => {
    const {
        selectedSources,
        toggleSource,
        aiConfig, setAiConfig,
        weatherConfig, setWeatherConfig,
        nextStep, prevStep
    } = useOnboarding();

    const toggleFeature = (feature: 'ai' | 'weather') => {
        if (feature === 'ai') {
            setAiConfig({ ...aiConfig, enabled: !aiConfig.enabled });
        } else if (feature === 'weather') {
            setWeatherConfig({ ...weatherConfig, enabled: !weatherConfig.enabled });
        }
    };

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <h2 className="text-2xl font-bold">Select Data Sources & Features</h2>
                <p className="text-muted-foreground">
                    Customize your dashboard by enabling the protocols and features you need.
                    Each selection will add a configuration step to this wizard.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="col-span-1 md:col-span-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider mt-2">
                    Core Connectivity
                </div>

                <SourceActionCard
                    id="opcua"
                    title="OPC UA Client"
                    description="Standard industrial protocol. Connect to PLCs and SCADA servers."
                    icon={Activity}
                    selected={selectedSources.includes('opcua')}
                    onToggle={() => toggleSource('opcua')}
                // disabled={true} // Maybe force enabled?
                />

                <SourceActionCard
                    id="snap7"
                    title="Snap7 (Siemens S7)"
                    description="Native S7 protocol for Siemens PLCs. Improved performance for S7-300/400/1200/1500."
                    icon={Cpu}
                    selected={selectedSources.includes('snap7')}
                    onToggle={() => toggleSource('snap7')}
                />

                <SourceActionCard
                    id="mqtt"
                    title="MQTT Broker"
                    description="Subscribe to topics from local or cloud brokers. Great for IoT sensors."
                    icon={Wifi}
                    selected={selectedSources.includes('mqtt')}
                    onToggle={() => toggleSource('mqtt')}
                />

                <SourceActionCard
                    id="db"
                    title="Database API"
                    description="Connect to external historical databases (Influx, Postgres, Timescale) via REST."
                    icon={Database}
                    selected={selectedSources.includes('db')}
                    onToggle={() => toggleSource('db')}
                />

                <SourceActionCard
                    id="external"
                    title="External Devices"
                    description="Generic HTTP/Websocket integration for custom hardware or gateways."
                    icon={Server}
                    selected={selectedSources.includes('external')}
                    onToggle={() => toggleSource('external')}
                />

                <div className="col-span-1 md:col-span-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider mt-4">
                    Advanced Intelligence & Visuals
                </div>

                <SourceActionCard
                    id="ai"
                    title="AI Assistant (Configurable)"
                    description="Enable the LLM-powered assistant for insights, anomaly detection, and natural language queries."
                    icon={Sparkles}
                    selected={aiConfig.enabled}
                    onToggle={() => toggleFeature('ai')}
                />

                <SourceActionCard
                    id="weather"
                    title="Weather Data"
                    description="Integrate live weather feeds for forecasting and efficiency tracking."
                    icon={CloudSun}
                    selected={weatherConfig.enabled}
                    onToggle={() => toggleFeature('weather')}
                />

                {/* SLD and Graphs are usually core, but let's list them to be explicit checkmarks? 
                     User said "adding or creating SLD layouts need to be there, then power line graph".
                     Implies they are steps. I'll assume they are always enabled or part of the flow.
                 */}
            </div>

            <div className="flex justify-between pt-6 border-t">
                <Button variant="outline" onClick={prevStep}>Back</Button>
                <Button onClick={nextStep} className="bg-primary hover:bg-primary/90">Continue</Button>
            </div>
        </div>
    );
};

export default SourceChoiceStep;
