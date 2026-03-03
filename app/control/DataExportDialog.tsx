
"use client";

import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { CalendarIcon, Download, Loader2, FileDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { DataPoint } from "@/config/dataPoints";
import { toast } from "sonner";

interface DataExportDialogProps {
  allPossibleDataPoints: DataPoint[];
  isDbOffline?: boolean;
}

export const DataExportDialog: React.FC<DataExportDialogProps> = ({
  allPossibleDataPoints,
  isDbOffline = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: startOfDay(subDays(new Date(), 1)),
    to: endOfDay(new Date()),
  });
  const [selectedPoints, setSelectedPoints] = useState<string[]>([]);
  const [resolution, setResolution] = useState<string>("1h");
  const [isExporting, setIsExporting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    // Select first 5 points by default if nothing selected
    if (isOpen && selectedPoints.length === 0 && allPossibleDataPoints.length > 0) {
      setSelectedPoints(allPossibleDataPoints.slice(0, 5).map(p => p.id));
    }
  }, [isOpen, allPossibleDataPoints]);

  const filteredPoints = allPossibleDataPoints.filter((dp) =>
    dp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    dp.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleTogglePoint = (id: string) => {
    setSelectedPoints((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedPoints.length === filteredPoints.length) {
      setSelectedPoints([]);
    } else {
      setSelectedPoints(filteredPoints.map((p) => p.id));
    }
  };

  const downloadCSV = (csvContent: string, fileName: string) => {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", fileName);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleExport = async () => {
    if (selectedPoints.length === 0) {
      toast.error("Selection Required", { description: "Please select at least one data point." });
      return;
    }
    if (isDbOffline) {
        toast.error("Database Offline", { description: "Cannot export data while database is offline." });
        return;
    }

    setIsExporting(true);
    try {
        const startDate = dateRange.from.toISOString();
        const endDate = dateRange.to.toISOString();
        
        // We need to fetch data for each point. Ideally, the backend would handle bulk export,
        // but we'll reuse the existing history proxy for now.
        // Parallel requests might overwhelm, so we batch or sequence them.
        
        const results: Record<string, Record<string, number | null>> = {};
        const timestamps = new Set<string>();

        // Using Promise.all for parallel fetching (limit concurrency if needed in future)
        const fetchPromises = selectedPoints.map(async (pointId) => {
            const pointConfig = allPossibleDataPoints.find(p => p.id === pointId);
            const unitParam = pointConfig?.unit ? `&unit=${encodeURIComponent(pointConfig.unit)}` : "";
            
            const nodeIdParam = pointConfig?.nodeId ? encodeURIComponent(pointConfig.nodeId) : pointId;

            const response = await fetch(
                `/api/proxy/history?nodeId=${nodeIdParam}&start=${startDate}&end=${endDate}&timeScale=${resolution}${unitParam}`
            );
            
            if (!response.ok) return { pointId, data: [] };
            
            const json = await response.json();
            // Handle array format [metadata, ...data] or simple error object
            if (Array.isArray(json) && json.length > 1) {
                return { pointId, data: json.slice(1) }; // Remove metadata
            }
            return { pointId, data: [] };
        });

        const fetchedData = await Promise.all(fetchPromises);

        // Process data into a map: timestamp -> { pointId: value }
        fetchedData.forEach(({ pointId, data }) => {
            data.forEach((item: any) => {
                if (item && item.timestamp) {
                    timestamps.add(item.timestamp);
                    if (!results[item.timestamp]) {
                        results[item.timestamp] = {};
                    }
                    results[item.timestamp][pointId] = item.value;
                }
            });
        });

        // Sort timestamps
        const sortedTimestamps = Array.from(timestamps).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

        if (sortedTimestamps.length === 0) {
            toast.warning("No Data Found", { description: "No data available for the selected range and points." });
            setIsExporting(false);
            return;
        }

        // Generate CSV Header
        const pointHeaders = selectedPoints.map(id => {
            const p = allPossibleDataPoints.find(dp => dp.id === id);
            return p ? `"${p.name} (${p.unit || ''})"` : id;
        });
        let csv = `Timestamp,${pointHeaders.join(",")}\n`;

        // Generate CSV Rows
        sortedTimestamps.forEach(ts => {
            const rowValues = selectedPoints.map(id => {
                const val = results[ts]?.[id];
                return val !== undefined && val !== null ? val : "";
            });
            csv += `"${ts}",${rowValues.join(",")}\n`;
        });

        const fileName = `export_${format(new Date(), "yyyyMMdd_HHmmss")}.csv`;
        downloadCSV(csv, fileName);
        toast.success("Export Complete", { description: `${sortedTimestamps.length} rows exported.` });
        setIsOpen(false);

    } catch (error) {
        console.error("Export failed:", error);
        toast.error("Export Failed", { description: "An unexpected error occurred." });
    } finally {
        setIsExporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 gap-2 hidden sm:flex">
          <FileDown className="h-4 w-4" />
          <span className="hidden lg:inline">Export Data</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Export Historical Data</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-4 flex-1 overflow-hidden">
          {/* Controls */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
                <Label>Date Range</Label>
                <div className="flex items-center gap-2">
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button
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
                                    {format(dateRange.from, "MMM d, y")} -{" "}
                                    {format(dateRange.to, "MMM d, y")}
                                </>
                                ) : (
                                format(dateRange.from, "MMM d, y")
                                )
                            ) : (
                                <span>Pick a date</span>
                            )}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={dateRange?.from}
                            selected={dateRange}
                            onSelect={(range: any) => setDateRange(range || { from: new Date(), to: new Date() })}
                            numberOfMonths={2}
                            />
                        </PopoverContent>
                    </Popover>
                </div>
            </div>

            <div className="flex flex-col gap-2">
                <Label>Resolution</Label>
                <Select value={resolution} onValueChange={setResolution}>
                    <SelectTrigger>
                        <SelectValue placeholder="Select resolution" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="1m">1 Minute (Detail)</SelectItem>
                        <SelectItem value="10m">10 Minutes</SelectItem>
                        <SelectItem value="30m">30 Minutes</SelectItem>
                        <SelectItem value="1h">1 Hour (Standard)</SelectItem>
                        <SelectItem value="1d">1 Day (Summary)</SelectItem>
                    </SelectContent>
                </Select>
            </div>
          </div>

          {/* Points Selection */}
          <div className="flex flex-col gap-2 flex-1 overflow-hidden min-h-[300px]">
            <div className="flex items-center justify-between">
                <Label>Data Points ({selectedPoints.length} selected)</Label>
                <div className="flex items-center gap-2">
                 <Button variant="ghost" size="sm" onClick={handleSelectAll} className="h-6 text-xs">
                    {selectedPoints.length === filteredPoints.length ? "Deselect All" : "Select All"}
                 </Button>
                </div>
            </div>
            <Input 
                placeholder="Search points..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-8"
            />
            <div className="border rounded-md flex-1 overflow-hidden bg-muted/10">
                <ScrollArea className="h-full p-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {filteredPoints.map((point) => (
                            <div key={point.id} className="flex items-center space-x-2 p-1.5 hover:bg-muted/50 rounded transition-colors">
                                <Checkbox 
                                    id={`exp-${point.id}`} 
                                    checked={selectedPoints.includes(point.id)}
                                    onCheckedChange={() => handleTogglePoint(point.id)}
                                />
                                <Label 
                                    htmlFor={`exp-${point.id}`} 
                                    className="text-sm font-normal cursor-pointer flex-1 truncate"
                                    title={`${point.name} (${point.nodeId})`}
                                >
                                    {point.name}
                                    <span className="text-xs text-muted-foreground ml-2 font-mono">
                                        ({point.nodeId})
                                    </span>
                                </Label>
                            </div>
                        ))}
                         {filteredPoints.length === 0 && (
                            <div className="col-span-2 text-center py-8 text-muted-foreground text-sm">
                                No matching data points found.
                            </div>
                        )}
                    </div>
                </ScrollArea>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t mt-2">
            <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isExporting}>
                Cancel
            </Button>
            <Button onClick={handleExport} disabled={isExporting || selectedPoints.length === 0 || !dateRange?.from || !dateRange?.to}>
                {isExporting ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Exporting...
                    </>
                ) : (
                    <>
                        <Download className="mr-2 h-4 w-4" />
                        Download CSV
                    </>
                )}
            </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
