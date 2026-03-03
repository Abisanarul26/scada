'use client';

import React from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { CheckCircle2, AlertCircle, Loader2, Github } from 'lucide-react';

const FinalOverviewStep = () => {
    const {
        completeOnboarding, isSaving, plantConfig, mqttConfig, dataPointsConfig, aiConfig,
        externalDevicesConfig, notificationsConfig, opcUaConfig, snap7Config, weatherConfig, dbApiConfig
    } = useOnboarding();

    return (
        <div className="space-y-6">
            <div className="space-y-1 text-center pb-4">
                <h2 className="text-3xl font-bold">System Overview</h2>
                <p className="text-muted-foreground">Review your configuration before initializing the dashboard.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SummaryCard
                    title="Plant Details"
                    isValid={!!plantConfig.name}
                    items={[
                        { label: "Name", value: plantConfig.name },
                        { label: "Type", value: plantConfig.type },
                        { label: "Location", value: `${plantConfig.city}, ${plantConfig.country}` }
                    ]}
                />

                {/* Connectivity Summaries */}
                {mqttConfig.enabled && (
                    <SummaryCard
                        title="MQTT"
                        isValid={true}
                        items={[
                            { label: "Broker", value: mqttConfig.brokerUrl },
                            { label: "Topics", value: (mqttConfig.topics || []).length.toString() }
                        ]}
                    />
                )}

                {opcUaConfig.enabled && (
                    <SummaryCard
                        title="OPC UA"
                        isValid={!!opcUaConfig.endpointUrl}
                        items={[
                            { label: "Endpoint", value: opcUaConfig.endpointUrl },
                            { label: "Auth", value: opcUaConfig.username ? "User/Pass" : "Anon" }
                        ]}
                    />
                )}

                {snap7Config.enabled && (
                    <SummaryCard
                        title="Siemens S7"
                        isValid={!!snap7Config.ip}
                        items={[
                            { label: "PLC IP", value: snap7Config.ip },
                            { label: "Rack / Slot", value: `${snap7Config.rack} / ${snap7Config.slot}` }
                        ]}
                    />
                )}

                <SummaryCard
                    title="Data Points"
                    isValid={dataPointsConfig.length > 0}
                    items={[
                        { label: "Total Points", value: dataPointsConfig.length.toString() },
                        { label: "Configuration", value: "Verified" }
                    ]}
                />

                {/* Feature Summaries */}
                <SummaryCard
                    title="AI Assistant"
                    isValid={aiConfig.enabled}
                    items={[
                        { label: "Status", value: aiConfig.enabled ? "Enabled" : "Disabled" },
                        { label: "Mode", value: "Local LLM" }
                    ]}
                />

                {weatherConfig.enabled && (
                    <SummaryCard
                        title="Weather"
                        isValid={!!weatherConfig.apiKey}
                        items={[
                            { label: "Provider", value: weatherConfig.provider || "Unknown" },
                            { label: "Location", value: "Plant Sync" }
                        ]}
                    />
                )}
            </div>

            <div className="pt-6 space-y-4">
                <Card className="bg-muted/30 border-dashed border-2">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base flex items-center gap-2">
                            <Github className="h-5 w-5" />
                            Version Control & Backup
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex gap-4">
                        <Button
                            variant="default"
                            className="bg-slate-900 hover:bg-slate-800 text-white flex-1"
                            onClick={async () => {
                                try {
                                    const res = await fetch('/api/onboarding/git-export', { method: 'POST', body: JSON.stringify({ plantConfig, mqttConfig, dataPointsConfig, aiConfig, externalDevicesConfig, notificationsConfig }) });
                                    if (res.ok) toast.success("Exported to Git successfully!");
                                    else toast.error("Failed to export.");
                                } catch (e) { toast.error("Export failed"); }
                            }}
                        >
                            <Github className="mr-2 h-4 w-4" />
                            Push Config to Git
                        </Button>
                        <Button
                            variant="outline"
                            className="flex-1"
                            onClick={() => {
                                const fullConfig = {
                                    plant: plantConfig,
                                    mqtt: mqttConfig,
                                    opcua: opcUaConfig,
                                    snap7: snap7Config,
                                    db: dbApiConfig,
                                    dataPoints: dataPointsConfig,
                                    ai: aiConfig,
                                    externalDevices: externalDevicesConfig,
                                    notifications: notificationsConfig,
                                    weather: weatherConfig,
                                    // settings: { ... } // Add if needed
                                };
                                const blob = new Blob([JSON.stringify(fullConfig, null, 2)], { type: 'application/json' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = `av-scada-config-${new Date().toISOString().split('T')[0]}.json`;
                                a.click();
                            }}
                        >
                            <Loader2 className="mr-2 h-4 w-4 hidden" /> {/* Placeholder for consistency */}
                            Download Full Config JSON
                        </Button>
                    </CardContent>
                </Card>

                <Button
                    size="lg"
                    onClick={completeOnboarding}
                    disabled={isSaving}
                    className="w-full h-16 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-bold text-xl shadow-xl transition-all hover:scale-[1.01]"
                >
                    {isSaving ? <Loader2 className="animate-spin mr-3 h-6 w-6" /> : <CheckCircle2 className="mr-3 h-6 w-6" />}
                    Initialize System & Launch Dashboard
                </Button>
            </div>
        </div >
    );
};

const SummaryCard = ({ title, isValid, items }: { title: string, isValid: boolean, items: { label: string, value: string }[] }) => (
    <Card className={`border-l-4 ${isValid ? 'border-l-green-500' : 'border-l-yellow-500'}`}>
        <CardHeader className="pb-2">
            <CardTitle className="flex justify-between items-center text-lg">
                {title}
                {isValid ? <CheckCircle2 className="h-5 w-5 text-green-500" /> : <AlertCircle className="h-5 w-5 text-yellow-500" />}
            </CardTitle>
        </CardHeader>
        <CardContent>
            <dl className="space-y-1 text-sm">
                {items.map((item, idx) => (
                    <div key={idx} className="flex justify-between">
                        <dt className="text-muted-foreground">{item.label}</dt>
                        <dd className="font-medium">{item.value}</dd>
                    </div>
                ))}
            </dl>
        </CardContent>
    </Card>
);

export default FinalOverviewStep;
