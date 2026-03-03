
import React, { useState, useRef, useEffect } from 'react';
import {
    Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Label } from "@/components/ui/label";
import { toast } from 'sonner';
import { Download, Upload, FileText, Check, AlertCircle, Copy, Code, Save, Trash2, FolderOpen } from 'lucide-react';
import { SLDLayout } from '@/types/sld';
import { parseAndFindLayouts } from '@/utils/sld-import-utils';
import { cn } from "@/lib/utils";

interface SLDUnifiedImportExportDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    currentLayoutId: string | null;
    onImport: (layout: SLDLayout) => void;
    onExportCurrent: () => string; // Returns JSON string of current layout
    availableLayouts: { id: string; name: string }[];
    onLoadLayout: (layoutId: string) => void;
    onDeleteLayout?: (layoutId: string) => void; // Optional if we want verify delete here
}

export function SLDUnifiedImportExportDialog({
    isOpen,
    onOpenChange,
    currentLayoutId,
    onImport,
    onExportCurrent,
    availableLayouts,
    onLoadLayout,
    onDeleteLayout
}: SLDUnifiedImportExportDialogProps) {
    const [activeTab, setActiveTab] = useState("load");
    const [importText, setImportText] = useState("");
    const [foundLayouts, setFoundLayouts] = useState<SLDLayout[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [exportJson, setExportJson] = useState("");
    const [exportAllMode, setExportAllMode] = useState(false);

    useEffect(() => {
        if (isOpen) {
            // Reset states on open
            setImportText("");
            setFoundLayouts([]);
            setExportJson("");
            setExportAllMode(false);

            // If opening export tab, generate current export immediately?
            // Maybe wait for tab switch.
        }
    }, [isOpen]);

    // --- Import Logic ---
    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            if (text) {
                setImportText(text);
                analyzeImportText(text);
            }
        };
        reader.readAsText(file);
        // Reset inputs
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const analyzeImportText = (text: string) => {
        const layouts = parseAndFindLayouts(text);
        setFoundLayouts(layouts);
        if (layouts.length === 0) {
            toast.warning("No valid SLD layouts found in this content.");
        } else {
            toast.success(`Found ${layouts.length} valid layout(s).`);
        }
    };

    const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const text = e.target.value;
        setImportText(text);
        // Debounce analysis? Or just button trigger? 
        // Let's analyze immediately if it's short, but maybe valid JSON is pasted.
        if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
            analyzeImportText(text);
        } else {
            setFoundLayouts([]);
        }
    };

    const confirmImport = (layout: SLDLayout) => {
        onImport(layout);
        // onOpenChange(false); // Can keep open or close? Typically close on success.
        // Let parent handle verification/overwrite dialogs if needed, or we just do it.
        // We assume parent `onImport` handles the "Save/Apply" logic.
    };

    // --- Export Logic ---
    const handleGenerateExport = (mode: 'current' | 'all') => {
        if (mode === 'current') {
            const json = onExportCurrent();
            setExportJson(json);
            setExportAllMode(false);
        } else {
            // For "All", we might need to fetch from localStorage right here since widget might not have all in memory?
            // The widget *does* have access but maybe passing a callback `onExportAll` is better.
            // For now, let's just do CURRENT as per prop, but if we want ALL, we need to read LS here.
            const sldStoragePrefix = 'sldLayout_';
            const allLayouts: Record<string, SLDLayout> = {};
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith(sldStoragePrefix)) {
                    try {
                        const raw = localStorage.getItem(key);
                        if (raw) allLayouts[key.replace(sldStoragePrefix, '')] = JSON.parse(raw);
                    } catch { }
                }
            }
            setExportJson(JSON.stringify(allLayouts, null, 2));
            setExportAllMode(true);
        }
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(exportJson);
        toast.success("Copied to clipboard");
    };

    const downloadExport = () => {
        if (!exportJson) return;
        const blob = new Blob([exportJson], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = exportAllMode ? `ALL_SLD_Layouts_${new Date().toISOString()}.json` : `SLD_Layout_${currentLayoutId || 'export'}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle>File Management</DialogTitle>
                    <DialogDescription>Manage your Single Line Diagram layouts.</DialogDescription>
                </DialogHeader>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
                    <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="load"><FolderOpen className="w-4 h-4 mr-2" /> Load / Manage</TabsTrigger>
                        <TabsTrigger value="import"><Upload className="w-4 h-4 mr-2" /> Import</TabsTrigger>
                        <TabsTrigger value="export"><Download className="w-4 h-4 mr-2" /> Export</TabsTrigger>
                    </TabsList>

                    {/* LOAD TAB */}
                    <TabsContent value="load" className="flex-1 min-h-0 flex flex-col gap-4 py-4">
                        <div className="text-sm text-muted-foreground">Select a saved layout to load.</div>
                        <ScrollArea className="flex-1 border rounded-md p-2">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {availableLayouts.map(layout => (
                                    <div key={layout.id} className={cn("flex items-center justify-between p-3 border rounded-md hover:bg-muted/50 transition-colors", currentLayoutId === layout.id && "border-primary bg-primary/5")}>
                                        <div className="flex flex-col gap-1 overflow-hidden">
                                            <span className="font-medium truncate" title={layout.name}>{layout.name}</span>
                                            <span className="text-xs text-muted-foreground truncate font-mono">{layout.id}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Button size="sm" variant={currentLayoutId === layout.id ? "default" : "outline"} onClick={() => { onLoadLayout(layout.id); onOpenChange(false); }} disabled={currentLayoutId === layout.id}>
                                                {currentLayoutId === layout.id ? "Active" : "Load"}
                                            </Button>
                                            {/* Optional Delete Button */}
                                            {onDeleteLayout && currentLayoutId !== layout.id && (
                                                <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => onDeleteLayout(layout.id)}>
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                                {availableLayouts.length === 0 && (
                                    <div className="col-span-2 text-center py-8 text-muted-foreground">No saved layouts found.</div>
                                )}
                            </div>
                        </ScrollArea>
                    </TabsContent>

                    {/* IMPORT TAB */}
                    <TabsContent value="import" className="flex-1 min-h-0 flex flex-col gap-4 py-4">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                                <FileText className="w-4 h-4 mr-2" /> Select File...
                            </Button>
                            <input type="file" ref={fileInputRef} className="hidden" accept=".json,.txt" onChange={handleFileSelect} />
                            <span className="text-xs text-muted-foreground">Or paste content below. Supports full system backups or individual layout exports.</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 min-h-0">
                            <div className="flex flex-col gap-2 min-h-0">
                                <Label htmlFor="import-ta">Paste JSON</Label>
                                <Textarea
                                    id="import-ta"
                                    placeholder="Paste JSON content here..."
                                    className="flex-1 font-mono text-xs resize-none"
                                    value={importText}
                                    onChange={handleTextChange}
                                />
                            </div>
                            <div className="flex flex-col gap-2 min-h-0">
                                <Label>Found Layouts ({foundLayouts.length})</Label>
                                <ScrollArea className="flex-1 border rounded-md">
                                    {foundLayouts.length > 0 ? (
                                        <div className="flex flex-col divide-y">
                                            {foundLayouts.map((l, idx) => (
                                                <div key={idx} className="p-3 flex flex-col gap-2 hover:bg-muted/50">
                                                    <div className="flex items-center justify-between">
                                                        <span className="font-semibold text-sm">{l.meta?.name || l.layoutId}</span>
                                                        <span className="text-xs bg-muted px-1 rounded">{l.nodes.length} nodes</span>
                                                    </div>
                                                    <div className="flex items-center justify-between mt-1">
                                                        <span className="text-xs text-muted-foreground font-mono">{l.layoutId}</span>
                                                        <Button size="sm" variant="secondary" onClick={() => confirmImport(l)}>
                                                            Import <Upload className="w-3 h-3 ml-1" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-sm p-4 text-center">
                                            {importText ? <p><AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />No valid SLD layouts detected in input.</p> : <p>Waiting for input...</p>}
                                        </div>
                                    )}
                                </ScrollArea>
                            </div>
                        </div>
                    </TabsContent>

                    {/* EXPORT TAB */}
                    <TabsContent value="export" className="flex-1 min-h-0 flex flex-col gap-4 py-4">
                        <div className="flex items-center gap-2">
                            <Button variant={!exportAllMode ? "default" : "outline"} onClick={() => handleGenerateExport('current')}>Current Layout</Button>
                            <Button variant={exportAllMode ? "default" : "outline"} onClick={() => handleGenerateExport('all')}>All Layouts (Backup)</Button>
                        </div>

                        {exportJson && (
                            <div className="flex-1 flex flex-col gap-2 min-h-0 animate-in fade-in slide-in-from-bottom-2">
                                <div className="flex items-center justify-between">
                                    <Label>Preview JSON</Label>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-muted-foreground mr-2">{(exportJson.length / 1024).toFixed(1)} KB</span>
                                        <Button size="sm" variant="ghost" onClick={copyToClipboard}><Copy className="w-4 h-4 mr-1" /> Copy</Button>
                                        <Button size="sm" onClick={downloadExport}><Download className="w-4 h-4 mr-1" /> Download .json</Button>
                                    </div>
                                </div>
                                <Textarea readOnly value={exportJson} className="flex-1 font-mono text-xs resize-none bg-muted/20" />
                            </div>
                        )}

                        {!exportJson && (
                            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                                <p>Select an option above to generate export.</p>
                            </div>
                        )}
                    </TabsContent>

                </Tabs>

                <DialogFooter className="mt-2">
                    <DialogClose asChild>
                        <Button variant="ghost">Close</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
