"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, MessageSquare, Maximize2, Minimize2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';

interface AiAssistantProps {
    enabled: boolean;
    context?: string; // 'onboarding' | 'dashboard'
    onAsk?: (question: string) => Promise<string>; // Callback for asking
}

export const AiAssistant: React.FC<AiAssistantProps> = ({ enabled, context = 'dashboard', onAsk }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<{ role: 'user' | 'ai', text: string }[]>([
        {
            role: 'ai', text: context === 'onboarding'
                ? "Hi! I'm your deployment assistant. Configure your sources and I'll help you discover data points."
                : "Hello! checking system health..."
        }
    ]);
    const [input, setInput] = useState("");
    const [isTyping, setIsTyping] = useState(false);

    if (!enabled) return null;

    const handleSend = async () => {
        if (!input.trim()) return;
        const question = input;
        setMessages(prev => [...prev, { role: 'user', text: question }]);
        setInput("");
        setIsTyping(true);

        try {
            // Mock response or use callback
            let answer = "I'm just a demo right now.";
            if (onAsk) {
                answer = await onAsk(question);
            } else {
                await new Promise(r => setTimeout(r, 1000));
                answer = "I see! That's interesting. (AI Backend not connected in this preview)";
            }
            setMessages(prev => [...prev, { role: 'ai', text: answer }]);
        } catch (e) {
            setMessages(prev => [...prev, { role: 'ai', text: "Sorry, I encountered an error." }]);
        } finally {
            setIsTyping(false);
        }
    };

    return (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-4">
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 20, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        className="origin-bottom-right"
                    >
                        <Card className="w-[350px] md:w-[400px] shadow-2xl border-primary/20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                            <CardHeader className="p-4 border-b flex flex-row items-center justify-between space-y-0">
                                <div className="flex items-center gap-2">
                                    <div className="p-2 bg-primary/10 rounded-full">
                                        <Sparkles className="h-4 w-4 text-primary animate-pulse" />
                                    </div>
                                    <div className="font-semibold text-sm">AV Assistant</div>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setIsOpen(false)}>
                                        <Minimize2 className="h-3 w-3" />
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                <ScrollArea className="h-[300px] p-4">
                                    <div className="space-y-4">
                                        {messages.map((m, i) => (
                                            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                                <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.role === 'user'
                                                        ? 'bg-primary text-primary-foreground rounded-br-none'
                                                        : 'bg-muted rounded-bl-none'
                                                    }`}>
                                                    {m.text}
                                                </div>
                                            </div>
                                        ))}
                                        {isTyping && (
                                            <div className="flex justify-start">
                                                <div className="bg-muted rounded-2xl px-3 py-2 rounded-bl-none flex gap-1">
                                                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
                                                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                                                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </ScrollArea>
                            </CardContent>
                            <CardFooter className="p-3 border-t">
                                <form
                                    className="flex w-full items-center gap-2"
                                    onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                                >
                                    <Input
                                        placeholder="Ask about your plant..."
                                        className="flex-1 h-9 text-sm"
                                        value={input}
                                        onChange={e => setInput(e.target.value)}
                                    />
                                    <Button type="submit" size="icon" className="h-9 w-9 shrink-0" disabled={!input.trim() || isTyping}>
                                        <Send className="h-4 w-4" />
                                    </Button>
                                </form>
                            </CardFooter>
                        </Card>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Toggle Button */}
            <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsOpen(!isOpen)}
                className={`h-14 w-14 rounded-full shadow-lg flex items-center justify-center transition-colors ${isOpen ? 'bg-muted text-foreground' : 'bg-primary text-primary-foreground'
                    }`}
            >
                {isOpen ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
                {/* Status Dot */}
                {!isOpen && (
                    <span className="absolute top-1 right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                    </span>
                )}
            </motion.button>
        </div>
    );
};
