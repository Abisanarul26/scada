'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useOnboarding } from './OnboardingContext';
import { StatusHeaderPreview } from '@/components/onboarding/StatusHeaderPreview';
import { AiAssistant } from '@/components/ai/AiAssistant';
import { useAppStore } from '@/stores/appStore';
import { UserRole } from '@/types/auth'; // Ensure this type exists or is imported correctly
import { toast } from 'sonner';

// Import Steps
import SourceSelectionStep from './SourceSelectionStep';
import PlantConfigStep from './PlantConfigStep';
import SourceChoiceStep from './SourceChoiceStep';
// ConnectivityHubStep removed
import OpcUaConfigStep from './OpcUaConfigStep';
import Snap7ConfigStep from './Snap7ConfigStep';
import DbConfigStep from './DbConfigStep';
import DataPointDiscoveryStep from './DataPointDiscoveryStep';
import AiSetupStep from './AiSetupStep';
import FinalOverviewStep from './FinalOverviewStep';
import MqttConfigStep from './MqttConfigStep';
// Removed DynamicSteps imports for Snap7/Weather/Sld/PowerGraph as they are now real files
import WeatherConfigStep from './WeatherConfigStep';
import SldConfigStep from './SldConfigStep';
import PowerGraphConfigStep from './PowerGraphConfigStep';

const OnboardingClient = () => {
    const { currentStep, aiConfig, selectedSources, weatherConfig, setDynamicTotalSteps } = useOnboarding();
    const router = useRouter();
    const currentUser = useAppStore(state => state.currentUser);
    const [isAuthorized, setIsAuthorized] = useState(false);
    const [accessDenied, setAccessDenied] = useState(false);

    useEffect(() => {
        // Enforce Admin Access
        if (!currentUser || currentUser.role !== UserRole.ADMIN) {
            if (currentUser && currentUser.email !== 'guest@example.com') {
                // User is logged in but not admin
                setAccessDenied(true);
            } else {
                // User is not logged in (or is guest), redirect to login
                router.replace('/login');
            }
        } else {
            setIsAuthorized(true);
        }
    }, [currentUser, router]);

    // Construct the dynamic steps array
    const steps = useMemo(() => {
        // ... (existing steps logic) ...
        const stepComponents = [
            <SourceSelectionStep key="welcome" />, // 0
            <PlantConfigStep key="plant" />,       // 1
            <SourceChoiceStep key="choice" />,    // 2 (Selection Grid)
        ];

        // Dynamic Source Config Steps (Order matters for flow)
        if (selectedSources.includes('opcua')) stepComponents.push(<OpcUaConfigStep key="opcua" />);
        if (selectedSources.includes('snap7')) stepComponents.push(<Snap7ConfigStep key="snap7" />);
        if (selectedSources.includes('mqtt')) stepComponents.push(<MqttConfigStep key="mqtt" />);
        if (selectedSources.includes('db')) stepComponents.push(<DbConfigStep key="db" />);
        // if (selectedSources.includes('external')) stepComponents.push(<ExternalConfigStep key="external" />); // Placeholder if needed

        // Feature Config Steps
        stepComponents.push(<DataPointDiscoveryStep key="discovery" />);

        if (weatherConfig.enabled) stepComponents.push(<WeatherConfigStep key="weather" />);
        if (aiConfig.enabled) stepComponents.push(<AiSetupStep key="ai" />);

        // Mandatory Visual Configs
        stepComponents.push(<SldConfigStep key="sld" />);
        stepComponents.push(<PowerGraphConfigStep key="power" />);

        stepComponents.push(<FinalOverviewStep key="final" />);

        return stepComponents;
    }, [selectedSources, aiConfig.enabled, weatherConfig.enabled]);

    // specific effect for total steps sync
    useEffect(() => {
        setDynamicTotalSteps(steps.length);
    }, [steps.length, setDynamicTotalSteps]);

    // Safety check for currentStep bounds
    const safeStepIndex = Math.min(currentStep, steps.length - 1);
    const safeStep = steps[safeStepIndex] || <div className='p-10 text-center text-red-500'>Step Error: {currentStep}</div>;

    if (accessDenied) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 dark:bg-zinc-950 p-4">
                <div className="max-w-md w-full bg-white dark:bg-black border border-red-200 dark:border-red-900/30 rounded-2xl p-8 shadow-xl text-center">
                    <div className="h-16 w-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-6">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-red-600 dark:text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></svg>
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Access Denied</h1>
                    <p className="text-slate-500 dark:text-zinc-400 mb-8">
                        You do not have permission to access the system setup wizard. Only administrators can perform this action.
                    </p>
                    <div className="space-y-3">
                        <button
                            onClick={() => {
                                useAppStore.getState().logout();
                                router.replace('/login');
                            }}
                            className="w-full py-3 px-4 bg-red-600 hover:bg-red-700 text-white font-medium rounded-xl transition-colors"
                        >
                            Log Out
                        </button>
                        <button
                            onClick={() => router.push('/')}
                            className="w-full py-3 px-4 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-medium rounded-xl transition-colors"
                        >
                            Back to Dashboard
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (!isAuthorized) {
        return null; // or a loading spinner while redirecting
    }

    return (
        <div className="w-full max-w-5xl mx-auto p-4 md:p-8 min-h-screen flex flex-col justify-center relative">

            {/* Header with Status Indicators */}
            <div className="absolute top-4 right-4 md:top-8 md:right-8">
                <StatusHeaderPreview />
            </div>

            <div className="mb-8 mt-20 md:mt-24">
                <div className="text-sm text-muted-foreground uppercase tracking-wider mb-2 font-medium">
                    Step {safeStepIndex + 1} / {steps.length}
                </div>
                <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                    <div
                        className="h-full bg-primary transition-all duration-500 ease-in-out"
                        style={{ width: `${((safeStepIndex + 1) / steps.length) * 100}% ` }}
                    />
                </div>
            </div>

            <AnimatePresence mode="wait">
                <motion.div
                    key={safeStepIndex}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.3 }}
                    className="bg-card border rounded-xl shadow-sm p-6 md:p-10"
                >
                    {safeStep}
                </motion.div>
            </AnimatePresence>

            <AiAssistant enabled={aiConfig.enabled} context="onboarding" />
        </div>
    );
};

export default OnboardingClient;