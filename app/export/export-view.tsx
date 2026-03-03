"use client";

import React, { useState } from 'react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Download, FileSpreadsheet, FileText, Calendar as CalendarIcon, Search, CheckSquare, Square } from "lucide-react";
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { DateRange } from "react-day-picker";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import { dataPoints, DataPoint } from "@/config/dataPoints";

const EXP_TIME_SCALE = "1m"; // Highest resolution for export

export default function ExportView() {
    const [selectedPoints, setSelectedPoints] = useState<string[]>([]);
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: new Date(new Date().setHours(0, 0, 0, 0)),
        to: new Date()
    });
    const [searchQuery, setSearchQuery] = useState("");
    const [isExporting, setIsExporting] = useState(false);
    const [exportFormat, setExportFormat] = useState<'csv' | 'xlsx'>('csv');

    // Filter available points
    const filteredPoints = React.useMemo(() => {
        const query = searchQuery.toLowerCase();
        return dataPoints.filter(dp =>
            (dp.name.toLowerCase().includes(query) || dp.category?.toLowerCase().includes(query)) &&
            dp.nodeId // Only points with nodeId (history available)
        );
    }, [searchQuery]);

    // Group by category
    const pointsByCategory = React.useMemo(() => {
        const groups: Record<string, DataPoint[]> = {};
        filteredPoints.forEach(dp => {
            const cat = dp.category || "Uncategorized";
            if (!groups[cat]) groups[cat] = [];
            groups[cat].push(dp);
        });
        return groups;
    }, [filteredPoints]);

    const handleSelectAll = (category?: string) => {
        if (category) {
            const catPoints = pointsByCategory[category].map(p => p.id);
            const allSelected = catPoints.every(id => selectedPoints.includes(id));
            if (allSelected) {
                setSelectedPoints(prev => prev.filter(id => !catPoints.includes(id)));
            } else {
                setSelectedPoints(prev => Array.from(new Set([...prev, ...catPoints])));
            }
        } else {
            // Select all filtered
            const allFilteredIds = filteredPoints.map(p => p.id);
            const allSelected = allFilteredIds.every(id => selectedPoints.includes(id));
            if (allSelected) {
                setSelectedPoints([]);
            } else {
                setSelectedPoints(allFilteredIds);
            }
        }
    };

    const togglePoint = (id: string) => {
        setSelectedPoints(prev =>
            prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
        );
    };

    const handleExport = async () => {
        if (selectedPoints.length === 0) {
            toast.error("Please select at least one data point.");
            return;
        }
        if (!dateRange?.from || !dateRange?.to) {
            toast.error("Please select a date range.");
            return;
        }

        setIsExporting(true);
        toast.info("Starting export...");

        try {
            const startTime = dateRange.from.toISOString();
            const endTime = dateRange.to.toISOString();

            // Fetch data for each point
            const fetchPromises = selectedPoints.map(async (pointId) => {
                const dp = dataPoints.find(p => p.id === pointId);
                if (!dp || !dp.nodeId) return null;

                try {
                    const url = `/api/proxy/history?nodeId=${encodeURIComponent(dp.nodeId)}&start=${startTime}&end=${endTime}&timeScale=${EXP_TIME_SCALE}`;
                    const res = await fetch(url);
                    if (!res.ok) throw new Error(`Status ${res.status}`);
                    const json = await res.json();

                    if (Array.isArray(json)) {
                        // First row is header, rest is data? Logic matches PowerTimelineGraph
                        // Wait, PowerTimelineGraph says: "if (Array.isArray(json) && json.length > 1) { const rawData = json.slice(1); ..."
                        // It seems the API returns [header, ...rows] or similar structure where first item might be meta?
                        // Let's assume standard format: [{timestamp, value}, ...]
                        // Checking PowerTimelineGraph: rawData = json.slice(1).map... { timestamp: parseBackendTimestamp(item.timestamp), value: ... }
                        // The structure implies `json` is an array of objects but maybe first is skipped? or first is meta?
                        // The parser uses `parseBackendTimestamp(item.timestamp)`.
                        // Let's replicate strict logic.
                        const cleanData = json.slice(1).map((item: any) => ({
                            timestamp: parseBackendTimestamp(item.timestamp),
                            value: Number(item.value) * (dp.factor || 1)
                        })).filter(d => !isNaN(d.timestamp));
                        return { id: pointId, name: dp.name, unit: dp.unit, data: cleanData };
                    }
                } catch (e) {
                    console.error(`Failed to fetch ${dp.name}`, e);
                }
                return { id: pointId, name: dp.name, unit: dp.unit, data: [] };
            });

            const results = (await Promise.all(fetchPromises)).filter(Boolean) as { id: string, name: string, unit: string, data: { timestamp: number, value: number }[] }[];

            // Merge data
            // Create a map of timestamp -> row object
            const rowsByTime: Record<number, Record<string, number>> = {};
            const allTimestamps = new Set<number>();

            results.forEach(res => {
                res.data.forEach(pt => {
                    // Round timestamp to nearest minute to align data roughly
                    const roundedTs = Math.floor(pt.timestamp / 60000) * 60000;
                    allTimestamps.add(roundedTs);
                    if (!rowsByTime[roundedTs]) rowsByTime[roundedTs] = {};
                    rowsByTime[roundedTs][res.name] = pt.value;
                });
            });

            const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b);

            const tableData = sortedTimestamps.map(ts => {
                const row: any = { Timestamp: new Date(ts).toLocaleString() };
                results.forEach(res => {
                    // We might need to look for exact or close match? 
                    // Using the binning above handles it for "1m" scale nicely.
                    row[`${res.name} (${res.unit || ''})`] = rowsByTime[ts][res.name] ?? "";
                });
                return row;
            });

            if (tableData.length === 0) {
                toast.warning("No data found for the selected range.");
                setIsExporting(false);
                return;
            }

            if (exportFormat === 'csv') {
                const csv = Papa.unparse(tableData);
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                saveAs(blob, `plant_data_export_${format(new Date(), 'yyyy-MM-dd_HHmm')}.csv`);
            } else {
                const ws = XLSX.utils.json_to_sheet(tableData);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, "Data Export");
                XLSX.writeFile(wb, `plant_data_export_${format(new Date(), 'yyyy-MM-dd_HHmm')}.xlsx`);
            }

            toast.success(`Export complete! (${tableData.length} rows)`);

        } catch (error) {
            console.error(error);
            toast.error("Export failed. Please check console for details.");
        } finally {
            setIsExporting(false);
        }
    };

    // Helper from PowerTimelineGraph
    const parseBackendTimestamp = (dateStr: string): number => {
        try {
            const [datePart, timePart] = dateStr.split(" ");
            const [day, month, year] = datePart.split("/");
            const [time, ms] = timePart.split(".");
            const [hours, minutes, seconds] = time.split(":");

            const d = new Date(
                parseInt(year),
                parseInt(month) - 1,
                parseInt(day),
                parseInt(hours),
                parseInt(minutes),
                parseInt(seconds),
                parseInt(ms || "0")
            );
            return d.getTime();
        } catch (e) {
            return 0;
        }
    };

    return (
        <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-8rem)]">
            {/* Left Panel: Points Selection */}
            <Card className="flex-1 flex flex-col h-full overflow-hidden border-slate-200 dark:border-slate-800 shadow-sm">
                <CardHeader className="pb-3">
                    <CardTitle>Select Data Points</CardTitle>
                    <div className="relative mt-2">
                        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search points..."
                            className="pl-8"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </CardHeader>
                <CardContent className="flex-1 overflow-auto p-0">
                    <ScrollArea className="h-full px-6 pb-4">
                        <div className="space-y-6">
                            {Object.entries(pointsByCategory).map(([category, points]) => (
                                <div key={category} className="space-y-3">
                                    <div className="flex items-center justify-between sticky top-0 bg-background/95 backdrop-blur z-10 py-2 border-b">
                                        <h3 className="font-semibold capitalize text-sm text-foreground/80 flex items-center gap-2">
                                            {category}
                                            <Badge variant="secondary" className="text-xs font-normal">{points.length}</Badge>
                                        </h3>
                                        <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => handleSelectAll(category)}>
                                            {points.every(p => selectedPoints.includes(p.id)) ? "Deselect All" : "Select All"}
                                        </Button>
                                    </div>
                                    <div className="grid grid-cols-1 gap-2">
                                        {points.map(point => (
                                            <div key={point.id} className="flex items-center space-x-3 p-2 rounded-md hover:bg-accent/50 transition-colors">
                                                <Checkbox
                                                    id={point.id}
                                                    checked={selectedPoints.includes(point.id)}
                                                    onCheckedChange={() => togglePoint(point.id)}
                                                />
                                                <label
                                                    htmlFor={point.id}
                                                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex-1"
                                                >
                                                    {point.name}
                                                    {point.unit && <span className="text-muted-foreground ml-1">({point.unit})</span>}
                                                </label>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                </CardContent>
                <CardFooter className="border-t pt-4 bg-muted/20">
                    <div className="flex justify-between w-full text-sm">
                        <span className="text-muted-foreground">{selectedPoints.length} selected</span>
                        <Button variant="link" size="sm" onClick={() => setSelectedPoints([])} className="h-auto p-0 text-destructive">
                            Clear Selection
                        </Button>
                    </div>
                </CardFooter>
            </Card>

            {/* Right Panel: Config & Action */}
            <div className="w-full lg:w-[400px] flex flex-col gap-6">
                {/* Date Range */}
                <Card className="shadow-sm">
                    <CardHeader>
                        <CardTitle>Time Range</CardTitle>
                        <CardDescription>Select the period for export</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-2">
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        id="date"
                                        variant={"outline"}
                                        className={cn(
                                            "w-full justify-start text-left font-normal",
                                            !dateRange && "text-muted-foreground"
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {dateRange?.from ? (
                                            dateRange.to ? (
                                                <>
                                                    {format(dateRange.from, "LLL dd, y")} -{" "}
                                                    {format(dateRange.to, "LLL dd, y")}
                                                </>
                                            ) : (
                                                format(dateRange.from, "LLL dd, y")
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
                                        defaultMonth={dateRange?.from}
                                        selected={dateRange}
                                        onSelect={setDateRange}
                                        numberOfMonths={2}
                                        disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>
                    </CardContent>
                </Card>

                {/* Format Selection */}
                <Card className="shadow-sm">
                    <CardHeader>
                        <CardTitle>Export Format</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Tabs defaultValue="csv" onValueChange={(v) => setExportFormat(v as any)} className="w-full">
                            <TabsList className="grid w-full grid-cols-2">
                                <TabsTrigger value="csv" className="gap-2">
                                    <FileText className="h-4 w-4" /> CSV
                                </TabsTrigger>
                                <TabsTrigger value="xlsx" className="gap-2">
                                    <FileSpreadsheet className="h-4 w-4" /> Excel
                                </TabsTrigger>
                            </TabsList>
                        </Tabs>
                    </CardContent>
                </Card>

                {/* Action */}
                <Button
                    size="lg"
                    className="w-full mt-auto text-lg gap-2 shadow-lg shadow-primary/20"
                    onClick={handleExport}
                    disabled={isExporting}
                >
                    {isExporting ? (
                        <>Processing...</>
                    ) : (
                        <>
                            <Download className="h-5 w-5" /> Export Data
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
