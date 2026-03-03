
import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Save } from "lucide-react";
import { toast } from 'sonner';

export function NotificationSettings() {
    const [config, setConfig] = useState({
        smtp: { host: '', port: 587, user: '', pass: '', secure: false },
        recipients: [] as string[]
    });
    const [recipientInput, setRecipientInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        fetch('/api/alerts/notification').then(r => r.json()).then(setConfig).catch(console.error);
    }, []);

    const handleSave = async () => {
        setIsLoading(true);
        try {
            const res = await fetch('/api/alerts/notification', {
                method: 'POST', body: JSON.stringify(config)
            });
            if (res.ok) toast.success("Notification settings saved");
            else toast.error("Failed to save settings");
        } catch (e) { toast.error("Error saving settings"); }
        finally { setIsLoading(false); }
    };

    const addRecipient = () => {
        if (recipientInput && !config.recipients.includes(recipientInput)) {
            setConfig({ ...config, recipients: [...config.recipients, recipientInput] });
            setRecipientInput('');
        }
    };

    const removeRecipient = (email: string) => {
        setConfig({ ...config, recipients: config.recipients.filter(r => r !== email) });
    };

    return (
        <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Mail size={20} /> Email Notifications</CardTitle></CardHeader>
            <CardContent className="space-y-6">
                <div className="grid gap-4 border p-4 rounded-lg bg-slate-50 dark:bg-slate-900">
                    <h3 className="font-semibold text-sm uppercase text-slate-500">SMTP Server Configuration</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Host</Label>
                            <Input value={config.smtp.host} onChange={e => setConfig({ ...config, smtp: { ...config.smtp, host: e.target.value } })} placeholder="smtp.example.com" />
                        </div>
                        <div className="space-y-2">
                            <Label>Port</Label>
                            <Input type="number" value={config.smtp.port} onChange={e => setConfig({ ...config, smtp: { ...config.smtp, port: Number(e.target.value) } })} />
                        </div>
                        <div className="space-y-2">
                            <Label>User</Label>
                            <Input value={config.smtp.user} onChange={e => setConfig({ ...config, smtp: { ...config.smtp, user: e.target.value } })} />
                        </div>
                        <div className="space-y-2">
                            <Label>Password</Label>
                            <Input type="password" value={config.smtp.pass} onChange={e => setConfig({ ...config, smtp: { ...config.smtp, pass: e.target.value } })} placeholder="********" />
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <Label>Recipients</Label>
                    <div className="flex gap-2">
                        <Input value={recipientInput} onChange={e => setRecipientInput(e.target.value)} placeholder="email@example.com" />
                        <Button onClick={addRecipient} variant="secondary">Add</Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {config.recipients.map(email => (
                            <div key={email} className="bg-slate-200 dark:bg-slate-800 px-3 py-1 rounded-full flex items-center gap-2 text-sm">
                                {email} <button onClick={() => removeRecipient(email)} className="text-red-500 ml-1 hover:text-red-700">×</button>
                            </div>
                        ))}
                    </div>
                </div>

                <Button onClick={handleSave} disabled={isLoading} className="w-full"><Save className="w-4 h-4 mr-2" /> Save Configuration</Button>
            </CardContent>
        </Card>
    );
}
