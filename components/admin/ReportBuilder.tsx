"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { FileText, Plus, Trash2, Edit2, Play, Loader2, Save, Calendar, Mail } from "lucide-react";
import { toast } from "sonner";
import { ScheduledReport } from "@/types/reporting";
import { dataPoints } from "@/config/dataPoints";
import { Badge } from "@/components/ui/badge";
import { MultiSelect } from "@/components/ui/multi-select"; // Assuming generic helper exists or I use badges

export function ReportBuilder() {
    const [reports, setReports] = useState<ScheduledReport[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingReport, setEditingReport] = useState<Partial<ScheduledReport>>({});

    // Fetch Reports
    const fetchReports = async () => {
        setIsLoading(true);
        try {
            const res = await fetch('/api/reporting/config');
            if (res.ok) setReports(await res.json());
        } catch (e) {
            toast.error("Failed to load reports");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => { fetchReports(); }, []);

    // Save
    const handleSave = async () => {
        if (!editingReport.name || !editingReport.template || !editingReport.schedule?.time) {
            toast.error("Please fill in required fields (Name, Template, Time)");
            return;
        }

        const newReport: ScheduledReport = {
            id: editingReport.id || crypto.randomUUID(),
            name: editingReport.name,
            description: editingReport.description || "",
            enabled: editingReport.enabled ?? true,
            template: editingReport.template,
            schedule: {
                time: editingReport.schedule.time,
                days: editingReport.schedule.days || [1, 2, 3, 4, 5],
                cron: editingReport.schedule.cron
            },
            recipients: editingReport.recipients || [],
            createdAt: editingReport.createdAt || new Date(),
            updatedAt: new Date()
        };

        const updatedList = editingReport.id
            ? reports.map(r => r.id === newReport.id ? newReport : r)
            : [...reports, newReport];

        try {
            await fetch('/api/reporting/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedList)
            });
            setReports(updatedList);
            setIsDialogOpen(false);
            toast.success("Report saved");
        } catch (e) {
            toast.error("Failed to save report");
        }
    };

    // Delete
    const handleDelete = async (id: string) => {
        const updatedList = reports.filter(r => r.id !== id);
        try {
            await fetch('/api/reporting/config', {
                method: 'POST', body: JSON.stringify(updatedList)
            });
            setReports(updatedList);
            toast.success("Report deleted");
        } catch (e) { toast.error("Failed to delete"); }
    };

    // Test
    const handleTest = async (report: ScheduledReport) => {
        toast.info("Generating test report...");
        try {
            const res = await fetch('/api/reporting/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(report)
            });
            if (res.ok) toast.success("Test report sent successfully");
            else throw new Error();
        } catch (e) { toast.error("Test failed"); }
    };

    // Helpers for form
    const addRecipient = (email: string) => {
        if (!email.includes('@')) return;
        setEditingReport(prev => ({
            ...prev,
            recipients: [...(prev.recipients || []), email]
        }));
    };

    const removeRecipient = (idx: number) => {
        setEditingReport(prev => ({
            ...prev,
            recipients: prev.recipients?.filter((_, i) => i !== idx)
        }));
    };

    const toggleDay = (dayIndex: number) => {
        const currentDays = editingReport.schedule?.days || [];
        const newDays = currentDays.includes(dayIndex)
            ? currentDays.filter(d => d !== dayIndex)
            : [...currentDays, dayIndex].sort();

        setEditingReport(prev => ({
            ...prev,
            schedule: { ...prev.schedule, time: prev.schedule?.time || '09:00', days: newDays }
        }));
    };

    const insertPlaceholder = (placeholder: string) => {
        setEditingReport(prev => ({
            ...prev,
            template: (prev.template || '') + ` {{${placeholder}}} `
        }));
    };

    return (
        <Card className="w-full">
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2"><FileText className="w-5 h-5" /> Scheduled Reports</CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">Automate daily/weekly summary emails.</p>
                </div>
                <Button onClick={() => { setEditingReport({}); setIsDialogOpen(true); }}>
                    <Plus className="w-4 h-4 mr-2" /> New Report
                </Button>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Schedule</TableHead>
                            <TableHead>Recipients</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {reports.map(report => (
                            <TableRow key={report.id}>
                                <TableCell className="font-medium">
                                    {report.name}
                                    <div className="text-xs text-muted-foreground">{report.description}</div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-col gap-1 text-sm">
                                        <div className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {report.schedule.days.length === 7 ? "Daily" : `${report.schedule.days.length} days/week`}</div>
                                        <div className="font-mono text-xs bg-muted px-1 rounded w-fit">{report.schedule.time}</div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-wrap gap-1">
                                        {report.recipients.slice(0, 2).map((r, i) => (
                                            <Badge key={i} variant="outline" className="text-[10px]">{r}</Badge>
                                        ))}
                                        {report.recipients.length > 2 && <Badge variant="outline" className="text-[10px]">+{report.recipients.length - 2}</Badge>}
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <Badge variant={report.enabled ? "default" : "secondary"}>
                                        {report.enabled ? "Active" : "Disabled"}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                    <div className="flex justify-end gap-1">
                                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleTest(report)} title="Test Send">
                                            <Play className="w-3 h-3 text-emerald-600" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditingReport(report); setIsDialogOpen(true); }}>
                                            <Edit2 className="w-3 h-3" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:bg-red-50" onClick={() => handleDelete(report.id)}>
                                            <Trash2 className="w-3 h-3" />
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                        {reports.length === 0 && <TableRow><TableCell colSpan={5} className="text-center h-24 text-muted-foreground">No reports configured.</TableCell></TableRow>}
                    </TableBody>
                </Table>
            </CardContent>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{editingReport.id ? "Edit Report" : "Create Report"}</DialogTitle>
                    </DialogHeader>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                        {/* Left Column: Config */}
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Report Name</label>
                                <Input placeholder="e.g. Daily Power Summary" value={editingReport.name || ''} onChange={e => setEditingReport({ ...editingReport, name: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Description</label>
                                <Input placeholder="Optional internal note" value={editingReport.description || ''} onChange={e => setEditingReport({ ...editingReport, description: e.target.value })} />
                            </div>

                            <div className="p-4 border rounded-xl space-y-4">
                                <h4 className="font-semibold text-sm flex items-center gap-2"><Calendar className="w-4 h-4" /> Schedule</h4>
                                <div className="flex items-center gap-4">
                                    <Input type="time" className="w-32" value={editingReport.schedule?.time || '09:00'} onChange={e => setEditingReport({ ...editingReport, schedule: { ...editingReport.schedule!, time: e.target.value, days: editingReport.schedule?.days || [] } })} />
                                    <div className="flex items-center gap-2">
                                        <Switch checked={editingReport.enabled ?? true} onCheckedChange={c => setEditingReport({ ...editingReport, enabled: c })} />
                                        <span className="text-sm">Enabled</span>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
                                        <Badge
                                            key={i}
                                            variant={(editingReport.schedule?.days?.includes(i)) ? "default" : "outline"}
                                            className="cursor-pointer"
                                            onClick={() => toggleDay(i)}
                                        >
                                            {d}
                                        </Badge>
                                    ))}
                                </div>
                            </div>

                            <div className="p-4 border rounded-xl space-y-4">
                                <h4 className="font-semibold text-sm flex items-center gap-2"><Mail className="w-4 h-4" /> Recipients</h4>
                                <div className="flex gap-2">
                                    <Input id="new-recipient" placeholder="client@example.com" onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            addRecipient(e.currentTarget.value);
                                            e.currentTarget.value = '';
                                        }
                                    }} />
                                    <Button size="sm" onClick={() => {
                                        const el = document.getElementById('new-recipient') as HTMLInputElement;
                                        addRecipient(el.value);
                                        el.value = '';
                                    }}>Add</Button>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {editingReport.recipients?.map((email, i) => (
                                        <Badge key={i} variant="secondary" className="flex items-center gap-1">
                                            {email} <Trash2 className="w-3 h-3 cursor-pointer ml-1 text-muted-foreground hover:text-red-500" onClick={() => removeRecipient(i)} />
                                        </Badge>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Right Column: Template */}
                        <div className="space-y-4 flex flex-col h-full">
                            <div className="flex justify-between items-center">
                                <label className="text-sm font-medium">Message Template (Markdown)</label>
                                <span className="text-xs text-muted-foreground">Use placeholders for data</span>
                            </div>
                            <Textarea
                                className="flex-1 font-mono text-sm min-h-[300px]"
                                placeholder="Hello,\n\nThe system status is:\n- Power: {{Active Power}} kW\n- State: {{System State}}"
                                value={editingReport.template || ''}
                                onChange={e => setEditingReport({ ...editingReport, template: e.target.value })}
                            />

                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-muted-foreground">Available Data Points (Click to Insert)</label>
                                <div className="flex flex-wrap gap-1 h-32 overflow-y-auto border p-2 rounded-md bg-muted/30">
                                    {dataPoints.map(dp => (
                                        <Badge
                                            key={dp.id}
                                            variant="outline"
                                            className="cursor-pointer hover:bg-white text-[10px]"
                                            onClick={() => insertPlaceholder(dp.name)}
                                        >
                                            {dp.name}
                                        </Badge>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave}><Save className="w-4 h-4 mr-2" /> Save Report</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
