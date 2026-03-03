'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, Variants } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { NotificationConfigModal } from '@/components/admin/NotificationConfigModal';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  ShieldCheck, BellRing, Users, ScrollText, AlertTriangle, Settings,
  SlidersHorizontal, BarChart3, LockKeyhole, Mail, MessageSquare,
  Power, Bot, Activity, Wifi, Database, Radio, CheckCircle2, XCircle, Factory
} from 'lucide-react';
import { UserRole } from '@/types/auth';
import { useAppStore } from '@/stores/appStore';
import { cn } from '@/lib/utils';
import { APP_AUTHOR } from '@/config/constants';
import { ManualNotificationModal } from '@/components/admin/ManualNotificationModal';
import { SystemLogsModal } from '@/components/admin/SystemLogsModal';
import { SettingsModal } from '@/components/admin/SettingsModal';
import { SmtpSettingsModal } from '@/components/admin/SmtpSettingsModal';
import { MqttSettingsModal } from '@/components/admin/MqttSettingsModal';
import { ExternalDeviceSettingsModal } from '@/components/admin/ExternalDeviceSettingsModal';
import { AiConfigModal } from '@/components/admin/AiConfigModal';
import { toast } from 'sonner';
import { AdminAnnouncementControl } from './AdminAnnouncementControl';
import { ReportingModal } from '@/components/admin/ReportingModal';

const pageVariants: Variants = {
  initial: { opacity: 0, scale: 0.98 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.4, ease: "easeOut" } },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.3, ease: "easeIn" } },
};

export default function AdminPage() {
  const router = useRouter();
  const { currentUser, aiConfig, fetchAiWelcomeMessage } = useAppStore();

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isManualNotifyModalOpen, setIsManualNotifyModalOpen] = useState(false);
  const [isLogsModalOpen, setIsLogsModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isSmtpModalOpen, setIsSmtpModalOpen] = useState(false);
  const [isExtDeviceModalOpen, setIsExtDeviceModalOpen] = useState(false);
  const [isAiConfigModalOpen, setIsAiConfigModalOpen] = useState(false);
  const [isMqttModalOpen, setIsMqttModalOpen] = useState(false);
  const [isReportingModalOpen, setIsReportingModalOpen] = useState(false);

  // Local state for Master Switch (to optimize UI responsiveness)
  const [aiEnabled, setAiEnabled] = useState(true);

  // Sync with store on load
  useEffect(() => {
    if (aiConfig) {
      setAiEnabled(aiConfig.isAiEnabled ?? true);
    }
  }, [aiConfig]);

  // Master AI Switch Handler
  const toggleAi = async (enabled: boolean) => {
    setAiEnabled(enabled);
    try {
      // Optimistically update local UI
      const res = await fetch('/api/admin/ai-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAiEnabled: enabled })
      });

      if (res.ok) {
        toast.success(enabled ? "AI Engine Online" : "AI Engine Offline", {
          description: enabled ? "AV-Bot is now analyzing data streams." : "All AI automated insights have been paused."
        });

        // Update Global Store
        if (aiConfig) {
          useAppStore.getState().setAiConfig({ ...aiConfig, isAiEnabled: enabled });
        }
      } else {
        setAiEnabled(!enabled); // Revert
        toast.error("Failed to update AI status");
      }
    } catch (e) {
      setAiEnabled(!enabled); // Revert
      toast.error("Network error updating AI status");
    }
  };

  if (currentUser?.role !== UserRole.ADMIN) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-6">
        <AlertTriangle className="h-16 w-16 text-red-500 mb-4" />
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Access Denied</h1>
        <p className="text-slate-500 mt-2">Administrator privileges required.</p>
        <Button onClick={() => router.push('/dashboard')} className="mt-6" variant="outline">Return to Dashboard</Button>
      </div>
    );
  }

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit" className="p-4 md:p-8 space-y-8">

      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3 text-slate-900 dark:text-slate-50">
            <ShieldCheck className="h-8 w-8 text-indigo-500" />
            Command Center
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            System administration and real-time configuration.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="px-3 py-1 bg-green-500/10 text-green-600 border-green-200 dark:bg-green-500/20 dark:text-green-400 dark:border-green-900">
            <CheckCircle2 className="h-3 w-3 mr-1" /> System Healthy
          </Badge>
          <Badge variant="outline" className="px-3 py-1 bg-indigo-500/10 text-indigo-600 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-400 dark:border-indigo-900">
            v{process.env.NEXT_PUBLIC_APP_VERSION || '1.6.0'}
          </Badge>
        </div>
      </div>

      {/* Vitality Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <VitalityCard
          title="AI Engine Status"
          value={aiEnabled ? "Online" : "Pausing..."}
          subValue={aiEnabled ? "Active Monitoring" : "Standby Mode"}
          icon={Bot}
          colorClass={aiEnabled ? "text-violet-500" : "text-slate-400"}
        />
        <VitalityCard
          title="System Users"
          // In this offline/single-tenant version, we usually have 1 active admin session
          value="1 Active"
          subValue="Admin Session"
          icon={Users}
          colorClass="text-blue-500"
        />
        <VitalityCard
          title="Data Streams"
          // Dynamically check MQTT status
          value={useAppStore.getState().mqttStatus === 'connected' ? "Connected" : "Disconnected"}
          subValue="MQTT / External Devices"
          icon={Activity}
          colorClass={useAppStore.getState().mqttStatus === 'connected' ? "text-emerald-500" : "text-amber-500"}
        />
        <VitalityCard
          title="Security Check"
          value="Passed"
          subValue="Authorization Active"
          icon={LockKeyhole}
          colorClass="text-rose-500"
        />
      </div>

      {/* System Announcement Section */}
      <div className="w-full">
        <AdminAnnouncementControl />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ... */}

        {/* Main Column: Configuration Modules */}
        <div className="lg:col-span-2 space-y-8">

          {/* AI ENGINEER MODULE */}
          <section className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Bot className="h-5 w-5 text-violet-500" /> AI Engineer (AV-Bot)
            </h3>
            <Card className="border-violet-200 dark:border-violet-900/50 bg-gradient-to-br from-white to-violet-50/50 dark:from-slate-900 dark:to-violet-950/20 shadow-md">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl">AV-Bot Configuration</CardTitle>
                  <div className="flex items-center gap-2">
                    <span className={cn("text-xs font-medium uppercase tracking-wider", aiEnabled ? "text-green-600" : "text-slate-500")}>
                      {aiEnabled ? "Enabled" : "Disabled"}
                    </span>
                    <Switch checked={aiEnabled} onCheckedChange={toggleAi} className="data-[state=checked]:bg-green-500" />
                  </div>
                </div>
                <CardDescription>Manage the autonomous energy analyst persona and capabilities.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className={`grid md:grid-cols-2 gap-4 transition-opacity duration-300 ${aiEnabled ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                  <Button variant="outline" className="h-auto py-4 justify-start gap-4 border-violet-200 hover:bg-violet-50 dark:border-violet-800 dark:hover:bg-violet-900/20" onClick={() => setIsAiConfigModalOpen(true)}>
                    <div className="p-2 bg-violet-100 dark:bg-violet-900/50 rounded-lg text-violet-600 dark:text-violet-300">
                      <SlidersHorizontal className="h-5 w-5" />
                    </div>
                    <div className="text-left">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">Configure Logic</div>
                      <div className="text-xs text-slate-500">Edit equations, prompt & persona</div>
                    </div>
                  </Button>
                  <Button variant="outline" className="h-auto py-4 justify-start gap-4 border-violet-200 hover:bg-violet-50 dark:border-violet-800 dark:hover:bg-violet-900/20" disabled>
                    <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-400">
                      <Activity className="h-5 w-5" />
                    </div>
                    <div className="text-left">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">Analysis Logs</div>
                      <div className="text-xs text-slate-500">View decision history (Coming Soon)</div>
                    </div>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* DATA STREAMS MODULE */}
          <section className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Wifi className="h-5 w-5 text-blue-500" /> Data Streams
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              <ConfigCard
                title="MQTT Connections"
                description="Manage broker settings and topic mappings."
                icon={Radio}
                onClick={() => setIsMqttModalOpen(true)}
                colorClass="text-blue-500 bg-blue-500/10"
              />
              <ConfigCard
                title="External Devices"
                description="Configure modbus/tcp or other external inputs."
                icon={Database}
                onClick={() => setIsExtDeviceModalOpen(true)}
                colorClass="text-emerald-500 bg-emerald-500/10"
              />
            </div>
          </section>

          {/* NOTIFICATIONS MODULE */}
          <section className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <BellRing className="h-5 w-5 text-amber-500" /> Notifications
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              <ConfigCard
                title="Alert Rules"
                description="Set triggers & conditions."
                icon={AlertTriangle}
                onClick={() => setIsModalOpen(true)}
                colorClass="text-amber-500 bg-amber-500/10"
              />
              <ConfigCard
                title="Notification Settings"
                description="Manage SMTP & Recipients."
                icon={Mail}
                onClick={() => setIsSmtpModalOpen(true)}
                colorClass="text-indigo-500 bg-indigo-500/10"
              />
              <ConfigCard
                title="Automated Reports"
                description="Schedule daily/weekly email summaries."
                icon={ScrollText}
                onClick={() => setIsReportingModalOpen(true)}
                colorClass="text-green-500 bg-green-500/10"
              />
            </div>
          </section>

        </div>

        {/* Side Column: System & Tools */}
        <div className="space-y-8">

          {/* SYSTEM MAINTENANCE */}
          <section className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Settings className="h-5 w-5 text-slate-500" /> System
            </h3>
            <Card className="bg-slate-50 dark:bg-slate-900 border-dashed">
              <CardContent className="pt-6 space-y-3">
                <Button variant="outline" className="w-full justify-start gap-3" onClick={() => setIsLogsModalOpen(true)}>
                  <ScrollText className="h-4 w-4 text-emerald-500" />
                  View System Logs
                </Button>
                <Button variant="outline" className="w-full justify-start gap-3" onClick={() => setIsManualNotifyModalOpen(true)}>
                  <MessageSquare className="h-4 w-4 text-blue-500" />
                  Send Manual Broadcast
                </Button>
                <div className="h-px bg-slate-200 dark:bg-slate-800 my-2" />
                <Button variant="outline" className="w-full justify-start gap-3" onClick={() => router.push('/admin/backup')}>
                  <Database className="h-4 w-4 text-indigo-500" />
                  Backup & Restore
                </Button>
                <Button variant="outline" className="w-full justify-start gap-3" onClick={() => router.push('/admin/plant-management')}>
                  <Factory className="h-4 w-4 text-amber-500" />
                  Plant Configuration
                </Button>
                <Button variant="outline" className="w-full justify-start gap-3" onClick={() => router.push('/maintenance')}>
                  <Settings className="h-4 w-4 text-slate-500" />
                  Maintenance Console
                </Button>
              </CardContent>
            </Card>
          </section>

          {/* DANGER ZONE */}
          <section className="space-y-4">
            <h3 className="text-lg font-semibold text-red-600 dark:text-red-400 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" /> Danger Zone
            </h3>
            <Card className="border-red-100 bg-red-50/50 dark:bg-red-900/10 dark:border-red-900/50">
              <CardContent className="pt-6">
                <Button
                  variant="destructive"
                  className="w-full justify-start gap-3 bg-red-600 hover:bg-red-700"
                  onClick={async () => {
                    if (window.confirm("CRITICAL WARNING: This will wipe all configuration and reset the dashboard to factory state. This action cannot be undone.\n\nAre you absolutely sure?")) {
                      const res = await fetch('/api/onboarding/reset-config', { method: 'POST' });
                      if (res.ok) window.location.href = '/onboarding';
                    }
                  }}
                >
                  <Power className="h-4 w-4" />
                  Factory Reset System
                </Button>
              </CardContent>
            </Card>
          </section>

        </div>
      </div>

      {/* Modals */}
      <NotificationConfigModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
      <ManualNotificationModal isOpen={isManualNotifyModalOpen} onClose={() => setIsManualNotifyModalOpen(false)} />
      <SystemLogsModal isOpen={isLogsModalOpen} onClose={() => setIsLogsModalOpen(false)} />
      <SettingsModal isOpen={isSettingsModalOpen} onClose={() => setIsSettingsModalOpen(false)} />
      <MqttSettingsModal isOpen={isMqttModalOpen} onClose={() => setIsMqttModalOpen(false)} />
      <ExternalDeviceSettingsModal isOpen={isExtDeviceModalOpen} onClose={() => setIsExtDeviceModalOpen(false)} />
      <AiConfigModal isOpen={isAiConfigModalOpen} onClose={() => setIsAiConfigModalOpen(false)} />
      <SmtpSettingsModal isOpen={isSmtpModalOpen} onClose={() => setIsSmtpModalOpen(false)} />
      <ReportingModal isOpen={isReportingModalOpen} onClose={() => setIsReportingModalOpen(false)} />

    </motion.div>
  );
}

// Sub-components for cleaner code
function VitalityCard({ title, value, subValue, icon: Icon, colorClass }: { title: string, value: string, subValue: string, icon: any, colorClass: string }) {
  return (
    <Card>
      <CardContent className="p-6 flex items-center gap-4">
        <div className={`p-3 rounded-full bg-slate-100 dark:bg-slate-800 ${colorClass}`}>
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <h4 className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</h4>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{value}</div>
          <div className="text-xs text-slate-400">{subValue}</div>
        </div>
      </CardContent>
    </Card>
  )
}

function ConfigCard({ title, description, icon: Icon, onClick, colorClass }: any) {
  return (
    <Card className="cursor-pointer hover:shadow-md transition-all hover:bg-slate-50 dark:hover:bg-slate-800/50 group" onClick={onClick}>
      <CardContent className="p-6 flex items-start gap-4">
        <div className={`p-2 rounded-lg ${colorClass} group-hover:scale-110 transition-transform`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-slate-100">{title}</h4>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{description}</p>
        </div>
      </CardContent>
    </Card>
  )
}