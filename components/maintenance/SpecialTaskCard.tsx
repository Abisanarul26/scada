"use client";

import React, { useState, useRef } from 'react';
import { format } from 'date-fns';
import { CheckCircle2, AlertTriangle, Upload, ChevronDown, ChevronUp, Camera, XCircle, Timer, Plus, Info, Loader2, X } from "lucide-react";
import { SpecialTask } from '@/types/special-task';
import { MaintenanceNote } from '@/types/maintenance-note';
import { MaintenanceItem } from '@/types/maintenance';
import { User } from '@/types/auth';
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { Input } from '@/components/ui/input';
import { ImagePreviewDialog } from './ImagePreviewDialog';

interface SpecialTaskCardProps {
    task: SpecialTask;
    currentUser: User | null;
    onUpdateTask: (task: SpecialTask) => void;
    isExpanded: boolean;
    onToggleExpand: () => void;
    maintenanceItems?: MaintenanceItem[]; // To look up linked items
}

export const SpecialTaskCard: React.FC<SpecialTaskCardProps> = ({ task, currentUser, onUpdateTask, isExpanded, onToggleExpand, maintenanceItems = [] }) => {
    // const [isExpanded, setIsExpanded] = useState(false); // Refactored to props
    const [completionNote, setCompletionNote] = useState('');
    const [uploading, setUploading] = useState(false);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // State for multiple images: Map itemId -> filename. Optional images use random IDs or special keys.
    const [capturedImages, setCapturedImages] = useState<{ itemId?: string, filename: string, localPreview?: string }[]>(
        task.capturedImages?.map(img => ({ ...img })) || []
    );

    // State for completed steps
    const [completedSteps, setCompletedSteps] = useState<boolean[]>(
        task.completedSteps && task.completedSteps.length === task.steps.length
            ? task.completedSteps
            : new Array(task.steps.length).fill(false)
    );

    // Linked Items Lookup
    const linkedItems = (task.linkedItemIds?.map(id => maintenanceItems.find(i => i.id === id)).filter(i => i !== undefined) as MaintenanceItem[]) || [];

    // Adapt SpecialTask to MaintenanceNote for ImagePreviewDialog
    const previewNote: MaintenanceNote = {
        id: task.id,
        deviceId: 'special-task',
        itemNumber: 0,
        timestamp: task.completedAt || new Date().toISOString(),
        author: task.completedBy || 'Unknown',
        text: task.completionNote || task.description,
        imageFilename: task.completionImage,
        isScheduledCheck: false,
        tags: []
    };

    // Helper to check if a linked item has an image
    const hasImageForItem = (itemId: string) => capturedImages.some(img => img.itemId === itemId);

    const uploadImage = async (file: File): Promise<string | null> => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('date', format(new Date(), 'yyyy-MM-dd'));

        try {
            const res = await fetch('/api/maintenance/upload', {
                method: 'POST',
                body: formData
            });

            if (res.ok) {
                const data = await res.json();
                return data.filename;
            }
        } catch (error) {
            console.error("Upload failed", error);
        }
        return null;
    };

    const handleMultiImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, itemId?: string) => {
        if (!e.target.files || e.target.files.length === 0) return;
        const file = e.target.files[0];

        setUploading(true);
        try {
            const filename = await uploadImage(file);
            if (filename) {
                const newImageEntry = {
                    itemId,
                    filename,
                    localPreview: URL.createObjectURL(file)
                };

                setCapturedImages(prev => {
                    // If uploading for a specific item, replace existing if present
                    if (itemId) {
                        const existingIdx = prev.findIndex(p => p.itemId === itemId);
                        if (existingIdx >= 0) {
                            const newArr = [...prev];
                            newArr[existingIdx] = newImageEntry;
                            return newArr;
                        }
                    }
                    return [...prev, newImageEntry];
                });
            } else {
                toast.error("Upload failed");
            }
        } catch (error) {
            console.error(error);
            toast.error("Upload error");
        } finally {
            setUploading(false);
            // Reset input
            if (e.target) e.target.value = '';
        }
    };

    const removeImage = (filename: string) => {
        setCapturedImages(prev => prev.filter(img => img.filename !== filename));
    };

    const toggleStep = (index: number) => {
        const newSteps = [...completedSteps];
        newSteps[index] = !newSteps[index];
        setCompletedSteps(newSteps);
    };

    const handleCompleteTask = async () => {
        if (!currentUser) return;

        // VALIDATION: 
        // 1. If Linked Items exist, EACH must have an image.
        // 2. If NO Linked Items, require either text note OR at least one image.

        const missingLinkedImages = linkedItems.filter(item => !hasImageForItem(item.id));

        if (linkedItems.length > 0 && missingLinkedImages.length > 0) {
            toast.error("Incomplete Proof", {
                description: `Please upload photos for: ${missingLinkedImages.map(i => i.name).join(', ')}`
            });
            return;
        }

        if (linkedItems.length === 0 && !completionNote.trim() && capturedImages.length === 0 && !task.completionImage) {
            toast.error("Proof Required", { description: "Please provide a note or photo." });
            return;
        }

        const updatedTask: SpecialTask = {
            ...task,
            status: 'completed',
            completedAt: new Date().toISOString(),
            completedBy: currentUser.name,
            completionNote: completionNote,
            // Use the first image as 'main' completion image for compatibility, or just rely on capturedImages
            completionImage: capturedImages.length > 0 ? capturedImages[0].filename : undefined,
            capturedImages: capturedImages.map(({ itemId, filename }) => ({ itemId, filename })),
            completedSteps
        };

        try {
            const res = await fetch('/api/maintenance/special-tasks', {
                method: 'POST', // Use POST to update/save
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedTask)
            });

            if (res.ok) {
                toast.success("Task completed!");
                onUpdateTask(updatedTask);
            } else {
                toast.error("Failed to save task");
            }
        } catch (e) {
            toast.error("Error saving task");
        }
    };

    const isMissed = task.status === 'pending' && new Date(task.scheduledDate) < new Date(new Date().setHours(0, 0, 0, 0));

    // Determine card style based on state
    let borderColor = "border-l-blue-500";
    let bgColor = "bg-card";

    if (task.status === 'completed') {
        borderColor = "border-l-green-500";
        bgColor = "bg-green-50/50 dark:bg-green-900/10";
    } else if (task.priority === 'critical') {
        borderColor = "border-l-red-500";
        bgColor = "bg-red-50/50 dark:bg-red-900/10";
    } else if (task.priority === 'high') {
        borderColor = "border-l-amber-500";
        bgColor = "bg-amber-50/50 dark:bg-amber-900/10";
    } else if (isMissed) {
        borderColor = "border-l-orange-500";
    }

    // Calculate target time for countdown
    const targetDate = useRef<Date | null>(null);
    const [timeLeft, setTimeLeft] = useState<{ h: number, m: number, s: number } | null>(null);

    // Initialize targetDate
    if (task.time && !targetDate.current) {
        const [year, month, day] = task.scheduledDate.split('-').map(Number);
        const [hours, minutes] = task.time.split(':').map(Number);
        targetDate.current = new Date(year, month - 1, day, hours, minutes);
    } else if (!targetDate.current) {
        const [year, month, day] = task.scheduledDate.split('-').map(Number);
        targetDate.current = new Date(year, month - 1, day, 23, 59, 59);
    }

    React.useEffect(() => {
        if (task.status === 'completed' || !targetDate.current) return;

        const tick = () => {
            const now = new Date();
            const diff = targetDate.current!.getTime() - now.getTime();

            if (diff > 0) {
                setTimeLeft({
                    h: Math.floor(diff / (1000 * 60 * 60)),
                    m: Math.floor((diff / (1000 * 60)) % 60),
                    s: Math.floor((diff / 1000) % 60)
                });
            } else {
                setTimeLeft(null); // Overdue or done
            }
        };

        tick();
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, [task, targetDate]);

    const isOverdue = task.status === 'pending' && targetDate.current && new Date() > targetDate.current;

    return (
        <Card className={`overflow-hidden border-l-4 shadow-sm transition-all ${borderColor} ${bgColor}`}>
            <div className="px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors" onClick={onToggleExpand}>
                <div className="flex items-center justify-between gap-3">
                    {/* Compact Header: Status + Title */}
                    <div className="flex items-center gap-3 overflow-hidden">
                        {/* Status Icon/Badge */}
                        {task.status === 'completed' ? (
                            <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200 shrink-0 h-6">
                                Done
                            </Badge>
                        ) : isOverdue ? (
                            <Badge variant="destructive" className="shrink-0 h-6">Overdue</Badge>
                        ) : (
                            <div className="flex items-center gap-2 text-blue-600 bg-blue-50 dark:bg-blue-900/20 px-2 py-0.5 rounded-full text-xs font-medium border border-blue-100 dark:border-blue-900/50 shrink-0">
                                {timeLeft ? (
                                    <>
                                        <Timer className="h-3 w-3" />
                                        <span className="font-mono">
                                            {timeLeft.h.toString().padStart(2, '0')}:{timeLeft.m.toString().padStart(2, '0')}
                                        </span>
                                    </>
                                ) : (
                                    <span>Pending</span>
                                )}
                            </div>
                        )}

                        <h3 className="font-medium truncate">{task.title}</h3>

                        {/* Priority Dot */}
                        {task.priority === 'critical' && <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse shrink-0" title="Critical Priority" />}
                        {task.priority === 'high' && <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" title="High Priority" />}
                    </div>

                    <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                </div>

                {/* Collapsed Description Preview */}
                {!isExpanded && (
                    <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                        <span className="truncate">{task.description}</span>
                        {linkedItems.length > 0 && (
                            <div className="flex gap-1 ml-2">
                                {linkedItems.slice(0, 2).map((item: any) => (
                                    <span key={item.id} className="bg-secondary px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap">
                                        {item.name}
                                    </span>
                                ))}
                                {linkedItems.length > 2 && <span>+{linkedItems.length - 2}</span>}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                    >
                        <CardContent className="pt-0 pb-4 px-4 space-y-4">
                            <div className="space-y-4 pt-1">
                                {linkedItems.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                        {linkedItems.map((item: any) => (
                                            <Badge key={item.id} variant="secondary" className="px-2 py-1 text-xs">
                                                Link: {item.name}
                                            </Badge>
                                        ))}
                                    </div>
                                )}

                                <div className="text-sm space-y-3 bg-background/50 p-3 rounded-lg border">
                                    <p className="font-medium flex items-center gap-2">
                                        <Info className="h-4 w-4" /> Instructions & Steps
                                    </p>
                                    <p className="text-muted-foreground whitespace-pre-wrap text-sm">{task.description}</p>

                                    {task.steps.length > 0 && (
                                        <div className="space-y-2 mt-3">
                                            {task.steps.map((step, i) => (
                                                <div key={i} className="flex items-start gap-2 p-2 rounded hover:bg-muted/50 transition-colors">
                                                    <input
                                                        type="checkbox"
                                                        checked={completedSteps[i]}
                                                        onChange={() => toggleStep(i)}
                                                        className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                        disabled={task.status === 'completed'}
                                                    />
                                                    <span className={cn("text-sm", completedSteps[i] && "text-muted-foreground line-through")}>{step}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {task.status !== 'completed' && (
                                <div className="space-y-4 border-t pt-4">
                                    {/* Linked Items Uploads (Mandatory) */}
                                    {linkedItems.length > 0 && (
                                        <div className="space-y-3">
                                            <h4 className="text-sm font-semibold flex items-center gap-2">
                                                <Camera className="h-4 w-4" /> Required Photos
                                            </h4>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {linkedItems.map((item: any) => {
                                                    const img = capturedImages.find(ci => ci.itemId === item.id);
                                                    return (
                                                        <div key={item.id} className="border rounded-lg p-3 bg-card/50">
                                                            <div className="flex justify-between items-center mb-2">
                                                                <Badge variant="outline">{item.name}</Badge>
                                                                {img ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <span className="text-xs text-red-500 font-medium">*Required</span>}
                                                            </div>

                                                            {img ? (
                                                                <div className="relative group aspect-video bg-black rounded overflow-hidden">
                                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                    <img src={img.localPreview || `/api/maintenance/image/${format(new Date(), 'yyyy-MM-dd')}/${img.filename}`} alt="Proof" className="w-full h-full object-cover" />
                                                                    <button
                                                                        onClick={() => removeImage(img.filename)}
                                                                        className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                                    >
                                                                        <X className="h-3 w-3" />
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <Button variant="outline" className="w-full h-20 border-dashed" onClick={() => document.getElementById(`upload-${task.id}-${item.id}`)?.click()}>
                                                                    <Upload className="h-5 w-5 mb-1" />
                                                                    <span className="text-xs">Upload Photo</span>
                                                                </Button>
                                                            )}
                                                            <input
                                                                id={`upload-${task.id}-${item.id}`}
                                                                type="file"
                                                                accept="image/*"
                                                                className="hidden"
                                                                onChange={(e) => handleMultiImageUpload(e, item.id)}
                                                            />
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {/* Optional/Extra Uploads */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <h4 className="text-sm font-medium">Additional Photos (Optional)</h4>
                                            <Button variant="ghost" size="sm" className="h-6 text-blue-600" onClick={() => document.getElementById(`upload-extra-${task.id}`)?.click()}>
                                                <Plus className="h-3 w-3 mr-1" /> Add Photo
                                            </Button>
                                            <input
                                                id={`upload-extra-${task.id}`}
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => handleMultiImageUpload(e)}
                                            />
                                        </div>

                                        {/* Display Extra Images (those without itemId) */}
                                        <div className="flex flex-wrap gap-2">
                                            {capturedImages.filter(img => !img.itemId).map((img, idx) => (
                                                <div key={idx} className="relative h-20 w-20 rounded border overflow-hidden group">
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img src={img.localPreview || `/api/maintenance/image/${format(new Date(), 'yyyy-MM-dd')}/${img.filename}`} alt="Extra" className="w-full h-full object-cover" />
                                                    <button
                                                        onClick={() => removeImage(img.filename)}
                                                        className="absolute top-0 right-0 bg-red-500/80 text-white p-0.5 rounded-bl opacity-0 group-hover:opacity-100"
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex gap-2">
                                        <Textarea
                                            placeholder="Add completion notes..."
                                            value={completionNote}
                                            onChange={(e) => setCompletionNote(e.target.value)}
                                            className="resize-none min-h-[40px] h-10 py-2"
                                        />
                                        <Button
                                            onClick={handleCompleteTask}
                                            disabled={uploading}
                                            className="h-10 bg-green-600 hover:bg-green-700 shrink-0"
                                        >
                                            {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                                            Complete
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {/* Completed View - Read Only */}
                            {task.status === 'completed' && (
                                <div className="space-y-3 pt-2 border-t text-sm">
                                    <div className="flex items-center gap-2 text-green-700 bg-green-50 p-2 rounded">
                                        <CheckCircle2 className="h-4 w-4" />
                                        <span>Completed by {task.completedBy} at {task.completedAt ? format(new Date(task.completedAt), 'HH:mm') : ''}</span>
                                    </div>

                                    {task.completionNote && <p className="text-muted-foreground p-2 bg-muted rounded italic">"{task.completionNote}"</p>}

                                    {/* Show Images */}
                                    {capturedImages.length > 0 && (
                                        <div className="flex flex-wrap gap-2 mt-2">
                                            {capturedImages.map((img, idx) => (
                                                <div key={idx} className="relative h-24 w-24 rounded border overflow-hidden cursor-pointer hover:opacity-90" onClick={() => setIsPreviewOpen(true)}>
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img src={`/api/maintenance/image/${task.completedAt ? format(new Date(task.completedAt), 'yyyy-MM-dd') : ''}/${img.filename}`} alt="Proof" className="w-full h-full object-cover" />
                                                    {img.itemId && (
                                                        <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-1 truncate">
                                                            {maintenanceItems.find(i => i.id === img.itemId)?.name}
                                                        </span>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </motion.div>
                )}
            </AnimatePresence>

            <ImagePreviewDialog
                isOpen={isPreviewOpen}
                onClose={() => setIsPreviewOpen(false)}
                note={previewNote}
                items={[]}
                getImageUrl={() => `/api/maintenance/image/${task.completedAt ? format(new Date(task.completedAt), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd')}/${task.completionImage}`}
            />
        </Card>
    );
};
