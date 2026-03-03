'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/stores/appStore';
import { playNotificationSound } from '@/lib/utils';
import { toast } from 'sonner';

/**
 * useNotificationSystem
 * 
 * Manages the client-side state of notifications/alerts.
 * Note: Actual alert triggering is now handled by the Server and received 
 * via useWebSocketListener -> AppStore.
 * 
 * This hook is responsible for:
 * 1. Exposing active alarms to UI.
 * 2. Handling periodic "nagging" sounds for unacknowledged Critical alarms.
 */
export const useNotificationSystem = () => {
  // Only access state we need
  const activeAlarms = useAppStore((state) => state.activeAlarms);

  // Periodic Sound for Priority Alarms
  useEffect(() => {
    const CRITICAL_INTERVAL = 10 * 1000; // 10 seconds

    const intervalId = setInterval(() => {
      const currentAlarms = useAppStore.getState().activeAlarms;
      let soundPlayed = false;

      for (const alarm of currentAlarms) {
        if (!alarm.acknowledged && alarm.originalRuleDetails.severity === 'critical') {
          const now = Date.now();
          const lastNotified = alarm.lastNotifiedAt ? new Date(alarm.lastNotifiedAt).getTime() : 0;

          if (now - lastNotified >= CRITICAL_INTERVAL) {
            // Only play sound if enough time passed
            if (!soundPlayed) {
              playNotificationSound('error');
              soundPlayed = true;
              console.log(`[NotificationSystem] Periodic Nag: ${alarm.originalRuleDetails.name}`);
            }

            // Note: We don't update store here to avoid re-renders or complexity, 
            // unless we want to persist the "last nagged" time.
            // But useAppStore.getState() is instant.
          }
        }
      }
    }, CRITICAL_INTERVAL / 2);

    return () => clearInterval(intervalId);
  }, []); // Empty dep array because we access store directly via getState in interval

  return {
    activeAlarms
  };
};
