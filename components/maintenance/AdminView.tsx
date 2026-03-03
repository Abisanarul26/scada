import React, { useState, Dispatch, SetStateAction } from 'react';
import { format } from "date-fns";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ImagePreviewDialog } from "./ImagePreviewDialog";

import { MaintenanceItem } from "@/types/maintenance";
import { MaintenanceNote } from "@/types/maintenance-note";
import { processDailyStatus } from "@/app/utils/maintenanceUtils";
import { DailyStatusOverview } from "./DailyStatusOverview";
import { AdminConfigurationPanel } from "./AdminConfigurationPanel";
import { AdminSpecialTasksPanel } from "./AdminSpecialTasksPanel";
import { SpecialTask } from "@/types/special-task";
// import { MaintenanceLogView } from "./MaintenanceLogView";
import { MaintenanceNotesLog } from "./MaintenanceNotesLog";
import { MaintenanceCalendarView } from "./MaintenanceCalendarView";

interface AdminViewProps {
    items: MaintenanceItem[];
    setItems: Dispatch<SetStateAction<MaintenanceItem[]>>;
    totalDailyChecks: number;
    todaysCompletedChecks: number;
    maintenanceNotes: MaintenanceNote[]; // Daily filtered
    allNotes: MaintenanceNote[]; // Full history
    setMaintenanceNotes: Dispatch<SetStateAction<MaintenanceNote[]>>;
    serverTime: Date;
    extensions: Record<string, number>;
    onRefresh: () => void;
    specialTasks: SpecialTask[];
    setSpecialTasks: Dispatch<SetStateAction<SpecialTask[]>>;
}

export const AdminView: React.FC<AdminViewProps> = ({
    items,
    setItems,
    totalDailyChecks,
    todaysCompletedChecks,
    maintenanceNotes,
    allNotes,
    setMaintenanceNotes,
    serverTime,
    extensions,
    onRefresh,
    specialTasks,
    setSpecialTasks
}) => {
    // ... state ...
    const [dailyStatusDate, setDailyStatusDate] = useState<Date>(new Date());
    // Use allNotes here to ensure we have data when switching dates, not just the parent-filtered notes
    const dailyStatusGridData = processDailyStatus(items, allNotes, dailyStatusDate, extensions);
    // ... preview logic ...

    // State for image preview from grid
    const [previewNote, setPreviewNote] = useState<MaintenanceNote | null>(null);

    const handleGridSlotClick = (note: MaintenanceNote) => {
        if (note.imageFilename) {
            setPreviewNote(note);
        }
    };

    const getImageUrl = (note: MaintenanceNote) => {
        if (!note.imageFilename) return null;
        return `/api/maintenance/image/${format(new Date(note.timestamp), 'yyyy-MM-dd')}/${encodeURIComponent(note.imageFilename)}`;
    }

    const handleNoteSubmitted = React.useCallback((note: MaintenanceNote) => {
        setMaintenanceNotes(prev => [...prev, note]);
    }, [setMaintenanceNotes]);

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-20">
            <AdminConfigurationPanel items={items} setItems={setItems} />

            <Tabs defaultValue="status" className="w-full">
                <TabsList className="grid w-full grid-cols-4 max-w-2xl mx-auto mb-6">
                    <TabsTrigger value="status">Daily Status</TabsTrigger>
                    <TabsTrigger value="calendar">Calendar</TabsTrigger>
                    <TabsTrigger value="logs">Logs</TabsTrigger>
                    <TabsTrigger value="special-tasks">Special Tasks</TabsTrigger>
                </TabsList>

                <TabsContent value="status" className="space-y-4">
                    {/* ... Date Picker & DailyStatusOverview ... */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4 bg-muted/30 p-3 rounded-lg border">
                        <div>
                            <h2 className="text-lg font-semibold">Daily Check Overview</h2>
                            <p className="text-sm text-muted-foreground">Status for {format(dailyStatusDate, "EEEE, MMMM do, yyyy")}</p>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button variant="ghost" size="icon" onClick={() => {
                                const prev = new Date(dailyStatusDate);
                                prev.setDate(prev.getDate() - 1);
                                setDailyStatusDate(prev);
                            }}>
                                <ChevronLeft className="w-4 h-4" />
                            </Button>

                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant={"outline"} className={cn("w-[240px] justify-start text-left font-normal", !dailyStatusDate && "text-muted-foreground")}>
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {dailyStatusDate ? format(dailyStatusDate, "PPP") : <span>Pick a date</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="end">
                                    <Calendar
                                        mode="single"
                                        selected={dailyStatusDate}
                                        onSelect={(date) => date && setDailyStatusDate(date)}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>

                            <Button variant="ghost" size="icon" onClick={() => {
                                const next = new Date(dailyStatusDate);
                                next.setDate(next.getDate() + 1);
                                setDailyStatusDate(next);
                            }} disabled={format(dailyStatusDate, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd')}>
                                <ChevronRight className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>

                    <DailyStatusOverview
                        data={dailyStatusGridData}
                        onSlotClick={handleGridSlotClick}
                    />
                </TabsContent>

                <TabsContent value="calendar">
                    <MaintenanceCalendarView
                        items={items}
                        maintenanceNotes={allNotes}
                        onNoteSubmitted={handleNoteSubmitted}
                        specialTasks={specialTasks}
                    />
                </TabsContent>

                <TabsContent value="logs">
                    <MaintenanceNotesLog
                        items={items}
                        initialNotes={allNotes}
                    />
                </TabsContent>

                <TabsContent value="special-tasks">
                    <AdminSpecialTasksPanel
                        tasks={specialTasks}
                        onUpdateTasks={setSpecialTasks}
                        items={items}
                    />
                </TabsContent>
            </Tabs>

            {/* Enhanced Image Preview Dialog */}
            <ImagePreviewDialog
                isOpen={!!previewNote}
                onClose={() => setPreviewNote(null)}
                note={previewNote}
                items={items}
                getImageUrl={getImageUrl}
            />
        </div>
    );
};
