'use client';

import React, { useState } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle2, XCircle, Database, Server } from 'lucide-react';
import { toast } from 'sonner';

const DbConfigStep = () => {
    const { nextStep, prevStep, dbApiConfig, setDbApiConfig } = useOnboarding();
    const [testingConnection, setTestingConnection] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState<boolean | null>(null);
    const [testResult, setTestResult] = useState<any>(null);

    const testConnection = async () => {
        setTestingConnection(true);
        setConnectionStatus(null);
        setTestResult(null);
        try {
            const res = await fetch('/api/test-connection', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: 'db', config: dbApiConfig })
            });
            const data = await res.json();
            setConnectionStatus(data.success);
            setTestResult(data);
            if (data.success) {
                toast.success("Database API Connected!");
            } else {
                toast.error(`Connection Failed: ${data.message}`);
            }
        } catch (e) {
            toast.error("Network error during test");
            setConnectionStatus(false);
            setTestResult({ error: "Network error" });
        } finally {
            setTestingConnection(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <Database className="h-6 w-6 text-primary" />
                    Database API Configuration
                </h2>
                <p className="text-muted-foreground">Connect to external TimescaleDB, InfluxDB, or Postgres via REST API.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">API Settings</CardTitle>
                    <CardDescription>Define the base URL and endpoints for your data service.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label>Base API URL</Label>
                        <div className="relative">
                            <Server className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-9"
                                placeholder="http://localhost:8003"
                                value={dbApiConfig.baseUrl}
                                onChange={e => setDbApiConfig({ ...dbApiConfig, baseUrl: e.target.value })}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground">The root URL where your connector service is hosted.</p>
                    </div>

                    <div className="space-y-3 pt-4 border-t">
                        <Label className="text-sm font-semibold">Endpoint Mapping</Label>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label className="text-xs">Status Check</Label>
                                <Input
                                    className="text-sm font-mono"
                                    value={dbApiConfig.endpoints?.status || '/db-status'}
                                    onChange={e => setDbApiConfig({ ...dbApiConfig, endpoints: { ...dbApiConfig.endpoints, status: e.target.value } })}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Read All</Label>
                                <Input
                                    className="text-sm font-mono"
                                    value={dbApiConfig.endpoints?.readAll || '/read-all'}
                                    onChange={e => setDbApiConfig({ ...dbApiConfig, endpoints: { ...dbApiConfig.endpoints, readAll: e.target.value } })}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t">
                        <div className="flex items-center gap-2">
                            {connectionStatus !== null && (
                                <div className={`flex items-center gap-1 text-sm font-medium ${connectionStatus ? 'text-green-600' : 'text-red-500'}`}>
                                    {connectionStatus ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                                    {connectionStatus ? "Connected" : "Failed"}
                                </div>
                            )}
                        </div>
                        <Button
                            variant="secondary"
                            onClick={testConnection}
                            disabled={testingConnection || !dbApiConfig.baseUrl}
                        >
                            {testingConnection ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : "Test Connection"}
                        </Button>
                    </div>
                </CardContent >
                {testResult && (
                    <div className="mt-4 text-sm bg-slate-50 dark:bg-slate-950 rounded-md border p-3">
                        <div className="font-medium mb-1">Response:</div>
                        <pre className="text-xs font-mono overflow-auto whitespace-pre-wrap">
                            {JSON.stringify(testResult, null, 2)}
                        </pre>
                    </div>
                )}
            </Card >

            <div className="flex justify-between pt-6 border-t">
                <Button variant="outline" onClick={prevStep}>Back</Button>
                <Button onClick={nextStep} className="bg-primary hover:bg-primary/90">Continue</Button>
            </div>
        </div >
    );
};

export default DbConfigStep;
