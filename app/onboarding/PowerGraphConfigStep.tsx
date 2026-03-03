'use client';

import React, { useState } from 'react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, BarChart3, Zap, Plus, X, Search, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';

// Multi-select component helper
const MultiPointSelector = ({
    selectedIds,
    allPoints,
    onChange,
    placeholder = "Add data point..."
}: {
    selectedIds: string[];
    allPoints: { id: string; name: string }[];
    onChange: (ids: string[]) => void;
    placeholder?: string;
}) => {
    const [open, setOpen] = useState(false);

    const handleSelect = (id: string) => {
        if (selectedIds.includes(id)) {
            onChange(selectedIds.filter(i => i !== id));
        } else {
            onChange([...selectedIds, id]);
        }
    };

    const handleRemove = (id: string) => {
        onChange(selectedIds.filter(i => i !== id));
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2 min-h-[40px] p-2 border rounded-md bg-background/50">
                {selectedIds.length === 0 && (
                    <span className="text-sm text-muted-foreground py-1 px-2">No points selected</span>
                )}
                {selectedIds.map(id => {
                    const point = allPoints.find(p => p.id === id);
                    return (
                        <Badge key={id} variant="secondary" className="flex items-center gap-1 pr-1">
                            {point ? point.name : id}
                            {/* <span className="text-[10px] opacity-50 ml-1">({id})</span> */}
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-4 w-4 ml-1 hover:bg-destructive/20 hover:text-destructive rounded-full"
                                onClick={() => handleRemove(id)}
                            >
                                <X className="h-3 w-3" />
                                <span className="sr-only">Remove</span>
                            </Button>
                        </Badge>
                    );
                })}
            </div>

            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between">
                        <span className="flex items-center gap-2 text-muted-foreground font-normal">
                            <Plus className="h-4 w-4" /> {placeholder}
                        </span>
                        <Search className="h-4 w-4 opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[300px] p-0" align="start">
                    <Command>
                        <CommandInput placeholder="Search data points..." />
                        <CommandList>
                            <CommandEmpty>No data point found.</CommandEmpty>
                            <CommandGroup heading="Available Points">
                                {allPoints.map((point) => (
                                    <CommandItem
                                        key={point.id}
                                        value={point.id + ' ' + point.name} // Allow search by name or ID
                                        onSelect={() => handleSelect(point.id)}
                                    >
                                        <Check
                                            className={cn(
                                                "mr-2 h-4 w-4",
                                                selectedIds.includes(point.id) ? "opacity-100" : "opacity-0"
                                            )}
                                        />
                                        <div className="flex flex-col">
                                            <span>{point.name}</span>
                                            <span className="text-[10px] text-muted-foreground font-mono">{point.id}</span>
                                        </div>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
        </div>
    );
};

const PowerGraphConfigStep = () => {
    const { nextStep, prevStep, powerGraphConfig, setPowerGraphConfig, dataPointsConfig } = useOnboarding();

    // Filter points suitable for graphing (numeric types ideally, but we list all for flexibility)
    const availablePoints = dataPointsConfig.map(dp => ({ id: dp.id, name: dp.label || dp.name || dp.id }));

    // Ensure arrays are initialized (handling legacy or uninitialized states)
    const generationPoints = powerGraphConfig.generationPoints || [];
    const loadPoints = powerGraphConfig.loadPoints || [];

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <LineChart className="h-6 w-6 text-primary" />
                    Main Power Graph
                </h2>
                <p className="text-muted-foreground">Configure the primary power generation vs load visualization.</p>
            </div>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div className="space-y-1">
                        <CardTitle className="text-base">Dashboard Graph</CardTitle>
                        <CardDescription>Display a live chart on the main dashboard.</CardDescription>
                    </div>
                    <Switch
                        checked={powerGraphConfig.enabled}
                        onCheckedChange={c => setPowerGraphConfig({ ...powerGraphConfig, enabled: c })}
                    />
                </CardHeader>
                {powerGraphConfig.enabled && (
                    <CardContent className="space-y-4 pt-4 border-t">
                        <div className="grid grid-cols-1 gap-6">

                            {/* Generation Config */}
                            <div className="space-y-4 p-4 border rounded-md bg-blue-50/30 border-blue-100 dark:bg-blue-900/10 dark:border-blue-900/50">
                                <Label className="flex items-center gap-2 text-base text-blue-700 dark:text-blue-300">
                                    <Zap className="h-5 w-5" /> Total Generation (kW)
                                </Label>
                                <p className="text-sm text-muted-foreground mb-2">
                                    Select all sources that contribute to power generation (e.g., Solar Inverters, Wind Turbines). Values will be summed.
                                </p>
                                <MultiPointSelector
                                    selectedIds={generationPoints}
                                    allPoints={availablePoints}
                                    onChange={(ids) => setPowerGraphConfig({ ...powerGraphConfig, generationPoints: ids })}
                                    placeholder="Add generation source..."
                                />
                            </div>

                            {/* Load Config */}
                            <div className="space-y-4 p-4 border rounded-md bg-green-50/30 border-green-100 dark:bg-green-900/10 dark:border-green-900/50">
                                <Label className="flex items-center gap-2 text-base text-green-700 dark:text-green-300">
                                    <BarChart3 className="h-5 w-5" /> Total Load / Consumption (kW)
                                </Label>
                                <p className="text-sm text-muted-foreground mb-2">
                                    Select all points that represent power consumption.
                                </p>
                                <MultiPointSelector
                                    selectedIds={loadPoints}
                                    allPoints={availablePoints}
                                    onChange={(ids) => setPowerGraphConfig({ ...powerGraphConfig, loadPoints: ids })}
                                    placeholder="Add load source..."
                                />
                            </div>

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

export default PowerGraphConfigStep;
