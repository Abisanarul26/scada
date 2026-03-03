"use client";

import React, { useState } from 'react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Plus, Trash2, Calendar as CalendarIcon, AlertTriangle, CheckCircle2, XCircle, Camera } from "lucide-react";
import { SpecialTask } from '@/types/special-task';
import { MaintenanceNote } from "@/types/maintenance-note";
import { MaintenanceItem } from "@/types/maintenance";
import { ImagePreviewDialog } from "./ImagePreviewDialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface AdminSpecialTasksPanelProps {
    tasks: SpecialTask[];
    onUpdateTasks: (tasks: SpecialTask[]) => void;
    items?: MaintenanceItem[]; // Optional for now to avoid breaking if not passed immediately
}

export const AdminSpecialTasksPanel: React.FC<AdminSpecialTasksPanelProps> = ({ tasks, onUpdateTasks, items = [] }) => {
    // Form State
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [scheduledTime, setScheduledTime] = useState('');
    const [timeWindow, setTimeWindow] = useState(0);
    const [priority, setPriority] = useState<'normal' | 'high' | 'critical'>('normal');
    const [steps, setSteps] = useState<string[]>(['']);
    const [linkedItemIds, setLinkedItemIds] = useState<string[]>([]); // New state

    // Preview State
    const [previewTask, setPreviewTask] = useState<SpecialTask | null>(null);

    const handleAddStep = () => setSteps([...steps, '']);
    const handleRemoveStep = (index: number) => setSteps(steps.filter((_, i) => i !== index));
    const handleStepChange = (index: number, value: string) => {
        const newSteps = [...steps];
        newSteps[index] = value;
        setSteps(newSteps);
    };

    // Toggle item selection
    const toggleLinkedItem = (itemId: string) => {
        setLinkedItemIds(prev =>
            prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId]
        );
    };

    // Edit Mode State
    const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

    const handleEditTask = (task: SpecialTask) => {
        setEditingTaskId(task.id);
        setTitle(task.title);
        setDescription(task.description);
        setDate(new Date(task.scheduledDate));
        setScheduledTime(task.time || '');
        setTimeWindow(task.timeWindow || 0);
        setPriority(task.priority);
        setSteps(task.steps.length > 0 ? task.steps : ['']);
        setLinkedItemIds(task.linkedItemIds || []);

        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleClearForm = () => {
        setEditingTaskId(null);
        setTitle('');
        setDescription('');
        setDate(new Date());
        setScheduledTime('');
        setTimeWindow(0);
        setPriority('normal');
        setSteps(['']);
        setLinkedItemIds([]);
    };

    const handleCreateTask = async () => {
        if (!title || !date) {
            toast.error("Title and Date are required");
            return;
        }

        const validSteps = steps.filter(s => s.trim() !== '');

        const newTask: SpecialTask = {
            id: editingTaskId || crypto.randomUUID(), // Use existing ID if editing
            title,
            description,
            scheduledDate: format(date, 'yyyy-MM-dd'),
            time: scheduledTime || undefined,
            timeWindow: timeWindow > 0 ? timeWindow : undefined,
            priority,
            steps: validSteps,
            status: editingTaskId ? tasks.find(t => t.id === editingTaskId)?.status || 'pending' : 'pending',
            linkedItemIds // Save linked items
        };

        try {
            const res = await fetch('/api/maintenance/special-tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newTask)
            });

            if (res.ok) {
                toast.success(editingTaskId ? "Task Updated" : "Task Scheduled");

                // Update local state handles both add and update if ID matches
                const updatedTasks = editingTaskId
                    ? tasks.map(t => t.id === editingTaskId ? newTask : t)
                    : [...tasks, newTask];

                onUpdateTasks(updatedTasks);
                handleClearForm();
            } else {
                toast.error("Failed to save task");
            }
        } catch (e) {
            toast.error("Error saving task");
        }
    };

    const handleDeleteTask = async (id: string) => {
        if (!confirm("Are you sure you want to delete this task?")) return;

        try {
            const res = await fetch(`/api/maintenance/special-tasks?id=${id}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                toast.success("Task deleted");
                onUpdateTasks(tasks.filter(t => t.id !== id));
                if (editingTaskId === id) handleClearForm();
            } else {
                toast.error("Failed to delete task");
            }
        } catch (e) {
            toast.error("Error deleting task");
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Create Form */}
            <Card className="lg:col-span-1 h-fit lg:sticky lg:top-4">
                <CardHeader>
                    <CardTitle>{editingTaskId ? "Edit Task" : "Schedule New Task"}</CardTitle>
                    <CardDescription>{editingTaskId ? "Update task details below." : "Create a one-off maintenance task."}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div>
                        <Label>Task Title</Label>
                        <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Inspect Generator Housing" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="col-span-1">
                            <Label>Scheduled Date</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground")}>
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {date ? format(date, "PPP") : <span>Pick a date</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0">
                                    <Calendar mode="single" selected={date} onSelect={setDate} initialFocus />
                                </PopoverContent>
                            </Popover>
                        </div>
                        <div className="col-span-1">
                            <Label>Time (Optional)</Label>
                            <Input type="time" value={scheduledTime} onChange={e => setScheduledTime(e.target.value)} />
                        </div>
                    </div>

                    <div>
                        <Label>Time Window (Hours)</Label>
                        <Select value={timeWindow.toString()} onValueChange={(v) => setTimeWindow(parseInt(v))}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="0">Exact Time</SelectItem>
                                <SelectItem value="1">1 Hour</SelectItem>
                                <SelectItem value="2">2 Hours</SelectItem>
                                <SelectItem value="4">4 Hours</SelectItem>
                                <SelectItem value="8">8 Hours (Full Shift)</SelectItem>
                                <SelectItem value="24">24 Hours (All Day)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div>
                        <Label>Priority</Label>
                        <Select value={priority} onValueChange={(v: any) => setPriority(v)}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="normal">Normal</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                                <SelectItem value="critical">Critical</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Linked Items Config */}
                    <div className="space-y-2">
                        <Label>Link Checklist Items</Label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" role="combobox" className="w-full justify-between">
                                    {linkedItemIds.length > 0
                                        ? `${linkedItemIds.length} items linked`
                                        : "Select items..."}
                                    <Plus className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[300px] p-0" align="start">
                                <div className="p-2 max-h-[200px] overflow-y-auto">
                                    {items.length === 0 ? <p className="text-sm p-2 text-muted-foreground">No items configred.</p> : (
                                        items.map(item => (
                                            <div
                                                key={item.id}
                                                className={cn(
                                                    "flex items-center gap-2 p-2 rounded cursor-pointer hover:bg-muted text-sm",
                                                    linkedItemIds.includes(item.id) && "bg-blue-50 dark:bg-blue-900/20"
                                                )}
                                                onClick={() => toggleLinkedItem(item.id)}
                                            >
                                                <div className={cn("h-4 w-4 border rounded flex items-center justify-center", linkedItemIds.includes(item.id) && "bg-primary border-primary")}>
                                                    {linkedItemIds.includes(item.id) && <CheckCircle2 className="h-3 w-3 text-white" />}
                                                </div>
                                                <span>{item.name}</span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </PopoverContent>
                        </Popover>
                        {linkedItemIds.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                                {linkedItemIds.map(id => {
                                    const item = items.find(i => i.id === id);
                                    if (!item) return null;
                                    return (
                                        <Badge key={id} variant="secondary" className="text-xs font-normal">
                                            {item.name}
                                            <XCircle className="h-3 w-3 ml-1 cursor-pointer hover:text-red-500" onClick={() => toggleLinkedItem(id)} />
                                        </Badge>
                                    )
                                })}
                            </div>
                        )}
                    </div>

                    <div>
                        <Label>Description</Label>
                        <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Brief instructions..." />
                    </div>

                    <div>
                        <Label>Steps</Label>
                        {steps.map((step, idx) => (
                            <div key={idx} className="flex gap-2 mt-2">
                                <Input value={step} onChange={e => handleStepChange(idx, e.target.value)} placeholder={`Step ${idx + 1}`} />
                                <Button variant="ghost" size="icon" onClick={() => handleRemoveStep(idx)} disabled={steps.length === 1}>
                                    <Trash2 className="h-4 w-4 text-red-500" />
                                </Button>
                            </div>
                        ))}
                        <Button variant="outline" size="sm" onClick={handleAddStep} className="mt-2 w-full">
                            <Plus className="h-3 w-3 mr-2" /> Add Step
                        </Button>
                    </div>

                    <div className="flex gap-2">
                        {editingTaskId && (
                            <Button variant="outline" onClick={handleClearForm} className="flex-1">Cancel</Button>
                        )}
                        <Button onClick={handleCreateTask} className="flex-1">
                            {editingTaskId ? "Update Task" : "Schedule Task"}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* List View */}
            <Card className="lg:col-span-2">
                <CardHeader>
                    <CardTitle>Scheduled Tasks</CardTitle>
                    <CardDescription>Manage upcoming and past special maintenance tasks.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        {tasks.length === 0 ? (
                            <p className="text-muted-foreground text-center py-8">No tasks scheduled.</p>
                        ) : (
                            tasks.sort((a, b) => new Date(b.scheduledDate).getTime() - new Date(a.scheduledDate).getTime()).map(task => (
                                <div key={task.id} className={cn(
                                    "flex items-start justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors gap-3",
                                    editingTaskId === task.id && "border-primary bg-primary/5"
                                )}>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2 mb-1">
                                            <h4 className="font-semibold truncate">{task.title}</h4>
                                            <Badge variant={task.priority === 'critical' ? 'destructive' : task.priority === 'high' ? 'secondary' : 'outline'}>
                                                {task.priority}
                                            </Badge>
                                            <Badge variant="outline" className={cn(
                                                "capitalize",
                                                task.status === 'completed' ? "bg-green-100 text-green-800 border-green-200" :
                                                    task.status === 'missed' ? "bg-red-100 text-red-800 border-red-200" : "bg-yellow-100 text-yellow-800 border-yellow-200"
                                            )}>
                                                {task.status}
                                            </Badge>
                                        </div>
                                        <div className="text-sm text-muted-foreground mb-2 flex flex-wrap gap-x-2">
                                            <span>Due: {format(new Date(task.scheduledDate), 'PPP')}</span>
                                            {task.time && <span>at {task.time}</span>}
                                            {task.timeWindow && <span>(+{task.timeWindow}h)</span>}
                                        </div>
                                        <p className="text-sm line-clamp-2">{task.description}</p>

                                        {/* Linked Items Preview */}
                                        {task.linkedItemIds && task.linkedItemIds.length > 0 && (
                                            <div className="flex flex-wrap gap-1 mt-2">
                                                {task.linkedItemIds.map(id => {
                                                    const item = items.find(i => i.id === id);
                                                    if (!item) return null;
                                                    return (
                                                        <Badge key={id} variant="secondary" className="text-[10px] h-5 px-1.5 font-normal">
                                                            {item.name}
                                                        </Badge>
                                                    )
                                                })}
                                            </div>
                                        )}

                                        {task.status === 'completed' && (
                                            <div className="mt-3 text-xs bg-green-50 p-2 rounded border border-green-100">
                                                <div className="flex items-center gap-1 font-medium text-green-700">
                                                    <CheckCircle2 className="h-3 w-3" /> Completed by {task.completedBy} at {task.completedAt ? format(new Date(task.completedAt), 'PP p') : ''}
                                                </div>
                                                {task.completionNote && <p className="mt-1 text-green-600">Note: {task.completionNote}</p>}
                                            </div>
                                        )}
                                        {task.status === 'completed' && (task.completionImage || (task.capturedImages && task.capturedImages.length > 0)) && (
                                            <div className="mt-2 flex items-center gap-2">
                                                <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setPreviewTask(task)}>
                                                    <Camera className="w-3 h-3" /> View Proof
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex flex-col gap-2 shrink-0">
                                        <Button variant="ghost" size="sm" onClick={() => handleEditTask(task)}>
                                            Edit
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => handleDeleteTask(task.id)} className="text-muted-foreground hover:text-red-500">
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </CardContent>
            </Card>

            <ImagePreviewDialog
                isOpen={!!previewTask}
                onClose={() => setPreviewTask(null)}
                note={previewTask ? {
                    id: previewTask.id,
                    deviceId: 'special-task',
                    itemNumber: 0,
                    timestamp: previewTask.completedAt!,
                    author: previewTask.completedBy!,
                    text: previewTask.completionNote || previewTask.description,
                    imageFilename: previewTask.completionImage || (previewTask.capturedImages && previewTask.capturedImages.length > 0 ? previewTask.capturedImages[0].filename : undefined),
                    isScheduledCheck: false,
                    tags: []
                } : null}
                items={[]}
                getImageUrl={(note) => `/api/maintenance/image/${format(new Date(note.timestamp), 'yyyy-MM-dd')}/${note.imageFilename}`}
            />
        </div>
    );
};
