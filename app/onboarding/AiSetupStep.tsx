'use client';

import React, { useState } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Bot, BrainCircuit, KeyRound } from 'lucide-react';
import { toast } from 'sonner';

const AiSetupStep = () => {
    const { nextStep, prevStep, aiConfig, setAiConfig } = useOnboarding();
    const [isValidating, setIsValidating] = useState(false);

    const validateKey = async () => {
        setIsValidating(true);
        // Mock Validation
        setTimeout(() => {
            setIsValidating(false);
            if (aiConfig.apiKey?.startsWith('AI')) {
                toast.success("API Key Verified!");
            } else {
                toast.warning("Could not verify key (Mock). Proceeding anyway.");
            }
        }, 1000);
    };

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <BrainCircuit className="h-6 w-6 text-primary" />
                    AI & Smart Alerts
                </h2>
                <p className="text-muted-foreground">Configure your smart maintenance assistant and notification channels.</p>
            </div>

            <div className="grid gap-6 p-6 border rounded-xl bg-card">
                {/* AI Section */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                            <Label className="text-base">Enable AI Assistant</Label>
                            <p className="text-xs text-muted-foreground">Allow AI to analyze data and suggest maintenance.</p>
                        </div>
                        <Switch
                            checked={aiConfig.enabled}
                            onCheckedChange={c => setAiConfig({ ...aiConfig, enabled: c })}
                        />
                    </div>

                    {aiConfig.enabled && (
                        <div className="pl-4 border-l-2 border-primary/20 space-y-4">
                            <div className="space-y-2">
                                <Label>Google Gemini API Key</Label>
                                <div className="flex gap-2">
                                    <Input
                                        type="password"
                                        placeholder="Enter your API Key"
                                        value={aiConfig.apiKey || ''}
                                        onChange={e => setAiConfig({ ...aiConfig, apiKey: e.target.value })}
                                        className="font-mono"
                                    />
                                    <Button variant="outline" onClick={validateKey} disabled={isValidating || !aiConfig.apiKey}>
                                        {isValidating ? <Loader2 className="animate-spin h-4 w-4" /> : "Verify"}
                                    </Button>
                                </div>
                                <p className="text-xs text-muted-foreground">Keep this secret. It allows the AI to communicate with Google's servers.</p>
                            </div>

                            <div className="space-y-4 pt-4 border-t">
                                <div className="space-y-2">
                                    <div className="flex justify-between">
                                        <Label>Persona Creativity</Label>
                                        <span className="text-sm font-medium">{aiConfig.promptSettings?.customPersona || "Balanced"}</span>
                                    </div>
                                    <Slider
                                        defaultValue={[0.5]}
                                        max={1}
                                        step={0.1}
                                        className="w-full"
                                    />
                                    <p className="text-xs text-muted-foreground">Adjust how creative or factual the AI should be.</p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="border-t pt-6 space-y-4">
                    <h3 className="font-semibold flex items-center gap-2 text-lg">
                        <div className="w-2 h-2 rounded-full bg-blue-500" />
                        Notifications
                    </h3>

                    {/* Email Config */}
                    <div className="flex items-center justify-between p-3 bg-secondary/20 rounded-lg">
                        <div className="space-y-0.5">
                            <Label>Email Alerts</Label>
                            <p className="text-xs text-muted-foreground">Receive daily reports and critical alerts via email.</p>
                        </div>
                        <Switch disabled title="Coming Soon" />
                    </div>
                    {/* SMS Config */}
                    <div className="flex items-center justify-between p-3 bg-secondary/20 rounded-lg">
                        <div className="space-y-0.5">
                            <Label>SMS Alerts</Label>
                            <p className="text-xs text-muted-foreground">Get instant texts for urgent system failures.</p>
                        </div>
                        <Switch disabled title="Coming Soon" />
                    </div>
                    <p className="text-xs text-muted-foreground italic flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        Notification channels require SMTP/SMS gateway configuration (Available in v1.2)
                    </p>
                </div>
            </div>

            <div className="flex justify-between pt-6 border-t">
                <Button variant="outline" onClick={prevStep}>Back</Button>
                <Button onClick={nextStep} className="bg-primary hover:bg-primary/90">Review Configuration</Button>
            </div>
        </div>
    );
};

// Start of helper imports for the icon usage above
import { AlertCircle } from 'lucide-react';

export default AiSetupStep;
