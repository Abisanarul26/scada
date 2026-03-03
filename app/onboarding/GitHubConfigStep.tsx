"use client";

import React, { useState, useEffect } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Card } from '@/components/ui/card';
import { Loader2, Github } from 'lucide-react';
import { toast } from 'sonner';

interface RepoFolder {
    name: string;
    path: string;
    url: string;
}

const GitHubConfigStep = () => {
    const { downloadFromGithub, isSaving } = useOnboarding();
    const [folders, setFolders] = useState<RepoFolder[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        setLoading(true);
        fetch('/api/onboarding/github/list')
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) {
                    setFolders(data);
                } else {
                    toast.error('Failed to load folders');
                }
                setLoading(false);
            })
            .catch(err => {
                console.error(err);
                toast.error('Failed to connect to GitHub API');
                setLoading(false);
            });
    }, []);

    return (
        <div className="space-y-4">
            <h2 className="text-xl font-bold">Select Configuration from GitHub</h2>
            {loading ? <div className="flex justify-center p-8"><Loader2 className="animate-spin w-8 h-8 text-primary" /></div> : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {folders.map(folder => (
                        <Card
                            key={folder.name}
                            className="p-4 cursor-pointer hover:border-primary transition-colors flex items-center gap-3"
                            onClick={() => downloadFromGithub(folder.path)}
                        >
                            <Github className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                            <span className="font-medium">{folder.name}</span>
                        </Card>
                    ))}
                    {folders.length === 0 && <p className="text-muted-foreground col-span-2">No configurations found.</p>}
                </div>
            )}
            {isSaving && <div className="flex items-center justify-center text-sm text-primary mt-4"><Loader2 className="inline w-4 h-4 animate-spin mr-2" /> Downloading configuration...</div>}
        </div>
    );
};

export default GitHubConfigStep;
