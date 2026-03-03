import React from 'react';
import {
    Save, FolderOpen, Plus, Upload, Download, Trash2,
    ListChecks, ChevronDown, Check, LayoutGrid, FileInput, MoreVertical,
    Settings, Undo, Redo
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem,
    DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";

interface SLDLayoutOption {
    id: string;
    name: string;
}

interface SLDToolbarProps {
    layoutId: string | null;
    availableLayouts: SLDLayoutOption[];
    isEditMode: boolean;
    isDirty: boolean;
    isLoading?: boolean;

    // Actions
    onLayoutChange: (layoutId: string) => void;
    onCreateNewLayout: () => void;
    onSave: () => void;
    onClearCanvas: () => void;

    // Import/Export
    onImportSingle: () => void;
    onImportAll: () => void;
    onExportSingle: () => void;
    onExportAll: () => void;

    // Tools
    onBulkAnimation: () => void;
    selectedElementCount: number;
}

export function SLDToolbar({
    layoutId,
    availableLayouts,
    isEditMode,
    isDirty,
    isLoading,
    onLayoutChange,
    onCreateNewLayout,
    onSave,
    onClearCanvas,
    onImportSingle,
    onImportAll,
    onExportSingle,
    onExportAll,
    onBulkAnimation,
    selectedElementCount
}: SLDToolbarProps) {
    const [openCombobox, setOpenCombobox] = React.useState(false);
    const currentLayoutName = availableLayouts.find(l => l.id === layoutId)?.name || "Select Layout";

    if (!isEditMode) return null;

    return (
        <div className="flex items-center gap-2 p-1.5 bg-background/80 backdrop-blur-md border rounded-full shadow-lg pointer-events-auto">

            {/* --- Layout Selector Group --- */}
            <div className="flex items-center gap-1 pr-2 border-r border-border/50">
                <Popover open={openCombobox} onOpenChange={setOpenCombobox}>
                    <PopoverTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 max-w-[200px] justify-between font-normal rounded-full px-3">
                            <span className="truncate mr-2 text-xs font-semibold">
                                {isLoading ? "Loading..." : currentLayoutName}
                            </span>
                            <ChevronDown className="h-3 w-3 opacity-50" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[280px] p-0" align="start">
                        <Command>
                            <CommandInput placeholder="Search layouts..." className="h-9" />
                            <CommandList>
                                <CommandEmpty>No layout found.</CommandEmpty>
                                <CommandGroup heading="Available Layouts">
                                    {availableLayouts.map((layout) => (
                                        <CommandItem
                                            key={layout.id}
                                            value={layout.name}
                                            onSelect={() => {
                                                onLayoutChange(layout.id);
                                                setOpenCombobox(false);
                                            }}
                                            className="text-xs"
                                        >
                                            <LayoutGrid className="mr-2 h-3 w-3 text-muted-foreground" />
                                            {layout.name}
                                            {layoutId === layout.id && <Check className="ml-auto h-3 w-3 opacity-100" />}
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                                <DropdownMenuSeparator />
                                <CommandGroup>
                                    <CommandItem onSelect={() => { onCreateNewLayout(); setOpenCombobox(false); }} className="text-xs font-medium text-primary cursor-pointer">
                                        <Plus className="mr-2 h-3 w-3" /> Create New Layout
                                    </CommandItem>
                                </CommandGroup>
                            </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>
            </div>

            {/* --- Primary Actions Group --- */}
            <div className="flex items-center gap-1 px-1">
                <TooltipProvider delayDuration={300}>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant={isDirty ? "default" : "ghost"}
                                size="icon"
                                className={cn("h-8 w-8 rounded-full", isDirty && "bg-amber-500 hover:bg-amber-600 text-white animate-pulse-slow")}
                                onClick={onSave}
                                disabled={!layoutId} // Disable if no layout selected
                            >
                                <Save className="h-4 w-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent><p>Save Changes {isDirty && '(Unsaved)'}</p></TooltipContent>
                    </Tooltip>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
                                onClick={onBulkAnimation}
                                disabled={!layoutId || selectedElementCount === 0}
                            >
                                <ListChecks className="h-4 w-4" />
                                {selectedElementCount > 0 && (
                                    <span className="absolute top-0 right-0 h-2.5 w-2.5 bg-primary rounded-full border border-background" />
                                )}
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent><p>Bulk Animation Config ({selectedElementCount} selected)</p></TooltipContent>
                    </Tooltip>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                                onClick={onClearCanvas}
                                disabled={!layoutId}
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent><p>Clear Canvas</p></TooltipContent>
                    </Tooltip>

                </TooltipProvider>
            </div>

            {/* --- File/Utility Group --- */}
            <div className="flex items-center gap-1 pl-2 border-l border-border/50">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
                            <MoreVertical className="h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuLabel>File Operations</DropdownMenuLabel>
                        <DropdownMenuSeparator />

                        <DropdownMenuItem onClick={onImportSingle} disabled={!layoutId} className="text-xs">
                            <Upload className="mr-2 h-3.5 w-3.5" /> Import Current
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={onExportSingle} disabled={!layoutId} className="text-xs">
                            <Download className="mr-2 h-3.5 w-3.5" /> Export Current
                        </DropdownMenuItem>

                        <DropdownMenuSeparator />

                        <DropdownMenuItem onClick={onImportAll} className="text-xs">
                            <FolderOpen className="mr-2 h-3.5 w-3.5" /> Import All Layouts
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={onExportAll} className="text-xs">
                            <LayoutGrid className="mr-2 h-3.5 w-3.5" /> Export All Layouts
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

        </div>
    );
}
