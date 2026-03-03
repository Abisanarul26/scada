"use client";

import React, { useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { format, isToday, isSameDay } from "date-fns";
import {
    Loader2, Clock, CheckCircle, CheckCircle2, XCircle, UploadCloud, Plus, AlertTriangle, Timer, Camera
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import { MaintenanceItem } from '@/types/maintenance';
import { MaintenanceNote } from '@/types/maintenance-note';
import { useAppStore } from '@/stores/appStore';
import { getTimeSlotInfo } from '@/app/utils/maintenanceUtils';
import { useMaintenanceTimer } from '@/hooks/useMaintenanceTimer';
import { convertImageToJpg } from '@/app/utils/imageConversion';
import { NoteDialog } from './NoteDialog';
import { MissedCheckDialog } from './MissedCheckDialog';

interface MaintenanceItemCardProps {
    item: MaintenanceItem;
    number: number;
    serverTime: Date;
    maintenanceNotes: MaintenanceNote[];
    onNoteSubmitted: (newNote: MaintenanceNote) => void;
    extensions?: Record<string, number>;
    selectedDate?: Date;
}

export const MaintenanceItemCard: React.FC<MaintenanceItemCardProps> = ({
    item,
    number,
    serverTime,
    maintenanceNotes,
    onNoteSubmitted,
    extensions,
    selectedDate = new Date(), // Default to now if not provided
}) => {
    // Determine if we are viewing "Today" (or sufficiently close to now)
    const isViewingToday = isSameDay(selectedDate, serverTime);

    // If viewing a different day, we simply generate slots for that day to check for completion/missed,
    // BUT 'Active' logic relies on 'now'. Active/Next only make sense for Today.
    // Actually, `getTimeSlotInfo` uses its 3rd arg as "Reference Time" for generating slots AND checking active.
    // If we pass `selectedDate` (e.g. yesterday) as 3rd arg, `getTimeSlotInfo` might generate slots for yesterday.
    // But we must NOT use it to say "it is active now" if it's yesterday.

    const { allSlots, activeSlot, nextSlot } = getTimeSlotInfo(
        item.timeFrames,
        item.timeWindow || 60,
        selectedDate, // Generate slots for the selected date
        extensions
    );

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const currentUser = useAppStore((state) => state.currentUser);
    const [optimisticNotes, setOptimisticNotes] = useState<MaintenanceNote[]>([]);

    // Merge props notes with optimistic notes, avoiding duplicates
    const effectiveNotes = useMemo(() => {
        const propNoteIds = new Set(maintenanceNotes.map(n => n.id));
        const uniqueOptimistic = optimisticNotes.filter(n => !propNoteIds.has(n.id));
        return [...maintenanceNotes, ...uniqueOptimistic];
    }, [maintenanceNotes, optimisticNotes]);

    const handleLocalNoteSubmit = (newNote: MaintenanceNote) => {
        setOptimisticNotes(prev => [...prev, newNote]);
        onNoteSubmitted(newNote);
    };

    const removeOptimisticNote = (noteId: string) => {
        setOptimisticNotes(prev => prev.filter(n => n.id !== noteId));
    };

    // Status Logic - Filter for SELECTED DATE, not just isToday
    const itemNotesForDate = effectiveNotes.filter(note =>
        note.isScheduledCheck &&
        note.deviceId === item.id &&
        note.itemNumber === number &&
        isSameDay(new Date(note.timestamp), selectedDate)
    );

    // Check completion against slots for that day
    const completedSlots = allSlots.filter(slot => {
        return itemNotesForDate.some(note => {
            const noteTime = new Date(note.timestamp);
            return noteTime >= slot.start && noteTime <= slot.end;
        });
    });

    const hasNoteForActiveSlot = activeSlot ? completedSlots.some(s => s.time === activeSlot.time) : false;

    // Determine Display Mode
    let displayMode: 'active' | 'next' | 'missed' | 'completed' | 'none' | 'no-data' = 'none';
    let relevantSlot = activeSlot;

    // Logic Tree
    if (completedSlots.length >= allSlots.length && allSlots.length > 0) {
        displayMode = 'completed';
    } else if (isViewingToday) {
        // Standard Today Logic
        const activeSlotCompleted = activeSlot ? completedSlots.some(s => s.time === activeSlot.time) : false;

        if (activeSlot && !activeSlotCompleted) {
            displayMode = 'active';
        } else if (activeSlot && activeSlotCompleted) {
            if (nextSlot) {
                displayMode = 'next';
                relevantSlot = nextSlot;
            } else {
                displayMode = 'completed';
            }
        } else if (nextSlot) {
            displayMode = 'next';
            relevantSlot = nextSlot;
        } else {
            // Missed logic for today
            const lastUncompletedPastSlot = [...allSlots].reverse().find(s => {
                const now = serverTime;
                // Only consider checking "Missed" if the slot ended in the past relative to NOW
                const isPast = now > s.end;
                const hasNote = itemNotesForDate.some(note => {
                    const noteTime = new Date(note.timestamp);
                    return noteTime >= s.start && noteTime <= s.end;
                });
                return isPast && !hasNote;
            });

            if (lastUncompletedPastSlot) {
                relevantSlot = lastUncompletedPastSlot;
                displayMode = 'missed';
            }
        }
    } else {
        // Viewing Past/Future Day
        // If not completed (checked above), and it's a past day...
        if (selectedDate < serverTime && !isViewingToday) {
            // For past days, if not fully completed, are they missed or just "no data"?
            // User requested "No data" message if no data found.
            if (itemNotesForDate.length === 0) {
                displayMode = 'no-data';
            } else {
                // Some done, some not? -> Partially completed? Or Missed?
                // Let's default to Missed if items were expected but not done.
                displayMode = 'missed';
            }
        } else {
            // Future date
            displayMode = 'none';
        }
    }

    // Timer Hooks (only relevant if Today)
    const countdown = useMaintenanceTimer(activeSlot?.end ?? null, isViewingToday ? serverTime : null);
    const nextCountdown = useMaintenanceTimer(nextSlot?.start ?? null, isViewingToday ? serverTime : null);

    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [optimisticCompleted, setOptimisticCompleted] = useState(false);
    const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    // Handlers
    const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const rawFile = event.target.files?.[0];
        if (rawFile) {
            setSelectedFile(rawFile);
            setPreviewUrl(URL.createObjectURL(rawFile));
            setUploadedFilename(null); // Reset previous
            setIsUploading(true);

            try {
                // Convert and Upload Immediately
                const file = await convertImageToJpg(rawFile);
                const formData = new FormData();
                formData.append('file', file);
                formData.append('date', format(selectedDate || (isViewingToday ? serverTime || new Date() : new Date()), 'yyyy-MM-dd'));

                const res = await fetch('/api/maintenance/upload', {
                    method: 'POST',
                    body: formData
                });

                if (res.ok) {
                    const data = await res.json();
                    setUploadedFilename(data.filename);
                    toast.success("Image uploaded");
                } else {
                    toast.error("Image upload failed");
                    setSelectedFile(null);
                    setPreviewUrl(null);
                }
            } catch (error) {
                console.error("Upload error", error);
                toast.error("Upload failed");
                setSelectedFile(null);
                setPreviewUrl(null);
            } finally {
                setIsUploading(false);
            }
        }
    };

    // Cleanup preview url
    React.useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const handleCompleteCheck = async () => {
        if (!uploadedFilename && !selectedFile) return;

        setIsSubmitting(true);
        const tempId = `temp-${Date.now()}`;
        const tempNote: MaintenanceNote = {
            id: tempId,
            deviceId: item.id,
            itemNumber: number,
            timestamp: new Date().toISOString(),
            author: currentUser?.name || 'User',
            text: '',
            isScheduledCheck: true,
            tags: [],
            imageFilename: uploadedFilename || 'pending'
        };

        // Optimistic Update
        setOptimisticNotes(prev => [...prev, tempNote]);

        try {
            const formData = new FormData();
            // Pass the ALREADY UPLOADED filename provided by handleFileSelect
            if (uploadedFilename) {
                formData.append('imageFilename', uploadedFilename);
            }

            formData.append('itemName', item.name);
            formData.append('itemNumber', number.toString());
            formData.append('username', currentUser?.name || 'unknown');
            formData.append('deviceId', item.id);
            formData.append('tags', '');
            formData.append('text', '');
            formData.append('isScheduledCheck', 'true');

            const response = await fetch('/api/maintenance/notes', {
                method: 'POST',
                body: formData,
            });

            if (response.ok) {
                const newNote = await response.json();
                toast.success("Check completed!");

                // Atomic update: Remove temp, Add real
                setOptimisticNotes(prev => {
                    const filtered = prev.filter(n => n.id !== tempId);
                    if (filtered.some(n => n.id === newNote.id)) return filtered;
                    return [...filtered, newNote];
                });
                onNoteSubmitted(newNote);

                setSelectedFile(null);
                setPreviewUrl(null);
                setUploadedFilename(null);
            } else {
                removeOptimisticNote(tempId);
                const errorData = await response.json().catch(() => ({ message: "Failed to save check." }));
                toast.error(errorData.message);
            }
        } catch (error) {
            console.error(error);
            removeOptimisticNote(tempId);
            toast.error("Failed to complete check.");
        } finally {
            setIsSubmitting(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    // UI Helpers (Compact & Premium)
    const getStatusColor = () => {
        switch (displayMode) {
            case 'active': return 'border-l-4 border-l-blue-500 bg-card';
            case 'completed': return 'border-l-4 border-l-green-500 bg-green-50/50 dark:bg-green-900/10';
            case 'missed': return 'border-l-4 border-l-orange-500 bg-orange-50/50 dark:bg-orange-900/10';
            case 'next': return 'border-l-4 border-l-slate-300 dark:border-l-slate-700 bg-card';
            case 'no-data': return 'border-l-4 border-l-slate-200 dark:border-l-slate-800 bg-slate-50 dark:bg-slate-900/10 opacity-75';
            default: return 'bg-card border-l-4 border-l-transparent';
        }
    };

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
        >
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleFileSelect}
            />
            <Card className={cn(
                "h-full shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden",
                getStatusColor()
            )}>
                <div className="p-3 flex flex-col gap-3">
                    {/* Header Row: Name + Status + Actions */}
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <div
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: item.color || '#64748b' }}
                            />
                            <span className="font-semibold text-sm truncate leading-tight">{item.name} <span className="text-muted-foreground font-normal opacity-70">#{number}</span></span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            {/* Compact Badge */}
                            {displayMode === 'active' && <Badge className="h-5 px-1.5 text-[10px] bg-blue-100 text-blue-800 hover:bg-blue-100 border-blue-200">Active</Badge>}
                            {displayMode === 'completed' && <Badge variant="outline" className="h-5 px-1.5 text-[10px] bg-green-100 text-green-800 border-green-200">Done</Badge>}
                            {displayMode === 'missed' && <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">Missed</Badge>}
                            {displayMode === 'next' && <Badge variant="outline" className="h-5 px-1.5 text-[10px]">Next: {nextSlot?.time}</Badge>}
                            {displayMode === 'no-data' && <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">No Data</Badge>}

                            {/* Add Note Button - Helper to pass date prop? NoteDialog supports date param */}
                            <MissedCheckDialog
                                items={[item]}
                                todaysNotes={effectiveNotes}
                                onNoteSubmitted={handleLocalNoteSubmit}
                                currentUser={currentUser}
                                trigger={
                                    <Button size="icon" variant="ghost" className="h-6 w-6 rounded-full text-muted-foreground hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30">
                                        <Clock className="h-3.5 w-3.5" />
                                    </Button>
                                }
                            />
                            <NoteDialog
                                item={item}
                                itemNumber={number}
                                isScheduledCheck={false}
                                onNoteSubmitted={handleLocalNoteSubmit}
                                date={selectedDate} // Pass the VIEWED date so manual notes are backdated correctly
                                trigger={
                                    <Button size="icon" variant="ghost" className="h-6 w-6 rounded-full -mr-1 text-muted-foreground hover:text-foreground">
                                        <Plus className="h-3.5 w-3.5" />
                                    </Button>
                                }
                            />
                        </div>
                    </div>

                    {/* Body Content */}
                    <div className="flex items-center justify-center min-h-[50px]">
                        {displayMode === 'active' ? (
                            <div className="w-full space-y-2">
                                {/* Horizontal Timer */}
                                <div className="flex items-center justify-center gap-2 text-blue-600 dark:text-blue-400">
                                    <Timer className="w-4 h-4 animate-pulse" />
                                    <span className="font-mono text-xl font-bold tracking-widest leading-none">
                                        {String(countdown.hours).padStart(2, '0')}:{String(countdown.minutes).padStart(2, '0')}:{String(countdown.seconds).padStart(2, '0')}
                                    </span>
                                </div>
                                <div className="text-[10px] text-center text-muted-foreground font-medium uppercase tracking-wider">
                                    Window closes {activeSlot?.end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>

                                {/* Compact Controls */}
                                {!selectedFile ? (
                                    <Button
                                        size="sm"
                                        className="w-full h-8 text-xs font-semibold bg-blue-600 hover:bg-blue-700"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <Camera className="w-3.5 h-3.5 mr-1.5" /> Check
                                    </Button>
                                ) : (
                                    <div className="flex flex-col gap-2 w-full">
                                        {/* Image Preview */}
                                        <div className="relative w-full aspect-video bg-black/5 dark:bg-white/5 rounded-md overflow-hidden border">
                                            {previewUrl && (
                                                <img
                                                    src={previewUrl}
                                                    alt="Preview"
                                                    className="w-full h-full object-cover"
                                                />
                                            )}
                                            <button
                                                onClick={() => {
                                                    setSelectedFile(null);
                                                    setPreviewUrl(null);
                                                    setUploadedFilename(null);
                                                }}
                                                className="absolute top-1 right-1 bg-black/50 hover:bg-red-500 text-white rounded-full p-1 transition-colors"
                                            >
                                                <XCircle className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <Button
                                            size="sm"
                                            className={cn(
                                                "w-full h-8 text-xs gap-1.5 transition-all duration-300",
                                                isUploading ? "bg-blue-600" :
                                                    uploadedFilename ? "bg-green-600 hover:bg-green-700" : "bg-muted text-muted-foreground"
                                            )}
                                            onClick={handleCompleteCheck}
                                            disabled={isSubmitting || isUploading || !uploadedFilename}
                                        >
                                            {isSubmitting ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            ) : isUploading ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            ) : uploadedFilename ? (
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                            ) : (
                                                <UploadCloud className="w-3.5 h-3.5" />
                                            )}

                                            {isSubmitting ? "Saving..." :
                                                isUploading ? "Uploading..." :
                                                    uploadedFilename ? "Complete Check" : "Waiting for Upload..."}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ) : displayMode === 'next' ? (
                            <div className="text-center text-muted-foreground">
                                <div className="flex items-center justify-center gap-2 text-sm font-mono opacity-80">
                                    <span>{String(nextCountdown.hours).padStart(2, '0')}:{String(nextCountdown.minutes).padStart(2, '0')}:{String(nextCountdown.seconds).padStart(2, '0')}</span>
                                </div>
                                <span className="text-[10px] uppercase">until {nextSlot?.time}</span>
                            </div>
                        ) : displayMode === 'completed' ? (
                            <div className="flex items-center gap-1.5 text-green-600 dark:text-green-400 font-medium text-sm">
                                <CheckCircle className="w-4 h-4" /> <span>Complete</span>
                            </div>
                        ) : displayMode === 'missed' ? (
                            <div className="flex items-center gap-1.5 text-orange-600 dark:text-orange-400 font-medium text-sm">
                                <AlertTriangle className="w-4 h-4" /> <span>Missed</span>
                            </div>
                        ) : displayMode === 'no-data' ? (
                            <div className="flex flex-col items-center justify-center text-center">
                                <span className="text-muted-foreground text-xs italic">No data available</span>
                                <span className="text-[10px] text-muted-foreground/60">for this day</span>
                            </div>
                        ) : (
                            <span className="text-muted-foreground text-xs italic">No checks scheduled</span>
                        )}
                    </div>
                </div>
            </Card>
        </motion.div>
    );
};

