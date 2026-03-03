"use client";

import React, { useEffect, useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useWebSocket } from "@/hooks/useWebSocketListener";
import { toast } from "sonner";
import { saveAs } from 'file-saver';
import Papa from 'papaparse';
import { Plus, Trash2, Save, ChevronRight, ChevronDown, MapPin, FileDown, FileUp, UploadCloud, TableProperties } from "lucide-react";

import { cn } from "@/lib/utils";

interface ExternalDeviceDataPoint {
    id: string;
    nodeId?: string;
    sourceId: string;
    jsonPath: string;
    name?: string;
    unit?: string;
    factor?: number;
    dataType?: 'number' | 'string' | 'boolean';
    uiType?: 'display' | 'button' | 'switch' | 'gauge' | 'input' | 'select';
}

interface ExternalDeviceSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

// Minimal JSON Tree Component for Inspector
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

export function ExternalDeviceSettingsModal({ isOpen, onClose }: ExternalDeviceSettingsModalProps) {
    const { lastJsonMessage } = useWebSocket();
    const [activeTab, setActiveTab] = useState("inspector");
    const fileInputRef = useRef<HTMLInputElement>(null);
    const csvInputRef = useRef<HTMLInputElement>(null);

    // State for Data Points
    const [dataPoints, setDataPoints] = useState<ExternalDeviceDataPoint[]>([]);
    const [isLoadingPoints, setIsLoadingPoints] = useState(false);

    // Inspector State
    const [logs, setLogs] = useState<{ sourceId: string, message: any, timestamp: string }[]>([]);
    const [selectedLog, setSelectedLog] = useState<{ sourceId: string, message: any } | null>(null);

    // CSV State
    const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
    const [csvFilename, setCsvFilename] = useState<string>("");

    // Auto-fill State
    const [mappingDraft, setMappingDraft] = useState<Partial<ExternalDeviceDataPoint> | null>(null);

    // Initial Load
    useEffect(() => {
        if (isOpen) {
            fetchDataPoints();
        }
    }, [isOpen]);

    // WebSocket Listener (unchanged)
    // ...

    const fetchDataPoints = async () => {
        setIsLoadingPoints(true);
        try {
            const res = await fetch('/api/external-device/map');
            const data = await res.json();
            if (!data.error) setDataPoints(data);
        } catch (error) { console.error(error); } finally { setIsLoadingPoints(false); }
    };

    const handleSavePoints = async () => {
        try {
            const res = await fetch('/api/external-device/map', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dataPoints),
            });
            if (!res.ok) throw new Error("Failed to save");
            toast.success("Mappings saved.");
            setMappingDraft(null); // Close draft
        } catch (error) {
            toast.error("Failed to save mappings.");
        }
    };

    const addDataPoint = () => {
        const ts = Date.now();
        const randomI = Math.floor(Math.random() * 100000);
        setDataPoints(prev => [...prev, { id: `ext_${ts}`, nodeId: `ns=external+default;i=${randomI}`, sourceId: 'default', jsonPath: '', name: 'New Point', unit: '', factor: 1, dataType: 'number' }]);
    };
    const updateDataPoint = (index: number, field: keyof ExternalDeviceDataPoint, val: any) => {
        const newPoints = [...dataPoints]; newPoints[index] = { ...newPoints[index], [field]: val }; setDataPoints(newPoints);
    };
    const removeDataPoint = (index: number) => setDataPoints(prev => prev.filter((_, i) => i !== index));

    // --- Inspector Logic ---
    const handleMapField = (path: string, value: any) => {
        if (!selectedLog) return;
        const randomI = Math.floor(Math.random() * 100000);
        // User requested: ns=external+lastpath (sourceId)
        // clean sourceId just in case, though it's usually safe
        const cleanSource = selectedLog.sourceId.replace(/[^a-zA-Z0-9_-]/g, '');
        const ns = `external+${cleanSource}`; // Literal "external+md" style based on request

        setMappingDraft({
            id: `ext_${selectedLog.sourceId}_${randomI}`,
            nodeId: `ns=${ns};i=${randomI}`,
            sourceId: selectedLog.sourceId,
            jsonPath: path,
            name: path.split('.').pop()?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'New Point',
            dataType: typeof value === 'boolean' ? 'boolean' : typeof value === 'number' ? 'number' : 'string',
            factor: 1,
            unit: '',
        });
        setActiveTab('datapoints');
    };

    const confirmDraft = () => {
        if (mappingDraft) {
            setDataPoints(prev => [...prev, mappingDraft as ExternalDeviceDataPoint]);
            setMappingDraft(null);
            toast.success("Draft added to list. Click 'Save Changes' to persist.");
        }
    };

    const handleExport = () => {
        const exportData = {
            mappings: dataPoints,
            exportedAt: new Date().toISOString(),
            type: 'external-device-config'
        };
        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
        saveAs(blob, `ext_device_config_${new Date().toISOString().split('T')[0]}.json`);
        toast.success("Configuration exported.");
    };

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const json = JSON.parse(event.target?.result as string);
                if (json.type === 'external-device-config' && json.mappings) {
                    if (window.confirm("Overwrite current mappings with this file?")) {
                        setDataPoints(json.mappings);
                        toast.success("Configuration imported. Remember to Save.");
                    }
                } else {
                    toast.error("Invalid External Device configuration file.");
                }
            } catch (err) {
                toast.error("Failed to parse file.");
            }
        };
        reader.readAsText(file);
        e.target.value = "";
    };

    const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setCsvFilename(file.name);
        Papa.parse(file, {
            header: true,
            preview: 1,
            complete: (results) => {
                if (results.meta.fields) {
                    setCsvHeaders(results.meta.fields);
                    setActiveTab('csv');
                    toast.success(`Loaded ${results.meta.fields.length} headers.`);
                } else {
                    toast.warning("No headers found in CSV.");
                }
            },
            error: (err) => {
                toast.error("Failed to parse CSV.");
                console.error(err);
            }
        });
        e.target.value = "";
    };

    const handleMapCsvHeader = (header: string) => {
        const randomI = Math.floor(Math.random() * 100000);
        // clean header for ID
        const cleanHeader = header.replace(/[^a-zA-Z0-9_-]/g, '');
        const ns = `external+csv`;

        setMappingDraft({
            id: `ext_${cleanHeader}_${randomI}`,
            nodeId: `ns=${ns};i=${randomI}`,
            sourceId: 'csv_import', // Default source ID for CSV
            jsonPath: header,
            name: header,
            dataType: 'number', // Default
            factor: 1,
            unit: '',
        });
        setActiveTab('datapoints');
    };

    // ... (handleMapField, confirmDraft unchanged)

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0">
                <DialogHeader className="p-6 pb-2">
                    <div className="flex justify-between items-center pr-8">
                        <div>
                            <DialogTitle className="text-2xl">External Device Config</DialogTitle>
                            <DialogDescription>Map incoming JSON data or CSV headers to dashboard points.</DialogDescription>
                        </div>
                        <div className="flex gap-2 items-center">
                            <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleImport} />
                            <input type="file" ref={csvInputRef} className="hidden" accept=".csv" onChange={handleCsvUpload} />

                            <Button variant="outline" size="sm" onClick={() => csvInputRef.current?.click()}>
                                <UploadCloud className="h-4 w-4 mr-2" /> Load CSV Headers
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                                <FileUp className="h-4 w-4 mr-2" /> Import
                            </Button>
                            <Button variant="outline" size="sm" onClick={handleExport}>
                                <FileDown className="h-4 w-4 mr-2" /> Export
                            </Button>
                        </div>
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-hidden p-6 pt-2">
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
                        <TabsList className="mb-4">
                            <TabsTrigger value="inspector">Live Inspector</TabsTrigger>
                            <TabsTrigger value="csv">CSV Template</TabsTrigger>
                            <TabsTrigger value="datapoints">Data Mapping</TabsTrigger>
                        </TabsList>

                        <TabsContent value="inspector" className="flex-1 flex gap-4 overflow-hidden min-h-[400px]">
                            {/* ... Inspector Content ... */}
                            <div className="w-1/3 border rounded-md flex flex-col hidden sm:flex">
                                <div className="p-2 border-b bg-muted/50 font-medium text-xs">Recent Messages</div>
                                <ScrollArea className="flex-1">
                                    {logs.length === 0 && <div className="p-4 text-center text-muted-foreground text-sm">Waiting for messages...</div>}
                                    {logs.map((log, i) => (
                                        <div
                                            key={i}
                                            className={cn("p-2 border-b cursor-pointer hover:bg-muted text-xs break-all", selectedLog === log && "bg-muted border-l-4 border-l-primary")}
                                            onClick={() => setSelectedLog(log)}
                                        >
                                            <div className="font-semibold text-primary mb-1">{log.sourceId}</div>
                                            <div className="text-muted-foreground">{new Date(log.timestamp).toLocaleTimeString()}</div>
                                        </div>
                                    ))}
                                </ScrollArea>
                            </div>

                            <div className="flex-1 border rounded-md flex flex-col">
                                <div className="p-2 border-b bg-muted/50 font-medium text-xs">Payload (Click field to map)</div>
                                <div className="flex-1 overflow-y-auto p-4 max-h-[500px]">
                                    {selectedLog ? (
                                        <JsonTree data={selectedLog.message} onMap={(path, val) => {
                                            if (!selectedLog) return;
                                            // ... (Existing handleMapField logic)
                                            const randomI = Math.floor(Math.random() * 100000);
                                            const cleanSource = selectedLog.sourceId.replace(/[^a-zA-Z0-9_-]/g, '');
                                            const ns = `external+${cleanSource}`;
                                            setMappingDraft({
                                                id: `ext_${selectedLog.sourceId}_${randomI}`,
                                                nodeId: `ns=${ns};i=${randomI}`,
                                                sourceId: selectedLog.sourceId,
                                                jsonPath: path,
                                                name: path.split('.').pop()?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'New Point',
                                                dataType: typeof val === 'boolean' ? 'boolean' : typeof val === 'number' ? 'number' : 'string',
                                                factor: 1,
                                                unit: '',
                                            });
                                            setActiveTab('datapoints');
                                        }} />
                                    ) : (
                                        <div className="text-center text-muted-foreground text-sm mt-10">Select a message to inspect</div>
                                    )}
                                </div>
                            </div>
                        </TabsContent>

                        <TabsContent value="csv" className="flex-1 flex flex-col overflow-hidden min-h-[400px]">
                            <div className="border rounded-md flex flex-col h-full">
                                <div className="p-2 border-b bg-muted/50 font-medium text-xs flex justify-between items-center">
                                    <span>CSV Headers ({csvHeaders.length}) - {csvFilename || 'No File Loaded'}</span>
                                    <span className="text-muted-foreground font-normal">Click to map</span>
                                </div>
                                <ScrollArea className="flex-1 p-4">
                                    {csvHeaders.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                                            <TableProperties className="h-12 w-12 mb-2 opacity-20" />
                                            <p>No CSV loaded.</p>
                                            <Button variant="link" onClick={() => csvInputRef.current?.click()}>Load CSV</Button>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                                            {csvHeaders.map((header, i) => (
                                                <Button
                                                    key={i}
                                                    variant="outline"
                                                    className="justify-start text-left h-auto py-2 px-3 border-dashed hover:border-primary hover:bg-primary/5"
                                                    onClick={() => handleMapCsvHeader(header)}
                                                >
                                                    <span className="truncate w-full" title={header}>{header}</span>
                                                </Button>
                                            ))}
                                        </div>
                                    )}
                                </ScrollArea>
                            </div>
                        </TabsContent>

                        <TabsContent value="datapoints" className="flex-1 flex flex-col overflow-hidden">

                            {mappingDraft && (
                                <div className="mb-4 p-4 border border-primary/50 bg-primary/5 rounded-md space-y-3 animate-in fade-in slide-in-from-top-2">
                                    <div className="flex justify-between items-center">
                                        <h4 className="font-semibold flex items-center text-primary"><MapPin className="h-4 w-4 mr-2" /> Mapping New Point</h4>
                                        <Button variant="ghost" size="sm" onClick={() => setMappingDraft(null)}>Cancel</Button>
                                    </div>
                                    <div className="grid grid-cols-4 gap-2">
                                        <div className="space-y-1"><Label className="text-xs">Source ID</Label><Input className="h-8" value={mappingDraft.sourceId} onChange={e => setMappingDraft({ ...mappingDraft, sourceId: e.target.value })} /></div>
                                        <div className="space-y-1"><Label className="text-xs">JSON Path</Label><Input className="h-8 bg-muted" readOnly value={mappingDraft.jsonPath} /></div>
                                        <div className="space-y-1"><Label className="text-xs">Target Node ID</Label><Input className="h-8 font-mono text-xs" value={mappingDraft.nodeId} onChange={e => setMappingDraft({ ...mappingDraft, nodeId: e.target.value })} /></div>
                                        <div className="space-y-1"><Label className="text-xs">Name</Label><Input className="h-8" value={mappingDraft.name} onChange={e => setMappingDraft({ ...mappingDraft, name: e.target.value })} /></div>

                                        <div className="space-y-1"><Label className="text-xs">Type</Label><Input className="h-8" value={mappingDraft.dataType} onChange={e => setMappingDraft({ ...mappingDraft, dataType: e.target.value as any })} /></div>
                                        <div className="space-y-1"><Label className="text-xs">Unit</Label><Input className="h-8" value={mappingDraft.unit} onChange={e => setMappingDraft({ ...mappingDraft, unit: e.target.value })} /></div>
                                        <div className="space-y-1"><Label className="text-xs">Factor</Label><Input className="h-8" type="number" value={mappingDraft.factor} onChange={e => setMappingDraft({ ...mappingDraft, factor: parseFloat(e.target.value) })} /></div>
                                        <div className="space-y-1"><Label className="text-xs">ID</Label><Input className="h-8" value={mappingDraft.id} onChange={e => setMappingDraft({ ...mappingDraft, id: e.target.value })} /></div>
                                    </div>
                                    <Button size="sm" onClick={confirmDraft} className="w-full">Confirm & Add to List</Button>
                                </div>
                            )}

                            <div className="flex justify-between items-center mb-2">
                                <h3 className="text-sm font-semibold">Active Mappings ({dataPoints.length})</h3>
                                <div className="flex gap-2">
                                    <Button variant="outline" size="sm" onClick={handleSavePoints}><Save className="h-4 w-4 mr-2" /> Save All</Button>
                                    <Button size="sm" onClick={addDataPoint}><Plus className="h-4 w-4 mr-2" /> Add Manual</Button>
                                </div>
                            </div>
                            <div className="border rounded-md flex-1 overflow-auto">
                                <Table>
                                    <TableHeader className="bg-muted/50">
                                        <TableRow>
                                            <TableHead>Source (ID / Path)</TableHead>
                                            <TableHead>Target Node ID</TableHead>
                                            <TableHead>Name / ID</TableHead>
                                            <TableHead className="w-[80px]">Details</TableHead>
                                            <TableHead className="w-[50px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {dataPoints.map((dp, i) => (
                                            <TableRow key={i}>
                                                <TableCell className="py-2">
                                                    <div className="space-y-1">
                                                        <Input value={dp.sourceId} onChange={e => updateDataPoint(i, 'sourceId', e.target.value)} className="h-7 text-xs" placeholder="Source ID" />
                                                        <Input value={dp.jsonPath} onChange={e => updateDataPoint(i, 'jsonPath', e.target.value)} className="h-7 text-xs font-mono text-muted-foreground" placeholder="Path" />
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-2">
                                                    <Input value={dp.nodeId || ''} onChange={e => updateDataPoint(i, 'nodeId', e.target.value)} className="h-7 text-xs font-mono" placeholder="ns=...;i=..." />
                                                </TableCell>
                                                <TableCell className="py-2">
                                                    <div className="space-y-1">
                                                        <Input value={dp.name} onChange={e => updateDataPoint(i, 'name', e.target.value)} className="h-7 text-xs" placeholder="Name" />
                                                        <Input value={dp.id} onChange={e => updateDataPoint(i, 'id', e.target.value)} className="h-7 text-xs font-semibold" placeholder="ID" />
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-2">
                                                    <div className="grid grid-cols-2 gap-1 w-[150px]">
                                                        <Input value={dp.unit} onChange={e => updateDataPoint(i, 'unit', e.target.value)} className="h-7 text-xs" placeholder="Unit" />
                                                        <Input type="number" value={dp.factor} onChange={e => updateDataPoint(i, 'factor', parseFloat(e.target.value))} className="h-7 text-xs" placeholder="Factor" />
                                                        <Input value={dp.dataType} onChange={e => updateDataPoint(i, 'dataType', e.target.value)} className="h-7 text-xs" placeholder="Type" />
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-2 align-top">
                                                    <Button variant="ghost" size="icon" onClick={() => removeDataPoint(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </TabsContent>
                    </Tabs>
                </div>
            </DialogContent>
        </Dialog>
    );
}
