'use client';

import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { Building2, MapPin, Tag, Bolt, Server, Globe } from 'lucide-react';
import { useOnboarding } from './OnboardingContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import * as z from 'zod';
import { PlantType } from '@/types/config';

const plantConfigSchema = z.object({
  plantName: z.string().min(1, 'Plant Name is required'),
  city: z.string().min(1, 'City is required'),
  country: z.string().min(1, 'Country is required'),
  plantType: z.enum(['solar', 'wind', 'mini-grid', 'micro-grid', 'other'] as const),
  capacityKw: z.number().min(0.1, 'Capacity must be greater than 0'),
  appName: z.string().optional(),
  opcUaEndpointOffline: z.string().optional(),
  opcUaEndpointOnline: z.string().optional(),
});

type PlantConfigFormData = z.infer<typeof plantConfigSchema>;

const PlantConfigStep = () => {
  const { plantConfig, setPlantConfig, nextStep } = useOnboarding();

  const form = useForm<PlantConfigFormData>({
    resolver: zodResolver(plantConfigSchema),
    defaultValues: {
      plantName: plantConfig.name || '',
      city: plantConfig.city || '',
      country: plantConfig.country || '',
      plantType: plantConfig.type || 'solar',
      capacityKw: plantConfig.capacityKw || 0,
      appName: plantConfig.appName || '',
      opcUaEndpointOffline: plantConfig.opcUaEndpointOffline || '',
      opcUaEndpointOnline: plantConfig.opcUaEndpointOnline || ''
    }
  });

  useEffect(() => {
    const subscription = form.watch((value) => {
      if (value.plantName && value.city && value.country) {
        setPlantConfig({
          name: value.plantName || '',
          city: value.city || '',
          country: value.country || '',
          type: (value.plantType as PlantType) || 'solar',
          capacityKw: value.capacityKw || 0,
          appName: value.appName,
          opcUaEndpointOffline: value.opcUaEndpointOffline,
          opcUaEndpointOnline: value.opcUaEndpointOnline
        });
      }
    });
    return () => subscription.unsubscribe();
  }, [form.watch, setPlantConfig]);

  const handleSubmit = (data: PlantConfigFormData) => {
    setPlantConfig({
      name: data.plantName,
      city: data.city,
      country: data.country,
      type: data.plantType,
      capacityKw: data.capacityKw,
      appName: data.appName,
      opcUaEndpointOffline: data.opcUaEndpointOffline,
      opcUaEndpointOnline: data.opcUaEndpointOnline
    });
    nextStep();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Building2 className="h-6 w-6 text-primary" />
        <h2 className="text-2xl font-bold">System Configuration</h2>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField
              control={form.control}
              name="plantName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Plant Name</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input className="pl-9" placeholder="My Solar Plant" {...field} />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="plantType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Plant Type</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="solar">Solar</SelectItem>
                      <SelectItem value="wind">Wind</SelectItem>
                      <SelectItem value="mini-grid">Mini-Grid</SelectItem>
                      <SelectItem value="micro-grid">Micro-Grid</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="city"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>City</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input className="pl-9" placeholder="New York" {...field} />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="country"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Country</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Globe className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input className="pl-9" placeholder="USA" {...field} />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="capacityKw"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Capacity (kW)</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Bolt className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        className="pl-9"
                        type="number"
                        step="0.1"
                        placeholder="100"
                        {...field}
                        onChange={e => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                      <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">kW</span>
                    </div>
                  </FormControl>
                  <FormDescription>Total installed capacity in kilowatts</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit">Next Step</Button>
          </div>
        </form>
      </Form>
    </div>
  );
};

export default PlantConfigStep;