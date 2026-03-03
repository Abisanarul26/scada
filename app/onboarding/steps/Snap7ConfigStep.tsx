import React, { useState } from 'react';
import { useOnboarding } from '../OnboardingContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2, CheckCircle2, XCircle, Cpu, Save, Download } from 'lucide-react';
import { toast } from 'sonner';

const Snap7ConfigStep = () => {
    const { nextStep, prevStep, snap7Config, setSnap7Config } = useOnboarding();
    const [testing, setTesting] = useState(false);
    const [status, setStatus] = useState<'connected' | 'failed' | null>(null);

    const handleTest = async () => {
        setTesting(true);
        setStatus(null);
        try {
            // Reusing the test-connection endpoint if updated, or mock for now
            // We'll assume the API has been updated to handle 'snap7' type
            const res = await fetch('/api/test-connection', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: 'snap7', config: snap7Config })
            });
            const data = await res.json();

            if (res.ok && data.success) {
                setStatus('connected');
                toast.success("Snap7 PLC Connected!");
            } else {
                setStatus('failed');
                toast.error("Connection Failed: " + (data.message || "Unknown error"));
            }
        } catch (e) {
            setStatus('failed');
            toast.error("Network Error");
        } finally {
            setTesting(false);
        }
    };

    const downloadGatewayConfig = () => {
        // Generate a CSV or JSON for the python script
        const configText = JSON.stringify(snap7Config, null, 2);
        const blob = new Blob([configText], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'snap7_gateway_config.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success("Configuration downloaded");
    };

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <Cpu className="h-6 w-6 text-primary" />
                    Snap7 PLC Configuration
                </h2>
                <p className="text-muted-foreground">Configure the connection to your Siemens S7 PLC.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="flex justify-between items-center">
                        Connection Settings
                        {status && (
                            <Badge variant={status === 'connected' ? "default" : "destructive"}>
                                {status === 'connected' ? <CheckCircle2 className="h-3 w-3 mr-1" /> : <XCircle className="h-3 w-3 mr-1" />}
                                {status === 'connected' ? "Connected" : "Failed"}
                            </Badge>
                        )}
                    </CardTitle>
                    <CardDescription>Target PLC Details</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label>PLC IP Address</Label>
                        <Input
                            value={snap7Config.ip}
                            onChange={(e) => setSnap7Config({ ...snap7Config, ip: e.target.value })}
                            placeholder="192.168.0.1"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Rack</Label>
                            <Input
                                type="number"
                                value={snap7Config.rack}
                                onChange={(e) => setSnap7Config({ ...snap7Config, rack: parseInt(e.target.value) || 0 })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Slot</Label>
                            <Input
                                type="number"
                                value={snap7Config.slot}
                                onChange={(e) => setSnap7Config({ ...snap7Config, slot: parseInt(e.target.value) || 0 })}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Update Interval (ms)</Label>
                        <Input
                            type="number"
                            step={100}
                            value={snap7Config.interval || 1000}
                            onChange={(e) => setSnap7Config({ ...snap7Config, interval: parseInt(e.target.value) || 1000 })}
                        />
                    </div>

                    <div className="flex gap-4 pt-4">
                        <Button variant="secondary" onClick={handleTest} disabled={testing}>
                            {testing ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : "Test Connection"}
                        </Button>
                        <Button variant="outline" onClick={downloadGatewayConfig}>
                            <Download className="mr-2 h-4 w-4" /> Download Config File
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
