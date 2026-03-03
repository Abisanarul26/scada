'use client';

import React, { useState } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CloudSun, Sun, Wind, CloudRain, MapPin, Loader2, PlayCircle } from 'lucide-react';
import { toast } from 'sonner';

const WeatherConfigStep = () => {
    const { nextStep, prevStep, weatherConfig, setWeatherConfig, plantConfig } = useOnboarding();
    const [isTesting, setIsTesting] = useState(false);
    const [testResult, setTestResult] = useState<{ success: boolean; message: string; data?: any } | null>(null);

    const handleTestConnection = async () => {
        setIsTesting(true);
        setTestResult(null);
        try {
            const res = await fetch('/api/weather/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    provider: weatherConfig.provider,
                    apiKey: weatherConfig.apiKey,
                    location: `${plantConfig.city}, ${plantConfig.country}`
                })
            });
            const data = await res.json();
            setTestResult(data);
            if (data.success) {
                toast.success('Connection Successful');
            } else {
                toast.error('Test Failed: ' + data.message);
            }
        } catch (e) {
            setTestResult({ success: false, message: 'Network or Server Error', data: e });
            toast.error('Test Failed');
        } finally {
            setIsTesting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <CloudSun className="h-6 w-6 text-primary" />
                    Weather Data Integration
                </h2>
                <p className="text-muted-foreground">Real-time weather data for forecasting and efficiency analysis.</p>
            </div>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div className="space-y-1">
                        <CardTitle className="text-base">Enable Weather Data</CardTitle>
                        <CardDescription>Fetch live temperature, irradiance, and wind speed.</CardDescription>
                    </div>
                    <Switch
                        checked={weatherConfig.enabled}
                        onCheckedChange={c => setWeatherConfig({ ...weatherConfig, enabled: c })}
                    />
                </CardHeader>
                {weatherConfig.enabled && (
                    <CardContent className="space-y-4 pt-4 border-t">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Provider</Label>
                                <Select
                                    value={weatherConfig.provider}
                                    onValueChange={(v: any) => setWeatherConfig({ ...weatherConfig, provider: v })}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Provider" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="openweather">OpenWeatherMap</SelectItem>
                                        <SelectItem value="meteoblue">Meteoblue</SelectItem>
                                        <SelectItem value="weatherapi">WeatherAPI.com</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>API Key</Label>
                                <Input
                                    type="password"
                                    placeholder="Enter API Key"
                                    value={weatherConfig.apiKey || ''}
                                    onChange={e => setWeatherConfig({ ...weatherConfig, apiKey: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="bg-muted/50 p-3 rounded-md flex items-start gap-3 text-sm">
                            <MapPin className="h-4 w-4 mt-0.5 text-primary" />
                            <div>
                                <span className="font-semibold block">Using Plant Location</span>
                                {plantConfig.city}, {plantConfig.country}
                            </div>
                        </div>

                        <div className="flex gap-4 pt-2">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Sun className="h-3 w-3" /> Irradiance
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Wind className="h-3 w-3" /> Wind Speed
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <CloudRain className="h-3 w-3" /> Precipitation
                            </div>
                        </div>

                        <div className="pt-4 border-t space-y-2">
                            <div className="flex justify-between items-center">
                                <Label>Connection Test</Label>
                                <Button size="sm" variant="secondary" onClick={handleTestConnection} disabled={isTesting}>
                                    {isTesting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <PlayCircle className="h-4 w-4 mr-2" />}
                                    Test Connection
                                </Button>
                            </div>

                            {testResult && (
                                <div className="mt-2 text-sm">
                                    <div className={`p-2 rounded-t-md font-medium border-x border-t ${testResult.success ? 'bg-green-100 text-green-800 border-green-200' : 'bg-red-100 text-red-800 border-red-200'}`}>
                                        {testResult.success ? 'Success' : 'Failed'}: {testResult.message}
                                    </div>
                                    <div className="bg-slate-950 text-slate-50 p-3 rounded-b-md overflow-x-auto border-x border-b border-slate-800">
                                        <pre className="text-xs font-mono">{JSON.stringify(testResult.data, null, 2)}</pre>
                                    </div>
                                </div>
                            )}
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

export default WeatherConfigStep;
