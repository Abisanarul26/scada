import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import { getServerRules } from '@/lib/server-side-rules';
import { NotificationRule, ActiveAlarm } from '@/types/notifications';
import { v4 as uuidv4 } from 'uuid';

// --- SERVICE CLASS ---

class AlertService {
    private static instance: AlertService;
    private rules: NotificationRule[] = [];
    private notificationConfig: any | null = null; // Type: NotificationConfig from file

    // Active Alarms: Alarms that have TRIGGERED (and are ringing/waiting acknowledgement)
    private activeAlarms: Map<string, ActiveAlarm> = new Map();

    // Pending Triggers: Rules that are currently "Condition Met" but waiting for Duration to pass
    // Key: ruleId, Value: Timestamp when condition was first met
    private pendingTriggers: Map<string, number> = new Map();

    private lastEmailSent: Map<string, number> = new Map(); // Key: ruleId, Val: Timestamp
    private onBroadcastCallback: ((type: string, payload: any) => void) | null = null;

    private readonly CONFIG_DIR = path.join(process.cwd(), 'config');
    private readonly SMTP_FILE = path.join(this.CONFIG_DIR, 'smtp.config.json');
    private readonly RECIPIENTS_FILE = path.join(this.CONFIG_DIR, 'recipient-settings.json');
    private readonly LOGS_FILE = path.join(process.cwd(), 'alert-logs.json');

    private constructor() {
        this.loadRules();
        this.loadNotificationConfig();
        this.startScheduler();
    }

    private startScheduler() {
        // Run every minute
        setInterval(() => this.checkScheduledRules(), 60 * 1000);
    }

    private checkScheduledRules() {
        const now = new Date();
        const currentDay = now.getDay(); // 0-6
        const currentHours = now.getHours();
        const currentMinutes = now.getMinutes();
        const currentTimeStr = `${String(currentHours).padStart(2, '0')}:${String(currentMinutes).padStart(2, '0')}`;

        this.rules.forEach(rule => {
            if (!rule.enabled || rule.type !== 'SCHEDULED' || !rule.schedule) return;

            // Check Days
            if (rule.schedule.days && rule.schedule.days.length > 0) {
                if (!rule.schedule.days.includes(currentDay)) return;
            }

            // Check Time
            if (rule.schedule.time === currentTimeStr) {
                // Trigger!
                // Scheduled alerts don't have a "Value". We use "SCHEDULED"
                // And we treat them as 'Info' usually, or whatever priority set.
                // Scheduled rules shouldn't stay 'Active' forever. They are momentary.
                // We'll trigger alarm -> Wait a bit -> Auto Resolve? 
                // Or just Log and Notify directly?
                // "make sure its work, it need to send the email or message correctly at time"
                // Direct notification is best.

                console.log(`[AlertService] Executing Scheduled Rule: ${rule.name}`);
                this.dispatchExternalNotification(rule, "SCHEDULED_EXECUTION");
                this.saveLog({
                    id: uuidv4(),
                    timestamp: now.getTime(),
                    ruleName: rule.name,
                    severity: rule.severity,
                    value: "SCHEDULED",
                    message: rule.message || "Scheduled alert executed.",
                    type: 'scheduled'
                });
            }
        });
    }

    public static getInstance(): AlertService {
        if (!AlertService.instance) {
            AlertService.instance = new AlertService();
        }
        return AlertService.instance;
    }

    // --- CONFIG LOADING ---

    public async reloadConfig() {
        await this.loadRules();
        this.loadNotificationConfig();
    }

    private async loadRules() {
        try {
            this.rules = await getServerRules();
            console.log(`[AlertService] Loaded ${this.rules.length} rules.`);
        } catch (error) {
            console.error('[AlertService] Failed to load rules:', error);
        }
    }

    private loadNotificationConfig() {
        try {
            // Load SMTP and Recipients
            // For now, simpler sync read is okay for startup config, but async is better.
            if (fs.existsSync(this.SMTP_FILE)) {
                const smtp = JSON.parse(fs.readFileSync(this.SMTP_FILE, 'utf-8'));
                // We combine them into a config object for internal use
                this.notificationConfig = { smtp };
            }
            if (fs.existsSync(this.RECIPIENTS_FILE)) {
                const recipients = JSON.parse(fs.readFileSync(this.RECIPIENTS_FILE, 'utf-8'));
                if (this.notificationConfig) this.notificationConfig.recipients = recipients;
                else this.notificationConfig = { recipients };
            }
        } catch (e) {
            console.error('[AlertService] Failed to load notification config', e);
        }
    }

    public setBroadcastCallback(callback: (type: string, payload: any) => void) {
        this.onBroadcastCallback = callback;
    }

    public getActiveAlarms(): ActiveAlarm[] {
        return Array.from(this.activeAlarms.values());
    }

    public forceTestRule(ruleId: string) {
        const rule = this.rules.find(r => r.id === ruleId);
        if (rule) {
            console.log(`[AlertService] Force testing rule: ${rule.name}`);
            this.triggerAlarm(rule, "TEST-TRIGGER", Date.now(), rule.id);
        } else {
            console.warn(`[AlertService] Force test failed: Rule ${ruleId} not found.`);
        }
    }

    // --- EVALUATION ENGINE ---

    public evaluateData(data: Record<string, any>) {
        const now = Date.now();

        this.rules.forEach(rule => {
            if (!rule.enabled) return;
            if (rule.type === 'SCHEDULED') return;

            // Determine targets
            const targets = rule.dataPointKeys && rule.dataPointKeys.length > 0
                ? rule.dataPointKeys
                : (rule.dataPointKey ? [rule.dataPointKey] : []);

            targets.forEach(key => {
                const incomingValue = data[key];
                if (incomingValue !== undefined && incomingValue !== null) {
                    if (rule.type === 'MULTI_CONDITION') {
                        this.checkMultiConditionRule(rule, incomingValue, now, key);
                    } else {
                        this.checkThresholdRule(rule, incomingValue, now, key);
                    }
                }
            });
        });
    }

    private checkMultiConditionRule(rule: NotificationRule, value: any, now: number, key: string) {
        if (!rule.conditions || rule.conditions.length === 0) return;

        for (const condition of rule.conditions) {
            const isMet = this.evaluateCondition(value, condition.operator, condition.value);
            if (isMet) {
                const effectiveRule = {
                    ...rule,
                    severity: condition.severity,
                    message: condition.message
                };

                this.handleConditionMet(effectiveRule, value, now, rule.id, key); // pass key
                return; // Stop after first match
            }
        }

        this.handleConditionClear(rule.id, key);
    }

    private checkThresholdRule(rule: NotificationRule, value: any, now: number, key: string) {
        // Error Code Logic
        if (rule.enableCustomErrorMap && rule.errorMappings && rule.errorMappings.length > 0) {
            const valStr = String(value);
            const mapping = rule.errorMappings.find(m => String(m.code) === valStr);

            if (mapping) {
                const effectiveRule = {
                    ...rule,
                    severity: mapping.severity,
                    message: mapping.message
                };
                this.handleConditionMet(effectiveRule, value, now, rule.id, key);
            } else {
                this.handleConditionClear(rule.id, key);
            }
            return;
        }

        // Normal Threshold Logic
        const isConditionMet = this.evaluateCondition(value, rule.condition, rule.thresholdValue);
        if (isConditionMet) {
            this.handleConditionMet(rule, value, now, rule.id, key);
        } else {
            this.handleConditionClear(rule.id, key);
        }
    }

    private handleConditionMet(rule: NotificationRule, value: any, now: number, originalRuleId: string, key: string) {
        // Unique Alarm ID based on Rule + Key (Data Point)
        const uniqueAlarmId = `${originalRuleId}:${key}`;

        // Check if already Active
        const existingAlarm = this.activeAlarms.get(uniqueAlarmId);
        if (existingAlarm) {
            // Check updates
            if (existingAlarm.originalRuleDetails.message !== rule.message || existingAlarm.originalRuleDetails.severity !== rule.severity) {
                existingAlarm.originalRuleDetails.message = rule.message;
                existingAlarm.originalRuleDetails.severity = rule.severity;
                existingAlarm.currentValue = value;
                this.broadcastAlarmUpdate(existingAlarm);
            } else if (existingAlarm.currentValue !== value) {
                existingAlarm.currentValue = value;
            }
            return;
        }

        // Check Pending
        const startTime = this.pendingTriggers.get(uniqueAlarmId);
        if (startTime) {
            const durationSeconds = rule.duration || 0;
            const elapsed = (now - startTime) / 1000;

            if (elapsed >= durationSeconds) {
                this.triggerAlarm(rule, value, startTime, uniqueAlarmId, key);
                this.pendingTriggers.delete(uniqueAlarmId);
            }
        } else {
            if (!rule.duration || rule.duration <= 0) {
                this.triggerAlarm(rule, value, now, uniqueAlarmId, key);
            } else {
                this.pendingTriggers.set(uniqueAlarmId, now);
            }
        }
    }

    private handleConditionClear(ruleId: string, key: string) {
        const uniqueAlarmId = `${ruleId}:${key}`;

        if (this.pendingTriggers.has(uniqueAlarmId)) {
            this.pendingTriggers.delete(uniqueAlarmId);
        }

        if (this.activeAlarms.has(uniqueAlarmId)) {
            const alarm = this.activeAlarms.get(uniqueAlarmId)!;
            if (!alarm.acknowledged) {
                // Auto-resolve
                this.resolveAlarm({ ...alarm.originalRuleDetails, id: ruleId } as NotificationRule, alarm);
            }
        }
    }

    private broadcastAlarmUpdate(alarm: ActiveAlarm) {
        if (this.onBroadcastCallback) {
            this.onBroadcastCallback('alert:updated', {
                id: alarm.id,
                ruleId: alarm.ruleId,
                severity: alarm.originalRuleDetails.severity,
                message: alarm.originalRuleDetails.message,
                value: alarm.currentValue,
                timestamp: Date.now()
            });
        }
    }

    // Deprecated wrapper to keep old ref if called internally elsewhere? 
    // Actually we replaced the call in evaluateData, so we can delete old 'checkRule' or rename it to 'handleThresholdLogic' above.
    // I already replaced evaluateData to call strict methods.
    // So I will remove the old 'checkRule' method entirely in next step or rename it.
    // Wait, the file has 'checkRule' defined below. I should strictly REPLACE it.

    // START OF REPLACEMENT FOR checkRule (We will replace the old method with the new helpers)


    // Old checkRule replaced by handleConditionMet / handleConditionClear logic above
    // keeping method signature for compatibility if needed, but it's private.
    // safely removed in favor of explicit calls.

    private evaluateCondition(actual: any, condition: string, threshold: any): boolean {
        // Simple type coercion
        if (typeof threshold === 'number') {
            const val = Number(actual);
            if (isNaN(val)) return false;
            switch (condition) {
                case '==': return val === threshold;
                case '!=': return val !== threshold;
                case '>': return val > threshold;
                case '<': return val < threshold;
                case '>=': return val >= threshold;
                case '<=': return val <= threshold;
            }
        } else if (typeof threshold === 'boolean') {
            const val = Boolean(actual);
            if (condition === '==') return val === threshold;
            if (condition === '!=') return val !== threshold;
            if (condition === 'is_true') return val === true;
            if (condition === 'is_false') return val === false;
        } else {
            // String
            const val = String(actual);
            if (condition === '==') return val === threshold;
            if (condition === '!=') return val !== threshold;
            if (condition === 'contains') return val.includes(String(threshold));
        }
        return false;
    }

    private triggerAlarm(rule: NotificationRule, value: any, triggerTime: number, alarmId: string, key?: string) {
        console.log(`[AlertService] !!! ALARM TRIGGERED: ${rule.name} (${value}) !!!`);

        const alarm: ActiveAlarm = {
            id: alarmId, // Unique ID (ruleId:key)
            ruleId: rule.id,
            triggeredAt: new Date(triggerTime),
            lastNotifiedAt: new Date(),
            acknowledged: false,
            currentValue: value,
            originalRuleDetails: rule,
            triggerTimestamp: triggerTime
        };

        this.activeAlarms.set(alarmId, alarm);

        // Broadcast to Clients
        if (this.onBroadcastCallback) {
            this.onBroadcastCallback('alert:triggered', {
                id: alarm.id,
                ruleId: rule.id,
                ruleName: rule.name,
                severity: rule.severity,
                message: rule.message || `Value ${value} triggered rule.`,
                value: value,
                timestamp: Date.now(),
                dataPointKey: key // Helpful context
            });
        }

        // Log locally
        this.saveLog({
            id: alarm.id,
            timestamp: alarm.triggeredAt.getTime(),
            ruleName: rule.name,
            severity: rule.severity,
            value: value,
            message: rule.message || `Value ${value} triggered rule.`,
            type: 'triggered',
            dataPointKey: key
        });

        // External Notifications
        this.dispatchExternalNotification(rule, value);
    }

    private resolveAlarm(rule: NotificationRule, alarm: ActiveAlarm) {
        console.log(`[AlertService] Alarm Resolved: ${rule.name}`);
        this.activeAlarms.delete(alarm.id); // Delete by Alarm ID

        if (this.onBroadcastCallback) {
            this.onBroadcastCallback('alert:resolved', {
                id: alarm.id, // Pass specific alarm ID
                ruleId: rule.id,
                timestamp: Date.now()
            });
        }
    }

    // --- LOGGING ---

    public async getLogs(limit: number = 100): Promise<any[]> {
        try {
            if (!fs.existsSync(this.LOGS_FILE)) return [];
            const data = await fs.promises.readFile(this.LOGS_FILE, 'utf-8');
            const logs = JSON.parse(data);
            // Return last N logs, reversed (newest first)
            return logs.slice(-limit).reverse();
        } catch (e) {
            console.error('[AlertService] Failed to read logs:', e);
            return [];
        }
    }

    private async saveLog(entry: any) {
        try {
            let logs = [];
            if (fs.existsSync(this.LOGS_FILE)) {
                const data = await fs.promises.readFile(this.LOGS_FILE, 'utf-8');
                logs = JSON.parse(data);
            }
            logs.push(entry);
            // Cap log size to say 10,000 to prevent explosion
            if (logs.length > 10000) logs = logs.slice(-10000);

            await fs.promises.writeFile(this.LOGS_FILE, JSON.stringify(logs, null, 2));
        } catch (e) {
            console.error('[AlertService] Failed to save log:', e);
        }
    }

    // --- NOTIFICATIONS ---

    private async dispatchExternalNotification(rule: NotificationRule, value: any) {
        if (!this.notificationConfig || !this.notificationConfig.smtp || !this.notificationConfig.recipients) return;

        // Check debounce logic
        const lastSent = this.lastEmailSent.get(rule.id) || 0;
        if (Date.now() - lastSent < 15 * 60 * 1000) return; // 15 min debounce per rule

        if (rule.sendEmail && this.notificationConfig.recipients.email) {
            this.sendEmail(rule, value, this.notificationConfig.recipients.email);
            this.lastEmailSent.set(rule.id, Date.now());
        }

        // SMS logic would go here
    }

    private async sendEmail(rule: NotificationRule, value: any, recipient: string) {
        try {
            const transporter = nodemailer.createTransport({
                host: this.notificationConfig.smtp.host,
                port: this.notificationConfig.smtp.port,
                secure: this.notificationConfig.smtp.secure,
                auth: {
                    user: this.notificationConfig.smtp.user,
                    pass: this.notificationConfig.smtp.pass
                }
            });

            await transporter.sendMail({
                from: `"AV System" <${this.notificationConfig.smtp.user}>`,
                to: recipient,
                subject: `[${rule.severity.toUpperCase()}] Alert: ${rule.name}`,
                text: `Alert Triggered.\n\nRule: ${rule.name}\nValue: ${value}\nTime: ${new Date().toLocaleString()}`
            });
            console.log(`[AlertService] Email sent to ${recipient}`);
        } catch (error) {
            console.error('[AlertService] Failed to send email:', error);
        }
    }
}

export default AlertService.getInstance();
