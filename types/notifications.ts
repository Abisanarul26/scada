// types/notifications.ts (or wherever your types are defined)

export interface NotificationRule {
  id: string;
  name: string;
  dataPointKey?: string; // LEGACY: Single target
  dataPointKeys?: string[]; // NEW: Multiple targets
  condition: '==' | '!=' | '<' | '<=' | '>' | '>=' | 'contains' | 'not_contains' | 'is_true' | 'is_false'; // EXPANDED conditions
  thresholdValue: number | string | boolean;
  severity: 'info' | 'warning' | 'critical'; // CHANGED from priority and new values
  message?: string; // ADDED - Optional custom message
  enabled: boolean;
  sendEmail?: boolean;
  sendSms?: boolean;
  duration?: number; // Added: Duration in seconds for time-based alerts

  // New Fields for Enhanced Rules
  type?: 'THRESHOLD' | 'SCHEDULED' | 'MULTI_CONDITION'; // strict type

  // For MULTI_CONDITION
  conditions?: Array<{
    operator: string;
    value: any;
    message: string;
    severity: 'info' | 'warning' | 'critical';
  }>;

  // For SCHEDULED
  schedule?: {
    cron?: string; // Standard cron expression
    time?: string; // "HH:mm" for simple scheduling
    days?: number[]; // [0, 1, 2...] 0=Sunday
  };

  createdAt?: Date;
  updatedAt?: Date;
  nodeId?: string;

  // Error Code Mapping
  enableCustomErrorMap?: boolean;
  errorMappings?: Array<{
    code: string | number;
    message: string;
    severity: 'info' | 'warning' | 'critical';
  }>;
}

export interface ActiveAlarm {
  id: string;
  ruleId: string;
  triggeredAt: Date;
  lastNotifiedAt?: Date;
  acknowledged: boolean;
  acknowledgedAt?: Date | null;
  acknowledgedBy?: string | null;
  currentValue: number | string | boolean;
  originalRuleDetails: Partial<NotificationRule>;
  triggerTimestamp?: number; // Internal: Time when the condition was first met (for duration check)
}