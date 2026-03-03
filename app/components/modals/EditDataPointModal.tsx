import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataPoint, dataPoints as staticDataPoints } from '@/config/dataPoints';
import { useAppStore } from '@/stores/appStore';
import { toast } from 'sonner';
import { Layers, Activity, Settings2, Database } from 'lucide-react';

interface EditDataPointModalProps {
    isOpen: boolean;
    onClose: () => void;
    dataPoint: DataPoint;
}

export const EditDataPointModal: React.FC<EditDataPointModalProps> = ({ isOpen, onClose, dataPoint }) => {
    const updateDataPoint = useAppStore(state => state.updateDataPoint);
    const removeDataPoint = useAppStore(state => state.removeDataPoint);

    const isCustom = React.useMemo(() => !staticDataPoints.some(p => p.id === dataPoint.id), [dataPoint.id]);

    // --- State Management ---
    // Identity
    const [name, setName] = useState(dataPoint.name || '');
    const [nodeId, setNodeId] = useState(dataPoint.nodeId || '');
    const [category, setCategory] = useState(dataPoint.category || 'status');
    const [description, setDescription] = useState(dataPoint.description || '');

    // Visuals
    const [uiType, setUiType] = useState<DataPoint['uiType']>(dataPoint.uiType || 'display');
    const [unit, setUnit] = useState(dataPoint.unit || '');
    const [precision, setPrecision] = useState(dataPoint.precision?.toString() || '2');

    // Values & Math
    const [factor, setFactor] = useState(dataPoint.factor?.toString() || '1');
    const [equation, setEquation] = useState(dataPoint.equation || '');
    const [min, setMin] = useState(dataPoint.min?.toString() || '');
    const [max, setMax] = useState(dataPoint.max?.toString() || '');

    // Control
    const [isWritable, setIsWritable] = useState(dataPoint.isWritable || false);
    const [onPayload, setOnPayload] = useState((dataPoint as any).onPayload || '1');
    const [offPayload, setOffPayload] = useState((dataPoint as any).offPayload || '0');

    // Reset state on open
    useEffect(() => {
        if (isOpen) {
            setName(dataPoint.name || '');
            setNodeId(dataPoint.nodeId || '');
            setCategory(dataPoint.category || 'status');
            setDescription(dataPoint.description || '');
            setUiType(dataPoint.uiType || 'display');
            setUnit(dataPoint.unit || '');
            setPrecision(dataPoint.precision?.toString() || '2');
            setFactor(dataPoint.factor?.toString() || '1');
            setEquation(dataPoint.equation || '');
            setMin(dataPoint.min?.toString() || '');
            setMax(dataPoint.max?.toString() || '');
            setIsWritable(dataPoint.isWritable || false);
            setOnPayload((dataPoint as any).onPayload || '1');
            setOffPayload((dataPoint as any).offPayload || '0');
        }
    }, [isOpen, dataPoint]);

    const handleSave = () => {
        const updates: any = {
            name,
            nodeId,
            category,
            description,
            uiType,
            unit,
            factor: parseFloat(factor) || 1,
            precision: parseInt(precision) || 2,
            equation,
            min: min === '' ? undefined : parseFloat(min),
            max: max === '' ? undefined : parseFloat(max),
            isWritable
        };

        if (isWritable) {
            updates.onPayload = onPayload;
            updates.offPayload = offPayload;
        }

        updateDataPoint(dataPoint.id, updates);
        toast.success("Configuration Saved");
        onClose();
    };

    const handleDelete = () => {
        if (confirm("Are you sure you want to remove this item? This cannot be undone.")) {
            removeDataPoint(dataPoint.id);
            toast.success("Item Removed");
            onClose();
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0">
                <DialogHeader className="p-6 pb-2 border-b bg-muted/10">
                    <DialogTitle className="flex items-center gap-2 text-xl">
                        <Settings2 className="w-5 h-5 text-primary" />
                        Configure Card
                    </DialogTitle>
                    <DialogDescription>
                        Modify data mapping, visual appearance, and control logic.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-6">
                    <Tabs defaultValue="general" className="w-full">
                        <TabsList className="grid w-full grid-cols-3 mb-6">
                            <TabsTrigger value="general" className="flex gap-2"><Layers className="w-4 h-4" /> General</TabsTrigger>
                            <TabsTrigger value="data" className="flex gap-2"><Database className="w-4 h-4" /> Data & Values</TabsTrigger>
                            <TabsTrigger value="visuals" className="flex gap-2"><Activity className="w-4 h-4" /> Visuals & UI</TabsTrigger>
                        </TabsList>

                        {/* --- General Tab --- */}
                        <TabsContent value="general" className="space-y-4">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Display Name</Label>
                                <Input id="name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Main Inverter Power" />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="category">Category</Label>
                                    <Input id="category" value={category} onChange={e => setCategory(e.target.value)} list="category-options" />
                                    <datalist id="category-options">
                                        <option value="status" />
                                        <option value="energy" />
                                        <option value="control" />
                                        <option value="settings" />
                                        <option value="pv" />
                                        <option value="battery" />
                                        <option value="grid" />
                                        <option value="external" />
                                    </datalist>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="nodeId">OPC UA Node ID (Data Mapping)</Label>
                                    <Input id="nodeId" value={nodeId} onChange={e => setNodeId(e.target.value)} className="font-mono text-xs" placeholder="ns=4;i=..." />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="desc">Description</Label>
                                <Textarea id="desc" value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Internal description..." />
                            </div>
                        </TabsContent>

                        {/* --- Data & Values Tab --- */}
                        <TabsContent value="data" className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="factor">Factor (Multiplier)</Label>
                                    <Input id="factor" type="number" step="0.001" value={factor} onChange={e => setFactor(e.target.value)} />
                                    <p className="text-[10px] text-muted-foreground">Raw * Factor = Display</p>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="precision">Precision (Decimals)</Label>
                                    <Input id="precision" type="number" min="0" max="5" value={precision} onChange={e => setPrecision(e.target.value)} />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="equation">Custom Equation (x = raw value)</Label>
                                <Input id="equation" value={equation} onChange={e => setEquation(e.target.value)} placeholder="e.g. x * 1.8 + 32" className="font-mono" />
                                <p className="text-[10px] text-muted-foreground">Overrides Factor. Applied before formatting.</p>
                            </div>

                            <div className="border-t pt-4 my-2">
                                <div className="flex items-center justify-between mb-2">
                                    <Label htmlFor="writable" className="font-semibold">Writable Control?</Label>
                                    <Switch id="writable" checked={isWritable} onCheckedChange={setIsWritable} />
                                </div>
                                {isWritable && (
                                    <div className="bg-muted/30 p-3 rounded-lg border grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2">
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="onPayload" className="text-xs">ON Payload</Label>
                                            <Input id="onPayload" value={onPayload} onChange={e => setOnPayload(e.target.value)} className="h-8 text-xs" />
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="offPayload" className="text-xs">OFF Payload</Label>
                                            <Input id="offPayload" value={offPayload} onChange={e => setOffPayload(e.target.value)} className="h-8 text-xs" />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </TabsContent>

                        {/* --- Visuals Tab --- */}
                        <TabsContent value="visuals" className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="uiType">Card Type</Label>
                                    <Select value={uiType} onValueChange={(v: any) => setUiType(v)}>
                                        <SelectTrigger id="uiType">
                                            <SelectValue placeholder="Select type" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="display">Display Card</SelectItem>
                                            <SelectItem value="gauge">Gauge</SelectItem>
                                            <SelectItem value="switch">Switch (Toggle)</SelectItem>
                                            <SelectItem value="button">Button (Push)</SelectItem>
                                            <SelectItem value="input">Input Field</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="unit">Unit Suffix</Label>
                                    <Input id="unit" value={unit} onChange={e => setUnit(e.target.value)} placeholder="kW, V, %" />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label>Value Range (For Gauges/Charts)</Label>
                                <div className="flex items-center gap-2">
                                    <Input placeholder="Min" type="number" value={min} onChange={e => setMin(e.target.value)} />
                                    <span className="text-muted-foreground">-</span>
                                    <Input placeholder="Max" type="number" value={max} onChange={e => setMax(e.target.value)} />
                                </div>
                            </div>
                        </TabsContent>
                    </Tabs>
                </div>

                <DialogFooter className="p-4 border-t bg-muted/10">
                    <div className="flex w-full justify-between items-center">
                        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={handleDelete}>
                            Remove Card
                        </Button>
                        <div className="flex gap-2">
                            <Button variant="outline" onClick={onClose}>Cancel</Button>
                            <Button onClick={handleSave} className="bg-primary text-primary-foreground hover:bg-primary/90">Save Changes</Button>
                        </div>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

