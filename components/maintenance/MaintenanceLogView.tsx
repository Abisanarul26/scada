"use client";

import React, { useState, useMemo } from 'react';
import { format, startOfMonth, endOfMonth, endOfDay } from "date-fns";
import { DateRange } from "react-day-picker";
import { saveAs } from "file-saver";
import Papa from "papaparse";
import { motion, AnimatePresence } from 'framer-motion';
import {
    Loader2, Calendar as CalendarIcon, Download, ChevronLeft, ChevronRight
} from "lucide-react";
import Image from 'next/image';

import { ImagePreviewDialog } from './ImagePreviewDialog';

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";


import { MaintenanceItem } from '@/types/maintenance';
import { MaintenanceNote } from '@/types/maintenance-note';

interface MaintenanceLogViewProps {
    items: MaintenanceItem[];
    maintenanceNotes: MaintenanceNote[];
}

export const MaintenanceLogView: React.FC<MaintenanceLogViewProps> = ({ items, maintenanceNotes }) => {
    const [exportDateRange, setExportDateRange] = useState<DateRange | undefined>({
        from: startOfMonth(new Date()),
        to: endOfMonth(new Date()),
    });
    const [selectedUser, setSelectedUser] = useState<string | null>(null);
    const [isExporting, setIsExporting] = useState(false);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(31); // Default to roughly a month of daily checks?

    // Image Preview
    const [previewNote, setPreviewNote] = useState<MaintenanceNote | null>(null);

    // Filter Logic
    const filteredLogs = useMemo(() => {
        let logs = maintenanceNotes.filter(note => note.isScheduledCheck);

        if (exportDateRange?.from) {
            logs = logs.filter(note => new Date(note.timestamp) >= exportDateRange.from!);
        }
        if (exportDateRange?.to) {
            logs = logs.filter(note => new Date(note.timestamp) <= endOfDay(exportDateRange.to!));
        }

        if (selectedUser && selectedUser !== 'all') {
            logs = logs.filter(note => note.author === selectedUser);
        }

        return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [maintenanceNotes, exportDateRange, selectedUser]);

    const allUsers = useMemo(() => {
        const users = new Set(maintenanceNotes.map(n => n.author));
        return Array.from(users);
    }, [maintenanceNotes]);

    // Pagination Logic
    const paginatedLogs = useMemo(() => {
        const startIndex = (currentPage - 1) * pageSize;
        return filteredLogs.slice(startIndex, startIndex + pageSize);
    }, [filteredLogs, currentPage, pageSize]);

    const totalPages = Math.ceil(filteredLogs.length / pageSize);

    // Export Logic
    const handleExport = () => {
        setIsExporting(true);
        try {
            const csvData = filteredLogs.map(note => ({
                Timestamp: format(new Date(note.timestamp), "yyyy-MM-dd HH:mm:ss"),
                Item: `${items.find(i => i.id === note.deviceId)?.name || 'Unknown'} #${note.itemNumber}`,
                User: note.author,
                Image: note.imageFilename || 'No Image'
            }));

            const csv = Papa.unparse(csvData);
            const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
            saveAs(blob, `maintenance_logs_${format(new Date(), "yyyyMMdd")}.csv`);
        } catch (error) {
            console.error("Export failed", error);
        } finally {
            setIsExporting(false);
        }
    };

    const getImageUrl = (note: MaintenanceNote) => {
        if (!note.imageFilename) return null;
        return `/api/maintenance/image/${format(new Date(note.timestamp), 'yyyy-MM-dd')}/${encodeURIComponent(note.imageFilename)}`;
    }

    return (
        <div className="space-y-4">
            {/* Filters Bar */}
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-muted/20 p-4 rounded-lg border">
                <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                    {/* Date Picker */}
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button id="date" variant={"outline"} className="w-full sm:w-[240px] justify-start text-left font-normal shadow-sm">
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {exportDateRange?.from ? (
                                    exportDateRange.to ? (
                                        <>{format(exportDateRange.from, "LLL dd, y")} - {format(exportDateRange.to, "LLL dd, y")}</>
                                    ) : (
                                        format(exportDateRange.from, "LLL dd, y")
                                    )
                                ) : (
                                    <span>Pick a date range</span>
                                )}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                                initialFocus
                                mode="range"
                                defaultMonth={exportDateRange?.from}
                                selected={exportDateRange}
                                onSelect={setExportDateRange}
                                numberOfMonths={2}
                            />
                        </PopoverContent>
                    </Popover>

                    {/* User Filter */}
                    <Select value={selectedUser || 'all'} onValueChange={setSelectedUser}>
                        <SelectTrigger className="w-full sm:w-[180px] shadow-sm">
                            <SelectValue placeholder="All Users" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Users</SelectItem>
                            {allUsers.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>

                {/* Export Button */}
                <Button onClick={handleExport} disabled={isExporting || filteredLogs.length === 0} className="w-full md:w-auto">
                    {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                    Export CSV
                </Button>
            </div>

            {/* Table */}
            <div className="rounded-md border shadow-sm bg-white dark:bg-slate-950 overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead>Timestamp</TableHead>
                            <TableHead>Item</TableHead>
                            <TableHead>User</TableHead>
                            <TableHead className="text-right">Proof</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedLogs.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                    No logs found matching filter.
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginatedLogs.map((note) => (
                                <TableRow key={note.id} className="hover:bg-muted/30 transition-colors">
                                    <TableCell className="font-mono text-sm">
                                        {format(new Date(note.timestamp), "yyyy-MM-dd HH:mm")}
                                    </TableCell>
                                    <TableCell>
                                        <span className="font-medium">
                                            {items.find(item => item.id === note.deviceId)?.name || 'Unknown'}
                                        </span>
                                        <span className="text-muted-foreground ml-1">#{note.itemNumber}</span>
                                    </TableCell>
                                    <TableCell>{note.author}</TableCell>
                                    <TableCell className="text-right">
                                        {note.imageFilename ? (
                                            <div className="flex justify-end group">
                                                <div
                                                    className="relative w-16 h-10 rounded border overflow-hidden cursor-zoom-in transition-transform hover:scale-110 shadow-sm"
                                                    onClick={() => setPreviewNote(note)}
                                                >
                                                    <Image
                                                        src={getImageUrl(note)!}
                                                        alt="Proof"
                                                        fill
                                                        className="object-cover"
                                                    />
                                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                                                </div>
                                            </div>
                                        ) : (
                                            <span className="text-muted-foreground italic text-xs">No Image</span>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-2">
                <div className="text-sm text-muted-foreground">
                    Showing {filteredLogs.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} to {Math.min(currentPage * pageSize, filteredLogs.length)} of {filteredLogs.length} entries
                </div>
                <div className="flex items-center space-x-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                    >
                        <ChevronLeft className="h-4 w-4" />
                        Previous
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage >= totalPages}
                    >
                        Next
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {/* Enhanced Image Preview Dialog - Matching AdminView */}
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
