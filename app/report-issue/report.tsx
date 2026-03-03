'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { Bug, Send, AlertTriangle, MessageSquare, Paperclip, CheckCircle, Info, Home, FileWarning } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTheme } from 'next-themes';
import Link from 'next/link';
import { toast } from 'sonner';

const pageVariants: Variants = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "circOut" } },
};

const formVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.5,
            staggerChildren: 0.1,
            ease: "easeOut"
        }
    }
};

const itemVariants: Variants = {
    hidden: { opacity: 0, x: -10 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.3 } }
};

export default function ReportIssuePage() {
    const { theme } = useTheme();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 1500));
        setIsSubmitting(false);
        setIsSubmitted(true);
        toast.success("Issue reported successfully!");
    };

    return (
        <div className={`min-h-screen transition-colors duration-500 ${theme === 'dark'
                ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-rose-950/30'
                : 'bg-gradient-to-br from-rose-50 via-slate-50 to-orange-50'
            }`}>
            <motion.div
                variants={pageVariants} initial="initial" animate="animate"
                className="container mx-auto max-w-3xl px-4 py-12 md:py-20"
            >
                <motion.header
                    initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1, transition: { delay: 0.1, duration: 0.5 } }}
                    className="mb-10 text-center"
                >
                    <motion.div
                        whileHover={{ scale: 1.1, rotate: -10 }}
                        className="inline-block p-4 bg-white/50 dark:bg-slate-800/50 backdrop-blur-md rounded-2xl shadow-xl mb-6 ring-1 ring-border"
                    >
                        <Bug className={`h-16 w-16 text-rose-500 dark:text-rose-400`} />
                    </motion.div>
                    <h1 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900 dark:text-slate-50 mb-3">
                        Report an Issue
                    </h1>
                    <p className="text-lg text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
                        Found a bug or have a suggestion? Let us know so we can improve the experience for everyone.
                    </p>
                </motion.header>

                <AnimatePresence mode="wait">
                    {!isSubmitted ? (
                        <motion.div
                            key="form"
                            variants={formVariants}
                            initial="hidden"
                            animate="visible"
                            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.3 } }}
                            className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/50 p-6 md:p-10"
                        >
                            <form onSubmit={handleSubmit} className="space-y-6">

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <motion.div variants={itemVariants} className="space-y-2">
                                        <Label htmlFor="name">Your Name</Label>
                                        <Input id="name" placeholder="John Doe" required className="bg-slate-50 dark:bg-slate-950/50" />
                                    </motion.div>
                                    <motion.div variants={itemVariants} className="space-y-2">
                                        <Label htmlFor="email">Email Address</Label>
                                        <Input id="email" type="email" placeholder="john@example.com" required className="bg-slate-50 dark:bg-slate-950/50" />
                                    </motion.div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <motion.div variants={itemVariants} className="space-y-2">
                                        <Label htmlFor="type">Issue Type</Label>
                                        <Select defaultValue="bug">
                                            <SelectTrigger className="bg-slate-50 dark:bg-slate-950/50">
                                                <SelectValue placeholder="Select type" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="bug"> Bug Report</SelectItem>
                                                <SelectItem value="feature">✨ Feature Request</SelectItem>
                                                <SelectItem value="performance">🚀 Performance Issue</SelectItem>
                                                <SelectItem value="security">🛡️ Security Vulnerability</SelectItem>
                                                <SelectItem value="other">Other</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </motion.div>
                                    <motion.div variants={itemVariants} className="space-y-2">
                                        <Label htmlFor="priority">Severity Level</Label>
                                        <Select defaultValue="low">
                                            <SelectTrigger className="bg-slate-50 dark:bg-slate-950/50">
                                                <SelectValue placeholder="Select priority" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="low">Low (Cosmetic/Minor)</SelectItem>
                                                <SelectItem value="medium">Medium (Annoying but usable)</SelectItem>
                                                <SelectItem value="high">High (Broken functionality)</SelectItem>
                                                <SelectItem value="critical">Critical (System down/Data loss)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </motion.div>
                                </div>

                                <motion.div variants={itemVariants} className="space-y-2">
                                    <Label htmlFor="subject">Subject</Label>
                                    <Input id="subject" placeholder="Brief summary of the issue..." required className="bg-slate-50 dark:bg-slate-950/50 font-medium" />
                                </motion.div>

                                <motion.div variants={itemVariants} className="space-y-2">
                                    <Label htmlFor="description">Detailed Description</Label>
                                    <Textarea
                                        id="description"
                                        placeholder="Please describe what happened, steps to reproduce, and what you expected to happen..."
                                        className="min-h-[150px] bg-slate-50 dark:bg-slate-950/50 resize-y"
                                        required
                                    />
                                </motion.div>

                                <motion.div variants={itemVariants} className="p-4 rounded-lg bg-sky-50 dark:bg-sky-900/20 border border-sky-100 dark:border-sky-800 flex gap-3 text-sm text-sky-800 dark:text-sky-300">
                                    <Info className="h-5 w-5 flex-shrink-0 text-sky-500" />
                                    <p>Technicians may contact you for further details if required. Your report helps us maintain system stability.</p>
                                </motion.div>

                                <motion.div variants={itemVariants} className="pt-2">
                                    <Button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="w-full h-12 text-lg font-semibold bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 text-white shadow-lg hover:shadow-rose-500/25 transition-all duration-300"
                                    >
                                        {isSubmitting ? (
                                            <span className="flex items-center gap-2">
                                                <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full" />
                                                Submitting...
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-2">
                                                <Send className="h-5 w-5" /> Submit Report
                                            </span>
                                        )}
                                    </Button>
                                </motion.div>

                            </form>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="success"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl shadow-2xl border border-green-200 dark:border-green-900/50 p-10 text-center"
                        >
                            <div className="bg-green-100 dark:bg-green-900/30 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
                                <CheckCircle className="h-12 w-12 text-green-600 dark:text-green-400" />
                            </div>
                            <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-4">Report Received!</h2>
                            <p className="text-lg text-slate-600 dark:text-slate-300 mb-8 max-w-md mx-auto">
                                Thank you for your feedback. Our team has been notified and will review your report shortly.
                            </p>
                            <div className="flex justify-center gap-4">
                                <Button variant="outline" onClick={() => setIsSubmitted(false)}>
                                    Submit Another
                                </Button>
                                <Button asChild className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800">
                                    <Link href="/">
                                        <Home className="mr-2 h-4 w-4" /> Return Home
                                    </Link>
                                </Button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </div>
    );
}
