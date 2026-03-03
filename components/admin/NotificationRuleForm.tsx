// components/admin/NotificationRuleForm.tsx
'use client';

import React, { useMemo } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { motion, Variants } from 'framer-motion';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { MultiSelect } from "@/components/ui/multi-select";
import { DataPoint } from '@/config/dataPoints';
import { NotificationRule } from '@/types/notifications';
import {
  Tags, Target, Zap, Loader2, Save, Mail, MessageSquare,
  CalendarClock, ListChecks, Plus, Trash2, Gauge
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAppStore } from '@/stores/appStore';

// --- Schema Definition ---

const conditionSchema = z.object({
  operator: z.enum(['==', '!=', '<', '<=', '>', '>=']), // simplified for multi-condition
  value: z.coerce.string().default(''), // Handle as string in form, convert later
  severity: z.enum(['info', 'warning', 'critical']),
  message: z.string().optional()
});

const errorMappingSchema = z.object({
  code: z.coerce.string(), // store as string or cast later
  message: z.string(),
  severity: z.enum(['info', 'warning', 'critical'])
});

const scheduleSchema = z.object({
  time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  days: z.array(z.number()).min(1, "Select at least one day"),
});

// Base schema for Type Inference
const baseRuleSchema = z.object({
  name: z.string().min(3, 'Rule name must be at least 3 characters').max(100),
  type: z.enum(['THRESHOLD', 'SCHEDULED', 'MULTI_CONDITION']),

  // Target
  dataPointKeys: z.array(z.string()).default([]),

  // Threshold Logic
  condition: z.string().optional(),
  thresholdInputString: z.coerce.string().optional(),
  severity: z.enum(['info', 'warning', 'critical']).default('warning'),
  message: z.string().optional(),

  // Multi-Condition Logic
  conditions: z.array(conditionSchema).default([]),

  // Scheduled Logic
  schedule: scheduleSchema.optional(),

  // Common
  enabled: z.boolean().default(true),
  duration: z.coerce.number().min(0).default(0),
  sendEmail: z.boolean().default(false),
  sendSms: z.boolean().default(false),

  // Error Codes
  enableCustomErrorMap: z.boolean().default(false),
  errorMappings: z.array(errorMappingSchema).default([]),
});

// Refined schema for Validation
const ruleFormSchema = baseRuleSchema.refine(data => {
  if (data.type === 'THRESHOLD') {
    return data.dataPointKeys.length > 0 && !!data.condition;
  }
  if (data.type === 'MULTI_CONDITION') {
    return data.dataPointKeys.length > 0 && data.conditions.length > 0;
  }
  if (data.type === 'SCHEDULED') {
    return !!data.schedule?.time && data.schedule.days.length > 0;
  }
  return true;
}, {
  message: "Missing required fields for the selected rule type",
  path: ["type"],
});

type RuleFormValues = z.infer<typeof baseRuleSchema>;

interface NotificationRuleFormProps {
  initialData?: Partial<NotificationRule>;
  onSubmit: (data: Partial<NotificationRule>) => Promise<void>;
  onCancel: () => void;
  allDataPoints: DataPoint[];
  isSubmitting?: boolean;
}

const formItemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.07, duration: 0.3, ease: 'easeOut' },
  }),
};

export const NotificationRuleForm: React.FC<NotificationRuleFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  allDataPoints,
  isSubmitting: parentIsSubmitting,
}) => {
  // Default Values
  const defaultValues: RuleFormValues = {
    name: initialData?.name || '',
    type: initialData?.type || 'THRESHOLD',
    dataPointKeys: initialData?.dataPointKeys || (initialData?.dataPointKey ? [initialData.dataPointKey] : []),
    condition: initialData?.condition || '>',
    thresholdInputString: String(initialData?.thresholdValue ?? ''),
    severity: initialData?.severity || 'warning',
    message: initialData?.message || '',
    enabled: initialData?.enabled ?? true,
    duration: initialData?.duration || 0,
    sendEmail: initialData?.sendEmail || false,
    sendSms: initialData?.sendSms || false,
    conditions: (initialData?.conditions || []) as any,
    schedule: initialData?.schedule ? {
      time: initialData.schedule.time || '12:00',
      days: initialData.schedule.days || [1, 2, 3, 4, 5]
    } : { time: '09:00', days: [1, 2, 3, 4, 5] },
    enableCustomErrorMap: initialData?.enableCustomErrorMap || false,
    errorMappings: initialData?.errorMappings?.map(m => ({ ...m, code: String(m.code) })) || [],
  };

  // Use 'any' to bypass strict TS constraints with complex unions
  const form = useForm<any>({
    resolver: zodResolver(ruleFormSchema),
    defaultValues,
    mode: "onChange"
  });

  // Watchers
  const watchedType = useWatch({ control: form.control, name: 'type' });
  const watchedEnableErrorMap = useWatch({ control: form.control, name: 'enableCustomErrorMap' });
  const watchedDataPointKeys = useWatch({ control: form.control, name: 'dataPointKeys' });

  // Live Value Logic
  const opcUaNodeValues = useAppStore((state) => state.opcUaNodeValues);
  const liveValues = useMemo(() => {
    if (!watchedDataPointKeys || watchedDataPointKeys.length === 0) return {};
    const values: Record<string, any> = {};
    watchedDataPointKeys.forEach((key: string) => {
      const dp = allDataPoints.find(d => d.id === key);
      if (dp && dp.nodeId) {
        values[dp.name] = opcUaNodeValues[dp.nodeId];
      }
    });
    return values;
  }, [watchedDataPointKeys, opcUaNodeValues, allDataPoints]);

  // Data Point Options
  const dataPointOptions = useMemo(() =>
    allDataPoints.map(dp => ({ label: dp.name, value: dp.id })),
    [allDataPoints]);

  // Derived Logic
  const isScheduled = watchedType === 'SCHEDULED';
  const isMulti = watchedType === 'MULTI_CONDITION';

  // Form Arrays
  const { fields: conditionFields, append: appendCondition, remove: removeCondition } = useFieldArray({
    control: form.control,
    name: "conditions"
  });

  const { fields: errorMappingFields, append: appendMapping, remove: removeMapping, replace: replaceMappings } = useFieldArray({
    control: form.control,
    name: "errorMappings"
  });

  // CSV Logic
  const handleCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n');
      const newMappings: any[] = [];
      lines.forEach((line, idx) => {
        if (idx === 0) return; // Skip header assuming "Code,Message,Severity"
        const [code, message, severity] = line.split(',');
        if (code && message) {
          newMappings.push({
            code: code.trim(),
            message: message.trim(),
            severity: ['info', 'warning', 'critical'].includes(severity?.trim()) ? severity.trim() : 'warning'
          });
        }
      });
      replaceMappings(newMappings);
    };
    reader.readAsText(file);
  };

  const handleCsvExport = () => {
    const mappings = form.getValues('errorMappings');
    if (!mappings || mappings.length === 0) return;
    const csvContent = "Code,Message,Severity\n" + mappings.map((m: any) => `${m.code},${m.message},${m.severity}`).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'error_codes.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSubmit = async (values: RuleFormValues) => {
    const payload: Partial<NotificationRule> = {
      id: initialData?.id,
      name: values.name,
      type: values.type,
      enabled: values.enabled,
      dataPointKeys: values.dataPointKeys,
      sendEmail: values.sendEmail,
      sendSms: values.sendSms,
      duration: values.duration,
      enableCustomErrorMap: values.enableCustomErrorMap,
      errorMappings: values.errorMappings
    };

    if (values.type === 'THRESHOLD') {
      payload.condition = values.condition as any;
      payload.severity = values.severity;
      payload.message = values.message;
      const dp = allDataPoints.find(d => values.dataPointKeys?.[0] === d.id);
      const isNum = !dp || ['Float', 'Double', 'Int16', 'Int32'].some(t => dp.dataType?.includes(t) ?? false);
      payload.thresholdValue = isNum ? Number(values.thresholdInputString) : values.thresholdInputString;

    } else if (values.type === 'MULTI_CONDITION') {
      payload.conditions = values.conditions?.map(c => ({
        ...c,
        value: !isNaN(Number(c.value)) ? Number(c.value) : c.value,
        message: c.message || ''
      }));
    } else if (values.type === 'SCHEDULED') {
      payload.schedule = values.schedule;
    }

    await onSubmit(payload);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6 px-1">

        {/* 1. Rule Basics */}
        <motion.div custom={0} variants={formItemVariants} initial="initial" animate="animate" className="p-4 border rounded-xl bg-card shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Tags className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-lg">Rule Basics</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem>
                <FormLabel>Rule Name</FormLabel>
                <FormControl><Input placeholder="e.g. Generator Overheat" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="type" render={({ field }) => (
              <FormItem>
                <FormLabel>Rule Type</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    <SelectItem value="THRESHOLD">Simple Threshold</SelectItem>
                    <SelectItem value="MULTI_CONDITION">Multi-Condition</SelectItem>
                    <SelectItem value="SCHEDULED">Scheduled Check</SelectItem>
                  </SelectContent>
                </Select>
                <FormDescription>
                  {field.value === 'THRESHOLD' && 'Single condition check (e.g. Value > 50)'}
                  {field.value === 'MULTI_CONDITION' && 'Complex logic with multiple severity levels'}
                  {field.value === 'SCHEDULED' && 'Time-based recurrence'}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )} />
          </div>
        </motion.div>

        {/* 2. Target Selection */}
        {!isScheduled && (
          <motion.div custom={1} variants={formItemVariants} initial="initial" animate="animate" className="p-4 border rounded-xl bg-card shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-5 h-5 text-primary" />
              <h3 className="font-semibold text-lg">Target Data Points</h3>
            </div>

            <FormField control={form.control} name="dataPointKeys" render={({ field }) => (
              <FormItem>
                <FormLabel>Monitored Metrics</FormLabel>
                <MultiSelect
                  options={dataPointOptions}
                  selected={field.value || []}
                  onChange={field.onChange}
                  placeholder="Select metrics to monitor..."
                />
                <FormDescription>Select one or more data points to apply this rule to.</FormDescription>
                <FormMessage />
              </FormItem>
            )} />

            {Object.keys(liveValues).length > 0 && (
              <div className="mt-4 p-3 bg-muted/50 rounded-lg border">
                <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-2 flex items-center gap-1">
                  <Gauge className="w-3 h-3" /> Live Values Preview
                </h4>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(liveValues).slice(0, 5).map(([name, val]) => (
                    <Badge key={name} variant="outline" className="bg-background">
                      {name}: <span className="font-mono ml-1 font-bold">{String(val)}</span>
                    </Badge>
                  ))}
                  {Object.keys(liveValues).length > 5 && <span className="text-xs text-muted-foreground self-center">...</span>}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* 3. Logic Configuration */}
        <motion.div custom={2} variants={formItemVariants} initial="initial" animate="animate" className="p-4 border rounded-xl bg-card shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            {isScheduled ? <CalendarClock className="w-5 h-5 text-primary" /> :
              isMulti ? <ListChecks className="w-5 h-5 text-primary" /> :
                <Zap className="w-5 h-5 text-primary" />}
            <h3 className="font-semibold text-lg">
              {isScheduled ? 'Schedule Config' : isMulti ? 'Conditions Logic' : 'Threshold Logic'}
            </h3>
            {!isScheduled && (
              <div className="ml-auto flex items-center gap-2">
                <span className="text-sm font-medium">Use Error Codes</span>
                <FormField control={form.control} name="enableCustomErrorMap" render={({ field }) => (
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                )} />
              </div>
            )}
          </div>

          {/* ERROR MAP UI */}
          {watchedEnableErrorMap && !isScheduled && (
            <div className="space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex justify-between items-center bg-muted/30 p-2 rounded-md">
                <div className="text-sm text-muted-foreground">Define mappings for specific error codes or values.</div>
                <div className="flex gap-2">
                  <Input type="file" accept=".csv" className="hidden" id="csv-upload" onChange={handleCsvImport} />
                  <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById('csv-upload')?.click()}>
                    Import CSV
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={handleCsvExport}>
                    Export CSV
                  </Button>
                </div>
              </div>

              <div className="max-h-[300px] overflow-y-auto border rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-muted text-left sticky top-0">
                    <tr>
                      <th className="p-2 font-medium">Value/Code</th>
                      <th className="p-2 font-medium">Message</th>
                      <th className="p-2 font-medium">Severity</th>
                      <th className="p-2 font-medium w-[50px]">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {errorMappingFields.map((field, index) => (
                      <tr key={field.id} className="border-t">
                        <td className="p-2">
                          <FormField control={form.control} name={`errorMappings.${index}.code`} render={({ field }) => (
                            <Input className="h-8 w-full" {...field} placeholder="101" />
                          )} />
                        </td>
                        <td className="p-2">
                          <FormField control={form.control} name={`errorMappings.${index}.message`} render={({ field }) => (
                            <Input className="h-8 w-full" {...field} placeholder="Error desc..." />
                          )} />
                        </td>
                        <td className="p-2 w-[120px]">
                          <FormField control={form.control} name={`errorMappings.${index}.severity`} render={({ field }) => (
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="info">Info</SelectItem>
                                <SelectItem value="warning">Warning</SelectItem>
                                <SelectItem value="critical">Critical</SelectItem>
                              </SelectContent>
                            </Select>
                          )} />
                        </td>
                        <td className="p-2 flex justify-center">
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => removeMapping(index)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button type="button" variant="outline" size="sm" className="w-full border-dashed" onClick={() => appendMapping({ code: '', message: '', severity: 'warning' })}>
                <Plus className="w-4 h-4 mr-2" /> Add Error Code
              </Button>
            </div>
          )}

          {/* THRESHOLD LOGIC */}
          {watchedType === 'THRESHOLD' && !watchedEnableErrorMap && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField control={form.control} name="condition" render={({ field }) => (
                <FormItem>
                  <FormLabel>Operator</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value=">">Greater Than (&gt;)</SelectItem>
                      <SelectItem value="<">Less Than (&lt;)</SelectItem>
                      <SelectItem value="==">Equal To (==)</SelectItem>
                      <SelectItem value="!=">Not Equal (!=)</SelectItem>
                      <SelectItem value="is_true">Is True</SelectItem>
                      <SelectItem value="is_false">Is False</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />

              <FormField control={form.control} name="thresholdInputString" render={({ field }) => (
                <FormItem>
                  <FormLabel>Value</FormLabel>
                  <FormControl><Input placeholder="Threshold Value" {...field} /></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="severity" render={({ field }) => (
                <FormItem>
                  <FormLabel>Severity</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="info">Info</SelectItem>
                      <SelectItem value="warning">Warning</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />

              <div className="md:col-span-3">
                <FormField control={form.control} name="message" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Alert Message (Optional)</FormLabel>
                    <FormControl><Input placeholder="Custom message when triggered..." {...field} /></FormControl>
                  </FormItem>
                )} />
              </div>
            </div>
          )}

          {/* MULTI-CONDITION LOGIC */}
          {watchedType === 'MULTI_CONDITION' && !watchedEnableErrorMap && (
            <div className="space-y-4">
              {conditionFields.map((item, index) => (
                <div key={item.id} className="flex flex-wrap items-end gap-2 p-3 border rounded-lg bg-muted/20 group animate-in fade-in slide-in-from-top-1">
                  <FormField control={form.control} name={`conditions.${index}.operator`} render={({ field }) => (
                    <FormItem className="w-[120px]">
                      <FormLabel className="text-xs">Operator</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger className="h-9"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value=">">&gt;</SelectItem>
                          <SelectItem value="<">&lt;</SelectItem>
                          <SelectItem value="==">==</SelectItem>
                          <SelectItem value="!=">!=</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />

                  <FormField control={form.control} name={`conditions.${index}.value`} render={({ field }) => (
                    <FormItem className="w-[100px]">
                      <FormLabel className="text-xs">Value</FormLabel>
                      <FormControl><Input className="h-9" {...field} /></FormControl>
                    </FormItem>
                  )} />

                  <FormField control={form.control} name={`conditions.${index}.severity`} render={({ field }) => (
                    <FormItem className="w-[120px]">
                      <FormLabel className="text-xs">Severity</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger className="h-9"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="info">Info</SelectItem>
                          <SelectItem value="warning">Warning</SelectItem>
                          <SelectItem value="critical">Critical</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />

                  <FormField control={form.control} name={`conditions.${index}.message`} render={({ field }) => (
                    <FormItem className="flex-1 min-w-[200px]">
                      <FormLabel className="text-xs">Message</FormLabel>
                      <FormControl><Input className="h-9" placeholder="Alert message..." {...field} /></FormControl>
                    </FormItem>
                  )} />

                  <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-destructive self-end mb-1" onClick={() => removeCondition(index)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full border-dashed"
                onClick={() => appendCondition({ operator: '>', value: '0', severity: 'warning', message: '' })}
              >
                <Plus className="w-4 h-4 mr-2" /> Add Condition
              </Button>
            </div>
          )}

          {/* SCHEDULED LOGIC */}
          {watchedType === 'SCHEDULED' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="schedule.time" render={({ field }) => (
                <FormItem>
                  <FormLabel>Time of Day</FormLabel>
                  <FormControl>
                    <Input type="time" {...field} className="w-full md:w-[200px]" />
                  </FormControl>
                  <FormDescription>When to run this alert check.</FormDescription>
                </FormItem>
              )} />

              <FormField control={form.control} name="schedule.days" render={({ field }) => (
                <FormItem>
                  <FormLabel>Days of Week</FormLabel>
                  <div className="flex flex-wrap gap-2">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, idx) => {
                      const isSelected = field.value?.includes(idx);
                      return (
                        <Badge
                          key={day}
                          variant={isSelected ? "default" : "outline"}
                          className={`cursor-pointer select-none ${isSelected ? 'bg-primary hover:bg-primary/90' : 'hover:bg-muted'}`}
                          onClick={() => {
                            const current = field.value || [];
                            const next = isSelected
                              ? current.filter((d: number) => d !== idx)
                              : [...current, idx];
                            field.onChange(next);
                          }}
                        >
                          {day}
                        </Badge>
                      );
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          )}
        </motion.div>

        {/* 4. Actions & Behavior */}
        <motion.div custom={3} variants={formItemVariants} initial="initial" animate="animate" className="p-4 border rounded-xl bg-card shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-lg">Actions & Behavior</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="duration" render={({ field }) => (
              <FormItem>
                <FormLabel>Trigger Delay (Seconds)</FormLabel>
                <FormControl><Input type="number" min="0" {...field} /></FormControl>
                <FormDescription>Wait time before triggering (0 = Instant)</FormDescription>
              </FormItem>
            )} />

            <div className="space-y-4">
              <FormField control={form.control} name="sendEmail" render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-3 space-y-0 p-3 border rounded-lg">
                  <FormControl><Switch checked={!!field.value} onCheckedChange={field.onChange} /></FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel className="flex items-center gap-2"><Mail className="w-4 h-4" /> Send Email</FormLabel>
                  </div>
                </FormItem>
              )} />

              <FormField control={form.control} name="sendSms" render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-3 space-y-0 p-3 border rounded-lg">
                  <FormControl><Switch checked={!!field.value} onCheckedChange={field.onChange} /></FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel className="flex items-center gap-2"><MessageSquare className="w-4 h-4" /> Send SMS</FormLabel>
                  </div>
                </FormItem>
              )} />
            </div>
          </div>

          <div className="mt-4 pt-4 border-t">
            <FormField control={form.control} name="enabled" render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between">
                <div className="space-y-0.5">
                  <FormLabel>Rule Active</FormLabel>
                  <FormDescription>Enable or disable this rule entirely.</FormDescription>
                </div>
                <FormControl><Switch checked={!!field.value} onCheckedChange={field.onChange} /></FormControl>
              </FormItem>
            )} />
          </div>
        </motion.div>

        {/* Footer Controls */}
        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={parentIsSubmitting || form.formState.isSubmitting}>
            {parentIsSubmitting || form.formState.isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" /> Save Rule
              </>
            )}
          </Button>
        </div>

      </form>
    </Form>
  );
};