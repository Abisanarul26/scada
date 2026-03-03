'use client';

import React, { useState } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle2, XCircle, Cpu, Network } from 'lucide-react';
import { toast } from 'sonner';

const Snap7ConfigStep = () => {
    const { nextStep, prevStep, snap7Config, setSnap7Config } = useOnboarding();
    const [testingConnection, setTestingConnection] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState<boolean | null>(null);

    const testConnection = async () => {
        setTestingConnection(true);
        setConnectionStatus(null);
        try {
            const res = await fetch('/api/test-connection', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: 'snap7', config: snap7Config })
            });
            const data = await res.json();
            setConnectionStatus(data.success);
            if (data.success) {
                toast.success("Siemens PLC Connected!");
            } else {
                toast.error(`Connection Failed: ${data.message}`);
            }
        } catch (e) {
            toast.error("Network error during test");
            setConnectionStatus(false);
        } finally {
            setTestingConnection(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <Cpu className="h-6 w-6 text-primary" />
                    Snap7 PLC Configuration
                </h2>
                <p className="text-muted-foreground">Configure native connection to Siemens S7-300/400/1200/1500 PLCs.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">PLC Parameters</CardTitle>
                    <CardDescription>Enter the network and rack details of your S7 PLC.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label>IP Address</Label>
                        <div className="relative">
                            <Network className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-9"
                                placeholder="192.168.0.1"
                                value={snap7Config.ip}
                                onChange={e => setSnap7Config({ ...snap7Config, ip: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Rack</Label>
                            <Input
                                type="number"
                                placeholder="0"
                                value={snap7Config.rack}
                                onChange={e => setSnap7Config({ ...snap7Config, rack: parseInt(e.target.value) || 0 })}
                            />
                            <p className="text-[10px] text-muted-foreground">Usually 0</p>
                        </div>
                        <div className="space-y-2">
                            <Label>Slot</Label>
                            <Input
                                type="number"
                                placeholder="2"
                                value={snap7Config.slot}
                                onChange={e => setSnap7Config({ ...snap7Config, slot: parseInt(e.target.value) || 0 })}
                            />
                            <p className="text-[10px] text-muted-foreground">Usually 2 for S7-300, 1 for S7-1500</p>
                        </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t">
                        <div className="flex items-center gap-2">
                            {connectionStatus !== null && (
                                <div className={`flex items-center gap-1 text-sm font-medium ${connectionStatus ? 'text-green-600' : 'text-red-500'}`}>
                                    {connectionStatus ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                                    {connectionStatus ? "Connected" : "Unreachable"}
                                </div>
                            )}
                        </div>
                        <Button
                            variant="secondary"
                            onClick={testConnection}
                            disabled={testingConnection || !snap7Config.ip}
                        >
                            {testingConnection ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : "Test Connection"}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <div className="flex justify-between pt-6 border-t">
                <Button variant="outline" onClick={prevStep}>Back</Button>
                <Button onClick={nextStep} className="bg-primary hover:bg-primary/90">Continue</Button>
            </div>
        </div>
    );
};

export default Snap7ConfigStep;
