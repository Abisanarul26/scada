
import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Trash2, Edit2, Plus, Bell, Play, Mail, MessageSquare, Download, CalendarClock, ListChecks, Zap } from "lucide-react";
import { toast } from 'sonner';
import { dataPoints } from "@/config/dataPoints";
import { NotificationRuleForm } from './NotificationRuleForm';
import { NotificationRule } from '@/types/notifications';

export function AlertRulesConfig() {
    const [rules, setRules] = useState<NotificationRule[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingRule, setEditingRule] = useState<Partial<NotificationRule> | undefined>(undefined);

    const fetchRules = async () => {
        setIsLoading(true);
        try {
            const res = await fetch('/api/alerts/config');
            if (res.ok) setRules(await res.json());
        } catch (e) {
            toast.error("Failed to load rules");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => { fetchRules(); }, []);

    const handleSave = async (data: Partial<NotificationRule>) => {
        const newRule: NotificationRule = {
            ...data,
            id: editingRule?.id || crypto.randomUUID(),
            createdAt: new Date(),
            updatedAt: new Date()
        } as NotificationRule;

        const updatedRules = editingRule
            ? rules.map(r => r.id === r.id ? (r.id === newRule.id ? newRule : r) : r)
            : [...rules, newRule];

        try {
            const res = await fetch('/api/alerts/config', {
                method: 'POST', body: JSON.stringify(updatedRules)
            });
            if (res.ok) {
                setRules(updatedRules);
                setIsDialogOpen(false);
                setEditingRule(undefined);
                toast.success("Rule Saved");
            }
        } catch (e) { toast.error("Failed to save"); }
    };

    const handleDelete = async (id: string) => {
        const updatedRules = rules.filter(r => r.id !== id);
        try {
            await fetch('/api/alerts/config', { method: 'POST', body: JSON.stringify(updatedRules) });
            setRules(updatedRules);
            toast.success("Rule Deleted");
        } catch (e) { toast.error("Failed to delete"); }
    };

    const handleTestRule = async (rule: NotificationRule) => {
        toast.info(`Testing rule: ${rule.name}...`);
        try {
            const res = await fetch('/api/alerts/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ruleId: rule.id })
            });

            if (res.ok) {
                toast.success("Test Alert Triggered! Check Active Alarms.");
            } else {
                throw new Error("API Error");
            }
        } catch (e) {
            toast.error("Test Failed. Ensure backend is running.");
        }
    };

    // Helper to get rule type icon
    const getRuleIcon = (type: string | undefined) => {
        switch (type) {
            case 'SCHEDULED': return <CalendarClock className="w-4 h-4 text-purple-500" />;
            case 'MULTI_CONDITION': return <ListChecks className="w-4 h-4 text-blue-500" />;
            default: return <Zap className="w-4 h-4 text-amber-500" />;
        }
    };

    return (
        <Card className="w-full">
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2"><Bell className="w-5 h-5" /> Alert Rules</CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">Configure automated monitoring rules.</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={() => { setEditingRule(undefined); setIsDialogOpen(true); }}>
                        <Plus className="w-4 h-4 mr-2" /> Add Rule
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Type</TableHead>
                            <TableHead>Rule Name</TableHead>
                            <TableHead>Monitored Points</TableHead>
                            <TableHead>Logic</TableHead>
                            <TableHead>Duration</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Controls</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rules.map(rule => (
                            <TableRow key={rule.id}>
                                <TableCell>{getRuleIcon(rule.type)}</TableCell>
                                <TableCell className="font-medium">{rule.name}</TableCell>
                                <TableCell className="max-w-[200px]">
                                    <div className="flex flex-wrap gap-1">
                                        {(rule.dataPointKeys || (rule.dataPointKey ? [rule.dataPointKey] : [])).slice(0, 3).map(id => (
                                            <span key={id} className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                                                {dataPoints.find(dp => dp.id === id)?.name || id}
                                            </span>
                                        ))}
                                        {(rule.dataPointKeys?.length || 0) > 3 && <span className="text-[10px] text-muted-foreground">+{rule.dataPointKeys!.length - 3} more</span>}
                                    </div>
                                </TableCell>
                                <TableCell>
                                    {rule.type === 'SCHEDULED' ? (
                                        <span className="text-xs">{rule.schedule?.time} ({rule.schedule?.days?.length} days)</span>
                                    ) : rule.type === 'MULTI_CONDITION' ? (
                                        <span className="text-xs">{rule.conditions?.length || 0} Conditions</span>
                                    ) : (
                                        <span className="text-xs">{rule.condition} {rule.thresholdValue}</span>
                                    )}
                                </TableCell>
                                <TableCell className="text-muted-foreground text-xs">{rule.duration ? `${rule.duration}s` : 'Instant'}</TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2">
                                        <span className={rule.enabled ? "text-green-600 font-medium text-xs" : "text-slate-400 text-xs"}>{rule.enabled ? 'Active' : 'Disabled'}</span>
                                        <div className="flex gap-1">
                                            {rule.sendEmail && <Mail className="w-3 h-3 text-indigo-500" />}
                                            {rule.sendSms && <MessageSquare className="w-3 h-3 text-green-500" />}
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell className="text-right">
                                    <div className="flex justify-end gap-1">
                                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleTestRule(rule)} title="Test Rule"><Play className="w-3 h-3 text-emerald-600" /></Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditingRule(rule); setIsDialogOpen(true); }}><Edit2 className="w-3 h-3" /></Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50" onClick={() => handleDelete(rule.id)}><Trash2 className="w-3 h-3" /></Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                        {rules.length === 0 && <TableRow><TableCell colSpan={7} className="text-center h-24 text-muted-foreground">No rules defined</TableCell></TableRow>}
                    </TableBody>
                </Table>
            </CardContent>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{editingRule ? 'Edit Monitor Rule' : 'Create Monitor Rule'}</DialogTitle>
                    </DialogHeader>
                    <NotificationRuleForm
                        initialData={editingRule}
                        onSubmit={handleSave}
                        onCancel={() => setIsDialogOpen(false)}
                        allDataPoints={dataPoints}
                    />
                </DialogContent>
            </Dialog>
        </Card>
    );
}
