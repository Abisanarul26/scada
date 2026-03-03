"use client";

import React, { useState, useMemo, useEffect, useContext, createContext } from 'react';
import { Calendar } from "@/components/ui/calendar";
import { MaintenanceNote } from '@/types/maintenance-note';
import { MaintenanceItem } from '@/types/maintenance';
import { format, isSameDay, isToday as dateIsToday, isFuture } from 'date-fns';
import { MaintenanceDayPopup } from './MaintenanceDayPopup';
import { ImagePreviewDialog } from "./ImagePreviewDialog";
import { SpecialTask } from '@/types/special-task';
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { Activity, CheckCircle2, AlertCircle, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import { useDayPicker } from 'react-day-picker';
import { Button } from '@/components/ui/button';

// --- Context Definition ---
interface MaintenanceCalendarContextType {
    maintenanceNotes: MaintenanceNote[];
    specialTasks: SpecialTask[];
    imageStats: Record<string, number>;
    totalDailyChecks: number;
    setSelectedDate: (date: Date) => void;
}

const MaintenanceCalendarContext = createContext<MaintenanceCalendarContextType | null>(null);

// --- Helper: Day Stats Calculation ---
const calculateDayStats = (
    date: Date,
    maintenanceNotes: MaintenanceNote[],
    specialTasks: SpecialTask[],
    imageStats: Record<string, number>,
    totalDailyChecks: number
) => {
    const dateStr = format(date, 'yyyy-MM-dd');

    const dateNotes = maintenanceNotes.filter(note => isSameDay(new Date(note.timestamp), date));
    const completedChecks = dateNotes.filter(note => note.isScheduledCheck).length;
    const noteCount = dateNotes.filter(note => !note.isScheduledCheck).length;
    const tasksOnDay = specialTasks.filter(task => isSameDay(new Date(task.scheduledDate), date));
    const imageCount = imageStats[dateStr] || 0;

    const successRate = totalDailyChecks > 0
        ? Math.min(Math.round((completedChecks / totalDailyChecks) * 100), 100)
        : 0;

    return {
        dateNotes,
        completedChecks,
        noteCount,
        tasksOnDay,
        imageCount,
        successRate
    };
};

// --- Component: Custom Calendar Header (Centered) ---
const CustomCalendarHeader = (props: any) => {
    const { goToMonth, nextMonth, previousMonth, months } = useDayPicker();
    const displayMonth = props.displayMonth || (months && months[0]?.date);

    return (
        <div className="flex items-center justify-between py-4 px-2 w-full mb-4">
            <Button
                variant="outline"
                size="icon"
                onClick={() => previousMonth && goToMonth(previousMonth)}
                disabled={!previousMonth}
                className="h-9 w-9 border-muted-foreground/20 hover:bg-muted hover:text-foreground transition-all shadow-sm"
            >
                <ChevronLeft className="h-4 w-4" />
            </Button>

            <div className="flex flex-col items-center">
                <span className="text-xl font-bold capitalize tracking-tight text-foreground">
                    {displayMonth ? format(displayMonth, 'MMMM yyyy') : ''}
                </span>
            </div>

            <Button
                variant="outline"
                size="icon"
                onClick={() => nextMonth && goToMonth(nextMonth)}
                disabled={!nextMonth}
                className="h-9 w-9 border-muted-foreground/20 hover:bg-muted hover:text-foreground transition-all shadow-sm"
            >
                <ChevronRight className="h-4 w-4" />
            </Button>
        </div>
    );
};

// --- Component: Calendar Day Cell ---
const CalendarDay = ({ day, modifiers, ...props }: any) => {
    const context = useContext(MaintenanceCalendarContext);
    if (!context) return <div {...props} />;

    const { maintenanceNotes, specialTasks, imageStats, totalDailyChecks, setSelectedDate } = context;
    const date = day?.date;
    const displayMonth = day?.displayMonth;

    if (!date || !(date instanceof Date)) return <div className="p-0" />;

    const { completedChecks, noteCount, tasksOnDay, successRate } = calculateDayStats(date, maintenanceNotes, specialTasks, imageStats, totalDailyChecks);

    // Check if day is outside current month
    const isOutside = displayMonth && date.getMonth() !== displayMonth.getMonth();
    const isToday = dateIsToday(date);
    const isFutureDate = isFuture(date) && !isToday;

    // --- Status Logic ---
    let visualStatus: 'completed' | 'missed' | 'partial' | 'scheduled' | 'active' = 'scheduled';
    if (completedChecks > 0 && completedChecks >= totalDailyChecks) visualStatus = 'completed';
    else if (completedChecks > 0) visualStatus = 'partial'; // Priority: Partial shows even if today
    else if (isToday) visualStatus = 'active';
    else if (isFutureDate) visualStatus = 'scheduled';
    else visualStatus = 'missed';

    // --- Visual Styles based on Status ---
    let bgStyle = "bg-card hover:bg-muted/50 border-border/40";
    let statusIcon = null;
    let progressBarColor = "bg-muted";

    switch (visualStatus) {
        case 'completed':
            bgStyle = "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30";
            statusIcon = <CheckCircle2 className="w-5 h-5 md:w-6 md:h-6 text-emerald-600 dark:text-emerald-500" />;
            progressBarColor = "bg-emerald-500";
            break;
        case 'partial':
            bgStyle = "bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30";
            statusIcon = <Clock className="w-5 h-5 md:w-6 md:h-6 text-amber-600 dark:text-amber-500" />;
            progressBarColor = "bg-amber-500";
            break;
        case 'missed':
            bgStyle = "bg-red-500/10 hover:bg-red-500/20 border-red-500/30";
            statusIcon = <AlertCircle className="w-5 h-5 md:w-6 md:h-6 text-red-500/80" />;
            progressBarColor = "bg-red-400";
            break;
        case 'active':
            bgStyle = "bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/40";
            statusIcon = <Activity className="w-5 h-5 md:w-6 md:h-6 text-blue-600 dark:text-blue-500 animate-pulse" />;
            progressBarColor = "bg-blue-500";
            break;
        case 'scheduled':
            bgStyle = "bg-muted/20 hover:bg-muted/40 opacity-60";
            statusIcon = <Clock className="w-4 h-4 text-muted-foreground/30" />;
            break;
    }

    // Render logic for "Outside Month" days (faded)
    if (isOutside) {
        return <div className="h-full w-full p-1 md:p-1.5 aspect-square opacity-0 pointer-events-none" />;
    }

    return (
        <div className="h-full w-full p-1 md:p-2 aspect-square">
            <motion.button
                whileHover={{ scale: 0.98 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setSelectedDate(date)}
                className={cn(
                    "w-full h-full relative flex flex-col items-center justify-center rounded-full border transition-all duration-200 overflow-hidden shadow-sm group",
                    bgStyle,
                    isToday && "ring-2 ring-blue-500 ring-offset-2 ring-offset-background z-10 shadow-lg shadow-blue-500/20"
                )}
            >
                {/* Circular Progress Bar Overlay */}
                {!isFutureDate && totalDailyChecks > 0 && (
                    <div className="absolute inset-0 pointer-events-none">
                        <svg className="w-full h-full -rotate-90 p-1" viewBox="0 0 100 100">
                            {/* Track */}
                            <circle
                                cx="50"
                                cy="50"
                                r="45"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="6" // Thicker track
                                className="text-muted-foreground/10"
                            />
                            {/* Indicator */}
                            <motion.circle
                                initial={{ pathLength: 0 }}
                                animate={{ pathLength: successRate / 100 }}
                                transition={{ duration: 0.8, ease: "easeOut" }}
                                cx="50"
                                cy="50"
                                r="45"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="6"
                                strokeLinecap="round"
                                className={cn(
                                    visualStatus === 'completed' ? "text-emerald-500" :
                                        visualStatus === 'partial' ? "text-amber-500" :
                                            visualStatus === 'missed' ? "text-red-500" :
                                                "text-blue-500"
                                )}
                            />
                        </svg>
                    </div>
                )}

                {/* Date Number - Centered and Larger */}
                <span className={cn(
                    "text-lg md:text-xl font-bold z-20 transition-colors",
                    isToday ? "text-blue-600 dark:text-blue-400 scale-110" : "text-foreground/80 group-hover:text-foreground"
                )}>
                    {date.getDate()}
                </span>

                {/* Status Icon - Bottom Small */}
                {statusIcon && (
                    <div className="absolute bottom-2 md:bottom-3 opacity-60 scale-75 z-10">
                        {statusIcon}
                    </div>
                )}
            </motion.button>
        </div>
    );
};

// --- Main Component ---
interface MaintenanceCalendarViewProps {
    items: MaintenanceItem[];
    maintenanceNotes: MaintenanceNote[];
    onNoteSubmitted: (newNote: MaintenanceNote) => void;
    specialTasks: SpecialTask[];
}

const MaintenanceCalendarViewContent: React.FC<MaintenanceCalendarViewProps> = ({
    items,
    maintenanceNotes,
    onNoteSubmitted,
    specialTasks = []
}) => {
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
    const [selectedNote, setSelectedNote] = useState<MaintenanceNote | null>(null);
    const [imageStats, setImageStats] = useState<Record<string, number>>({});
    const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
    const [dayImages, setDayImages] = useState<string[]>([]);

    // Calculate total required checks per day based on items configuration
    const totalDailyChecks = useMemo(() =>
        items.reduce((acc, item) => acc + (item.quantity * item.timesPerDay), 0),
        [items]);

    // Fetch monthly stats for performance (images per day)
    useEffect(() => {
        const fetchStats = async () => {
            const monthStr = format(currentMonth, 'yyyy-MM');
            try {
                const res = await fetch(`/api/maintenance/images/stats?month=${monthStr}`);
                if (res.ok) setImageStats(await res.json());
            } catch (e) { console.error("Failed to fetch stats", e); }
        };
        fetchStats();
    }, [currentMonth]);

    // Fetch specific images when a date is selected
    useEffect(() => {
        if (!selectedDate) { setDayImages([]); return; }
        const fetchImages = async () => {
            const dateStr = format(selectedDate, 'yyyy-MM-dd');
            try {
                const res = await fetch(`/api/maintenance/images/list?date=${dateStr}`);
                if (res.ok) {
                    const images: string[] = await res.json();
                    setDayImages(Array.isArray(images) ? [...new Set(images.map(i => i.trim()))] : []);
                }
            } catch (e) { setDayImages([]); }
        };
        fetchImages();
    }, [selectedDate]);

    // Memoize context to prevent unnecessary re-renders
    const contextValue = useMemo(() => ({
        maintenanceNotes, specialTasks, imageStats, totalDailyChecks, setSelectedDate
    }), [maintenanceNotes, specialTasks, imageStats, totalDailyChecks]);

    // Memoize popup data
    const selectedDateStats = useMemo(() => {
        if (!selectedDate) return null;
        const stats = calculateDayStats(selectedDate, maintenanceNotes, specialTasks, imageStats, totalDailyChecks);
        return {
            notes: stats.dateNotes,
            specialTasks: stats.tasksOnDay
        };
    }, [selectedDate, maintenanceNotes, specialTasks, imageStats, totalDailyChecks]);

    // URL helper for image preview
    const getImageUrl = (note: MaintenanceNote) =>
        note.imageFilename ? `/api/maintenance/image/${format(new Date(note.timestamp), 'yyyy-MM-dd')}/${encodeURIComponent(note.imageFilename)}` : null;

    return (
        <MaintenanceCalendarContext.Provider value={contextValue}>

            <div className="flex flex-col gap-6 h-full w-full px-4 md:px-6">

                {/* 1. Dashboard Header & Legend */}
                <div className="flex flex-col gap-6 md:flex-row md:items-end justify-between bg-card border rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                    {/* Decorative background gradient */}
                    <div className="absolute top-0 inset-x-0 h-64 bg-gradient-to-b from-blue-500/10 to-transparent pointer-events-none" />
                    <div className="relative z-10">
                        <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
                            Maintenance Calendar
                        </h2>
                        <p className="text-muted-foreground mt-2 text-sm md:text-base">
                            Track daily inspections, compliance, and special tasks.
                        </p>
                    </div>

                    {/* Status Legend */}
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-3 text-xs font-medium text-muted-foreground bg-background/50 p-2 rounded-xl border backdrop-blur-sm relative z-10">
                        <div className="flex items-center gap-2 px-2 py-1 rounded-md">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]" />
                            <span>Complete</span>
                        </div>
                        <div className="flex items-center gap-2 px-2 py-1 rounded-md">
                            <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.4)]" />
                            <span>Active</span>
                        </div>
                        <div className="flex items-center gap-2 px-2 py-1 rounded-md">
                            <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]" />
                            <span>Partial</span>
                        </div>
                        <div className="flex items-center gap-2 px-2 py-1 rounded-md">
                            <div className="w-2.5 h-2.5 rounded-full bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.4)]" />
                            <span>Missed</span>
                        </div>
                    </div>
                </div>

                {/* 2. Calendar View Container */}
                <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className="flex-1 flex justify-center items-start"
                >
                    <div className="w-full bg-card/60 backdrop-blur-md border rounded-[2.5rem] p-4 md:p-8 shadow-xl">
                        <Calendar
                            mode="single"
                            month={currentMonth}
                            onMonthChange={setCurrentMonth}
                            selected={selectedDate}
                            onSelect={setSelectedDate}
                            weekStartsOn={1}

                            // Styling: Force table to act as a Flex Grid for responsiveness
                            className="w-full p-0"
                            classNames={{
                                months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0 w-full",
                                // month: "space-y-4 w-full",
                                table: "w-full border-collapse space-y-1",
                                head_row: "grid grid-cols-7 w-full mb-2",
                                head_cell: "text-muted-foreground rounded-md w-full font-normal text-[0.8rem] uppercase tracking-wider text-center py-2",
                                row: "grid grid-cols-7 w-full mt-2 gap-1 md:gap-2", // Grid layout with gaps
                                cell: "relative p-0 text-center focus-within:relative focus-within:z-20",
                                day: "w-full aspect-square p-0 font-normal aria-selected:opacity-100",
                                caption: "hidden", // We hide default caption to use our custom one
                                nav: "hidden",     // We hide default nav to use our custom one
                            }}
                            components={{
                                Day: CalendarDay,
                                MonthCaption: CustomCalendarHeader // Replaces default header
                            }}
                        />
                    </div>
                </motion.div>

                {/* 3. Detail Popup (Day View) */}
                {selectedDate && selectedDateStats && (
                    <MaintenanceDayPopup
                        isOpen={!!selectedDate}
                        onClose={() => setSelectedDate(undefined)}
                        date={selectedDate}
                        notes={selectedDateStats.notes}
                        specialTasks={selectedDateStats.specialTasks}
                        totalChecksRequired={totalDailyChecks}
                        items={items}
                        dayImages={dayImages}
                        onNoteSubmitted={onNoteSubmitted}
                        onImageClick={setSelectedNote}
                    />
                )}

                {/* 4. Image Preview Overlay */}
                <ImagePreviewDialog
                    isOpen={!!selectedNote}
                    onClose={() => setSelectedNote(null)}
                    note={selectedNote}
                    items={items}
                    getImageUrl={getImageUrl}
                />
            </div>
        </MaintenanceCalendarContext.Provider>
    );
};

export const MaintenanceCalendarView = React.memo(MaintenanceCalendarViewContent);