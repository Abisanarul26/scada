'use client';

import React, { useRef, useState, useEffect } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Download, Upload, List, Edit2, RotateCcw, FileJson, FileCode } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ImportBackupDialogContent as ImportBackupDialog } from "@/app/onboarding/import_all";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { dataPoints } from '@/config/dataPoints';
import { getWebSocketUrl, WS_PORT } from '@/config/constants';

const SourceSelectionStep = () => {
    const { setSourceType, nextStep, importBackup, loadConfigIntoState, setIsEditMode, completeOnboarding } = useOnboarding();

    // GitHub Loading State
    const [isGithubDialogOpen, setIsGithubDialogOpen] = useState(false);
    const [githubSites, setGithubSites] = useState<string[]>([]);
    const [selectedSite, setSelectedSite] = useState<string>('');
    const [isLoadingSites, setIsLoadingSites] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);

    // Default Data State
    const [hasDefaults, setHasDefaults] = useState(false);

    useEffect(() => {
        if (dataPoints && dataPoints.length > 0) {
            setHasDefaults(true);
        }
    }, []);

    const handleStartFresh = async () => {
        if (hasDefaults) {
            try {
                // Construct default config from local files
                const defaultConfig = {
                    plant: { name: "System Default" },
                    mqtt: {
                        brokerUrl: 'mqtt://localhost',
                        port: 1883,
                        topic: 'scada/data',
                        topics: ['scada/data'],
                        enabled: true
                    },
                    dataPoints: dataPoints
                };
                // @ts-ignore
                loadConfigIntoState(defaultConfig);
                toast.success("Initialized with system defaults.");
            } catch (error) {
                console.error("Error loading defaults:", error);
                // Fallback to empty if error, just continue
            }
        }
        setSourceType('fresh');
        setIsEditMode(false);
        nextStep();
    };

    const fetchGithubSites = async () => {
        setIsLoadingSites(true);
        try {
            const res = await fetch('/api/onboarding/github/list-sites');
            if (res.ok) {
                const data = await res.json();
                setGithubSites(data.sites || []);
            } else {
                toast.error("Failed to fetch sites from GitHub.");
            }
        } catch (e) {
            toast.error("Network error fetching sites.");
        } finally {
            setIsLoadingSites(false);
        }
    };

    const handleGithubDownload = async () => {
        if (!selectedSite) return;
        setIsDownloading(true);
        try {
            const res = await fetch('/api/onboarding/github/download-site', {
                method: 'POST',
                body: JSON.stringify({ siteName: selectedSite }),
                headers: { 'Content-Type': 'application/json' }
            });
            const data = await res.json();

            if (data.success && data.config) {
                setSourceType('import'); // Treat as import
                loadConfigIntoState(data.config);
                toast.success(`Loaded configuration for ${selectedSite}`);
                setIsGithubDialogOpen(false);
                nextStep(); // Go to review/edit
            } else {
                toast.error(data.message || "Failed to download config.");
            }
        } catch (e) {
            toast.error("Error downloading site config.");
        } finally {
            setIsDownloading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="text-center space-y-2">
                <h1 className="text-3xl font-bold tracking-tight">Welcome to AV SCADA</h1>
                <p className="text-muted-foreground">Choose how you want to set up your dashboard</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Fresh Start (Unified) */}
                <Card className="p-6 hover:border-primary cursor-pointer transition-all hover:scale-105" onClick={handleStartFresh}>
                    <div className="h-full flex flex-col items-center text-center space-y-4">
                        <div className="p-4 bg-primary/10 rounded-full text-primary">
                            <Plus className="w-8 h-8" />
                        </div>
                        <h3 className="font-semibold text-lg">Start Fresh</h3>
                        <p className="text-sm text-muted-foreground">
                            {hasDefaults
                                ? "Start with detected system defaults from codebase."
                                : "Configure everything from scratch manually."
                            }
                        </p>
                    </div>
                </Card>

                {/* 2. Download from GitHub */}
                <Dialog open={isGithubDialogOpen} onOpenChange={(open) => {
                    setIsGithubDialogOpen(open);
                    if (open && githubSites.length === 0) fetchGithubSites();
                }}>
                    <DialogTrigger asChild>
                        <Card className="p-6 hover:border-primary cursor-pointer transition-all hover:scale-105">
                            <div className="h-full flex flex-col items-center text-center space-y-4">
                                <div className="p-4 bg-primary/10 rounded-full text-primary">
                                    <Download className="w-8 h-8" />
                                </div>
                                <h3 className="font-semibold text-lg">Download Config</h3>
                                <p className="text-sm text-muted-foreground">Fetch certified configurations from GitHub.</p>
                            </div>
                        </Card>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Select a Site Configuration</DialogTitle>
                            <DialogDescription>Choose a site from the official repository to download.</DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            {isLoadingSites ? (
                                <div className="text-center py-4 text-muted-foreground">Loading sites...</div>
                            ) : (
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Available Sites</label>
                                    <select
                                        className="w-full p-2 border rounded-md bg-background"
                                        value={selectedSite}
                                        onChange={(e) => setSelectedSite(e.target.value)}
                                    >
                                        <option value="">-- Select a Site --</option>
                                        {githubSites.map(site => (
                                            <option key={site} value={site}>{site}</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            <Button
                                onClick={handleGithubDownload}
                                disabled={!selectedSite || isDownloading}
                                className="w-full"
                            >
                                {isDownloading ? "Downloading..." : "Download & Apply"}
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* 3. Restore / Import */}
                <Dialog>
                    <DialogTrigger asChild>
                        <Card className="p-6 hover:border-primary cursor-pointer transition-all hover:scale-105">
                            <div className="h-full flex flex-col items-center text-center space-y-4">
                                <div className="p-4 bg-primary/10 rounded-full text-primary">
                                    <Upload className="w-8 h-8" />
                                </div>
                                <h3 className="font-semibold text-lg">Restore / Import</h3>
                                <p className="text-sm text-muted-foreground">Restore from a backup file or cloud configuration.</p>
                            </div>
                        </Card>
                    </DialogTrigger>
                    <DialogContent className="max-w-3xl">
                        <DialogHeader>
                            <DialogTitle>Restore System from Backup</DialogTitle>
                            <DialogDescription>Upload a configuration file to restore your system.</DialogDescription>
                        </DialogHeader>
                        <ImportBackupDialog />
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
};

export default SourceSelectionStep;
