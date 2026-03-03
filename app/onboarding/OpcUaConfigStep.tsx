'use client';

import React, { useState } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle2, XCircle, Activity, Globe } from 'lucide-react';
import { toast } from 'sonner';

const OpcUaConfigStep = () => {
    const { nextStep, prevStep, opcUaConfig, setOpcUaConfig } = useOnboarding();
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
                body: JSON.stringify({ type: 'opcua', config: opcUaConfig })
            });
            const data = await res.json();
            setConnectionStatus(data.success);
            setTestResult(data);
            if (data.success) {
                toast.success("OPC UA Connected Successfully!");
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
                    <Activity className="h-6 w-6 text-primary" />
                    OPC UA Configuration
                </h2>
                <p className="text-muted-foreground">Connect to your industrial PLC or SCADA server.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Connection Details</CardTitle>
                    <CardDescription>Configure the endpoint and authentication for your OPC UA server.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label>Endpoint URL</Label>
                        <div className="relative">
                            <Globe className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-9"
                                placeholder="opc.tcp://192.168.1.10:4840"
                                value={opcUaConfig.endpointUrl}
                                onChange={e => setOpcUaConfig({ ...opcUaConfig, endpointUrl: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Username (Optional)</Label>
                            <Input
                                placeholder="admin"
                                value={opcUaConfig.username || ''}
                                onChange={e => setOpcUaConfig({ ...opcUaConfig, username: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Password (Optional)</Label>
                            <Input
                                type="password"
                                placeholder="••••••"
                                value={opcUaConfig.password || ''}
                                onChange={e => setOpcUaConfig({ ...opcUaConfig, password: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t">
                        <div className="flex items-center gap-2">
                            {connectionStatus !== null && (
                                <div className={`flex items-center gap-1 text-sm font-medium ${connectionStatus ? 'text-green-600' : 'text-red-500'}`}>
                                    {connectionStatus ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                                    {connectionStatus ? "Connected" : "Connection Failed"}
                                </div>
                            )}
                        </div>
                        <Button
                            variant="secondary"
                            onClick={testConnection}
                            disabled={testingConnection || !opcUaConfig.endpointUrl}
                        >
                            {testingConnection ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : "Test Connection"}
                        </Button>
                    </div>
                </CardContent>

                {testResult && (
                    <CardContent className="border-t bg-muted/20">
                        <div className="text-sm">
                            <div className="font-medium mb-1">Server Response:</div>
                            <pre className="text-xs font-mono overflow-auto whitespace-pre-wrap p-2 bg-background border rounded">
                                {JSON.stringify(testResult, null, 2)}
                            </pre>
                        </div>
                    </CardContent>
                )}
            </Card>

            <div className="flex justify-between pt-6 border-t">
                <Button variant="outline" onClick={prevStep}>Back</Button>
                <Button onClick={nextStep} className="bg-primary hover:bg-primary/90">Continue</Button>
            </div>
        </div>
    );
};

export default OpcUaConfigStep;
