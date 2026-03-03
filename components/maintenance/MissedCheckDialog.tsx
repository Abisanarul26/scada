"use client";

import React, { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Clock, Upload, XCircle, AlertTriangle } from "lucide-react";
import { MaintenanceItem } from '@/types/maintenance';
import { format } from 'date-fns';
import { cn } from "@/lib/utils";
import { toast } from 'sonner';
import { MaintenanceNote } from '@/types/maintenance-note';
import { Input } from "@/components/ui/input";
import { convertImageToJpg } from '@/app/utils/imageConversion';

interface MissedCheckDialogProps {
    items: MaintenanceItem[];
    todaysNotes: MaintenanceNote[];
    onNoteSubmitted: (note: MaintenanceNote) => void;
    currentUser: any;
    trigger?: React.ReactNode;
}

export const MissedCheckDialog: React.FC<MissedCheckDialogProps> = ({ items, todaysNotes = [], onNoteSubmitted, currentUser, trigger }) => {
    const [open, setOpen] = useState(false);
    const [selectedMissedCheck, setSelectedMissedCheck] = useState<{ item: MaintenanceItem, time: string, date: Date } | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);

    // Identify Missed Checks for TODAY
    const getMissedChecks = () => {
        const missed: { item: MaintenanceItem, time: string, date: Date }[] = [];
        const now = new Date();
        const todayStr = format(now, 'yyyy-MM-dd');

        items.forEach(item => {
            if (!item.timeFrames) return;
            const times = item.timeFrames.split(',').map(t => t.trim());

            times.forEach(time => {
                const [h, m] = time.split(':').map(Number);
                const scheduleDate = new Date();
                scheduleDate.setHours(h, m, 0, 0);

                // If schedule time is in the past (and not completed)
                if (scheduleDate < now) {
                    // Check if completed
                    const completed = todaysNotes.some(n =>
                        n.deviceId === item.id &&
                        n.isScheduledCheck &&
                        format(new Date(n.timestamp), 'HH:mm') === time // Simple matching, improved logic in real app
                    );

                    // Actually, existing logic often matches by 'closest time' or just existence if 1/day.
                    // Let's check if *ANY* check for this item exists if timesPerDay=1, or match loosely if multiple.
                    // For robustness, let's assume if it is NOT in todaysNotes (filtered by date), it's missed.
                    // But we need to be careful about matching exact times. 

                    // Simplified: Check if we have a note for this item closer to this time than others? 
                    // Let's iterate all notes for this item today.
                    const itemNotes = todaysNotes.filter(n => n.deviceId === item.id && n.isScheduledCheck);

                    // If timesPerDay > itemNotes.length, we definitely missed some.
                    // Which ones? 
                    // Let's just list ALL past times, and filter out those that have a "matching" note within e.g. 1 hour?

                    const isDone = itemNotes.some(note => {
                        const noteTime = new Date(note.timestamp);
                        const diffMins = Math.abs(noteTime.getTime() - scheduleDate.getTime()) / (1000 * 60);
                        return diffMins < 60; // 1 hour window match
                    });

                    if (!isDone) {
                        missed.push({ item, time, date: scheduleDate });
                    }
                }
            });
        });

        return missed.sort((a, b) => b.date.getTime() - a.date.getTime()); // Newest missed first
    };

    const missedChecks = getMissedChecks();

    const handleUpload = async () => {
        if (!selectedMissedCheck || !file || !currentUser) return;
        setUploading(true);

        const formData = new FormData();
        try {
            const jpgFile = await convertImageToJpg(file);
            formData.append('file', jpgFile);
            formData.append('itemName', selectedMissedCheck.item.name);
            formData.append('itemNumber', '0');
            formData.append('username', currentUser.name);
            formData.append('deviceId', selectedMissedCheck.item.id);
            formData.append('tags', 'Legacy Recovery');
            formData.append('text', `Recovered missed check for ${selectedMissedCheck.time}`);
            formData.append('isScheduledCheck', 'true');
            // Backdate to schedule time? Or Just current time? 
            // Better to use current time but mark as "Late". 
            // User asked for "go to that time slot", effectively backdating the *record* logic or just filling the slot.
            // Let's set customTimestamp to the SCHEDULED time so it slots in correctly in the grid.
            formData.append('customTimestamp', selectedMissedCheck.date.toISOString());

            const res = await fetch('/api/maintenance/notes', { method: 'POST', body: formData });
            if (res.ok) {
                const newNote = await res.json();
                onNoteSubmitted(newNote);
                toast.success("Missed check recovered!");
                setFile(null);
                setSelectedMissedCheck(null);
                if (missedChecks.length <= 1) setOpen(false); // Close if last one
            } else {
                toast.error("Failed to upload.");
            }
        } catch (e) {
            toast.error("Error uploading recovery.");
        } finally {
            setUploading(false);
        }
    };

    if (missedChecks.length === 0 && !trigger) return null; // Don't show if nothing to recover and no custom trigger

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger || (
                    <Button variant="outline" size="icon" className="relative">
                        <Clock className="h-4 w-4" />
                        {missedChecks.length > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                            </span>
                        )}
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-amber-500" />
                        Recover Missed Checks
                    </DialogTitle>
                </DialogHeader>

                {!selectedMissedCheck ? (
                    <div className="space-y-2 mt-2">
                        {missedChecks.length === 0 ? (
                            <div className="text-center py-6 text-muted-foreground">
                                <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
                                <p>All caught up! No missed checks found for today.</p>
                            </div>
                        ) : (
                            missedChecks.map((missed, idx) => (
                                <div key={idx} onClick={() => setSelectedMissedCheck(missed)}
                                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted cursor-pointer transition-colors group">
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-bold text-xs">
                                            {missed.time}
                                        </div>
                                        <div>
                                            <p className="font-medium">{missed.item.name}</p>
                                            <p className="text-xs text-muted-foreground">Scheduled for today at {missed.time}</p>
                                        </div>
                                    </div>
                                    <Upload className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
                                </div>
                            ))
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between bg-muted p-2 rounded">
                            <span className="font-medium">{selectedMissedCheck.item.name} @ {selectedMissedCheck.time}</span>
                            <Button variant="ghost" size="sm" onClick={() => { setSelectedMissedCheck(null); setFile(null); }}>
                                Change
                            </Button>
                        </div>

                        <div className="border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center text-center hover:bg-muted/50 transition-colors">
                            {file ? (
                                <div className="relative">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={URL.createObjectURL(file)} alt="Preview" className="max-h-48 rounded object-contain" />
                                    <Button size="icon" variant="destructive" className="absolute -top-2 -right-2 h-6 w-6" onClick={() => setFile(null)}>
                                        <XCircle className="h-4 w-4" />
                                    </Button>
                                </div>
                            ) : (
                                <>
                                    <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                                    <p className="text-sm text-muted-foreground mb-4">Take a photo to complete this check</p>
                                    <Input
                                        type="file"
                                        accept="image/*"
                                        capture="environment"
                                        className="cursor-pointer"
                                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                                    />
                                </>
                            )}
                        </div>

                        <Button className="w-full" disabled={!file || uploading} onClick={handleUpload}>
                            {uploading ? "Uploading..." : "Submit Recovery"}
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
};
