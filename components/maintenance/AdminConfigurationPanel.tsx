"use client";

import React, { useState, useEffect, Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, Loader2, ArrowUp, ArrowDown, Pencil, Trash2, Plus, Key } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Slider } from "@/components/ui/slider";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

import { MaintenanceItem } from '@/types/maintenance';
import { EditItemDialog } from './EditItemDialog';

interface AdminConfigurationPanelProps {
    items: MaintenanceItem[];
    setItems: Dispatch<SetStateAction<MaintenanceItem[]>>;
}

export const AdminConfigurationPanel: React.FC<AdminConfigurationPanelProps> = ({ items, setItems }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [keyExists, setKeyExists] = useState<boolean | null>(null);
    const [isGeneratingKey, setIsGeneratingKey] = useState(false);

    // Form State
    const [itemName, setItemName] = useState('');
    const [itemQuantity, setItemQuantity] = useState(1);
    const [times, setTimes] = useState<string[]>(['09:00']); // Default one time slot
    const [itemColor, setItemColor] = useState('#3b82f6');
    const [timeWindow, setTimeWindow] = useState(60);

    const [editingItem, setEditingItem] = useState<MaintenanceItem | null>(null);

    useEffect(() => {
        const checkKeyStatus = async () => {
            try {
                const response = await fetch('/api/maintenance/key');
                const data = await response.json();
                setKeyExists(data.keyExists);
            } catch (error) {
                toast.error("Failed to check encryption key status.");
            }
        };
        checkKeyStatus();
    }, []);

    const handleGenerateKey = async () => {
        setIsGeneratingKey(true);
        try {
            const response = await fetch('/api/maintenance/key', { method: 'POST' });
            if (response.ok) {
                toast.success("New encryption key generated successfully.");
                setKeyExists(true);
            } else {
                toast.error("Failed to generate encryption key.");
            }
        } catch (error) {
            toast.error("An error occurred while generating the key.");
        } finally {
            setIsGeneratingKey(false);
        }
    };

    const handleSaveConfiguration = async (updatedItems: MaintenanceItem[]) => {
        setIsSaving(true);
        try {
            const response = await fetch('/api/maintenance/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedItems),
            });
            if (response.ok) {
                toast.success("Configuration saved successfully.");
                setItems(updatedItems);
            } else {
                toast.error("Failed to save configuration.");
            }
        } catch (error) {
            toast.error("An error occurred while saving the configuration.");
        } finally {
            setIsSaving(false);
        }
    };

    const [timeInputString, setTimeInputString] = useState('09:00');
    const [timePickerValue, setTimePickerValue] = useState('12:00');

    // Parse logic for fast time entry
    const parseTimeInput = () => {
        if (!timeInputString) return;

        const rawTimes = timeInputString.split(',').map(t => t.trim()).filter(t => t !== '');
        const parsedTimes: string[] = [];

        rawTimes.forEach(raw => {
            // Handle various formats: "5", "5.30", "17", "17.45", "5:30"
            let hours = 0;
            let minutes = 0;

            if (raw.includes(':')) {
                const parts = raw.split(':');
                hours = parseInt(parts[0]);
                minutes = parseInt(parts[1] || '0');
            } else if (raw.includes('.')) {
                const parts = raw.split('.');
                hours = parseInt(parts[0]);
                minutes = parseInt(parts[1]);
            } else {
                hours = parseInt(raw);
            }

            if (!isNaN(hours) && hours >= 0 && hours < 24) {
                if (isNaN(minutes) || minutes < 0 || minutes >= 60) minutes = 0;
                parsedTimes.push(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`);
            }
        });

        // Remove duplicates and sort
        const uniqueTimes = Array.from(new Set(parsedTimes)).sort();
        if (uniqueTimes.length > 0) {
            setTimeInputString(uniqueTimes.join(', '));
            setTimes(uniqueTimes);
        }
    };

    const handleAddPickerTime = () => {
        if (!timePickerValue) return;

        // Append to string
        const newString = timeInputString ? `${timeInputString}, ${timePickerValue}` : timePickerValue;
        setTimeInputString(newString);

        // Trigger parse effectively immediately
        // We can just call parseTimeInput() after setting state, but state update is async.
        // Better to manually update times array and then string.

        // Use the effect or just wait for blur? 
        // User expects "Add" to work immediately.

        // Let's re-run parse logic with new value manually
        const rawTimes = newString.split(',').map(t => t.trim()).filter(t => t !== '');
        // ... (simplified parse for this known value) ...
        // Actually best to just let the user see it added to the string, 
        // and then they can add more or blur.

        // However, updating state `times` is needed for the "Add Item" button validation
        // So let's just append it to `times` if it's not there.
        if (!times.includes(timePickerValue)) {
            const newTimes = [...times, timePickerValue].sort();
            setTimes(newTimes);
            // setTimeInputString will be updated by effect? No, effect depends on [times].
            // If we update times, effect runs and formats string nicely.
        }
    };

    // Effect to sync times array with string on mount or reset
    useEffect(() => {
        setTimeInputString(times.join(', '));
    }, [times]);

    const handleAddItem = () => {
        parseTimeInput(); // Ensure parsed before adding

        if (itemName.trim() === '') {
            toast.error("Item name is required");
            return;
        }

        // Get fresh times from current input string (in case user typed but didn't blur)
        const currentTimes = timeInputString.split(',').map(t => t.trim()).filter(t => /^\d{2}:\d{2}$/.test(t));

        if (currentTimes.length === 0) {
            toast.error("At least one valid time slot is required");
            return;
        }

        const sortedTimes = [...currentTimes].sort();
        const timeFramesString = sortedTimes.join(', ');

        const newItem: MaintenanceItem = {
            id: new Date().toISOString(),
            name: itemName.trim(),
            quantity: itemQuantity,
            timesPerDay: currentTimes.length,
            timeFrames: timeFramesString,
            color: itemColor,
            timeWindow: timeWindow,
        };
        const newItems = [...items, newItem];
        setItems(newItems);
        handleSaveConfiguration(newItems);

        // Reset form
        setItemName('');
        setItemQuantity(1);
        setTimes(['09:00']);
        setTimeInputString('09:00');
        setItemColor('#3b82f6');
    };

    const handleDuplicateItem = (item: MaintenanceItem) => {
        const newItem: MaintenanceItem = {
            ...item,
            id: new Date().toISOString(),
            name: `${item.name} (Copy)`,
        };
        const newItems = [...items, newItem];
        setItems(newItems);
        handleSaveConfiguration(newItems);
        toast.success("Item duplicated successfully");
    };

    const handleRemoveItem = (id: string) => {
        if (confirm("Are you sure you want to delete this item?")) {
            const newItems = items.filter(item => item.id !== id);
            setItems(newItems);
            handleSaveConfiguration(newItems);
        }
    };

    const handleMoveItem = (index: number, direction: 'up' | 'down') => {
        if (
            (direction === 'up' && index === 0) ||
            (direction === 'down' && index === items.length - 1)
        ) return;

        const newItems = [...items];
        const item = newItems[index];
        const swapIndex = direction === 'up' ? index - 1 : index + 1;
        newItems[index] = newItems[swapIndex];
        newItems[swapIndex] = item;
        setItems(newItems);
        handleSaveConfiguration(newItems);
    };

    const handleUpdateItem = (updatedItem: MaintenanceItem) => {
        const newItems = items.map(i => i.id === updatedItem.id ? updatedItem : i);
        setItems(newItems);
        handleSaveConfiguration(newItems);
    };

    return (
        <Card className="mb-6 border-slate-200 dark:border-slate-800 shadow-sm">
            <Collapsible open={isOpen} onOpenChange={setIsOpen}>
                <div className="flex items-center justify-between p-6">
                    <div className="flex items-center gap-4">
                        <div className="bg-primary/10 p-3 rounded-full">
                            <Settings className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <CardTitle className="text-xl">Configuration & Setup</CardTitle>
                            <CardDescription>Manage daily check items and security keys</CardDescription>
                        </div>
                    </div>
                    <CollapsibleTrigger asChild>
                        <Button variant="ghost" size="sm">
                            {isOpen ? 'Minimize' : 'Expand'}
                        </Button>
                    </CollapsibleTrigger>
                </div>

                <CollapsibleContent>
                    <div className="px-6 pb-6 space-y-6">

                        {/* Encryption Key Section */}
                        <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <Key className="h-5 w-5 text-muted-foreground" />
                                <div>
                                    <h4 className="font-semibold text-sm">Security Key Status</h4>
                                    <div className="flex items-center gap-2 text-sm mt-1">
                                        {keyExists === null ? (
                                            <span className="text-muted-foreground">Checking...</span>
                                        ) : keyExists ? (
                                            <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50">Active</Badge>
                                        ) : (
                                            <Badge variant="destructive">Missing</Badge>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <Button onClick={handleGenerateKey} disabled={isGeneratingKey} variant="secondary" size="sm">
                                {isGeneratingKey && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                                Generate New Key
                            </Button>
                        </div>

                        {/* Quick Add Form */}
                        <div className="space-y-4 pt-4 border-t">
                            <h3 className="font-semibold text-lg flex items-center gap-2">
                                <Plus className="h-4 w-4" /> Add New checklist Item
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-start bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border">
                                <div className="lg:col-span-3">
                                    <Label className="text-xs">Item Name</Label>
                                    <Input value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Solar Panel A" className="mt-1" />
                                </div>
                                <div className="lg:col-span-1">
                                    <Label className="text-xs">Qty</Label>
                                    <Input type="number" min="1" value={itemQuantity} onChange={(e) => setItemQuantity(parseInt(e.target.value) || 0)} className="mt-1" />
                                </div>

                                <div className="lg:col-span-6">
                                    <Label className="text-xs mb-1 block">Scheduled Times (Comma separated)</Label>
                                    <div className="flex gap-2">
                                        <Input
                                            value={timeInputString}
                                            onChange={(e) => setTimeInputString(e.target.value)}
                                            onBlur={parseTimeInput}
                                            placeholder="e.g. 09:00, 12:30, 15:00"
                                            className="font-mono text-sm flex-1"
                                        />
                                        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded border">
                                            <Input
                                                type="time"
                                                value={timePickerValue}
                                                onChange={(e) => setTimePickerValue(e.target.value)}
                                                className="w-24 h-8 px-2 text-xs border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
                                            />
                                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleAddPickerTime} title="Add Time">
                                                <Plus className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-1">
                                        Enter times (e.g. "5, 12.30") or use the picker to add specific times.
                                    </p>
                                </div>

                                <div className="lg:col-span-2 flex flex-col items-end gap-2">
                                    <div className="w-full">
                                        <Label className="text-xs">Color</Label>
                                        <div className="flex gap-2 mt-1">
                                            <Input type="color" value={itemColor} onChange={(e) => setItemColor(e.target.value)} className="w-10 p-1 cursor-pointer" />
                                            <Button onClick={handleAddItem} disabled={!itemName || times.length === 0} className="flex-1">
                                                <Plus className="h-4 w-4 mr-2" /> Add Item
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Items Table */}
                        <div className="border rounded-lg overflow-hidden">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[50px]"></TableHead>
                                        <TableHead>Item Name</TableHead>
                                        <TableHead>Details</TableHead>
                                        <TableHead>Schedule</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    <AnimatePresence>
                                        {items.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                                                    No items configured.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            items.map((item, index) => (
                                                <motion.tr
                                                    key={item.id}
                                                    layout
                                                    initial={{ opacity: 0 }}
                                                    animate={{ opacity: 1 }}
                                                    exit={{ opacity: 0 }}
                                                    className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                                                >
                                                    <TableCell>
                                                        <div className="w-4 h-4 rounded-full shadow-sm border border-white/20" style={{ backgroundColor: item.color }} />
                                                    </TableCell>
                                                    <TableCell className="font-medium">
                                                        {item.name}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="secondary" className="mr-2">{item.quantity} units</Badge>
                                                        <Badge variant="outline">{item.timeWindow || 60}m window</Badge>
                                                    </TableCell>
                                                    <TableCell className="text-muted-foreground text-sm">
                                                        <div className="flex flex-wrap gap-1">
                                                            {item.timeFrames.split(',').map((t, i) => (
                                                                <Badge key={i} variant="outline" className="text-xs bg-slate-100 dark:bg-slate-800 font-mono">
                                                                    {t.trim()}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end gap-1">
                                                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleMoveItem(index, 'up')} disabled={index === 0}>
                                                                <ArrowUp className="h-4 w-4" />
                                                            </Button>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleMoveItem(index, 'down')} disabled={index === items.length - 1}>
                                                                <ArrowDown className="h-4 w-4" />
                                                            </Button>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDuplicateItem(item)} title="Duplicate">
                                                                <div className="relative">
                                                                    <Plus className="h-3 w-3 absolute -top-1 -right-1" />
                                                                    <div className="w-3 h-3 border border-current rounded-sm" />
                                                                </div>
                                                            </Button>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingItem(item)}>
                                                                <Pencil className="h-4 w-4 text-blue-500" />
                                                            </Button>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleRemoveItem(item.id)}>
                                                                <Trash2 className="h-4 w-4 text-red-500" />
                                                            </Button>
                                                        </div>
                                                    </TableCell>
                                                </motion.tr>
                                            ))
                                        )}
                                    </AnimatePresence>
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </CollapsibleContent>
            </Collapsible>

            {editingItem && (
                <EditItemDialog
                    item={editingItem}
                    onSave={handleUpdateItem}
                    onClose={() => setEditingItem(null)}
                />
            )}
        </Card>
    );
};
