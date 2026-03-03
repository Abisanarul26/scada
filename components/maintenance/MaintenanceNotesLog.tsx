"use client";

import React, { useState, useEffect } from 'react';
import { MaintenanceNote } from '@/types/maintenance-note';
import { MaintenanceItem } from '@/types/maintenance';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { saveAs } from 'file-saver';
import { format } from 'date-fns';
import { ImagePreviewDialog } from './ImagePreviewDialog';

interface MaintenanceNotesLogProps {
  items: MaintenanceItem[];
  initialNotes: MaintenanceNote[];
}

export const MaintenanceNotesLog: React.FC<MaintenanceNotesLogProps> = ({ items, initialNotes }) => {
  // Show ALL notes, sorted by timestamp desc by default
  const [notes, setNotes] = useState<MaintenanceNote[]>(initialNotes.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
  const [filteredNotes, setFilteredNotes] = useState<MaintenanceNote[]>(initialNotes);
  const [deviceFilter, setDeviceFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [previewNote, setPreviewNote] = useState<MaintenanceNote | null>(null);

  useEffect(() => {
    setNotes(initialNotes.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    setFilteredNotes(initialNotes);
  }, [initialNotes]);

  useEffect(() => {
    let newFilteredNotes = notes;
    if (deviceFilter && deviceFilter !== 'all') {
      newFilteredNotes = newFilteredNotes.filter(note => note.deviceId === deviceFilter);
    }
    if (typeFilter && typeFilter !== 'all') {
      if (typeFilter === 'scheduled') newFilteredNotes = newFilteredNotes.filter(n => n.isScheduledCheck);
      else if (typeFilter === 'special') newFilteredNotes = newFilteredNotes.filter(n => n.tags?.includes('special-task'));
      else if (typeFilter === 'note') newFilteredNotes = newFilteredNotes.filter(n => !n.isScheduledCheck && !n.tags?.includes('special-task'));
    }
    setFilteredNotes(newFilteredNotes);
  }, [deviceFilter, typeFilter, notes]);

  const getDeviceName = (deviceId: string) => {
    if (deviceId === 'special-task') return 'Special Task';
    const item = items.find(item => item.id === deviceId);
    return item ? item.name : deviceId;
  };

  const getTypeLabel = (note: MaintenanceNote) => {
    if (note.tags?.includes('special-task')) return <span className="bg-amber-100 text-amber-800 text-xs px-2 py-1 rounded dark:bg-amber-900/30 dark:text-amber-300">Special</span>;
    if (note.isScheduledCheck) return <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded dark:bg-blue-900/30 dark:text-blue-300">Scheduled</span>;
    return <span className="bg-slate-100 text-slate-800 text-xs px-2 py-1 rounded dark:bg-slate-800 dark:text-slate-300">Note</span>;
  }

  const getImageUrl = (note: MaintenanceNote) => {
    if (!note.imageFilename) return null;
    return `/api/maintenance/image/${format(new Date(note.timestamp), 'yyyy-MM-dd')}/${encodeURIComponent(note.imageFilename)}`;
  }

  const exportToCSV = () => {
    const csvRows: string[][] = [
      ['Timestamp', 'Type', 'Device', 'Item #', 'Tags', 'Note', 'Author', 'Image Filename'],
      ...filteredNotes.map(note => [
        format(new Date(note.timestamp), 'yyyy-MM-dd HH:mm:ss'),
        note.tags?.includes('special-task') ? 'Special' : note.isScheduledCheck ? 'Scheduled' : 'Note',
        getDeviceName(note.deviceId),
        note.itemNumber.toString(),
        note.tags ? note.tags.join(', ') : '',
        note.text || '',
        note.author || '',
        note.imageFilename || '',
      ])
    ];

    const csvContent = csvRows.map(e => e.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    saveAs(blob, 'maintenance_logs.csv');
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4 mb-4">
        <div className="flex items-center gap-2">
          <Select onValueChange={setDeviceFilter} value={deviceFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All Devices" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Devices</SelectItem>
              {items.map(item => (
                <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
              ))}
              <SelectItem value="special-task">Special Tasks</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Select onValueChange={setTypeFilter} value={typeFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="scheduled">Scheduled Check</SelectItem>
              <SelectItem value="special">Special Task</SelectItem>
              <SelectItem value="note">General Note</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button onClick={exportToCSV} variant="outline" className="ml-auto">Export CSV</Button>
      </div>

      <div className="rounded-md border shadow-sm bg-white dark:bg-slate-950 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[180px]">Timestamp</TableHead>
              <TableHead className="w-[100px]">Type</TableHead>
              <TableHead>Device / Task</TableHead>
              <TableHead>Note / Description</TableHead>
              <TableHead>Author</TableHead>
              <TableHead className="text-right">Proof</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredNotes.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">
                  No logs found matching your filters.
                </TableCell>
              </TableRow>
            )}
            {filteredNotes.map(note => (
              <TableRow key={note.id}>
                <TableCell className="font-mono text-xs">{format(new Date(note.timestamp), 'yyyy-MM-dd HH:mm')}</TableCell>
                <TableCell>{getTypeLabel(note)}</TableCell>
                <TableCell className="font-medium">{getDeviceName(note.deviceId)}</TableCell>
                <TableCell className="max-w-[300px] truncate" title={note.text}>{note.text || '-'}</TableCell>
                <TableCell>{note.author || 'System'}</TableCell>
                <TableCell className="text-right">
                  {note.imageFilename && (
                    <div className="flex justify-end">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getImageUrl(note)!}
                        alt="thumbnail"
                        className="w-10 h-10 object-cover cursor-pointer rounded border hover:scale-150 transition-transform origin-right z-10 relative bg-background"
                        onClick={() => setPreviewNote(note)}
                      />
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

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
