import React, { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { format, isFuture, isToday } from 'date-fns';
import { MaintenanceNote } from '@/types/maintenance-note';
import { SpecialTask } from '@/types/special-task';
import { MaintenanceItem } from '@/types/maintenance';
import {
    CheckCircle2,
    Clock,
    AlertCircle,
    FileText,
    ImageIcon,
    X,
    Activity,
    Search,
    ListTodo
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NoteDialog } from './NoteDialog';

interface MaintenanceDayPopupProps {
    isOpen: boolean;
    onClose: () => void;
    date: Date;
    notes: MaintenanceNote[];
    specialTasks: SpecialTask[];
    totalChecksRequired: number;
    items: MaintenanceItem[];
    dayImages: string[];
    onNoteSubmitted: (note: MaintenanceNote) => void;
    onImageClick: (note: MaintenanceNote) => void;
}

export const MaintenanceDayPopup: React.FC<MaintenanceDayPopupProps> = ({
    isOpen,
    onClose,
    date,
    notes,
    specialTasks,
    totalChecksRequired,
    items,
    dayImages,
    onNoteSubmitted,
    onImageClick
}) => {
    const [mobileTab, setMobileTab] = useState<'activity' | 'evidence'>('activity');

    // derived state
    const completedChecks = notes.filter(n => n.isScheduledCheck).length;
    const progress = totalChecksRequired > 0 ? Math.round((completedChecks / totalChecksRequired) * 100) : 0;

    // Status Logic
    let status: 'completed' | 'in-progress' | 'scheduled' | 'missed' | 'incomplete' = 'scheduled';
    if (isFuture(date) && !isToday(date)) {
        status = 'scheduled';
    } else if (isToday(date)) {
        status = completedChecks >= totalChecksRequired ? 'completed' : 'in-progress';
    } else {
        // Past
        if (completedChecks >= totalChecksRequired) status = 'completed';
        else if (completedChecks > 0) status = 'incomplete';
        else status = 'missed';
    }

    const getStatusColor = (s: typeof status) => {
        switch (s) {
            case 'completed': return "text-green-500 bg-green-500/10 border-green-500/20";
            case 'in-progress': return "text-blue-500 bg-blue-500/10 border-blue-500/20";
            case 'scheduled': return "text-slate-500 bg-slate-500/10 border-slate-500/20";
            case 'missed': return "text-red-500 bg-red-500/10 border-red-500/20";
            case 'incomplete': return "text-amber-500 bg-amber-500/10 border-amber-500/20";
        }
    };

    const getStatusLabel = (s: typeof status) => {
        switch (s) {
            case 'completed': return "Completed";
            case 'in-progress': return "In Progress";
            case 'scheduled': return "Scheduled";
            case 'missed': return "Missed";
            case 'incomplete': return "Incomplete";
        }
    };

    const sortedNotes = useMemo(() => {
        return [...notes].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    }, [notes]);

    // Ensure unique images for gallery (case-insensitive)
    const uniqueDayImages = useMemo(() => {
        const unique: string[] = [];
        const seen = new Set<string>();
        dayImages.forEach(img => {
            if (!img) return;
            const lower = img.trim().toLowerCase();
            if (!seen.has(lower)) {
                seen.add(lower);
                unique.push(img.trim());
            }
        });
        return unique;
    }, [dayImages]);

    const getImageUrl = (filename: string) => {
        return `/api/maintenance/image/${format(date, 'yyyy-MM-dd')}/${encodeURIComponent(filename)}`;
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-5xl h-[90vh] md:h-[85vh] p-0 gap-0 overflow-hidden flex flex-col bg-zinc-50 dark:bg-zinc-950 sm:rounded-2xl border-0 md:border">

                {/* Header Section */}
                <div className="p-4 md:p-6 border-b bg-background flex flex-col gap-4 shadow-sm z-10 shrink-0">
                    <div className="flex justify-between items-start">
                        <div className="flex items-center gap-3 md:gap-4">
                            <div className={cn(
                                "w-12 h-12 md:w-16 md:h-16 rounded-2xl flex flex-col items-center justify-center border shadow-inner shrink-0",
                                isToday(date) ? "bg-blue-600 text-white border-blue-700" : "bg-card text-muted-foreground"
                            )}>
                                <span className="text-[10px] md:text-xs font-medium uppercase tracking-wider opacity-80">{format(date, 'MMM')}</span>
                                <span className="text-xl md:text-2xl font-bold">{format(date, 'dd')}</span>
                            </div>
                            <div className="overflow-hidden">
                                <DialogTitle className="text-lg md:text-2xl font-bold tracking-tight flex items-center gap-2 md:gap-3 flex-wrap">
                                    <span className="truncate">{format(date, 'EEEE, yyyy')}</span>
                                    <Badge variant="outline" className={cn("text-[10px] md:text-xs font-semibold capitalize shrink-0", getStatusColor(status))}>
                                        {getStatusLabel(status)}
                                    </Badge>
                                </DialogTitle>
                                <DialogDescription className="mt-1 flex items-center gap-2 text-xs md:text-sm">
                                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                                        <span className="font-medium text-foreground">{completedChecks}</span>
                                        <span className="text-muted-foreground">/ {totalChecksRequired}</span>
                                    </span>
                                    <span className="text-muted-foreground/30">•</span>
                                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                                        <FileText className="w-3.5 h-3.5 text-blue-500" />
                                        <span className="font-medium text-foreground">{notes.length - completedChecks}</span>
                                        <span className="text-muted-foreground">Notes</span>
                                    </span>
                                </DialogDescription>
                            </div>
                        </div>
                        <div className="flex items-center gap-1 md:gap-2">
                            <NoteDialog
                                isScheduledCheck={false}
                                onNoteSubmitted={onNoteSubmitted}
                                date={date}
                                trigger={
                                    <Button size="sm" className="h-8 md:h-9 text-xs md:text-sm" disabled={status === 'scheduled'}>
                                        <FileText className="w-3.5 h-3.5 md:mr-2" /> <span className="hidden md:inline">Add Note</span>
                                    </Button>
                                }
                            />
                            <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full h-8 w-8 md:h-9 md:w-9">
                                <X className="w-4 h-4 md:w-5 md:h-5" />
                            </Button>
                        </div>
                    </div>

                    {/* Progress Bar */}
                    {totalChecksRequired > 0 && (
                        <div className="flex items-center gap-3">
                            <Progress value={progress} className="h-1.5 md:h-2 flex-1" indicatorClassName={cn(
                                status === 'completed' ? 'bg-green-500' :
                                    status === 'missed' ? 'bg-red-500' :
                                        'bg-blue-500'
                            )} />
                            <span className="text-[10px] md:text-xs font-semibold text-muted-foreground w-8 text-right">{progress}%</span>
                        </div>
                    )}
                </div>

                {/* Mobile Tabs */}
                <div className="md:hidden flex border-b bg-background sticky top-0 z-10">
                    <button
                        onClick={() => setMobileTab('activity')}
                        className={cn(
                            "flex-1 p-3 text-sm font-medium transition-colors relative",
                            mobileTab === 'activity' ? "text-primary" : "text-muted-foreground hover:bg-muted/50"
                        )}
                    >
                        Activity
                        {mobileTab === 'activity' && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
                    </button>
                    <button
                        onClick={() => setMobileTab('evidence')}
                        className={cn(
                            "flex-1 p-3 text-sm font-medium transition-colors relative",
                            mobileTab === 'evidence' ? "text-primary" : "text-muted-foreground hover:bg-muted/50"
                        )}
                    >
                        Evidence <span className="text-xs opacity-70 ml-1">({uniqueDayImages.length})</span>
                        {mobileTab === 'evidence' && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
                    </button>
                </div>

                {/* Main Content Areas */}
                <div className="flex-1 overflow-hidden flex flex-col md:flex-row bg-muted/5 relative">

                    {/* Left Panel: Activity Feed */}
                    <div className={cn(
                        "flex-1 overflow-hidden flex-col md:border-r bg-background/50",
                        mobileTab === 'activity' ? "flex" : "hidden md:flex"
                    )}>
                        <div className="hidden md:flex p-3 bg-muted/30 border-b items-center justify-between">
                            <h3 className="text-sm font-semibold flex items-center gap-2">
                                <Activity className="w-4 h-4" /> Activity Log
                            </h3>
                        </div>
                        <ScrollArea className="flex-1 p-4">
                            <div className="max-w-3xl mx-auto space-y-6">
                                {/* Special Tasks Section */}
                                {specialTasks.length > 0 && (
                                    <div className="mb-6">
                                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                                            <ListTodo className="w-3.5 h-3.5" /> Special Tasks
                                        </h4>
                                        <div className="space-y-2">
                                            {specialTasks.map(task => (
                                                <div key={task.id} className="p-3 rounded-lg border bg-amber-50/50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800/30">
                                                    <div className="flex justify-between items-start gap-2">
                                                        <span className="font-medium text-sm leading-tight">{task.title}</span>
                                                        <Badge variant={task.status === 'completed' ? 'default' : 'outline'} className="text-[10px] h-5 shrink-0">
                                                            {task.status}
                                                        </Badge>
                                                    </div>
                                                    {task.description && (
                                                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{task.description}</p>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Timeline Section */}
                                <div>
                                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                                        <Clock className="w-3.5 h-3.5" /> Timeline
                                    </h4>
                                    {sortedNotes.length === 0 ? (
                                        <div className="py-12 flex flex-col items-center justify-center text-muted-foreground text-center">
                                            <Clock className="w-8 h-8 mb-2 opacity-20" />
                                            <p className="text-sm">No activity recorded for this day.</p>
                                            {status === 'scheduled' && <p className="text-xs opacity-50">Future date</p>}
                                        </div>
                                    ) : (
                                        <div className="relative border-l ml-3 space-y-6 pb-6">
                                            {sortedNotes.map((note, idx) => {
                                                // Resolve Reference Name (Fix for "Unknown Item")
                                                const relatedItem = items.find(i => i.id === note.deviceId);
                                                const relatedTask = specialTasks.find(t => t.id === note.deviceId);
                                                const itemName = relatedItem?.name || relatedTask?.title || (note.deviceId === 'adhoc' ? 'General Note' : 'Unknown Item');

                                                return (
                                                    <div key={note.id} className="relative pl-6 group">
                                                        <span className={cn(
                                                            "absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-background z-10",
                                                            note.isScheduledCheck ? "bg-green-500" : "bg-blue-500"
                                                        )} />
                                                        <div className="bg-card p-3 md:p-4 rounded-xl border shadow-sm transition-all hover:shadow-md cursor-pointer group-hover:border-primary/20" onClick={() => onImageClick(note)}>
                                                            <div className="flex justify-between items-start mb-1.5">
                                                                <span className="font-semibold text-sm text-foreground/90 leading-tight pr-2">
                                                                    {itemName}
                                                                </span>
                                                                <span className="text-[10px] text-muted-foreground font-mono whitespace-nowrap bg-muted/50 px-1.5 py-0.5 rounded">
                                                                    {format(new Date(note.timestamp), 'h:mm a')}
                                                                </span>
                                                            </div>

                                                            {note.text && <p className="text-sm text-muted-foreground/90 leading-relaxed mb-2 break-words">{note.text}</p>}

                                                            <div className="flex flex-wrap items-center gap-2 mt-2">
                                                                <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-normal text-muted-foreground bg-muted hover:bg-muted/80">
                                                                    {note.isScheduledCheck ? "Scheduled Check" : "Manual Note"}
                                                                </Badge>
                                                                {note.imageFilename && (
                                                                    <Badge variant="outline" className="text-[10px] h-5 px-1.5 gap-1 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-900 bg-purple-50 dark:bg-purple-900/10">
                                                                        <ImageIcon className="w-2.5 h-2.5" /> Image
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </ScrollArea>
                    </div>

                    {/* Right Panel: Gallery */}
                    <div className={cn(
                        "w-full md:w-80 lg:w-96 flex-col bg-background md:border-l",
                        mobileTab === 'evidence' ? "flex" : "hidden md:flex"
                    )}>
                        <div className="hidden md:flex p-3 border-b items-center justify-between bg-muted/10">
                            <h3 className="text-sm font-semibold flex items-center gap-2">
                                <ImageIcon className="w-4 h-4" /> Evidence Gallery
                            </h3>
                            <Badge variant="secondary" className="text-xs font-normal">{uniqueDayImages.length}</Badge>
                        </div>
                        <ScrollArea className="flex-1 p-4 bg-muted/5">
                            {uniqueDayImages.length === 0 ? (
                                <div className="h-40 md:h-full flex flex-col items-center justify-center text-muted-foreground opacity-50">
                                    <ImageIcon className="w-10 h-10 mb-3 stroke-1" />
                                    <p className="text-sm">No images</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-3 md:grid-cols-2 gap-2">
                                    {uniqueDayImages.map((img, idx) => {
                                        const note = notes.find(n => n.imageFilename === img);
                                        return (
                                            <div
                                                key={img}
                                                className="aspect-square relative group rounded-lg overflow-hidden bg-muted cursor-zoom-in border shadow-sm"
                                                onClick={() => note && onImageClick(note)}
                                            >
                                                <img
                                                    src={getImageUrl(img)}
                                                    alt="Evidence"
                                                    loading="lazy"
                                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                />
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                    <Search className="w-5 h-5 text-white drop-shadow-md" />
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </ScrollArea>
                    </div>

                </div>
            </DialogContent>
        </Dialog>
    );
};
