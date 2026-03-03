"use client";

import React from 'react';
import { format } from 'date-fns';
import { X, User, Clock, Tag, Maximize2, Minimize2, Download } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { MaintenanceNote } from "@/types/maintenance-note";
import { MaintenanceItem } from "@/types/maintenance";
import { useState, useEffect } from 'react';

interface ImagePreviewDialogProps {
    isOpen: boolean;
    onClose: () => void;
    note: MaintenanceNote | null;
    items: MaintenanceItem[];
    getImageUrl: (note: MaintenanceNote) => string | null;
}

export const ImagePreviewDialog: React.FC<ImagePreviewDialogProps> = ({
    isOpen,
    onClose,
    note,
    items,
    getImageUrl
}) => {
    const [isFullscreen, setIsFullscreen] = useState(false);

    // Handle ESC key for fullscreen
    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (isFullscreen) {
                    setIsFullscreen(false);
                } else {
                    onClose();
                }
            }
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isFullscreen, onClose]);

    if (!note) return null;
    const imageUrl = getImageUrl(note);
    if (!imageUrl) return null;

    const itemName = items.find(i => i.id === note.deviceId)?.name || "Unknown Item";

    const handleDownload = async () => {
        if (!imageUrl) return;
        try {
            const response = await fetch(imageUrl);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = note.imageFilename || `maintenance-proof-${note.id}.jpg`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error('Download failed', error);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className={`p-0 overflow-hidden bg-background dark:bg-zinc-950 border-border dark:border-zinc-800 flex flex-col md:flex-row transition-all duration-300 ${isFullscreen ? 'w-screen h-screen max-w-none rounded-none border-0' : 'max-w-6xl w-[95vw] h-[85vh] rounded-xl'}`}>

                {/* Image Container */}
                <div className={`relative flex-1 bg-black/5 dark:bg-black w-full ${isFullscreen ? 'h-full' : 'h-[50vh] md:h-full'} group flex items-center justify-center overflow-hidden`}>
                    <div className="absolute inset-0 flex items-center justify-center p-4">
                        <div className="relative w-full h-full">
                            <Image
                                src={imageUrl}
                                alt="Maintenance Proof"
                                fill
                                className="object-contain"
                                priority
                            />
                        </div>
                    </div>

                    {/* Overlay Controls */}
                    <div className="absolute top-4 right-4 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-50">
                        <Button
                            size="icon"
                            variant="secondary"
                            className="rounded-full bg-background/80 backdrop-blur-md shadow-lg hover:bg-background"
                            onClick={handleDownload}
                            title="Download Image"
                        >
                            <Download className="w-4 h-4" />
                        </Button>
                        <Button
                            size="icon"
                            variant="secondary"
                            className="rounded-full bg-background/80 backdrop-blur-md shadow-lg hover:bg-background"
                            onClick={() => setIsFullscreen(!isFullscreen)}
                            title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                        >
                            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                        </Button>
                        <Button
                            size="icon"
                            variant="destructive"
                            className="rounded-full shadow-lg md:hidden"
                            onClick={onClose}
                        >
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                </div>

                {/* Metadata Sidebar - Hidden in fullscreen mode unless toggled? No, let's keep it simple. Fullscreen = Image Only usually. 
                   But user might want split view. Let's hide sidebar in true fullscreen mode for immersion, or just toggle it.
                   For now, sticking to split view unless fullscreen is engaged, then maybe overlay?
                   Actually, let's keep the split view even in "maximized" mode, but responsive.
                */}
                {!isFullscreen && (
                    <div className="w-full md:w-[320px] lg:w-[380px] bg-background/50 dark:bg-zinc-900/50 backdrop-blur-xl border-t md:border-t-0 md:border-l border-border dark:border-zinc-800 p-6 flex flex-col gap-6 overflow-y-auto shrink-0 transition-colors">
                        <div>
                            <div className="flex items-start justify-between">
                                <h3 className="text-2xl font-bold tracking-tight mb-2 text-foreground">{itemName}</h3>
                                <Button size="icon" variant="ghost" className="hidden md:flex -mt-2 -mr-2" onClick={onClose}>
                                    <X className="w-5 h-5" />
                                </Button>
                            </div>
                            <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
                                Item #{note.itemNumber}
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="flex items-start gap-4 p-3 rounded-lg bg-card border shadow-sm">
                                <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
                                    <User className="w-5 h-5 text-blue-500" />
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground">Uploaded by</p>
                                    <p className="text-base font-semibold text-foreground">{note.author}</p>
                                </div>
                            </div>

                            <div className="flex items-start gap-4 p-3 rounded-lg bg-card border shadow-sm">
                                <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center shrink-0">
                                    <Clock className="w-5 h-5 text-purple-500" />
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground">Timestamp</p>
                                    <p className="text-base font-semibold text-foreground">{format(new Date(note.timestamp), "PPP")}</p>
                                    <p className="text-sm text-muted-foreground">{format(new Date(note.timestamp), "pp")}</p>
                                </div>
                            </div>

                            {note.text && (
                                <div className="flex items-start gap-4 p-3 rounded-lg bg-card border shadow-sm">
                                    <div className="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center shrink-0">
                                        <Tag className="w-5 h-5 text-orange-500" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-muted-foreground">Operator Note</p>
                                        <p className="text-base font-medium text-foreground italic mt-1">"{note.text}"</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="mt-auto pt-6 border-t border-border">
                            <Button variant="outline" className="w-full" onClick={onClose}>
                                Close Preview
                            </Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
};
