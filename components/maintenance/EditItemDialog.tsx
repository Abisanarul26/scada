"use client";

import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { MaintenanceItem } from '@/types/maintenance';

interface EditItemDialogProps {
    item: MaintenanceItem;
    onSave: (updatedItem: MaintenanceItem) => void;
    onClose: () => void;
}

export const EditItemDialog: React.FC<EditItemDialogProps> = ({ item, onSave, onClose }) => {
    const [name, setName] = useState(item.name);
    const [quantity, setQuantity] = useState(item.quantity);

    // Parse initial times from comma-separated string
    const [times, setTimes] = useState<string[]>(() => {
        return item.timeFrames ? item.timeFrames.split(',').map(t => t.trim()) : ['09:00'];
    });

    const [color, setColor] = useState(item.color);
    const [timeWindow, setTimeWindow] = useState(item.timeWindow || 60);

    const handleAddTimeSlot = () => {
        setTimes([...times, '12:00']);
    };

    const handleRemoveTimeSlot = (index: number) => {
        const newTimes = times.filter((_, i) => i !== index);
        setTimes(newTimes);
    };

    const handleTimeChange = (index: number, value: string) => {
        const newTimes = [...times];
        newTimes[index] = value;
        setTimes(newTimes);
    };

    const handleSave = () => {
        const sortedTimes = [...times].sort();
        const timeFrames = sortedTimes.join(', ');
        const timesPerDay = sortedTimes.length;

        onSave({ ...item, name, quantity, timesPerDay, timeFrames, color, timeWindow });
        onClose();
    };

    return (
        <Dialog open onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Edit Maintenance Item</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="edit-name" className="text-right">Name</Label>
                        <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} className="col-span-3" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="edit-quantity" className="text-right">Quantity</Label>
                        <Input id="edit-quantity" type="number" min="1" value={quantity} onChange={(e) => setQuantity(parseInt(e.target.value, 10))} className="col-span-3" />
                    </div>

                    <div className="grid grid-cols-4 items-start gap-4">
                        <Label className="text-right mt-2">Schedule</Label>
                        <div className="col-span-3 space-y-2">
                            <div className="flex flex-wrap gap-2">
                                {times.map((time, index) => (
                                    <div key={index} className="flex items-center gap-1">
                                        <Input
                                            type="time"
                                            value={time}
                                            onChange={(e) => handleTimeChange(index, e.target.value)}
                                            className="w-24 h-8 px-2 text-xs"
                                        />
                                        {times.length > 1 && (
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50" onClick={() => handleRemoveTimeSlot(index)}>
                                                {/* Trash icon */}
                                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-trash-2"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></svg>
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                            <Button variant="outline" size="sm" className="h-8 text-xs border-dashed w-full" onClick={handleAddTimeSlot}>
                                + Add Time Slot
                            </Button>
                        </div>
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="edit-color" className="text-right">Color Tag</Label>
                        <div className="col-span-3 flex items-center gap-2">
                            <Input id="edit-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-12 h-10 p-1" />
                            <span className="text-xs text-muted-foreground">{color}</span>
                        </div>
                    </div>
                    <div className="grid grid-cols-4 items-start gap-4">
                        <Label htmlFor="edit-timeWindow" className="text-right mt-2">Window</Label>
                        <div className="col-span-3 space-y-2">
                            <Slider
                                id="edit-timeWindow"
                                min={15}
                                max={120}
                                step={15}
                                value={[timeWindow]}
                                onValueChange={(value) => setTimeWindow(value[0])}
                            />
                            <div className="text-xs text-muted-foreground text-right">{timeWindow} minutes</div>
                        </div>
                    </div>

                    <div className="flex justify-end space-x-2 pt-4 border-t">
                        <Button variant="outline" onClick={onClose}>Cancel</Button>
                        <Button onClick={handleSave}>Save Changes</Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};
