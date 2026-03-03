// app/layout.tsx
'use client';

import './globals.css';
import { ThemeProvider } from 'next-themes';
import { Inter } from 'next/font/google';
import React, { useEffect, useState } from 'react';
import LoadingScreen from '@/components/LoadingScreen';
import { Toaster } from "@/components/ui/sonner";
import PageViewLogger from '@/components/PageViewLogger';
import {
  APP_NAME as APP_DEFAULT_TITLE,
  APP_BASE_URL as APP_OG_IMAGE_URL
} from '@/config/constants';

// Define constants that were missing from the provided file
const APP_THEME_COLOR_LIGHT = '#ffffff';
const APP_THEME_COLOR_DARK = '#000000';
const APP_LOGO_PNG_WIDTH = 1200;
const APP_LOGO_PNG_HEIGHT = 630;
import {
  APP_AUTHOR, APP_DESCRIPTION, APP_FAVICON, APP_KEYWORDS,
  APP_NAME, APP_URL
} from '@/config/constants';
import NotificationSystemProvider from '@/components/NotificationSystemProvider';
import { ActiveAlarmsDisplay } from '@/components/ui/active-alarms-display';
import { useWebSocket } from '@/hooks/useWebSocketListener';
import { useAppStore } from '@/stores/appStore';
import { ConfigProvider } from '@/app/providers/ConfigContext';

const inter = Inter({ subsets: ['latin'] });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const handleAutoBackup = useAppStore((state) => state.handleAutoBackup);
  const loadDynamicDataPoints = useAppStore((state) => state.loadDynamicDataPoints);
  const currentUserRole = useAppStore((state) => state.currentUser?.role);

  useWebSocket();

  useEffect(() => {
    // Load dynamic MQTT points on startup
    loadDynamicDataPoints();

    // MQTT Initialization and Connection Watchdog
    const initMqtt = async () => {
      try {
        await fetch('/api/mqtt/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ init: true }),
        });
      } catch (e) {
        console.error("MQTT Init/Reconnect failed", e);
      }
    };

    // Trigger explicit connection on app load
    initMqtt();

    // Reconnection watchdog: check every 30s
    const watchdogInterval = setInterval(() => {
      const { mqttStatus } = useAppStore.getState();
      // If we are disconnected or in error state, try to nudge the backend service
      if (mqttStatus === 'Disconnected' || mqttStatus === 'Error') {
        console.log("MQTT Status check: Disconnected. Triggering reconnection...");
        initMqtt();
      }
    }, 30000);

    const hasLoadedBefore = sessionStorage.getItem('hasLoadedBefore');
    if (hasLoadedBefore) {
      setIsLoading(false);
    } else {
      sessionStorage.setItem('hasLoadedBefore', 'true');
    }

    if (currentUserRole === 'admin') {
      // Perform a backup on initial load for admin
      handleAutoBackup();

      const backupInterval = setInterval(() => {
        handleAutoBackup();
      }, 1000 * 60 * 60); // Every hour

      return () => {
        clearInterval(backupInterval);
        clearInterval(watchdogInterval);
      };
    }

    return () => clearInterval(watchdogInterval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserRole, handleAutoBackup]);

  // Sync MQTT messages to node values for dashboard display
  const lastMqttMessage = useAppStore((state) => state.lastMqttMessage);
  const updateOpcUaNodeValues = useAppStore((state) => state.updateOpcUaNodeValues);

  useEffect(() => {
    if (lastMqttMessage && lastMqttMessage.topic) {
      // Try to parse the message as a number or boolean
      let value: string | number | boolean = lastMqttMessage.message;
      const lowerMsg = value.toLowerCase();

      if (!isNaN(Number(value)) && value.trim() !== '') {
        value = Number(value);
      } else if (lowerMsg === 'true' || lowerMsg === 'on') {
        value = true;
      } else if (lowerMsg === 'false' || lowerMsg === 'off') {
        value = false;
      }

      // The topic is used as the nodeId for MQTT points
      updateOpcUaNodeValues({ [lastMqttMessage.topic]: value });
    }
  }, [lastMqttMessage, updateOpcUaNodeValues]);

  // Check if we have data to show (Optional: we used to block loading screen on this)
  const opcUaNodeValues = useAppStore((state) => state.opcUaNodeValues);
  // const dataReady = Object.keys(opcUaNodeValues).length > 0;
  // Also consider if we've loaded before (sessionStorage) - maybe skip strict check? 
  // User wants "until all dashboard elements are ready".
  // If we have some values, we can assume we are ready.
  // We can also have a timeout fallback in LoadingScreen if needed, but for now rely on isReady.

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* ... (meta tags unchanged) ... */}
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{APP_DEFAULT_TITLE}</title>
        <meta name="description" content={APP_DESCRIPTION} />
        <meta name="keywords" content={Array.isArray(APP_KEYWORDS) ? APP_KEYWORDS.join(', ') : APP_KEYWORDS} />
        <meta name="author" content={APP_AUTHOR} />
        <link rel="icon" href={APP_FAVICON} type="image/x-icon" />
        <link rel="shortcut icon" href={APP_FAVICON} type="image/x-icon" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={APP_THEME_COLOR_LIGHT} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={APP_THEME_COLOR_DARK} />
        <meta name="msapplication-TileColor" content={APP_THEME_COLOR_LIGHT} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={APP_URL} />
        <meta property="og:title" content={APP_DEFAULT_TITLE} />
        <meta property="og:description" content={APP_DESCRIPTION} />
        <meta property="og:image" content={APP_OG_IMAGE_URL} />
        <meta property="og:image:width" content={String(APP_LOGO_PNG_WIDTH)} />
        <meta property="og:image:height" content={String(APP_LOGO_PNG_HEIGHT)} />
        <meta property="og:site_name" content={APP_NAME} />
        <meta property="og:locale" content="en_US" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content={APP_URL} />
        <meta name="twitter:title" content={APP_DEFAULT_TITLE} />
        <meta name="twitter:description" content={APP_DESCRIPTION} />
        <meta name="twitter:image" content={APP_OG_IMAGE_URL} />
        <link rel="canonical" href={APP_URL} />
        <meta name="robots" content="noindex, nofollow" />
      </head>
      <body className={inter.className}>
        <ThemeProvider attribute="class">
          <ConfigProvider>
            {isLoading && <LoadingScreen onDone={() => setIsLoading(false)} />}
            <NotificationSystemProvider />
            {children}
            <ActiveAlarmsDisplay />
            <PageViewLogger />
          </ConfigProvider>
        </ThemeProvider>
        <Toaster richColors theme="system" position="bottom-right" closeButton />
      </body>
    </html>
  );
}