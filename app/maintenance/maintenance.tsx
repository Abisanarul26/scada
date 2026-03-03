"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { isSameDay, isToday } from "date-fns";
import { Loader2, Calendar as CalendarIcon, Download } from "lucide-react";
import Papa from 'papaparse';
import { saveAs } from 'file-saver';

import { useAppStore } from '@/stores/appStore';
import { UserRole } from '@/types/auth';
import { MaintenanceItem } from '@/types/maintenance';
import { MaintenanceNote } from '@/types/maintenance-note';
import { SpecialTask } from '@/types/special-task';
import { VERSION } from '../../config/constants';
import { useWebSocket } from '@/hooks/useWebSocketListener';

import { DashboardHeaderControl } from '@/components/maintenance/DashboardHeaderControl';
import { OperatorView } from '@/components/maintenance/OperatorView';
import { AdminView } from '@/components/maintenance/AdminView';
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const MaintenancePage = () => {
  const [items, setItems] = useState<MaintenanceItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const currentUser = useAppStore((state) => state.currentUser);

  // State for header & connection
  const { connect: connectWebSocket, isConnected } = useWebSocket();
  const [plcStatus, setPlcStatus] = useState<'online' | 'offline' | 'disconnected'>('disconnected');
  const [dbStatus, setDbStatus] = useState<"online" | "offline" | "disconnected">("disconnected");

  // Visibility from Store
  const isPlcVisible = useAppStore(state => state.isPlcVisible);
  const isDbVisible = useAppStore(state => state.isDbVisible);

  const [currentTime, setCurrentTime] = useState<string>('');
  const [lastUpdateTime, setLastUpdateTime] = useState<number>(Date.now());
  const [delay, setDelay] = useState<number>(0);
  const nodeValues = useAppStore(state => state.opcUaNodeValues);

  // Maintenance Data
  const [serverTime, setServerTime] = useState<Date | null>(null);
  const [maintenanceNotes, setMaintenanceNotes] = useState<MaintenanceNote[]>([]);
  const [extensions, setExtensions] = useState<Record<string, number>>({});

  // Calendar and Date Filtering
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

  const [specialTasks, setSpecialTasks] = useState<SpecialTask[]>([]);

  // Callbacks
  const onNoteSubmitted = useCallback((newNote: MaintenanceNote) => {
    setMaintenanceNotes(prev => [...prev, newNote]);
  }, []);

  const fetchAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [configResponse, notesResponse, specialTasksResponse] = await Promise.all([
        fetch('/api/maintenance/config'),
        fetch('/api/maintenance/notes'),
        fetch('/api/maintenance/special-tasks')
      ]);

      if (configResponse.ok) {
        const config = await configResponse.json();
        setItems(config);
      } else {
        toast.error("Failed to fetch maintenance configuration.");
      }

      if (notesResponse.ok) {
        const data = await notesResponse.json();
        setMaintenanceNotes(data);
      } else {
        toast.error('Failed to fetch maintenance notes.');
      }

      if (specialTasksResponse.ok) {
        const tasks = await specialTasksResponse.json();
        setSpecialTasks(tasks);
      }

      const extensionsResponse = await fetch('/api/maintenance/extensions');
      if (extensionsResponse.ok) {
        const data = await extensionsResponse.json();
        setExtensions(data);
      }
    } catch (error) {
      toast.error('An error occurred while fetching maintenance data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Polling & Updates
  const checkPlcConnection = useCallback(async () => {
    if (!isPlcVisible) {
      setPlcStatus('disconnected');
      return;
    }
    try {
      const r = await fetch('/api/opcua/status');
      if (!r.ok) {
        setPlcStatus('disconnected');
        return;
      }
      const d = await r.json();
      const nS = d.connectionStatus;
      if (nS && ['online', 'offline', 'disconnected'].includes(nS)) {
        setPlcStatus(nS);
      } else {
        setPlcStatus('disconnected');
      }
    } catch (e) {
      setPlcStatus('disconnected');
    }
  }, [isPlcVisible]);

  const checkDbStatus = useCallback(async () => {
    if (!isDbVisible) {
      setDbStatus("disconnected");
      return;
    }
    try {
      const response = await fetch("/api/db-status", {
        method: "GET",
        headers: { Accept: "application/json" },
      });

      if (!response.ok) {
        setDbStatus("disconnected");
        return;
      }

      const data = await response.json();
      if (data && typeof data.status === "string") {
        setDbStatus(data.status === "online" ? "online" : "offline");
      } else {
        setDbStatus("disconnected");
      }
    } catch (error) {
      setDbStatus("disconnected");
    }
  }, [isDbVisible]);

  useEffect(() => {
    fetchAllData();
    checkPlcConnection();
    checkDbStatus();

    // Intervals
    const plcI = setInterval(checkPlcConnection, 15000);
    const dbInterval = setInterval(checkDbStatus, 30000);

    return () => {
      clearInterval(plcI);
      clearInterval(dbInterval);
    };
  }, [checkPlcConnection, checkDbStatus, fetchAllData, isPlcVisible, isDbVisible]);

  useEffect(() => {
    const fetchServerTime = async () => {
      try {
        const response = await fetch('/api/time');
        const data = await response.json();
        setServerTime(new Date(data.time));
      } catch (error) {
        console.error("Failed to fetch server time, using client time as fallback.", error);
        setServerTime(new Date());
      }
    };
    fetchServerTime();
    const interval = setInterval(fetchServerTime, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (Object.keys(nodeValues).length > 0) {
      setLastUpdateTime(Date.now());
    }
  }, [nodeValues]);

  useEffect(() => {
    const uc = () => setCurrentTime(new Date().toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, day: '2-digit', month: 'short', year: 'numeric' }));
    uc();
    const i = setInterval(uc, 1000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    const lagI = setInterval(() => {
      const cD = Date.now() - lastUpdateTime;
      setDelay(cD);
    }, 1000);
    return () => clearInterval(lagI);
  }, [lastUpdateTime]);

  // Derived Stats
  const totalDailyChecks = items.reduce((acc, item) => acc + item.quantity * item.timesPerDay, 0);

  // Filter notes based on selected date
  const filteredNotes = selectedDate
    ? maintenanceNotes.filter(note => isSameDay(new Date(note.timestamp), selectedDate))
    : [];

  // Todays completed checks (always for today for stats, or for selected date?)
  // Usually "Today's Status" implies strictly today. 
  // If we are viewing history, we might want to see that day's completion status.
  const displayDate = selectedDate || new Date();
  const completedChecksForDisplayDate = maintenanceNotes.filter(note => note.isScheduledCheck && isSameDay(new Date(note.timestamp), displayDate)).length;

  // Keep original logic for "Today's Completed Checks" which might be used for "Today's Overview" logic
  // But AdminView uses `todaysCompletedChecks` prop. Let's pass the one for the selected Date so the view updates to show history!
  const todaysCompletedChecks = completedChecksForDisplayDate;

  const handleWsStatusClick = () => {
    if (!isConnected) {
      connectWebSocket();
    }
  };

  const handleExport = () => {
    const dataToExport = filteredNotes.map(note => ({
      Timestamp: new Date(note.timestamp).toLocaleString(),
      "Device ID": note.deviceId,
      "Item Number": note.itemNumber,
      Author: note.author,
      Content: note.text || "",
      Tags: note.tags.join(", "),
      "Scheduled Check": note.isScheduledCheck ? "Yes" : "No"
    }));

    const csv = Papa.unparse(dataToExport);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, `maintenance_logs_${new Date().toISOString().split('T')[0]}.csv`);
    toast.success("Maintenance logs exported successfully!");
  };

  if (!currentUser || isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground animate-pulse">Loading Maintenance Module...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 md:p-8 transition-colors duration-300">
      <DashboardHeaderControl
        plcStatus={plcStatus}
        dbStatus={dbStatus}
        isConnected={isConnected}
        connectWebSocket={connectWebSocket}
        onClickWsStatus={handleWsStatusClick}
        currentTime={currentTime}
        delay={delay}
        version={VERSION}
      />

      <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {isToday(displayDate) ? "Today's Overview" : `Overview for ${displayDate.toLocaleDateString()}`}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={"outline"}
                className={cn(
                  "w-[240px] pl-3 text-left font-normal",
                  !selectedDate && "text-muted-foreground"
                )}
              >
                {selectedDate ? (
                  displayDate.toLocaleDateString()
                ) : (
                  <span>Pick a date</span>
                )}
                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={setSelectedDate}
                disabled={(date: Date) => date > new Date() || date < new Date("1900-01-01")}
                initialFocus
                className="rounded-md border shadow-lg"
              />
            </PopoverContent>
          </Popover>
          <Button variant="outline" onClick={handleExport} className="gap-2">
            <Download className="h-4 w-4" />
            Export Logs
          </Button>
        </div>
      </div>

      <main className="fade-in-up">
        {currentUser.role === UserRole.OPERATOR ? (
          <OperatorView
            items={items}
            totalDailyChecks={totalDailyChecks}
            todaysCompletedChecks={todaysCompletedChecks}
            maintenanceNotes={filteredNotes} // Pass filtered notes
            onNoteSubmitted={onNoteSubmitted}
            serverTime={serverTime}
            currentUser={currentUser}
            extensions={extensions}
            specialTasks={specialTasks}
            onUpdateSpecialTasks={setSpecialTasks}
            selectedDate={selectedDate || new Date()} // Pass selectedDate
          />
        ) : (
          <AdminView
            items={items}
            setItems={setItems}
            totalDailyChecks={totalDailyChecks}
            todaysCompletedChecks={todaysCompletedChecks}
            maintenanceNotes={filteredNotes} // Pass filtered notes for Daily Status
            allNotes={maintenanceNotes} // Pass ALL notes for logs/calendar
            setMaintenanceNotes={setMaintenanceNotes}
            serverTime={serverTime || new Date()}
            extensions={extensions}
            onRefresh={fetchAllData}
            specialTasks={specialTasks}
            setSpecialTasks={setSpecialTasks}
          />
        )}
      </main>
    </div>
  );
};

export default MaintenancePage;