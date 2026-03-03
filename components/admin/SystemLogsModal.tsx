'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { getActivityLogs, clearActivityLogs_ONLY_FOR_DEMO, ActivityLogEntry } from '@/lib/activityLog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, RefreshCw, Search, FilterX, Download } from 'lucide-react';
import { useAppStore } from '@/stores/appStore';
import { UserRole } from '@/types/auth';
import { toast } from 'sonner';

// Helper component to display log details more nicely
const LogDetailsView: React.FC<{ details: Record<string, any> }> = ({ details }) => {
  if (Object.keys(details).length === 0) {
    return <p className="text-xs text-muted-foreground italic">No details provided.</p>;
  }
  return (
    <ul className="list-disc pl-5 space-y-0.5 text-xs">
      {Object.entries(details).map(([key, value]) => (
        <li key={key}>
          <span className="font-semibold">{key}:</span>{' '}
          {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)}
        </li>
      ))}
    </ul>
  );
};

interface SystemLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SystemLogsModal: React.FC<SystemLogsModalProps> = ({ isOpen, onClose }) => {
  const currentUser = useAppStore((state) => state.currentUser);
  const [allLogs, setAllLogs] = useState<ActivityLogEntry[]>([]); // Store all fetched logs
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtering and Searching State
  const [searchTerm, setSearchTerm] = useState('');
  const [actionTypeFilter, setActionTypeFilter] = useState('all');

  const fetchLogs = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetchedLogs = await getActivityLogs();
      setAllLogs(fetchedLogs.slice().reverse()); // Store latest first
    } catch (err) {
      console.error("Failed to fetch logs:", err);
      setError("Failed to load logs. Please try again.");
      toast.error("Log Fetch Error", { description: "Could not retrieve activity logs." });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen]);

  const uniqueActionTypes = useMemo(() => {
    const types = new Set(allLogs.map(log => log.actionType).filter(type => type && type.trim() !== ''));
    return Array.from(types).sort();
  }, [allLogs]);

  const filteredLogs = useMemo(() => {
    return allLogs.filter(log => {
      const searchTermLower = searchTerm.toLowerCase();
      const matchesActionType = actionTypeFilter && actionTypeFilter !== 'all' ? log.actionType === actionTypeFilter : true;
      const matchesSearchTerm = searchTerm ? (
        log.actionType.toLowerCase().includes(searchTermLower) ||
        (log.userName && log.userName.toLowerCase().includes(searchTermLower)) ||
        (log.userId && log.userId.toLowerCase().includes(searchTermLower)) ||
        (log.pageUrl && log.pageUrl.toLowerCase().includes(searchTermLower)) ||
        JSON.stringify(log.details).toLowerCase().includes(searchTermLower)
      ) : true;
      return matchesActionType && matchesSearchTerm;
    });
  }, [allLogs, searchTerm, actionTypeFilter]);

  const handleClearLogs = async () => {
    if (window.confirm("Are you sure you want to clear all activity logs? This action is for demonstration purposes and cannot be undone.")) {
      setIsLoading(true);
      try {
        await clearActivityLogs_ONLY_FOR_DEMO();
        toast.success("Logs Cleared", { description: "All demo activity logs have been cleared." });
        fetchLogs(); // Refresh logs (will be empty)
        setActionTypeFilter('all'); // Reset filter
        setSearchTerm(''); // Reset search
      } catch (e) {
        toast.error("Clear Logs Failed", { description: "Could not clear logs." });
        setIsLoading(false);
      }
    }
  };

  const resetFilters = () => {
    setActionTypeFilter('all');
    setSearchTerm('');
  };

  const exportLogs = (format: 'json' | 'csv') => {
    if (filteredLogs.length === 0) {
      toast.warning("No logs to export");
      return;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `system_logs_${timestamp}.${format}`;

    let content = '';
    let type = '';

    if (format === 'json') {
      content = JSON.stringify(filteredLogs, null, 2);
      type = 'application/json';
    } else {
      // CSV Header
      const headers = ['Timestamp', 'Action Type', 'User', 'Page', 'Details'];
      const rows = filteredLogs.map(log => [
        new Date(log.timestamp).toISOString(),
        log.actionType,
        `${log.userName} (${log.userRole})`,
        log.pageUrl || '',
        // Escape quotes for CSV
        `"${JSON.stringify(log.details).replace(/"/g, '""')}"`
      ]);
      content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      type = 'text/csv';
    }

    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };


  if (currentUser?.role !== UserRole.ADMIN) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0 overflow-hidden bg-slate-50 dark:bg-zinc-950">

        {/* Header */}
        <div className="p-6 border-b bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 flex items-start justify-between">
          <div>
            <DialogTitle className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
              System Activity Logs
              <span className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-xs px-2 py-0.5 rounded-full font-mono">
                {filteredLogs.length} Entries
              </span>
            </DialogTitle>
            <DialogDescription className="text-slate-500 dark:text-slate-400 mt-1">
              Monitor user actions, system events, and operational audit trails.
            </DialogDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => exportLogs('csv')} className="hidden sm:flex">
              <Download className="h-4 w-4 mr-2" /> Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportLogs('json')} className="hidden sm:flex">
              <Download className="h-4 w-4 mr-2" /> Export JSON
            </Button>
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="p-4 bg-slate-100/50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row gap-3 items-center sticky top-0 z-10">
          <div className="relative flex-grow w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              type="search"
              placeholder="Search details, users, or paging..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-10 w-full bg-white dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 focus:ring-slate-400"
            />
          </div>
          <Select value={actionTypeFilter} onValueChange={setActionTypeFilter}>
            <SelectTrigger className="w-full sm:w-[240px] h-10 bg-white dark:bg-zinc-950 border-slate-200 dark:border-zinc-800">
              <SelectValue placeholder="Filter by Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Action Types</SelectItem>
              {uniqueActionTypes.map(type => (
                <SelectItem key={type} value={type}>{type}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon"
            onClick={fetchLogs}
            disabled={isLoading}
            title="Refresh"
            className="h-10 w-10 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
          {(searchTerm || actionTypeFilter !== 'all') && (
            <Button variant="ghost" onClick={resetFilters} size="sm" className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/10">
              <FilterX className="h-4 w-4 mr-1.5" /> Clear
            </Button>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-grow overflow-y-auto p-4 sm:p-6 bg-slate-50/50 dark:bg-black/20">
          {isLoading && allLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 opacity-50">
              <RefreshCw className="h-10 w-10 animate-spin mb-4 text-slate-400" />
              <p>Loading records...</p>
            </div>
          ) : error ? (
            <div className="text-center text-red-500 py-20">{error}</div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-20 space-y-3">
              <div className="bg-slate-100 dark:bg-zinc-900 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-2">
                <FilterX className="h-8 w-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-medium text-slate-900 dark:text-slate-200">No logs found</h3>
              <p className="text-sm text-slate-500 max-w-xs mx-auto">
                {allLogs.length === 0 ? "Activity history is empty." : "Try adjusting your search or filters to see results."}
              </p>
              {allLogs.length > 0 && <Button variant="link" onClick={resetFilters}>Reset Filters</Button>}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLogs.map((log, index) => (
                <div
                  key={index}
                  className="group flex flex-col sm:flex-row gap-4 p-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 hover:shadow-md transition-all hover:border-slate-300 dark:hover:border-zinc-700"
                >
                  {/* Left: Time & Icon */}
                  <div className="flex sm:flex-col items-center sm:items-start gap-3 sm:w-32 min-w-32">
                    <div className="text-xs font-mono font-medium text-slate-500 dark:text-zinc-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleDateString()}
                    </div>
                    <div className="text-xs font-mono text-slate-400 dark:text-zinc-600 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </div>
                  </div>

                  {/* Middle: Main Content */}
                  <div className="flex-grow min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="font-semibold text-sm text-slate-900 dark:text-slate-200">
                        {log.actionType}
                      </div>
                      {log.pageUrl && <div className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 truncate max-w-[150px]">{log.pageUrl}</div>}
                    </div>

                    <div className="mb-2">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-medium text-slate-800 dark:text-slate-300">{log.userName || 'Unknown'}</span>
                        <span className="opacity-50">•</span>
                        <span className="uppercase text-[10px] tracking-wider opacity-70">{log.userRole}</span>
                      </div>
                    </div>

                    <div className="text-xs bg-slate-50 dark:bg-black/20 rounded-lg p-3 border border-slate-100 dark:border-zinc-800/50">
                      <LogDetailsView details={log.details || {}} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 flex justify-between items-center bg-slate-50/50 dark:bg-black/20">
          <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
            Displaying {filteredLogs.length} of {allLogs.length} records
          </div>
          <div className="flex gap-2 w-full sm:w-auto justify-end">
            {/* Mobile Export Buttons */}
            <span className="sm:hidden flex gap-2 mr-auto">
              <Button variant="ghost" size="icon" onClick={() => exportLogs('csv')}><Download className="h-4 w-4" /></Button>
            </span>

            {process.env.NODE_ENV === 'development' && (
              <Button variant="destructive" size="sm" onClick={handleClearLogs} disabled={isLoading} className="mr-2">
                <Trash2 className="mr-2 h-4 w-4" /> Clear (Dev)
              </Button>
            )}
            <Button onClick={onClose} size="sm">Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ... existing LogDetailsView ... (ensure it keeps working or is defined above if simplified in replace)
