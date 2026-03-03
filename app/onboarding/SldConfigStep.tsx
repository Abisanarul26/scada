'use client';

import React, { useState } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ActivitySquare, Upload, FileJson, PlusCircle, LayoutTemplate } from 'lucide-react';
import { toast } from 'sonner';

const SldConfigStep = () => {
    const { nextStep, prevStep } = useOnboarding();
    const [fileName, setFileName] = useState<string | null>(null);

    const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setFileName(file.name);
            toast.success(`SLD File "${file.name}" uploaded successfully`);
            // Here you would parse the file and update context
        }
    };

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <ActivitySquare className="h-6 w-6 text-primary" />
                    Single Line Diagram (SLD)
                </h2>
                <p className="text-muted-foreground">Import or create the electrical layout of your plant.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="cursor-pointer hover:border-primary/50 transition-colors border-dashed border-2 relative overflow-hidden group">
                    <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Upload className="h-5 w-5" />
                            Import JSON / SVG
                        </CardTitle>
                        <CardDescription>Upload an existing SLD configuration or vector file.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-muted-foreground/20 rounded-lg bg-background">
                            <FileJson className="h-8 w-8 text-muted-foreground mb-2" />
                            <p className="text-sm text-muted-foreground text-center mb-4">
                                {fileName ? fileName : "Drag & drop or click to upload"}
                            </p>
                            <div className="relative">
                                <Button variant="secondary" size="sm" className="relative z-10">Select File</Button>
                                <input
                                    type="file"
                                    className="absolute inset-0 opacity-0 cursor-pointer z-20"
                                    accept=".json,.svg"
                                    onChange={handleUpload}
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="cursor-pointer hover:border-primary/50 transition-colors border-dashed border-2 relative overflow-hidden group">
                    <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <LayoutTemplate className="h-5 w-5" />
                            Start from Scratch
                        </CardTitle>
                        <CardDescription>Use the visual editor to draw your diagram manually.</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col items-center justify-center h-[180px]">
                        <Button variant="outline" className="gap-2">
                            <PlusCircle className="h-4 w-4" />
                            Launch Editor (Post-Onboarding)
                        </Button>
                        <p className="text-xs text-muted-foreground mt-3 text-center max-w-[200px]">
                            You can skip this step and create the SLD later in the dashboard settings.
                        </p>
                    </CardContent>
                </Card>
            </div>

            <div className="flex justify-between pt-6 border-t">
                <Button variant="outline" onClick={prevStep}>Back</Button>
                <Button onClick={nextStep} className="bg-primary hover:bg-primary/90">Continue</Button>
            </div>
        </div>
    );
};

export default SldConfigStep;
