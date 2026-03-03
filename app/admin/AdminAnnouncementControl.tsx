'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Megaphone, Send } from 'lucide-react';
import { useWebSocket } from '@/hooks/useWebSocketListener';
import { toast } from 'sonner';

export function AdminAnnouncementControl() {
    const { sendJsonMessage, isConnected } = useWebSocket();
    const [message, setMessage] = useState('');
    const [severity, setSeverity] = useState('info');

    const handleBroadcast = () => {
        if (!message.trim()) {
            toast.error("Message cannot be empty.");
            return;
        }

        if (!isConnected) {
            toast.error("WebSocket not connected. Cannot send announcement.");
            return;
        }

        sendJsonMessage({
            type: 'admin-announcement',
            payload: {
                message: message.trim(),
                severity
            }
        });

        // Optimistic clear, server will confirm via toast
        setMessage('');
        toast.info("Broadcasting announcement...");
    };

    return (
        <Card className="w-full">
            <CardHeader>
                <div className="flex items-center gap-2">
                    <Megaphone className="w-5 h-5 text-primary" />
                    <CardTitle>System Announcement</CardTitle>
                </div>
                <CardDescription>
                    Broadcast a real-time message to all active users.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <Label>Message</Label>
                    <Textarea
                        placeholder="Type your announcement here..."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        className="resize-none min-h-[80px]"
                    />
                </div>
                <div className="flex items-end gap-4">
                    <div className="space-y-2 flex-1">
                        <Label>Severity / Type</Label>
                        <Select value={severity} onValueChange={setSeverity}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="info">Information (Blue)</SelectItem>
                                <SelectItem value="success">Success (Green)</SelectItem>
                                <SelectItem value="warning">Warning (Yellow)</SelectItem>
                                <SelectItem value="error">Critical (Red)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <Button onClick={handleBroadcast} disabled={!isConnected || !message.trim()} className="w-32">
                        <Send className="w-4 h-4 mr-2" />
                        Broadcast
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
