'use client';

import React, { useState, useRef } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Database, FolderSearch, FileSpreadsheet, Wand2, Download, Upload, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { saveAs } from 'file-saver';
import Papa from 'papaparse';
import { DataPointManager, DataPoint } from '@/components/onboarding/DataPointManager';

const DataPointDiscoveryStep = () => {
    const { nextStep, prevStep, opcUaConfig, dbApiConfig, mqttConfig, snap7Config, setDataPointsConfig, plantConfig, dataPointsConfig } = useOnboarding();

    // Initialize with existing config if available (allows edit)
    const [points, setPoints] = useState<DataPoint[]>(
        dataPointsConfig.map(dp => ({
            id: dp.sourceId || dp.id,
            label: dp.name,
            unit: dp.unit,
            source: (dp.source as any) || 'manual',
            category: dp.category,
            selected: true
        }))
    );
    const [isScanning, setIsScanning] = useState(false);
    const [isEnhancing, setIsEnhancing] = useState(false);
    const [enhanceProgress, setEnhanceProgress] = useState(0);

    const fileInputRef = useRef<HTMLInputElement>(null);

    // --- SCANNERS ---

    const scanOpcUa = async () => {
        setIsScanning(true);
        try {
            const res = await fetch('/api/opcua/scan-nodes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(opcUaConfig)
            });
            const data = await res.json();
            if (data.success) {
                const newPoints = data.points.map((p: any) => ({
                    id: p.id,
                    label: p.name || p.id,
                    source: 'opcua',
                    selected: true
                }));
                mergePoints(newPoints);
                toast.success(`Found ${newPoints.length} OPC UA nodes`);
            } else {
                toast.error(`OPC UA Scan Missing: ${data.message}`);
            }
        } catch (e) {
            toast.error("Fixed OPC UA Scan failed. Check connection.");
        } finally {
            setIsScanning(false);
        }
    };

    const scanDb = async () => {
        setIsScanning(true);
        try {
            const res = await fetch('/api/db/discover-points', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dbApiConfig)
            });
            const data = await res.json();
            if (data.success) {
                const newPoints = data.points.map((p: any) => ({
                    id: p.id,
                    label: p.name || p.id,
                    source: 'db',
                    selected: true
                }));
                mergePoints(newPoints);
                toast.success(`Found ${newPoints.length} DB points`);
            } else {
                toast.error(`DB Scan Failed: ${data.message}`);
            }
        } catch (e) {
            toast.error("DB Scan failed");
        } finally {
            setIsScanning(false);
        }
    };

    const simulateMqttListen = async () => {
        setIsScanning(true);
        await new Promise(r => setTimeout(r, 1000));

        const newPoints = (mqttConfig.topics || []).map((t: string) => ({
            id: t,
            label: t,
            source: 'mqtt' as const,
            selected: true
        }));
        mergePoints(newPoints);
        setIsScanning(false);
        toast.info("Added configured MQTT topics. Real scanning requires active traffic.");
    };

    const mergePoints = (newPoints: DataPoint[]) => {
        setPoints(prev => {
            const existingIds = new Set(prev.map(p => p.id));
            const uniqueNew = newPoints.filter(p => !existingIds.has(p.id));
            return [...prev, ...uniqueNew];
        });
    };

    // --- AI ENHANCE ---

    const enhanceWithAi = async () => {
        if (points.length === 0) return;
        setIsEnhancing(true);
        setEnhanceProgress(0);

        const CHUNK_SIZE = 20;
        const totalChunks = Math.ceil(points.length / CHUNK_SIZE);
        let processedCount = 0;

        const enhancedResults: Record<string, any> = {};

        for (let i = 0; i < points.length; i += CHUNK_SIZE) {
            const chunk = points.slice(i, i + CHUNK_SIZE);
            try {
                const res = await fetch('/api/ai/batch-enhance-datapoints', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        dataPoints: chunk.map(p => ({ name: p.id })),
                        context: { type: plantConfig.type, location: `${plantConfig.city}, ${plantConfig.country}` }
                    })
                });
                const data = await res.json();
                if (data.success) {
                    data.suggestions.forEach((s: any) => {
                        enhancedResults[s.id || chunk.find(c => c.id.includes(s.label))?.id || s.id] = s;
                    });
                }
            } catch (e) {
                console.error("Chunk failed", e);
            }

            processedCount++;
            setEnhanceProgress((processedCount / totalChunks) * 100);
        }

        // Update state
        setPoints(prev => prev.map(p => {
            const suggestion = enhancedResults[p.id];
            if (suggestion) {
                return {
                    ...p,
                    label: suggestion.label || p.label,
                    unit: suggestion.unit || p.unit,
                    category: suggestion.category || 'Other'
                } as DataPoint;
            }
            return p;
        }));

        setIsEnhancing(false);
        toast.success("AI Enhancement Complete!");
    };


    // --- IMPORT / EXPORT ---

    const exportCsv = () => {
        const csv = Papa.unparse(points.map(({ selected, ...p }) => p));
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        saveAs(blob, 'datapoints_export.csv');
    };

    const exportJson = () => {
        const blob = new Blob([JSON.stringify(points, null, 2)], { type: 'application/json' });
        saveAs(blob, 'datapoints_export.json');
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target?.result as string;
            if (file.name.endsWith('.csv')) {
                Papa.parse(content, {
                    header: true,
                    complete: (results) => {
                        const imported = results.data.map((d: any) => ({
                            id: d.id || d.sourceId || d.name,
                            label: d.label || d.name || d.id,
                            unit: d.unit,
                            source: 'manual' as const,
                            category: d.category || 'imported',
                            selected: true
                        })).filter((p: any) => p.id);
                        mergePoints(imported as DataPoint[]);
                        toast.success(`Imported ${imported.length} points from CSV`);
                    }
                });
            } else {
                try {
                    const json = JSON.parse(content);
                    const imported = (Array.isArray(json) ? json : []).map(d => ({
                        id: d.id || d.sourceId,
                        label: d.label || d.name,
                        unit: d.unit,
                        source: 'manual' as const,
                        category: d.category,
                        selected: true
                    }));
                    mergePoints(imported);
                    toast.success(`Imported ${imported.length} points from JSON`);
                } catch (err) {
                    toast.error("Invalid JSON file");
                }
            }
        };
        reader.readAsText(file);
    };

    const handleNext = () => {
        // Transform to DataPointConfig structure
        const finalConfig = points.map(p => ({
            id: p.id,
            sourceId: p.id,
            name: p.label,
            unit: p.unit,
            category: p.category,
            source: p.source
        }));
        setDataPointsConfig(finalConfig);
        nextStep();
    };

    return (
        <div className="space-y-6 max-w-5xl mx-auto">
            <div className="flex justify-between items-start">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                        <FolderSearch className="h-6 w-6 text-primary" />
                        Data Point Manager
                    </h2>
                    <p className="text-muted-foreground">Manage your telemetry points, test live values, and organize tags.</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={exportJson}><Download className="h-4 w-4 mr-2" /> Export JSON</Button>
                    <input type="file" ref={fileInputRef} className="hidden" accept=".csv,.json" onChange={handleFileUpload} />
                    <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}><Upload className="h-4 w-4 mr-2" /> Import</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="md:col-span-1">
                    <CardHeader>
                        <CardTitle className="text-sm">Scan Sources</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        <Button
                            variant="secondary"
                            className="w-full justify-start"
                            onClick={simulateMqttListen}
                            disabled={isScanning}
                        >
                            <FileSpreadsheet className="h-4 w-4 mr-2 text-orange-500" />
                            Use MQTT Config
                        </Button>
                        <Button
                            variant="secondary"
                            className="w-full justify-start"
                            onClick={scanOpcUa}
                            disabled={isScanning || !opcUaConfig.enabled}
                        >
                            <Database className="h-4 w-4 mr-2 text-blue-500" />
                            Scan OPC UA
                        </Button>
                        <Button
                            variant="secondary"
                            className="w-full justify-start"
                            onClick={scanDb}
                            disabled={isScanning || !dbApiConfig.enabled}
                        >
                            <Database className="h-4 w-4 mr-2 text-green-500" />
                            Scan DB API
                        </Button>
                    </CardContent>
                </Card>

                <Card className="md:col-span-3 min-h-[500px] flex flex-col">
                    <CardHeader className="py-3 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Badge variant="secondary">{points.length} Points</Badge>
                            {isScanning && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                        </div>
                        <Button
                            size="sm"
                            className="bg-purple-600 hover:bg-purple-700 text-white"
                            onClick={enhanceWithAi}
                            disabled={isEnhancing || points.length === 0}
                        >
                            {isEnhancing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
                            AI Auto-Enhance
                        </Button>
                    </CardHeader>
                    {isEnhancing && <Progress value={enhanceProgress} className="h-1 w-full rounded-none" />}

                    <CardContent className="flex-1 p-4">
                        <DataPointManager
                            points={points}
                            setPoints={setPoints}
                            mqttConfig={mqttConfig}
                            opcUaConfig={opcUaConfig}
                            dbConfig={dbApiConfig}
                            snap7Config={snap7Config}
                        />
                    </CardContent>
                </Card>
            </div>

            <div className="flex justify-between pt-6 border-t border-border">
                <Button variant="outline" onClick={prevStep}>Back</Button>
                <div className="flex gap-4">
                    <Button variant="ghost" onClick={() => setPoints([])}>Clear All</Button>
                    <Button onClick={handleNext} className="bg-primary hover:bg-primary/90">
                        <Save className="h-4 w-4 mr-2" />
                        Save & Continue
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default DataPointDiscoveryStep;
