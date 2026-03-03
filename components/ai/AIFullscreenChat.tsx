import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Bot, Send, X, ArrowLeft, AtSign, Database, Sparkles,
    Loader2, ChevronDown, TrendingUp, Zap, Search
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command';
import { useAppStore } from '@/stores/appStore';
import ReactMarkdown from 'react-markdown';
import { DataPoint } from '@/types/sld';

interface AIFullscreenChatProps {
    isOpen: boolean;
    onClose: () => void;
}

export function AIFullscreenChat({ isOpen, onClose }: AIFullscreenChatProps) {
    const {
        chatHistory,
        sendChatPrompt,
        isChatSending,
        aiRequestCount,
        aiConfig,
        dataPoints: dataPointsRecord,
        opcUaNodeValues
    } = useAppStore();

    const [input, setInput] = useState("");
    const [showDataPoints, setShowDataPoints] = useState(false);
    const [dataPointSearch, setDataPointSearch] = useState("");
    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Convert data points to array
    const allDataPoints = Object.values(dataPointsRecord);

    // Filter data points based on search
    const filteredDataPoints = allDataPoints.filter(dp =>
        dp.name.toLowerCase().includes(dataPointSearch.toLowerCase()) ||
        dp.nodeId.toLowerCase().includes(dataPointSearch.toLowerCase())
    );

    // Auto-scroll to bottom
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [chatHistory]);

    const handleSend = async () => {
        if (!input.trim() || isChatSending) return;
        const msg = input;
        setInput("");
        await sendChatPrompt(msg);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const insertDataPoint = (dp: DataPoint) => {
        const currentValue = opcUaNodeValues[dp.nodeId];
        const mention = `@${dp.name} (${currentValue !== undefined ? currentValue : 'N/A'} ${dp.unit || ''})`;
        setInput(prev => prev + mention + " ");
        setShowDataPoints(false);
        inputRef.current?.focus();
    };

    const messageLimit = aiConfig?.dailyMessageLimit || 20;
    const remainingMessages = messageLimit - aiRequestCount;

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-[95vw] w-[95vw] max-h-[90vh] h-[90vh] p-0 gap-0 bg-white dark:bg-slate-950 rounded-2xl">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-slate-900 dark:to-violet-950/20">
                    <div className="flex items-center gap-4">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10 rounded-full hover:bg-white/50 dark:hover:bg-slate-800/50"
                            onClick={onClose}
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </Button>

                        <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-lg">
                                <Bot className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                                    AV-Bot Assistant
                                </h2>
                                <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-2">
                                    <Zap className="h-3 w-3" />
                                    {remainingMessages} messages remaining today
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Badge variant="outline" className="bg-white/50 dark:bg-slate-800/50">
                            {aiRequestCount}/{messageLimit} used
                        </Badge>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10 rounded-full hover:bg-white/50 dark:hover:bg-slate-800/50"
                            onClick={onClose}
                        >
                            <X className="h-5 w-5" />
                        </Button>
                    </div>
                </div>

                {/* Main Content */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Chat Area */}
                    <div className="flex-1 flex flex-col">
                        {/* Messages */}
                        <ScrollArea ref={scrollRef} className="flex-1 p-6">
                            <div className="max-w-4xl mx-auto space-y-6">
                                {chatHistory.length === 0 && (
                                    <div className="text-center py-20">
                                        <div className="inline-flex p-6 rounded-full bg-violet-100 dark:bg-violet-900/20 mb-6">
                                            <Bot className="h-16 w-16 text-violet-600 dark:text-violet-400" />
                                        </div>
                                        <h3 className="text-2xl font-bold mb-3 text-slate-900 dark:text-white">
                                            Welcome to AV-Bot
                                        </h3>
                                        <p className="text-slate-600 dark:text-slate-400 mb-6">
                                            Ask me anything about your microgrid system. Mention data points with @ for context.
                                        </p>
                                        <div className="flex flex-wrap gap-2 justify-center">
                                            <Badge variant="outline" className="text-xs">
                                                <TrendingUp className="h-3 w-3 mr-1" />
                                                System Analysis
                                            </Badge>
                                            <Badge variant="outline" className="text-xs">
                                                <Database className="h-3 w-3 mr-1" />
                                                Data Insights
                                            </Badge>
                                            <Badge variant="outline" className="text-xs">
                                                <Sparkles className="h-3 w-3 mr-1" />
                                                Predictions
                                            </Badge>
                                        </div>
                                    </div>
                                )}

                                {chatHistory.map((msg, idx) => (
                                    <motion.div
                                        key={idx}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className={cn(
                                            "flex gap-4",
                                            msg.role === 'user' ? "justify-end" : "justify-start"
                                        )}
                                    >
                                        {msg.role === 'assistant' && (
                                            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg">
                                                <Bot className="h-5 w-5 text-white" />
                                            </div>
                                        )}

                                        <div
                                            className={cn(
                                                "max-w-[70%] rounded-2xl px-5 py-3 shadow-md",
                                                msg.role === 'user'
                                                    ? "bg-violet-600 text-white rounded-br-sm"
                                                    : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-bl-sm"
                                            )}
                                        >
                                            <div className={cn(
                                                "prose prose-sm max-w-none",
                                                msg.role === 'user'
                                                    ? "prose-invert"
                                                    : "dark:prose-invert"
                                            )}>
                                                <ReactMarkdown>{msg.content}</ReactMarkdown>
                                            </div>
                                        </div>

                                        {msg.role === 'user' && (
                                            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-slate-600 dark:bg-slate-700 flex items-center justify-center text-white font-semibold shadow-lg">
                                                U
                                            </div>
                                        )}
                                    </motion.div>
                                ))}

                                {isChatSending && (
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className="flex gap-4"
                                    >
                                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center">
                                            <Loader2 className="h-5 w-5 text-white animate-spin" />
                                        </div>
                                        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-bl-sm px-5 py-3 shadow-md">
                                            <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                                Analyzing...
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                            </div>
                        </ScrollArea>

                        {/* Input Area */}
                        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                            <div className="max-w-4xl mx-auto">
                                <div className="flex items-end gap-3">
                                    {/* Data Point Selector */}
                                    <Popover open={showDataPoints} onOpenChange={setShowDataPoints}>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="h-12 w-12 rounded-xl"
                                                disabled={isChatSending}
                                            >
                                                <Database className="h-5 w-5" />
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent
                                            className="w-96 p-0"
                                            align="start"
                                            side="top"
                                        >
                                            <Command>
                                                <CommandInput
                                                    placeholder="Search data points..."
                                                    value={dataPointSearch}
                                                    onValueChange={setDataPointSearch}
                                                />
                                                <CommandEmpty>No data points found.</CommandEmpty>
                                                <CommandGroup className="max-h-64 overflow-auto">
                                                    {filteredDataPoints.slice(0, 20).map((dp) => {
                                                        const value = opcUaNodeValues[dp.nodeId];
                                                        return (
                                                            <CommandItem
                                                                key={dp.id}
                                                                onSelect={() => insertDataPoint(dp)}
                                                                className="flex items-center justify-between py-3"
                                                            >
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="font-medium text-sm truncate">
                                                                        {dp.name}
                                                                    </div>
                                                                    <div className="text-xs text-muted-foreground truncate">
                                                                        {dp.nodeId}
                                                                    </div>
                                                                </div>
                                                                <div className="text-sm font-mono ml-3 flex-shrink-0">
                                                                    {value !== undefined ? `${value} ${dp.unit || ''} ` : 'N/A'}
                                                                </div>
                                                            </CommandItem>
                                                        );
                                                    })}
                                                </CommandGroup>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>

                                    {/* Message Input */}
                                    <div className="flex-1 relative">
                                        <Input
                                            ref={inputRef}
                                            value={input}
                                            onChange={(e) => setInput(e.target.value)}
                                            onKeyDown={handleKeyDown}
                                            placeholder="Ask about your system... (Use @ to mention data points)"
                                            className="h-12 pr-12 text-base rounded-xl resize-none"
                                            disabled={isChatSending}
                                        />
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                                            <kbd className="px-1.5 py-0.5 rounded bg-muted">@</kbd> mention
                                        </div>
                                    </div>

                                    {/* Send Button */}
                                    <Button
                                        onClick={handleSend}
                                        disabled={!input.trim() || isChatSending}
                                        size="icon"
                                        className="h-12 w-12 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700"
                                    >
                                        {isChatSending ? (
                                            <Loader2 className="h-5 w-5 animate-spin" />
                                        ) : (
                                            <Send className="h-5 w-5" />
                                        )}
                                    </Button>
                                </div>

                                {/* Helper Text */}
                                <p className="text-xs text-muted-foreground mt-2 text-center">
                                    Press Enter to send • Shift+Enter for new line • Click <Database className="h-3 w-3 inline" /> to add system data
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Sidebar - Context Panel */}
                    <div className="w-80 border-l border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 overflow-auto">
                        <div className="space-y-4">
                            <div>
                                <h3 className="text-sm font-semibold mb-3 text-slate-900 dark:text-white flex items-center gap-2">
                                    <Database className="h-4 w-4" />
                                    Available Data Points
                                </h3>
                                <div className="space-y-2">
                                    {allDataPoints.slice(0, 10).map((dp) => {
                                        const value = opcUaNodeValues[dp.nodeId];
                                        return (
                                            <button
                                                key={dp.id}
                                                onClick={() => insertDataPoint(dp)}
                                                className="w-full text-left p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-violet-300 dark:hover:border-violet-700 transition-colors group"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0 flex-1">
                                                        <div className="text-sm font-medium truncate group-hover:text-violet-600 dark:group-hover:text-violet-400">
                                                            {dp.name}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground truncate">
                                                            {dp.nodeId}
                                                        </div>
                                                    </div>
                                                    <div className="text-xs font-mono font-semibold text-violet-600 dark:text-violet-400 flex-shrink-0">
                                                        {value !== undefined ? `${value} ` : 'N/A'}
                                                    </div>
                                                </div>
                                                {dp.unit && (
                                                    <div className="text-xs text-muted-foreground mt-1">
                                                        {dp.unit}
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                                {allDataPoints.length > 10 && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="w-full mt-2"
                                        onClick={() => setShowDataPoints(true)}
                                    >
                                        <Search className="h-4 w-4 mr-2" />
                                        View all {allDataPoints.length} data points
                                    </Button>
                                )}
                            </div>

                            <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                                <h3 className="text-sm font-semibold mb-2 text-slate-900 dark:text-white">
                                    Quick Tips
                                </h3>
                                <ul className="text-xs space-y-2 text-slate-600 dark:text-slate-400">
                                    <li className="flex items-start gap-2">
                                        <AtSign className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                        <span>Mention data points with @ for real-time values</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <Database className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                        <span>Click data points in sidebar to add them</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <TrendingUp className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                        <span>Ask for trends, predictions, or analysis</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
