"use client";

import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/stores/appStore';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { toast } from 'sonner';
import { Loader2, Plus, Trash2, Calculator, Settings, PlayCircle, Bot, Wand2, Sparkles, MessageSquarePlus, Eye, Terminal, Check, ChevronsUpDown, X, Database, Search, Gauge, Box, Activity, ChevronRight, UserCog, LineChart, KeyRound } from 'lucide-react';
import { dataPoints as systemDataPoints } from '@/config/dataPoints';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { AIConfig, AiDataPointConfig, DEFAULT_AI_CONFIG, VirtualDataPoint, PROMPT_TEMPLATES } from '@/types/ai';

// --- SUB-COMPONENTS --- //

const VerticalTabTrigger = ({ active, onClick, icon: Icon, label, description }: any) => (
    <button
        onClick={onClick}
        className={cn(
            "w-full flex items-start text-left p-3 rounded-xl transition-all border border-transparent",
            active
                ? "bg-violet-50 border-violet-200 dark:bg-violet-900/20 dark:border-violet-800"
                : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
        )}
    >
        <div className={cn("p-2 rounded-lg mr-3", active ? "bg-violet-500 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500")}>
            <Icon size={18} />
        </div>
        <div>
            <div className={cn("font-semibold text-sm", active ? "text-violet-900 dark:text-violet-100" : "text-slate-700 dark:text-slate-300")}>{label}</div>
            <div className={cn("text-xs mt-0.5", active ? "text-violet-700 dark:text-violet-300" : "text-slate-500")}>{description}</div>
        </div>
        {active && <ChevronRight className="ml-auto mt-2 text-violet-500" size={16} />}
    </button>
);

export function AiConfigModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const { aiRequestCount, opcUaNodeValues } = useAppStore();
    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState<'general' | 'data' | 'virtual' | 'persona' | 'test'>('general');

    // CONFIG STATE
    const [config, setConfig] = useState<AIConfig>(DEFAULT_AI_CONFIG);

    // Search State for Data Tab
    const [searchQuery, setSearchQuery] = useState('');

    // Test Lab State
    const [testResult, setTestResult] = useState<any>(null);
    const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant', content: string }>>([]);
    const [chatInput, setChatInput] = useState('');
    const [isChatting, setIsChatting] = useState(false);

    useEffect(() => {
        if (isOpen) fetchConfig();
    }, [isOpen]);

    const runTest = async () => {
        setLoading(true);
        setTestResult(null);
        setChatMessages([]);
        try {
            // 1. Auto-save current config before test
            await fetch('/api/admin/ai-config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(config)
            });

            // 2. Trigger generation
            const res = await fetch('/api/ai/generate-message', { method: 'POST' });
            const data = await res.json();

            if (res.ok) {
                toast.success("Simulation Complete");
                setTestResult(data);
                // Seed chat history with the welcome message result
                const initialMsg = `## ${data.short_response}\n\n${data.detailed_insight}`;
                setChatMessages([{ role: 'assistant', content: initialMsg }]);
            } else {
                toast.error("Simulation Failed: " + data.message);
            }
        } catch (e) {
            toast.error("Connection Failed");
        } finally {
            setLoading(false);
        }
    };

    const handleSendChat = async () => {
        if (!chatInput.trim()) return;
        const userMsg = chatInput;
        setChatInput('');
        setIsChatting(true);

        // Optimistic UI
        const newHistory = [...chatMessages, { role: 'user' as const, content: userMsg }];
        setChatMessages(newHistory);

        try {
            // Build context data from enabled points
            const contextData: Record<string, any> = {};
            config.dataPoints.forEach(dp => {
                if (dp.includeInContext) {
                    contextData[dp.customLabel || dp.sourceId] = {
                        value: getLiveValue(dp.sourceId),
                        unit: dp.unit
                    };
                }
            });

            // Ensure AI is enabled for chat to work
            const chatConfig = { ...config, isAiEnabled: true };

            const res = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: newHistory,
                    userPrompt: userMsg,
                    contextData,
                    aiConfig: chatConfig  // Use config with AI enabled
                })
            });

            const data = await res.json();
            if (res.ok) {
                setChatMessages([...newHistory, { role: 'assistant', content: data.message }]);
            } else {
                toast.error("Chat Failed: " + (data.message || 'Unknown error'));
                setChatMessages([...newHistory, { role: 'assistant', content: "⚠️ Error: " + (data.message || data.error || 'Connection failed') }]);
            }

        } catch (e: any) {
            console.error("Admin chat error:", e);
            toast.error("Network Error: " + (e.message || 'Could not connect'));
        } finally {
            setIsChatting(false);
        }
    };

    const fetchConfig = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/ai-config');
            if (res.ok) {
                const data = await res.json();
                // Merge with default to ensure all fields exist
                setConfig({ ...DEFAULT_AI_CONFIG, ...data, persona: { ...DEFAULT_AI_CONFIG.persona, ...data.persona } });
            }
        } catch (e) {
            toast.error("Failed to load AI config");
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (silent = false) => {
        if (!silent) setLoading(true);
        try {
            const res = await fetch('/api/admin/ai-config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(config)
            });
            if (res.ok) {
                useAppStore.getState().setAiConfig(config);
                if (!silent) toast.success("AI Configuration Saved");
            } else {
                toast.error("Failed to save");
            }
        } catch (e) {
            toast.error("Error saving config");
        } finally {
            if (!silent) setLoading(false);
        }
    };

    // --- DATA TAB HELPERS ---
    const isDataPointEnabled = (id: string) => config.dataPoints.some(dp => dp.sourceId === id && dp.includeInContext);

    const updateDataPointConfig = (sourceId: string, updates: Partial<AiDataPointConfig>) => {
        setConfig(prev => {
            const exists = prev.dataPoints.find(dp => dp.sourceId === sourceId);
            let newPoints;
            if (exists) {
                newPoints = prev.dataPoints.map(dp => dp.sourceId === sourceId ? { ...dp, ...updates } : dp);
            } else {
                // Find system default to auto-populate unit
                const sysDefault = systemDataPoints.find(d => d.id === sourceId);
                newPoints = [...prev.dataPoints, {
                    sourceId,
                    isVirtual: false,
                    includeInContext: true,
                    factor: 1,
                    precision: 2,
                    unit: sysDefault?.unit,
                    customLabel: sysDefault?.name,
                    ...updates
                } as AiDataPointConfig];
            }
            // Filter out disabled ones if we want to clean up, but keeping them with includeInContext=false is better for persistence
            return { ...prev, dataPoints: newPoints };
        });
    };

    const toggleDataPoint = (id: string) => {
        const enabled = isDataPointEnabled(id);
        updateDataPointConfig(id, { includeInContext: !enabled });
    };

    const getLiveValue = (id: string) => {
        const sysDp = systemDataPoints.find(d => d.id === id);
        if (!sysDp) return "N/A";
        // Logic to find actual value from store based on node ID...
        // For now returning a placeholder or random for visual if not found
        // In a real scenario, map sysDp.nodeId to opcUaNodeValues[sysDp.nodeId]?.value
        return (Math.random() * 100).toFixed(1);
    };

    // --- RENDER ---
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-6xl h-[90vh] p-0 gap-0 bg-slate-50 dark:bg-slate-950 overflow-hidden flex flex-row">

                {/* SIDEBAR */}
                <div className="w-64 bg-white dark:bg-zinc-900 border-r border-slate-200 dark:border-zinc-800 p-4 flex flex-col gap-2">
                    <div className="flex items-center gap-3 px-2 mb-6">
                        <div className="h-8 w-8 bg-violet-600 rounded-lg flex items-center justify-center shadow-lg shadow-violet-500/30">
                            <Sparkles className="text-white h-5 w-5" />
                        </div>
                        <span className="font-bold text-lg tracking-tight">AI Studio</span>
                    </div>

                    <VerticalTabTrigger active={activeTab === 'general'} onClick={() => setActiveTab('general')} icon={Settings} label="General" description="Keys, Access, Toggles" />
                    <VerticalTabTrigger active={activeTab === 'data'} onClick={() => setActiveTab('data')} icon={Database} label="Data Sources" description="Select & Transform" />
                    <VerticalTabTrigger active={activeTab === 'virtual'} onClick={() => setActiveTab('virtual')} icon={Calculator} label="Virtual Points" description="Calculated Logic" />
                    <VerticalTabTrigger active={activeTab === 'persona'} onClick={() => setActiveTab('persona')} icon={UserCog} label="Persona" description="Tone & Behavior" />
                    <VerticalTabTrigger active={activeTab === 'test'} onClick={() => setActiveTab('test')} icon={PlayCircle} label="Test Lab" description="Verify Output" />

                    <div className="mt-auto">
                        <div className="bg-slate-100 dark:bg-zinc-800/50 p-3 rounded-xl border border-slate-200 dark:border-zinc-700">
                            <div className="flex justify-between items-center text-xs text-muted-foreground mb-2">
                                <span>API Usage</span>
                                <span>{aiRequestCount}/20</span>
                            </div>
                            <Progress value={(aiRequestCount / 20) * 100} className="h-1.5" />
                        </div>
                    </div>
                </div>

                {/* CONTENT AREA */}
                <div className="flex-1 flex flex-col h-full bg-slate-50/50 dark:bg-black/20">
                    <div className="p-6 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-bold">{
                                { general: 'General Settings', data: 'Data Configuration', virtual: 'Virtual Logic', persona: 'Persona Studio', test: 'Test Lab' }[activeTab]
                            }</h2>
                            <p className="text-muted-foreground text-sm">
                                {{
                                    general: 'Manage API keys and global visibility settings.',
                                    data: 'Choose which telemetry points the AI can see and how they are formatted.',
                                    virtual: 'Create new data points by combining existing ones with math.',
                                    persona: 'Fine-tune the personality and response style of your assistant.',
                                    test: 'Simulate user queries and verify AI responses.'
                                }[activeTab]}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Button variant="outline" onClick={onClose}><X className="mr-2 h-4 w-4" /> Cancel</Button>
                            <Button onClick={() => handleSave(false)} disabled={loading} className="bg-violet-600 hover:bg-violet-700">
                                {loading ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : <Check className="mr-2 h-4 w-4" />} Save Changes
                            </Button>
                        </div>
                    </div>

                    <ScrollArea className="flex-1 p-8">

                        {/* === GENERAl TAB === */}
                        {activeTab === 'general' && (
                            <div className="space-y-8 max-w-3xl">
                                <div className="space-y-4 p-5 bg-white dark:bg-zinc-900 rounded-xl border shadow-sm">
                                    <h3 className="font-semibold flex items-center gap-2"><KeyRound className="w-4 h-4 text-violet-500" /> API Configuration</h3>

                                    <div className="flex items-center justify-between p-3 bg-violet-50 dark:bg-violet-900/10 rounded-lg border border-violet-100 dark:border-violet-800">
                                        <div className="space-y-0.5">
                                            <Label>Enable AI Assistant</Label>
                                            <p className="text-xs text-muted-foreground">Master switch for all AI features</p>
                                        </div>
                                        <Switch checked={config.isAiEnabled} onCheckedChange={c => setConfig({ ...config, isAiEnabled: c })} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label>Plant Name</Label>
                                        <Input placeholder="E.g. Alpha Microgrid" value={config.plantName || ''} onChange={e => setConfig({ ...config, plantName: e.target.value })} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label>Google Gemini API Key</Label>
                                        <Input type="password" placeholder="Use Environment Variable (Recommended)" value={config.apiKey || ''} onChange={e => setConfig({ ...config, apiKey: e.target.value })} className="font-mono" />
                                        <p className="text-xs text-muted-foreground">Leave empty to use the server-side `GEMINI_API_KEY` environment variable.</p>
                                    </div>
                                </div>

                                <div className="space-y-4 p-5 bg-white dark:bg-zinc-900 rounded-xl border shadow-sm">
                                    <h3 className="font-semibold flex items-center gap-2"><Eye className="w-4 h-4 text-violet-500" /> Visibility & Features</h3>
                                    <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-lg">
                                        <div className="space-y-0.5">
                                            <Label>Show on Login Page</Label>
                                            <p className="text-xs text-muted-foreground">Display AI greeting and insights on the login screen.</p>
                                        </div>
                                        <Switch checked={config.showOnLogin} onCheckedChange={c => setConfig({ ...config, showOnLogin: c })} />
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-lg">
                                        <div className="space-y-0.5">
                                            <Label>Show on Dashboard</Label>
                                            <p className="text-xs text-muted-foreground">Enable the AI Chat widget on the main dashboard.</p>
                                        </div>
                                        <Switch checked={config.showOnDashboard} onCheckedChange={c => setConfig({ ...config, showOnDashboard: c })} />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* === DATA SOURCES TAB === */}
                        {activeTab === 'data' && (
                            <div className="space-y-6">
                                <div className="flex gap-4 mb-4">
                                    <div className="relative flex-1">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
                                        <Input placeholder="Search system data points..." className="pl-9" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            // Select all visible data points
                                            const visiblePoints = systemDataPoints.filter(dp =>
                                                dp.name.toLowerCase().includes(searchQuery.toLowerCase())
                                            );
                                            visiblePoints.forEach(dp => {
                                                updateDataPointConfig(dp.id, { includeInContext: true });
                                            });
                                            toast.success(`Selected ${visiblePoints.length} data points`);
                                        }}
                                    >
                                        <Check className="mr-2 h-4 w-4" /> Select All
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            // Deselect all visible data points
                                            const visiblePoints = systemDataPoints.filter(dp =>
                                                dp.name.toLowerCase().includes(searchQuery.toLowerCase())
                                            );
                                            visiblePoints.forEach(dp => {
                                                updateDataPointConfig(dp.id, { includeInContext: false });
                                            });
                                            toast.success(`Deselected ${visiblePoints.length} data points`);
                                        }}
                                    >
                                        <X className="mr-2 h-4 w-4" /> Deselect All
                                    </Button>
                                </div>

                                <div className="border rounded-xl bg-white dark:bg-zinc-900 overflow-hidden shadow-sm">
                                    <table className="w-full text-sm">
                                        <thead className="bg-slate-50 dark:bg-zinc-800 border-b">
                                            <tr className="text-left text-muted-foreground">
                                                <th className="p-4 w-[50px]">Enb</th>
                                                <th className="p-4">Data Point Name</th>
                                                <th className="p-4">AI Label (Override)</th>
                                                <th className="p-4 w-[100px]">Factor</th>
                                                <th className="p-4 w-[100px]">Unit</th>
                                                <th className="p-4 w-[120px] text-right">Live Preview</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                                            {systemDataPoints
                                                .filter(dp => dp.name.toLowerCase().includes(searchQuery.toLowerCase()))
                                                .map(dp => {
                                                    const conf: AiDataPointConfig = config.dataPoints.find(c => c.sourceId === dp.id) || { sourceId: dp.id, factor: 1, unit: dp.unit, precision: 2, includeInContext: false, customLabel: undefined };
                                                    const enabled = conf.includeInContext;

                                                    return (
                                                        <tr key={dp.id} className={cn("hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors", enabled ? "bg-violet-50/30 dark:bg-violet-900/10" : "")}>
                                                            <td className="p-4 text-center">
                                                                <Checkbox checked={enabled} onCheckedChange={() => toggleDataPoint(dp.id)} />
                                                            </td>
                                                            <td className="p-4 font-medium">
                                                                <div className="flex items-center gap-2">
                                                                    {/* <dp.icon className="h-4 w-4 text-slate-400" /> */}
                                                                    {dp.name}
                                                                </div>
                                                            </td>
                                                            <td className="p-4">
                                                                <Input
                                                                    disabled={!enabled}
                                                                    placeholder={dp.name}
                                                                    value={conf.customLabel || ''}
                                                                    onChange={(e) => updateDataPointConfig(dp.id, { customLabel: e.target.value })}
                                                                    className="h-8 text-xs bg-transparent border-transparent hover:border-slate-200 focus:bg-white focus:border-violet-500 transition-all"
                                                                />
                                                            </td>
                                                            <td className="p-4">
                                                                <Input
                                                                    type="number"
                                                                    disabled={!enabled}
                                                                    value={conf.factor}
                                                                    onChange={(e) => updateDataPointConfig(dp.id, { factor: parseFloat(e.target.value) })}
                                                                    className="h-8 w-20 text-xs text-center"
                                                                />
                                                            </td>
                                                            <td className="p-4">
                                                                <Input
                                                                    disabled={!enabled}
                                                                    value={conf.unit || ''}
                                                                    onChange={(e) => updateDataPointConfig(dp.id, { unit: e.target.value })}
                                                                    className="h-8 w-20 text-xs text-center"
                                                                />
                                                            </td>
                                                            <td className="p-4 text-right font-mono text-xs text-violet-600 dark:text-violet-400 font-bold">
                                                                {(parseFloat(getLiveValue(dp.id)) * (conf.factor || 1)).toFixed(conf.precision || 2)} {conf.unit}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* === VIRTUAL POINTS TAB === */}
                        {activeTab === 'virtual' && (
                            <div className="space-y-6 max-w-4xl">
                                {/* Header Actions */}
                                <div className="flex gap-4 items-center">
                                    <div className="flex-1">
                                        <h3 className="font-semibold text-lg">Virtual Data Points</h3>
                                        <p className="text-sm text-muted-foreground">Create calculated metrics from existing data points</p>
                                    </div>
                                    <div className="relative w-64">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
                                        <Input
                                            placeholder="Search virtual points..."
                                            className="pl-9"
                                            value={searchQuery}
                                            onChange={e => setSearchQuery(e.target.value)}
                                        />
                                    </div>
                                    <Button onClick={() => {
                                        const newVirtual: VirtualDataPoint = {
                                            id: `virtual_${Date.now()}`,
                                            name: `New Virtual Point`,
                                            unit: '',
                                            equation: []
                                        };
                                        setConfig({ ...config, virtualDataPoints: [...config.virtualDataPoints, newVirtual] });
                                    }}>
                                        <Plus className="mr-2 h-4 w-4" /> Add Virtual Point
                                    </Button>
                                </div>

                                {/* Virtual Points List */}
                                {config.virtualDataPoints.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                                        <div className="bg-slate-100 dark:bg-slate-800 p-4 rounded-full">
                                            <Calculator className="h-8 w-8 text-slate-400" />
                                        </div>
                                        <h3 className="text-lg font-semibold">No Virtual Points Yet</h3>
                                        <p className="text-muted-foreground max-w-md">
                                            Create calculated data points by combining existing sensors with mathematical operations.
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            Example: <code className="bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">Total Power = Solar Power + Generator Power</code>
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {config.virtualDataPoints
                                            .filter(vp => vp.name.toLowerCase().includes(searchQuery.toLowerCase()))
                                            .map((vp, idx) => {
                                                // Get the actual index in the unfiltered array for updates
                                                const actualIdx = config.virtualDataPoints.findIndex(p => p.id === vp.id);
                                                return (
                                                    <div key={vp.id} className="p-5 bg-white dark:bg-zinc-900 rounded-xl border shadow-sm">
                                                        <div className="flex items-start justify-between mb-4">
                                                            <div className="flex-1 grid grid-cols-2 gap-4">
                                                                <div>
                                                                    <Label className="text-xs">Point Name</Label>
                                                                    <Input
                                                                        value={vp.name}
                                                                        onChange={(e) => {
                                                                            const updated = [...config.virtualDataPoints];
                                                                            updated[idx].name = e.target.value;
                                                                            setConfig({ ...config, virtualDataPoints: updated });
                                                                        }}
                                                                        placeholder="e.g., Total Power"
                                                                        className="mt-1"
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <Label className="text-xs">Unit</Label>
                                                                    <Input
                                                                        value={vp.unit}
                                                                        onChange={(e) => {
                                                                            const updated = [...config.virtualDataPoints];
                                                                            updated[idx].unit = e.target.value;
                                                                            setConfig({ ...config, virtualDataPoints: updated });
                                                                        }}
                                                                        placeholder="e.g., kW"
                                                                        className="mt-1"
                                                                    />
                                                                </div>
                                                            </div>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="ml-2"
                                                                onClick={() => {
                                                                    const updated = config.virtualDataPoints.filter((_, i) => i !== idx);
                                                                    setConfig({ ...config, virtualDataPoints: updated });
                                                                }}
                                                            >
                                                                <Trash2 className="h-4 w-4 text-red-500" />
                                                            </Button>
                                                        </div>

                                                        {/* Equation Builder */}
                                                        <div className="space-y-3">
                                                            <Label className="text-xs">Equation Builder</Label>

                                                            {/* Current Equation Display */}
                                                            <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-lg border min-h-[60px] flex flex-wrap items-center gap-2">
                                                                {vp.equation.length === 0 ? (
                                                                    <span className="text-xs text-muted-foreground">Click data points and operators below to build equation</span>
                                                                ) : (
                                                                    vp.equation.map((item, eqIdx) => (
                                                                        <div key={eqIdx} className="inline-flex items-center gap-1 bg-white dark:bg-slate-700 px-2 py-1 rounded border">
                                                                            <span className="text-xs font-mono">
                                                                                {item.id === 'constant' ? item.val : systemDataPoints.find(dp => dp.id === item.id)?.name || item.id}
                                                                            </span>
                                                                            <button
                                                                                onClick={() => {
                                                                                    const updated = [...config.virtualDataPoints];
                                                                                    updated[idx].equation = updated[idx].equation.filter((_, i) => i !== eqIdx);
                                                                                    setConfig({ ...config, virtualDataPoints: updated });
                                                                                }}
                                                                                className="text-red-500 hover:text-red-700"
                                                                            >
                                                                                <X className="h-3 w-3" />
                                                                            </button>
                                                                        </div>
                                                                    ))
                                                                )}
                                                            </div>

                                                            {/* Operators */}
                                                            <div className="flex gap-2">
                                                                <span className="text-xs text-muted-foreground self-center">Operators:</span>
                                                                {['+', '-', '*', '/'].map(op => (
                                                                    <Button
                                                                        key={op}
                                                                        variant="outline"
                                                                        size="sm"
                                                                        className="h-8 w-8 p-0 font-mono font-bold"
                                                                        onClick={() => {
                                                                            const updated = [...config.virtualDataPoints];
                                                                            updated[idx].equation.push({ id: op, operator: op as any });
                                                                            setConfig({ ...config, virtualDataPoints: updated });
                                                                        }}
                                                                    >
                                                                        {op}
                                                                    </Button>
                                                                ))}
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="ml-auto"
                                                                    onClick={() => {
                                                                        const updated = [...config.virtualDataPoints];
                                                                        updated[idx].equation = [];
                                                                        setConfig({ ...config, virtualDataPoints: updated });
                                                                    }}
                                                                >
                                                                    <Trash2 className="h-3 w-3 mr-1" /> Clear
                                                                </Button>
                                                            </div>

                                                            {/* Data Point Selector */}
                                                            <div className="space-y-2">
                                                                <Label className="text-xs">Select Data Points:</Label>
                                                                <ScrollArea className="h-48 border rounded-lg p-2 bg-white dark:bg-slate-800">
                                                                    <div className="space-y-1">
                                                                        {systemDataPoints.map(dp => (
                                                                            <button
                                                                                key={dp.id}
                                                                                onClick={() => {
                                                                                    const updated = [...config.virtualDataPoints];
                                                                                    updated[idx].equation.push({
                                                                                        id: dp.id,
                                                                                        operator: '+' as any
                                                                                    });
                                                                                    setConfig({ ...config, virtualDataPoints: updated });
                                                                                }}
                                                                                className="w-full text-left p-2 rounded hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors group"
                                                                            >
                                                                                <div className="text-xs font-medium group-hover:text-violet-600">{dp.name}</div>
                                                                                <div className="text-[10px] text-muted-foreground">{dp.nodeId} • {dp.unit}</div>
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </ScrollArea>
                                                            </div>

                                                            {/* Example */}
                                                            <div className="text-xs text-muted-foreground bg-blue-50 dark:bg-blue-900/10 p-2 rounded">
                                                                <strong>Example:</strong> To calculate total power, click "Solar Power" → "+" → "Generator Power"
                                                            </div>
                                                        </div>

                                                        {/* Quick Formula Examples */}
                                                        <div className="mt-3 flex gap-2 flex-wrap">
                                                            <span className="text-xs text-muted-foreground">Quick formulas:</span>
                                                            <code className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">A + B</code>
                                                            <code className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">A - B</code>
                                                            <code className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">A * B</code>
                                                            <code className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">A / B</code>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                    </div>
                                )}

                                {/* Info Box */}
                                <div className="p-4 bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800 rounded-lg">
                                    <div className="flex gap-3">
                                        <Activity className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                                        <div>
                                            <h4 className="font-semibold text-sm text-blue-900 dark:text-blue-100">How Virtual Points Work</h4>
                                            <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                                                Virtual points are calculated in real-time from your existing telemetry. Once created, they appear in your Data Sources tab and can be included in AI context like any other data point. The AI will see them as regular metrics with calculated values.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* === PERSONA TAB === */}
                        {activeTab === 'persona' && (
                            <div className="space-y-6 max-w-4xl">
                                {/* Prompt Template Selector */}
                                <div className="p-5 bg-white dark:bg-zinc-900 rounded-xl border shadow-sm">
                                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                                        <Wand2 className="w-4 h-4 text-violet-500" />
                                        Quick Start Templates
                                    </h3>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                        {Object.entries(PROMPT_TEMPLATES).map(([key, template]) => (
                                            <button
                                                key={key}
                                                onClick={() => {
                                                    setConfig({
                                                        ...config,
                                                        systemPrompt: template.prompt,
                                                        persona: { ...config.persona, ...template.persona, customInstructions: config.persona.customInstructions }
                                                    });
                                                    toast.success(`Applied ${template.name} template`);
                                                }}
                                                className="p-4 text-left rounded-lg border-2 border-slate-200 dark:border-zinc-700 hover:border-violet-400 dark:hover:border-violet-600 transition-all group"
                                            >
                                                <div className="font-semibold text-sm mb-1 group-hover:text-violet-600">{template.name}</div>
                                                <div className="text-xs text-muted-foreground line-clamp-2">{template.description}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Personality Settings */}
                                    <div className="space-y-4 p-5 bg-white dark:bg-zinc-900 rounded-xl border shadow-sm">
                                        <h3 className="font-semibold mb-4">Personality Settings</h3>

                                        {/* Tone Selector */}
                                        <div className="space-y-2">
                                            <Label>Tone</Label>
                                            <Select value={config.persona.tone} onValueChange={(v: any) => setConfig({ ...config, persona: { ...config.persona, tone: v } })}>
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="technical">Technical</SelectItem>
                                                    <SelectItem value="professional">Professional</SelectItem>
                                                    <SelectItem value="scientific">Scientific</SelectItem>
                                                    <SelectItem value="friendly">Friendly</SelectItem>
                                                    <SelectItem value="casual">Casual</SelectItem>
                                                    <SelectItem value="executive">Executive</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {/* Language Style */}
                                        <div className="space-y-2">
                                            <Label>Language Style</Label>
                                            <Select value={config.persona.languageStyle} onValueChange={(v: any) => setConfig({ ...config, persona: { ...config.persona, languageStyle: v } })}>
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="concise">Concise</SelectItem>
                                                    <SelectItem value="detailed">Detailed</SelectItem>
                                                    <SelectItem value="bullet_points">Bullet Points</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {/* Use Emojis Toggle */}
                                        <div className="flex items-center justify-between p-3 bg-violet-50 dark:bg-violet-900/10 rounded-lg border border-violet-100 dark:border-violet-800">
                                            <div className="space-y-0.5">
                                                <Label>Use Emojis</Label>
                                                <p className="text-xs text-muted-foreground">Add emojis to responses</p>
                                            </div>
                                            <Switch checked={config.persona.useEmojis} onCheckedChange={v => setConfig({ ...config, persona: { ...config.persona, useEmojis: v } })} />
                                        </div>
                                    </div>

                                    {/* Response Sliders */}
                                    <div className="space-y-4 p-5 bg-white dark:bg-zinc-900 rounded-xl border shadow-sm">
                                        <h3 className="font-semibold mb-4">Response Tuning</h3>

                                        <div className="space-y-4">
                                            {/* Creativity */}
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-sm">
                                                    <Label>Creativity</Label>
                                                    <span className="text-muted-foreground">{config.persona.creativity.toFixed(1)}</span>
                                                </div>
                                                <Slider
                                                    value={[config.persona.creativity]}
                                                    min={0} max={1} step={0.1}
                                                    onValueChange={([v]) => setConfig({ ...config, persona: { ...config.persona, creativity: v } })}
                                                />
                                                <p className="text-xs text-muted-foreground">Lower = factual, Higher = creative</p>
                                            </div>

                                            {/* Verbosity */}
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-sm">
                                                    <Label>Verbosity</Label>
                                                    <span className="text-muted-foreground">{config.persona.verbosity}/10</span>
                                                </div>
                                                <Slider
                                                    value={[config.persona.verbosity]}
                                                    min={1} max={10} step={1}
                                                    onValueChange={([v]) => setConfig({ ...config, persona: { ...config.persona, verbosity: v } })}
                                                />
                                            </div>

                                            {/* Detail Level */}
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-sm">
                                                    <Label>Detail Level</Label>
                                                    <span className="text-muted-foreground">{config.persona.detailLevel}/10</span>
                                                </div>
                                                <Slider
                                                    value={[config.persona.detailLevel]}
                                                    min={1} max={10} step={1}
                                                    onValueChange={([v]) => setConfig({ ...config, persona: { ...config.persona, detailLevel: v } })}
                                                />
                                                <p className="text-xs text-muted-foreground">How thorough the analysis is</p>
                                            </div>

                                            {/* Technical Depth */}
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-sm">
                                                    <Label>Technical Depth</Label>
                                                    <span className="text-muted-foreground">{config.persona.technicalDepth}/10</span>
                                                </div>
                                                <Slider
                                                    value={[config.persona.technicalDepth]}
                                                    min={1} max={10} step={1}
                                                    onValueChange={([v]) => setConfig({ ...config, persona: { ...config.persona, technicalDepth: v } })}
                                                />
                                                <p className="text-xs text-muted-foreground">Complexity of technical terms</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* System Prompt */}
                                <div className="p-5 bg-white dark:bg-zinc-900 rounded-xl border shadow-sm">
                                    <h3 className="font-semibold mb-4">System Prompt</h3>
                                    <Label className="text-xs font-normal text-muted-foreground mb-2 block">
                                        Core instructions that define the AI's behavior
                                    </Label>
                                    <Textarea
                                        className="h-32 font-mono text-xs leading-relaxed resize-none"
                                        value={config.systemPrompt}
                                        onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
                                    />
                                </div>

                                {/* Custom Instructions */}
                                <div className="p-5 bg-white dark:bg-zinc-900 rounded-xl border shadow-sm">
                                    <h3 className="font-semibold mb-4">Custom Instructions</h3>
                                    <Label className="text-xs font-normal text-muted-foreground mb-2 block">
                                        Additional specific guidance (optional)
                                    </Label>
                                    <Textarea
                                        className="h-24 font-mono text-xs leading-relaxed resize-none"
                                        value={config.persona.customInstructions}
                                        onChange={(e) => setConfig({ ...config, persona: { ...config.persona, customInstructions: e.target.value } })}
                                        placeholder="e.g., Always mention battery state of charge in every response..."
                                    />
                                </div>
                            </div>
                        )}

                        {/* === TEST TAB === */}
                        {activeTab === 'test' && (
                            <div className="flex flex-col h-[calc(90vh-80px)] relative">
                                <ScrollArea className="flex-1 p-6 pb-24">
                                    <div className="max-w-3xl mx-auto space-y-6">
                                        {/* Status Cards - Compact */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="p-3 rounded-xl border bg-card text-card-foreground shadow-sm flex items-center justify-between">
                                                <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">AI Status</div>
                                                <div className="flex items-center gap-2 font-semibold text-sm">
                                                    <div className={cn("w-2 h-2 rounded-full", config.isAiEnabled ? "bg-green-500" : "bg-red-500")} />
                                                    {config.isAiEnabled ? "Enabled" : "Disabled"}
                                                </div>
                                            </div>
                                            <div className="p-3 rounded-xl border bg-card text-card-foreground shadow-sm flex items-center justify-between">
                                                <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Ctx Data</div>
                                                <div className="flex items-center gap-2 font-semibold text-sm">
                                                    <Database className="w-3 h-3 text-violet-500" />
                                                    {config.dataPoints.filter(d => d.includeInContext).length} Points
                                                </div>
                                            </div>
                                        </div>

                                        {/* Chat Interface */}
                                        <div className="flex flex-col gap-6">
                                            {!testResult && (
                                                <div className="flex flex-col items-center justify-center py-12 text-center space-y-4 opacity-70">
                                                    <div className="bg-slate-100 dark:bg-zinc-800 p-6 rounded-full">
                                                        <Bot className="h-10 w-10 text-slate-400" />
                                                    </div>
                                                    <div>
                                                        <p className="font-medium text-lg">Ready to Test</p>
                                                        <p className="text-sm text-muted-foreground">Run a simulation to verify your persona and data context.</p>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Debug Prompt info (only show for initial test) */}
                                            {testResult && (
                                                <div className="flex flex-col gap-2 items-end opacity-60 hover:opacity-100 transition-opacity mb-4">
                                                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                                                        <span>Initial System Prompt</span>
                                                        <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
                                                            <Terminal className="w-3 h-3" />
                                                        </div>
                                                    </div>
                                                    <div className="bg-slate-100 dark:bg-zinc-800 text-[10px] font-mono p-3 rounded-2xl rounded-tr-sm max-w-[90%] border shadow-sm whitespace-pre-wrap max-h-32 overflow-y-auto">
                                                        {testResult.debug_prompt || "Prompt reference unavailable"}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Chat History Loop */}
                                            {chatMessages.map((msg, i) => (
                                                <div key={i} className={cn("flex flex-col gap-2 animate-in fade-in slide-in-from-bottom-2", msg.role === 'user' ? "items-end" : "items-start")}>
                                                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                                                        {msg.role === 'assistant' && (
                                                            <div className="w-5 h-5 rounded-full bg-violet-600 flex items-center justify-center text-white">
                                                                <Bot className="w-3 h-3" />
                                                            </div>
                                                        )}
                                                        <span>{msg.role === 'user' ? 'You' : 'AV-Bot'}</span>
                                                        {msg.role === 'user' && (
                                                            <div className="w-5 h-5 rounded-full bg-slate-500 flex items-center justify-center text-white">
                                                                <UserCog className="w-3 h-3" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className={cn(
                                                        "p-4 rounded-2xl max-w-[90%] shadow-sm text-sm whitespace-pre-wrap",
                                                        msg.role === 'user'
                                                            ? "bg-slate-800 text-white rounded-tr-sm"
                                                            : "bg-violet-50 dark:bg-violet-900/10 border border-violet-100 dark:border-violet-800 rounded-tl-sm"
                                                    )}>
                                                        {msg.content}
                                                    </div>
                                                </div>
                                            ))}

                                            {isChatting && (
                                                <div className="flex items-start gap-2 animate-pulse">
                                                    <div className="w-8 h-8 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                                                        <Bot className="w-4 h-4 text-violet-500" />
                                                    </div>
                                                    <div className="text-xs text-muted-foreground pt-2">Tyhinking...</div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </ScrollArea>

                                {/* Sticky Bottom Action Bar */}
                                <div className="absolute bottom-0 left-0 right-0 p-4 border-t bg-background/95 backdrop-blur-sm flex items-center gap-4 z-10">
                                    {testResult ? (
                                        <div className="flex-1 flex gap-2">
                                            <Input
                                                placeholder="Reply to AI..."
                                                value={chatInput}
                                                onChange={(e) => setChatInput(e.target.value)}
                                                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                                                disabled={isChatting}
                                                className="bg-muted/50"
                                            />
                                            <Button size="icon" onClick={handleSendChat} disabled={isChatting || !chatInput.trim()}>
                                                {isChatting ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlayCircle className="w-4 h-4" />}
                                            </Button>
                                            <Button variant="outline" size="sm" onClick={() => setTestResult(null)} title="Reset Test">
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="w-full flex justify-between items-center">
                                            <div className="text-xs text-muted-foreground flex gap-4">
                                                <span>Creativity: <strong>{config.persona.creativity}</strong></span>
                                                <span>Verbosity: <strong>{config.persona.verbosity}</strong></span>
                                            </div>
                                            <Button onClick={runTest} disabled={loading} className="bg-violet-600 hover:bg-violet-700 min-w-[160px] shadow-lg shadow-violet-500/20">
                                                {loading ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : <PlayCircle className="w-4 h-4 mr-2" />}
                                                {loading ? "Simulating..." : "Run Test Simulation"}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                    </ScrollArea>
                </div>

            </DialogContent>
        </Dialog>
    );
}
