

import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Bot, BrainCircuit, Activity, FileText, Send, User as UserIcon, X, Plus, ChevronDown, ChevronUp, Search, Settings2, Maximize2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TextGenerateEffect } from '@/components/ui/text-generate-effect';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { useAppStore } from '@/stores/appStore';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';

interface AIChatCardProps {
    className?: string;
}

const SUGGESTIONS = [
    { label: "Analyze Maintenance", prompt: "When is the next scheduled maintenance for the generator?" },
    { label: "Predict Degradation", prompt: "Analyze the battery degradation trend over the last month." },
    { label: "Future Outlook", prompt: "What is the expected power generation for tomorrow based on weather?" },
    { label: "Weather Impact", prompt: "How is the current cloud cover affecting solar efficiency?" }
];

export function AIChatCard({ className }: AIChatCardProps) {
    const {
        chatHistory,
        sendChatPrompt,
        isChatSending,
        aiRequestCount,
        // clearChatHistory, // Unused
        // aiConfig, // Unused
        aiDailyBriefing
    } = useAppStore();

    const [input, setInput] = useState("");
    const [isExpanded, setIsExpanded] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const [showAddData, setShowAddData] = useState(false);
    const [isVisible, setIsVisible] = useState(false); // Hidden by default
    const [isDismissed, setIsDismissed] = useState(false);

    // Data Point Addition State
    const [isExpertMode, setIsExpertMode] = useState(false);
    const [newDataPoint, setNewDataPoint] = useState({
        name: '',
        unit: '',
        factor: '1',
        precision: '1'
    });

    // Auto-scroll to bottom of chat
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [chatHistory, isExpanded]);

    // Visibility Logic: Show if there is a briefing and not dismissed
    useEffect(() => {
        if (aiDailyBriefing?.shortInsight && !isDismissed) {
            setIsVisible(true);
        } else if (!aiDailyBriefing?.shortInsight) {
            setIsVisible(false);
        }
    }, [aiDailyBriefing, isDismissed]);

    const handleSend = async () => {
        if (!input.trim()) return;
        const msg = input;
        setInput("");
        await sendChatPrompt(msg);
        // Ensure visible when interacting
        setIsVisible(true);
        setIsDismissed(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleAddDataPoint = () => {
        toast.info("Data Point Added", {
            description: `${newDataPoint.name} added to analysis context.`
        });
        setShowAddData(false);
        setNewDataPoint({ name: '', unit: '', factor: '1', precision: '1' });
    };

    const remainingRequests = 20 - (aiRequestCount || 0);

    // Helper to fix prompt sending
    async function handleSendWithPrompt(prompt: string) {
        if (isChatSending) return;
        await sendChatPrompt(prompt);
        setIsVisible(true);
        setIsDismissed(false);
    }

    // If completely hidden (no insight + dismissed or default), we might return null or a small launcher?
    // User requirement: "until is shows some insights hide the card".
    // We'll return null to completely hide it from the layout flow if invisible.
    if (!isVisible) return null;

    return (
        <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className={cn("w-full mb-6", className)}
        >
            <Card className="overflow-hidden border border-white/20 shadow-2xl bg-black/40 backdrop-blur-xl dark:bg-black/60 transition-all duration-500 group hover:shadow-violet-500/10 hover:border-violet-500/30">
                {/* Premium Gradient Border Effect via pseudo-elements or inner divs */}
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500 to-transparent opacity-50" />
                <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-fuchsia-500 to-transparent opacity-50" />

                <CardContent className="p-0 relative z-10">
                    {/* Header Section */}
                    <div className="p-4 border-b border-white/10 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className={cn(
                                "relative p-2 rounded-xl transition-all duration-700 shadow-lg group-hover:scale-110",
                                isChatSending
                                    ? "bg-gradient-to-tr from-amber-400 to-orange-500 rotate-180"
                                    : "bg-gradient-to-tr from-violet-600 via-purple-600 to-fuchsia-600 shadow-violet-500/30"
                            )}>
                                {isChatSending ? (
                                    <BrainCircuit className="h-5 w-5 text-white animate-pulse" />
                                ) : (
                                    <Bot className="h-5 w-5 text-white" />
                                )}
                                <div className="absolute inset-0 rounded-xl bg-white/20 blur-sm opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                            <div>
                                <h3 className="font-bold text-sm sm:text-base text-white flex items-center gap-2 tracking-tight">
                                    AI Insight
                                    <Badge variant="outline" className="text-[10px] h-5 px-1.5 bg-violet-500/10 text-violet-300 border-violet-500/30">
                                        Beta
                                    </Badge>
                                </h3>
                                <div className="flex items-center gap-2 text-[10px] text-slate-400 font-medium">
                                    <span className={cn("flex items-center gap-1", remainingRequests < 5 ? "text-red-400" : "text-emerald-400")}>
                                        <Activity className="h-3 w-3" />
                                        {remainingRequests} left
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-1">
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                                onClick={() => setShowAddData(!showAddData)}
                                title="Add Data Point"
                            >
                                <Plus className="h-4 w-4" />
                            </Button>
                            <Dialog open={isExpanded} onOpenChange={setIsExpanded}>
                                <DialogTrigger asChild>
                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
                                        <Maximize2 className="h-4 w-4" />
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0 gap-0 border-none bg-slate-950/95 backdrop-blur-xl text-white shadow-2xl">
                                    <DialogHeader className="p-5 border-b border-white/10 bg-black/20">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 rounded-lg bg-violet-600/20 text-violet-400">
                                                    <Bot className="w-6 h-6" />
                                                </div>
                                                <div>
                                                    <DialogTitle className="text-lg">AV-Bot Assistant</DialogTitle>
                                                    <p className="text-sm text-slate-400">Deep analysis & historical context</p>
                                                </div>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 rounded-full hover:bg-white/10 text-slate-400 hover:text-white"
                                                onClick={() => setIsExpanded(false)}
                                            >
                                                <X className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </DialogHeader>

                                    {/* Expanded Chat Area */}
                                    <div className="flex-1 overflow-hidden flex flex-col relative w-full">
                                        {/* Background Grid */}
                                        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]" />

                                        <ScrollArea className="flex-1 p-6 z-10">
                                            <div className="space-y-8 max-w-3xl mx-auto">
                                                {chatHistory.length === 0 && (
                                                    <div className="text-center text-slate-500 py-20">
                                                        <Bot className="w-16 h-16 mx-auto mb-6 opacity-20" />
                                                        <p className="text-lg">Ready to analyze your microgrid data.</p>
                                                    </div>
                                                )}
                                                {chatHistory.map((msg, idx) => (
                                                    <div key={idx} className={cn("flex gap-4 group", msg.role === 'user' ? "justify-end" : "justify-start")}>
                                                        {msg.role === 'assistant' && (
                                                            <div className="w-8 h-8 rounded-full bg-violet-900/50 border border-violet-800 flex items-center justify-center shrink-0 shadow-lg shadow-violet-900/20">
                                                                <Bot className="w-4 h-4 text-violet-300" />
                                                            </div>
                                                        )}
                                                        <div className={cn(
                                                            "rounded-2xl px-5 py-3.5 max-w-[85%] text-sm shadow-md transition-all",
                                                            msg.role === 'user'
                                                                ? "bg-violet-600 text-white rounded-br-sm"
                                                                : "bg-slate-900/80 border border-white/10 text-slate-200 rounded-bl-sm group-hover:border-violet-500/30"
                                                        )}>
                                                            <div className="prose prose-invert prose-sm max-w-none">
                                                                <ReactMarkdown>{msg.content}</ReactMarkdown>
                                                            </div>
                                                            <span className="text-[10px] opacity-40 block mt-2 text-right">
                                                                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                            </span>
                                                        </div>
                                                        {msg.role === 'user' && (
                                                            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                                                                <UserIcon className="w-4 h-4 text-slate-400" />
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                                {isChatSending && (
                                                    <div className="flex gap-4 justify-start">
                                                        <div className="w-8 h-8 rounded-full bg-violet-900/50 border border-violet-800 flex items-center justify-center">
                                                            <Activity className="w-4 h-4 text-violet-400 animate-spin" />
                                                        </div>
                                                        <div className="bg-slate-900/80 border border-white/10 px-6 py-4 rounded-2xl rounded-bl-sm">
                                                            <div className="flex gap-1.5 grayscale opacity-70">
                                                                <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                                                <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                                                <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </ScrollArea>
                                    </div>
                                    <div className="p-5 border-t border-white/10 bg-black/40 backdrop-blur">
                                        <div className="flex gap-3 max-w-3xl mx-auto">
                                            <Input
                                                placeholder="Ask AV-Bot about system anomalies, efficiency, or predictions..."
                                                value={input}
                                                onChange={(e) => setInput(e.target.value)}
                                                onKeyDown={handleKeyDown}
                                                disabled={isChatSending || remainingRequests <= 0}
                                                className="flex-1 bg-white/5 border-white/10 focus-visible:ring-violet-500 text-white placeholder:text-slate-500"
                                            />
                                            <Button onClick={handleSend} disabled={isChatSending || !input.trim() || remainingRequests <= 0} size="icon" className="bg-violet-600 hover:bg-violet-700 w-10 h-10 shadow-lg shadow-violet-600/20">
                                                <Send className="w-5 h-5" />
                                            </Button>
                                        </div>
                                    </div>
                                </DialogContent>
                            </Dialog>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 rounded-full hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"
                                onClick={() => setIsDismissed(true)}
                                title="Dismiss Insight"
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>

                    {/* Add Data Point Section (Inline) */}
                    <AnimatePresence>
                        {showAddData && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="border-b border-white/10 bg-white/5 overflow-hidden"
                            >
                                <div className="p-3 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Add Context Data</h4>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] text-slate-500 mr-1">Expert Mode</span>
                                            <Button
                                                variant={isExpertMode ? "default" : "outline"}
                                                size="sm"
                                                className="h-5 text-[10px] px-2 border-white/10 bg-white/5 hover:bg-white/10 text-slate-300"
                                                onClick={() => setIsExpertMode(!isExpertMode)}
                                            >
                                                {isExpertMode ? "ON" : "OFF"}
                                            </Button>
                                            <Button variant="ghost" size="sm" className="h-5 w-5 p-0 hover:text-white" onClick={() => setShowAddData(false)}>
                                                <X className="w-3 h-3" />
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-12 gap-2">
                                        <div className="col-span-12">
                                            <div className="relative">
                                                <Search className="absolute left-2 top-1.5 h-3.5 w-3.5 text-slate-500" />
                                                <Input
                                                    className="h-7 text-xs pl-7 bg-white/5 border-white/10 text-white placeholder:text-slate-600 focus-visible:ring-violet-500"
                                                    placeholder="Search Data Point..."
                                                    value={newDataPoint.name}
                                                    onChange={(e) => setNewDataPoint({ ...newDataPoint, name: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                        <div className="col-span-12">
                                            <Button
                                                size="sm"
                                                className="h-7 w-full text-xs bg-violet-600/80 hover:bg-violet-600"
                                                onClick={handleAddDataPoint}
                                            >
                                                Add to Context
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Insight / Chat Preview Area */}
                    <div className="bg-transparent max-h-[250px] flex flex-col">
                        <div
                            ref={scrollRef}
                            className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[100px]"
                        >
                            {chatHistory.length === 0 ? (
                                <div className="text-left"> {/* Changed center to left for text effect */}
                                    <div className="mb-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
                                            <span className="text-xs font-bold text-amber-400 uppercase tracking-widest">System Insight</span>
                                        </div>
                                        <div className="text-sm font-medium text-slate-200 dark:text-slate-100 leading-relaxed">
                                            <TextGenerateEffect
                                                words={aiDailyBriefing?.shortInsight || "Monitoring system metrics..."}
                                                className="text-sm font-normal text-slate-200"
                                                duration={2}
                                                filter={false} // Disable blur for sharper text
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap gap-2 mt-4">
                                        {SUGGESTIONS.slice(0, 3).map((s, i) => (
                                            <button
                                                key={i}
                                                className="text-[10px] px-2 py-1 rounded-md bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10 hover:text-violet-300 hover:border-violet-500/30 transition-all cursor-pointer"
                                                onClick={() => handleSendWithPrompt(s.prompt)} /* Need to fix this */
                                                disabled={isChatSending}
                                            >
                                                {s.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                chatHistory.slice(-2).map((msg, idx) => ( // Show only last 2 messages in preview
                                    <motion.div
                                        key={idx}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        className={cn("text-sm", msg.role === 'user' ? "text-right text-slate-400" : "text-left text-slate-200")}
                                    >
                                        {msg.role === 'assistant' ? (
                                            <TextGenerateEffect words={msg.content} className="text-sm font-normal text-slate-200" />
                                        ) : (
                                            <span className="bg-white/5 px-2 py-1 rounded opacity-80">{msg.content}</span>
                                        )}
                                    </motion.div>
                                ))
                            )}
                        </div>

                        {/* Minimal Input Area */}
                        <div className="p-3 border-t border-white/5 flex gap-2">
                            <Input
                                className="h-8 text-xs bg-white/5 border-white/10 focus-visible:ring-violet-500 rounded-full text-white placeholder:text-slate-600"
                                placeholder={chatHistory.length === 0 ? "Or ask a custom question..." : "Reply..."}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                disabled={isChatSending || remainingRequests <= 0}
                            />
                            <Button
                                size="sm"
                                className={cn(
                                    "h-8 w-8 rounded-full p-0 transition-all",
                                    input.trim() ? "bg-violet-600 hover:bg-violet-500 text-white" : "bg-white/10 text-slate-500"
                                )}
                                onClick={handleSend}
                                disabled={isChatSending || !input.trim() || remainingRequests <= 0}
                            >
                                <Send className="w-3.5 h-3.5" />
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </motion.div>
    );
}

