'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Loader2, Trash2, Edit2, PlayCircle, Plus, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '@/stores/appStore';

// Helper component for live values
const LiveValueDisplay = ({ id, unit }: { id: string, unit?: string }) => {
    const value = useAppStore(state => state.opcUaNodeValues[id]);
    return (
        <span className="text-xs text-muted-foreground font-mono">
            {value !== undefined ? `${value} ${unit || ''}` : 'waiting...'}
        </span>
    );
};

export interface DataPoint {
    id: string; // The identifying source ID (e.g., MQTT topic, OPC NodeId)
    nodeId?: string; // Optional secondary identifier (e.g. underlying NodeID if ID is an alias)
    label: string;
    unit?: string;
    source: 'mqtt' | 'opcua' | 'db' | 'snap7' | 'manual';
    category?: string;
    selected?: boolean;
}

interface DataPointManagerProps {
    points: DataPoint[];
    setPoints: React.Dispatch<React.SetStateAction<DataPoint[]>>;
    mqttConfig: any;
    opcUaConfig: any;
    dbConfig: any;
    snap7Config: any;
}

export const DataPointManager: React.FC<DataPointManagerProps> = ({ points, setPoints, mqttConfig, opcUaConfig, dbConfig, snap7Config }) => {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [currentPoint, setCurrentPoint] = useState<Partial<DataPoint>>({});
    const [isEditing, setIsEditing] = useState(false);
    const [testingValue, setTestingValue] = useState<string | null>(null);
    const [testResult, setTestResult] = useState<{ value?: any; error?: string } | null>(null);

    const handleSave = () => {
        if (!currentPoint.id || !currentPoint.label || !currentPoint.source) {
            toast.error('Please fill in required fields (ID, Label, Source)');
            return;
        }

        if (isEditing) {
            setPoints(prev => prev.map(p => p.id === currentPoint.id ? { ...p, ...currentPoint } as DataPoint : p));
            toast.success('Data Point updated');
        } else {
            if (points.some(p => p.id === currentPoint.id)) {
                toast.error('A point with this ID already exists');
                return;
            }
            setPoints(prev => [...prev, { ...currentPoint, selected: true } as DataPoint]);
            toast.success('Data Point added');
        }
        setIsDialogOpen(false);
        setCurrentPoint({});
        setIsEditing(false);
    };

    const handleEdit = (point: DataPoint) => {
        setCurrentPoint({ ...point });
        setIsEditing(true);
        setIsDialogOpen(true);
        setTestResult(null);
    };

    const handleDelete = (id: string) => {
        setPoints(prev => prev.filter(p => p.id !== id));
        toast.info('Data Point removed');
    };

    const handleTest = async (point: DataPoint) => {
        setTestingValue(point.id);
        setTestResult(null);

        // Prepare config for the specific source
        let sourceConfig = {};
        if (point.source === 'mqtt') sourceConfig = mqttConfig;
        if (point.source === 'opcua') sourceConfig = opcUaConfig;
        if (point.source === 'db') sourceConfig = dbConfig;
        if (point.source === 'snap7') sourceConfig = snap7Config;

        try {
            const res = await fetch('/api/data-points/live-value', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source: point.source,
                    address: point.id,
                    config: sourceConfig
                })
            });
            const data = await res.json();
            if (data.success) {
                setTestResult({ value: data.value });
                toast.success(`Value received: ${data.value}`);
            } else {
                setTestResult({ error: data.message || 'Failed to fetch value' });
                toast.error('Test Failed: ' + (data.message || 'Unknown error'));
            }
        } catch (e) {
            setTestResult({ error: 'Network error or server unavailable' });
            toast.error('Test Failed');
        } finally {
            setTestingValue(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h3 className="text-lg font-medium">Configured Data Points</h3>
                <Button size="sm" onClick={() => { setCurrentPoint({ source: 'mqtt' }); setIsEditing(false); setIsDialogOpen(true); }}>
                    <Plus className="h-4 w-4 mr-2" /> Add Manually
                </Button>
            </div>

            <div className="border rounded-md">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Source</TableHead>
                            <TableHead>ID / Address</TableHead>
                            <TableHead>Label</TableHead>
                            <TableHead>Unit</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {points.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                                    No points configured.
                                </TableCell>
                            </TableRow>
                        ) : (
                            points.map((point) => (
                                <TableRow key={point.id}>
                                    <TableCell>
                                        <Badge variant="outline" className="capitalize">{point.source}</Badge>
                                    </TableCell>
                                    <TableCell className="max-w-[200px]">
                                        <div className="flex flex-col">
                                            <div className="font-mono text-xs truncate" title={point.id}>
                                                {point.source === 'opcua' && point.id.includes('ns=') ? (
                                                    <span>
                                                        <span className="text-blue-600 font-semibold mr-1">
                                                            {point.id.split(';')[0]}
                                                        </span>
                                                        <span className="text-muted-foreground">
                                                            {point.id.substring(point.id.indexOf(';') + 1)}
                                                        </span>
                                                    </span>
                                                ) : (
                                                    point.id
                                                )}
                                            </div>
                                            {point.nodeId && point.nodeId !== point.id && (
                                                <div className="text-[10px] text-muted-foreground truncate" title={point.nodeId}>
                                                    Node: {point.nodeId}
                                                </div>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="font-medium text-sm">{point.label}</div>
                                        <LiveValueDisplay id={point.id} unit={point.unit} />
                                    </TableCell>
                                    <TableCell className="text-sm text-muted-foreground">{point.unit || '-'}</TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-blue-500 hover:text-blue-600 hover:bg-blue-50"
                                                onClick={() => handleTest(point)}
                                                disabled={!!testingValue}
                                                title="Test Live Value"
                                            >
                                                {testingValue === point.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleEdit(point)}
                                                className="h-8 w-8"
                                            >
                                                <Edit2 className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleDelete(point.id)}
                                                className="h-8 w-8 text-destructive hover:text-destructive"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                        {testingValue === point.id && (
                                            <span className="text-[10px] text-muted-foreground block text-right mt-1">Testing...</span>
                                        )}
                                        {!testingValue && testResult && currentPoint.id === point.id && ( // Only show if editing/viewing? No, show inline? 
                                            // Actually inline testing UI is tricky if we don't store result on the point object.
                                            // Ideally the test result should be a toast or a popover.
                                            // Let's stick to toast for now as implemented above.
                                            null
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{isEditing ? 'Edit Data Point' : 'Add Data Point'}</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <label className="text-right text-sm">Source</label>
                            <Select
                                value={currentPoint.source}
                                onValueChange={(val: any) => setCurrentPoint({ ...currentPoint, source: val })}
                                disabled={isEditing}
                            >
                                <SelectTrigger className="col-span-3">
                                    <SelectValue placeholder="Select Source" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="mqtt">MQTT</SelectItem>
                                    <SelectItem value="snap7">Snap7 (S7 PLC)</SelectItem>
                                    <SelectItem value="opcua">OPC UA</SelectItem>
                                    <SelectItem value="db">Database API</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <label className="text-right text-sm">ID / Topic</label>
                            <Input
                                value={currentPoint.id || ''}
                                onChange={(e) => setCurrentPoint({ ...currentPoint, id: e.target.value })}
                                className="col-span-3 font-mono"
                                placeholder="e.g. scada/power/total"
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <label className="text-right text-sm">Label</label>
                            <Input
                                value={currentPoint.label || ''}
                                onChange={(e) => setCurrentPoint({ ...currentPoint, label: e.target.value })}
                                className="col-span-3"
                                placeholder="Total Power"
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <label className="text-right text-sm">Unit</label>
                            <Input
                                value={currentPoint.unit || ''}
                                onChange={(e) => setCurrentPoint({ ...currentPoint, unit: e.target.value })}
                                className="col-span-3"
                                placeholder="kW"
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <label className="text-right text-sm">Category</label>
                            <Select
                                value={currentPoint.category || 'General'}
                                onValueChange={(val) => setCurrentPoint({ ...currentPoint, category: val })}
                            >
                                <SelectTrigger className="col-span-3">
                                    <SelectValue placeholder="Select Category" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="General">General</SelectItem>
                                    <SelectItem value="Generation">Generation</SelectItem>
                                    <SelectItem value="Grid">Grid</SelectItem>
                                    <SelectItem value="Battery">Battery</SelectItem>
                                    <SelectItem value="Load">Load</SelectItem>
                                    <SelectItem value="Weather">Weather</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Test Button Inside Modal */}
                        <div className="flex justify-end pt-2">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => currentPoint.id && currentPoint.source && handleTest(currentPoint as DataPoint)}
                                disabled={!currentPoint.id || !currentPoint.source || !!testingValue}
                            >
                                {testingValue === currentPoint.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlayCircle className="mr-2 h-4 w-4" />}
                                Test Live Value
                            </Button>
                        </div>
                        {testResult && (
                            <div className={`text-sm p-2 rounded border ${testResult.error ? 'bg-red-50 border-red-200 text-red-600' : 'bg-green-50 border-green-200 text-green-700'}`}>
                                {testResult.error ? `Error: ${testResult.error}` : `Current Value: ${testResult.value}`}
                            </div>
                        )}

                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave}><Save className="mr-2 h-4 w-4" /> Save</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};
