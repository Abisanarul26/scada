'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Plus, Trash2, Save, Wifi, CheckCircle2, XCircle, ChevronRight, ChevronDown, MapPin, Database, FileUp, FileDown } from 'lucide-react';
import { toast } from 'sonner';
import { useWebSocket } from '@/hooks/useWebSocketListener';
import Papa from 'papaparse';
import { saveAs } from 'file-saver';
import { cn } from "@/lib/utils";
import { DataPointConfig, MqttConfig } from '@/types/config';

// Reusing types locally if needed or import from types
interface InspectLog { topic: string, message: any, timestamp: string }

// Minimal JSON Tree for Inspector (Inline to avoid extra file dependency for now, or could check if it exists)
const JsonTree = ({ data, path = '', onMap }: { data: any, path?: string, onMap: (path: string, value: any) => void }) => {
    const [expanded, setExpanded] = useState(true);
    const isObject = data !== null && typeof data === 'object';
    const isArray = Array.isArray(data);

    if (!isObject) {
        return (
            <div className="flex items-center gap-2 group py-0.5">
                <span className="text-muted-foreground break-all">
                    {JSON.stringify(data)}
                </span>
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => onMap(path, data)}
                    title="Map this field"
                >
                    <MapPin className="h-3 w-3 text-primary" />
                </Button>
            </div>
        );
    }

    return (
        <div className="ml-4 border-l border-border pl-2">
            <div
                className="flex items-center gap-1 cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5 select-none"
                onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
            >
                {expanded ? <ChevronDown className="h-3 w-3 opacity-50" /> : <ChevronRight className="h-3 w-3 opacity-50" />}
                <span className="font-mono text-sm font-semibold text-primary/80">
                    {path.split('.').pop() || (isArray ? 'Array' : 'Object')}
                </span>
            </div>
            {expanded && (
                <div>
                    {Object.entries(data).map(([key, value]) => (
                        <div key={key} className="flex items-start">
                            <div className="flex-none pt-1">
                                <span className="font-mono text-xs text-muted-foreground mr-1">{key}:</span>
                            </div>
                            <JsonTree
                                data={value}
                                path={path ? `${path}.${key}` : key}
                                onMap={onMap}
                            />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export const MqttConfigStep = () => {
    const {
        mqttConfig, setMqttConfig,
        dataPointsConfig, setDataPointsConfig,
        nextStep, prevStep
    } = useOnboarding();

    const { lastJsonMessage, sendJsonMessage } = useWebSocket();
    const [activeTab, setActiveTab] = useState("settings");
    const [isSaving, setIsSaving] = useState(false);

    // Connection Status State
    const [connectionStatus, setConnectionStatus] = useState("Unknown");

    // Inspector Logs
    const [logs, setLogs] = useState<InspectLog[]>([]);
    const [selectedLog, setSelectedLog] = useState<InspectLog | null>(null);

    // Draft Mapping State
    const [mappingDraft, setMappingDraft] = useState<Partial<DataPointConfig> | null>(null);
    const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
    const csvInputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Sync with WebSocket for status and logs
    useEffect(() => {
        if (lastJsonMessage) {
            const msg = lastJsonMessage as any;
            if (msg.type === 'mqtt-status') {
                setConnectionStatus(msg.payload.status);
                if (msg.payload.status === 'Connected') {
                    // toast.success("Connected to MQTT Broker");
                } else if (msg.payload.error) {
                    toast.error(`MQTT Error: ${msg.payload.error}`);
                }
            }
            if (msg.type === 'mqtt-message-raw') {
                let parsedMessage = msg.payload.message;
                if (typeof parsedMessage === 'string') {
                    try { parsedMessage = JSON.parse(parsedMessage); } catch { }
                }
                setLogs(prev => {
                    const newLogs = [{ ...msg.payload, message: parsedMessage }, ...prev].slice(0, 20);
                    return newLogs;
                });
            }
        }
    }, [lastJsonMessage]);

    const handleSaveConnection = async () => {
        setIsSaving(true);
        try {
            // 1. Update Context
            // mqttConfig is already updated via inputs

            // 2. Persist to API to enable live connection
            const res = await fetch('/api/config/mqtt', { // Using config api wrapper or direct mqtt api? 
                // The OnboardingContext uses `/api/config/mqtt` in `completeOnboarding`.
                // But `MqttSettingsModal` uses `/api/mqtt/config`. 
                // Let's use `/api/mqtt/config` as it triggers reload immediately.
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(mqttConfig),
            });

            if (!res.ok) throw new Error("Failed to configure backend");

            toast.success("Settings applied. Attempting connection...");
            // Trigger reload explicitly or wait for API side-effect?
            // API `/api/mqtt/config` calls reloadConfig automatically. 

        } catch (error) {
            toast.error("Failed to connect to broker");
            console.error(error);
        } finally {
            setIsSaving(false);
        }
    };

    const addTopic = () => {
        setMqttConfig({ ...mqttConfig, topics: [...(mqttConfig.topics || []), ''] });
    };

    const updateTopic = (index: number, val: string) => {
        const newTopics = [...(mqttConfig.topics || [])];
        newTopics[index] = val;
        setMqttConfig({ ...mqttConfig, topics: newTopics });
    };

    const removeTopic = (index: number) => {
        const newTopics = [...(mqttConfig.topics || [])];
        newTopics.splice(index, 1);
        setMqttConfig({ ...mqttConfig, topics: newTopics });
    };

    // --- Inspector Mapping Logic ---
    const handleMapField = (path: string, value: any) => {
        if (!selectedLog) return;
        const timestampId = Date.now();

        // Auto-detect type
        let dataType: any = 'number';
        if (typeof value === 'boolean') dataType = 'boolean';
        if (typeof value === 'string') dataType = 'string';

        setMappingDraft({
            id: `mqtt_${path.replace(/\./g, '_')}_${timestampId}`,
            name: path.split('.').pop()?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'New Point',
            unit: '',
            dataType: dataType,
            source: 'mqtt',
            mqttTopic: selectedLog.topic,
            mqttJsonPath: path,
            factor: 1,
            // Add other defaults as needed by DataPointConfig
        });
        setActiveTab('datapoints');
    };

    const confirmDraft = () => {
        if (mappingDraft) {
            // Add to Context Data Points
            // Ensure we handle casting or validation for `DataPointConfig`
            const newPoint = mappingDraft as DataPointConfig;
            setDataPointsConfig([...dataPointsConfig, newPoint]);
            setMappingDraft(null);
            toast.success("Data Point Added");
        }
    };

    const updateDataPoint = (index: number, field: keyof DataPointConfig, val: any) => {
        const newPoints = [...dataPointsConfig];
        newPoints[index] = { ...newPoints[index], [field]: val };
        setDataPointsConfig(newPoints);
    };

    const removeDataPoint = (index: number) => {
        const newPoints = dataPointsConfig.filter((_, i) => i !== index);
        setDataPointsConfig(newPoints);
    };

    // --- CSV Helper ---
    const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        Papa.parse(file, {
            header: true,
            preview: 1,
            complete: (results) => {
                if (results.meta.fields) {
                    setCsvHeaders(results.meta.fields);
                    setActiveTab('csv');
                }
            }
        });
        e.target.value = "";
    };

    const handleMapCsvHeader = (header: string) => {
        const randomI = Math.floor(Math.random() * 100000);
        setMappingDraft({
            id: `mqtt_${header.replace(/[^a-zA-Z0-9]/g, '')}_${randomI}`,
            name: header,
            unit: '',
            dataType: 'number',
            source: 'mqtt',
            mqttTopic: 'csv_import',
            mqttJsonPath: header,
            factor: 1,
        });
        setActiveTab('datapoints');
    };

    return (
        <div className="space-y-6 h-full flex flex-col">
            <div className="flex justify-between items-start">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                        <Wifi className="h-6 w-6 text-primary" />
                        MQTT Broker Configuration
                    </h2>
                    <p className="text-muted-foreground">Configure connection and map data points using the interactive inspector.</p>
                </div>
                <div className="flex gap-2 items-center">
                    <Badge variant={connectionStatus === 'Connected' ? 'default' : 'secondary'} className="text-sm px-3 py-1 h-8">
                        {connectionStatus === 'Connected' ? <CheckCircle2 className="h-4 w-4 mr-2" /> : <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        {connectionStatus}
                    </Badge>
                </div>
            </div>

            <Card className="flex-1 flex flex-col overflow-hidden">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
                    <div className="px-6 pt-4 border-b">
                        <TabsList>
                            <TabsTrigger value="settings">Connection Settings</TabsTrigger>
                            <TabsTrigger value="inspector" disabled={connectionStatus !== 'Connected'}>Live Inspector</TabsTrigger>
                            <TabsTrigger value="csv" disabled={csvHeaders.length === 0}>CSV Template</TabsTrigger>
                            <TabsTrigger value="datapoints">Mapped Points ({dataPointsConfig.filter(p => p.source === 'mqtt').length})</TabsTrigger>
                        </TabsList>
                    </div>

                    <CardContent className="flex-1 overflow-hidden p-6">
                        <TabsContent value="settings" className="h-full overflow-y-auto space-y-6">
                            <div className="grid gap-2">
                                <Label htmlFor="broker">Broker URL</Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="broker"
                                        placeholder="mqtt://localhost:1883"
                                        value={mqttConfig.brokerUrl}
                                        onChange={e => setMqttConfig({ ...mqttConfig, brokerUrl: e.target.value })}
                                    />
                                    <Button onClick={handleSaveConnection} disabled={isSaving}>
                                        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Connect
                                    </Button>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="grid gap-2">
                                    <Label>Username</Label>
                                    <Input value={mqttConfig.username || ''} onChange={e => setMqttConfig({ ...mqttConfig, username: e.target.value })} />
                                </div>
                                <div className="grid gap-2">
                                    <Label>Password</Label>
                                    <Input type="password" value={mqttConfig.password || ''} onChange={e => setMqttConfig({ ...mqttConfig, password: e.target.value })} />
                                </div>
                            </div>

                            <div className="space-y-4 pt-4 border-t">
                                <Label>Subscribed Topics</Label>
                                {mqttConfig.topics?.map((t, i) => (
                                    <div key={i} className="flex gap-2">
                                        <Input value={t} onChange={e => updateTopic(i, e.target.value)} placeholder="scada/+" />
                                        <Button variant="ghost" size="icon" onClick={() => removeTopic(i)}><Trash2 className="h-4 w-4" /></Button>
                                    </div>
                                ))}
                                <Button variant="outline" size="sm" onClick={addTopic}><Plus className="h-4 w-4 mr-2" /> Add Topic</Button>
                            </div>

                            <div className="flex gap-2 pt-4 border-t">
                                <Input type="file" className="hidden" ref={csvInputRef} onChange={handleCsvUpload} accept=".csv" />
                                <Button variant="outline" onClick={() => csvInputRef.current?.click()}>
                                    <Database className="mr-2 h-4 w-4" /> Load CSV Template
                                </Button>
                            </div>
                        </TabsContent>

                        <TabsContent value="inspector" className="h-full flex gap-4 overflow-hidden">
                            <div className="w-1/3 border rounded-md flex flex-col">
                                <div className="p-2 border-b bg-muted/50 font-medium text-xs">Recent Messages</div>
                                <ScrollArea className="flex-1">
                                    {logs.length === 0 && <div className="p-4 text-center text-muted-foreground text-sm">Waiting for messages...</div>}
                                    {logs.map((log, i) => (
                                        <div
                                            key={i}
                                            className={cn("p-2 border-b cursor-pointer hover:bg-muted text-xs break-all", selectedLog === log && "bg-muted border-l-4 border-l-primary")}
                                            onClick={() => setSelectedLog(log)}
                                        >
                                            <div className="font-semibold text-primary mb-1">{log.topic}</div>
                                            <div className="text-muted-foreground">{new Date(log.timestamp).toLocaleTimeString()}</div>
                                        </div>
                                    ))}
                                </ScrollArea>
                            </div>
                            <div className="flex-1 border rounded-md flex flex-col">
                                <div className="p-2 border-b bg-muted/50 font-medium text-xs">Payload (Click field to map)</div>
                                <div className="flex-1 overflow-y-auto p-4">
                                    {selectedLog ? (
                                        <JsonTree data={selectedLog.message} onMap={handleMapField} />
                                    ) : (
                                        <div className="text-center text-muted-foreground text-sm mt-10">Select a message to inspect</div>
                                    )}
                                </div>
                            </div>
                        </TabsContent>

                        <TabsContent value="csv" className="h-full overflow-y-auto">
                            <h3 className="mb-4 font-semibold">Select Header to Map</h3>
                            <div className="flex flex-wrap gap-2">
                                {csvHeaders.map(h => (
                                    <Button key={h} variant="secondary" size="sm" onClick={() => handleMapCsvHeader(h)}>
                                        <Plus className="mr-2 h-3 w-3" /> {h}
                                    </Button>
                                ))}
                            </div>
                        </TabsContent>

                        <TabsContent value="datapoints" className="h-full overflow-hidden flex flex-col">
                            {mappingDraft && (
                                <div className="mb-4 p-4 border border-primary/50 bg-primary/5 rounded-md space-y-3">
                                    <div className="flex justify-between items-center">
                                        <h4 className="font-semibold text-primary">New Point Mapping</h4>
                                        <Button variant="ghost" size="sm" onClick={() => setMappingDraft(null)}>Cancel</Button>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="space-y-1"><Label className="text-xs">ID</Label><Input className="h-8" value={mappingDraft.id} onChange={e => setMappingDraft({ ...mappingDraft, id: e.target.value })} /></div>
                                        <div className="space-y-1"><Label className="text-xs">Name</Label><Input className="h-8" value={mappingDraft.name} onChange={e => setMappingDraft({ ...mappingDraft, name: e.target.value })} /></div>
                                        <div className="space-y-1"><Label className="text-xs">Unit</Label><Input className="h-8" value={mappingDraft.unit} onChange={e => setMappingDraft({ ...mappingDraft, unit: e.target.value })} /></div>
                                        <div className="space-y-1"><Label className="text-xs">Topic</Label><Input className="h-8" value={mappingDraft.mqttTopic} readOnly /></div>
                                        <div className="space-y-1"><Label className="text-xs">Path</Label><Input className="h-8" value={mappingDraft.mqttJsonPath} readOnly /></div>
                                        <div className="space-y-1"><Label className="text-xs">Factor</Label><Input type="number" className="h-8" value={mappingDraft.factor} onChange={e => setMappingDraft({ ...mappingDraft, factor: parseFloat(e.target.value) })} /></div>
                                    </div>
                                    <Button size="sm" onClick={confirmDraft} className="w-full">Add Point</Button>
                                </div>
                            )}

                            <div className="border rounded-md flex-1 overflow-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Topic / Path</TableHead>
                                            <TableHead>ID / Name</TableHead>
                                            <TableHead>Props</TableHead>
                                            <TableHead className="w-[50px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {dataPointsConfig.filter(dp => dp.source === 'mqtt').map((dp, i) => {
                                            const realIndex = dataPointsConfig.indexOf(dp); // Get global index
                                            return (
                                                <TableRow key={dp.id}>
                                                    <TableCell>
                                                        <div className="text-xs space-y-0.5">
                                                            <div className="font-medium">{dp.mqttTopic}</div>
                                                            <div className="font-mono text-muted-foreground">{dp.mqttJsonPath}</div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="space-y-1">
                                                            <Input value={dp.id} onChange={e => updateDataPoint(realIndex, 'id', e.target.value)} className="h-7 text-xs" />
                                                            <Input value={dp.name} onChange={e => updateDataPoint(realIndex, 'name', e.target.value)} className="h-7 text-xs" />
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex gap-1">
                                                            <Input value={dp.unit} onChange={e => updateDataPoint(realIndex, 'unit', e.target.value)} className="h-7 w-16 text-xs" placeholder="Unit" />
                                                            <Input type="number" value={dp.factor} onChange={e => updateDataPoint(realIndex, 'factor', parseFloat(e.target.value))} className="h-7 w-16 text-xs" placeholder="x1" />
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Button variant="ghost" size="icon" onClick={() => removeDataPoint(realIndex)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        </TabsContent>
                    </CardContent>
                </Tabs>
            </Card>

            <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={prevStep}>Back</Button>
                <Button onClick={nextStep} disabled={dataPointsConfig.filter(p => p.source === 'mqtt').length === 0 && connectionStatus === 'Connected'}>Continue</Button>
            </div>
        </div>
    );
};

export default MqttConfigStep;
