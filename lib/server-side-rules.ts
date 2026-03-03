import fs from 'fs/promises';
import path from 'path';
import { NotificationRule } from '@/types/notifications';

const DATA_DIR = path.join(process.cwd(), 'data');
const RULES_FILE_PATH = path.join(DATA_DIR, 'server-rules.json');

// Ensure data directory exists
async function ensureDataDir() {
    try {
        await fs.access(DATA_DIR);
    } catch {
        await fs.mkdir(DATA_DIR, { recursive: true });
    }
}

export async function getServerRules(): Promise<NotificationRule[]> {
    try {
        await ensureDataDir();
        const data = await fs.readFile(RULES_FILE_PATH, 'utf-8');
        return JSON.parse(data);
    } catch (error: any) {
        if (error.code === 'ENOENT') {
            // Return empty array if file doesn't exist
            return [];
        }
        console.error('Error reading server rules:', error);
        throw error;
    }
}

export async function saveServerRules(rules: NotificationRule[]): Promise<void> {
    try {
        await ensureDataDir();
        await fs.writeFile(RULES_FILE_PATH, JSON.stringify(rules, null, 2), 'utf-8');
    } catch (error) {
        console.error('Error saving server rules:', error);
        throw error;
    }
}

export async function addServerRule(rule: NotificationRule): Promise<void> {
    const rules = await getServerRules();
    // Check for duplicate ID, though strictly usually we generate a new ID before calling this
    const existingIndex = rules.findIndex(r => r.id === rule.id);
    if (existingIndex >= 0) {
        rules[existingIndex] = rule;
    } else {
        rules.push(rule);
    }
    await saveServerRules(rules);
}

export async function updateServerRule(rule: NotificationRule): Promise<void> {
    const rules = await getServerRules();
    const index = rules.findIndex(r => r.id === rule.id);
    if (index !== -1) {
        rules[index] = rule;
        await saveServerRules(rules);
    }
}

export async function deleteServerRule(ruleId: string): Promise<void> {
    const rules = await getServerRules();
    const filtered = rules.filter(r => r.id !== ruleId);
    await saveServerRules(filtered);
}

const NOTIFICATION_CONFIG_PATH = path.join(DATA_DIR, 'recipient-settings.json'); // Match AlertService path

export async function getNotificationConfig(): Promise<any> {
    try {
        await ensureDataDir();
        const data = await fs.readFile(NOTIFICATION_CONFIG_PATH, 'utf-8');
        return JSON.parse(data);
    } catch (error: any) {
        if (error.code === 'ENOENT') {
            return null;
        }
        console.error('Error reading notification config:', error);
        throw error;
    }
}

export async function saveNotificationConfig(config: any): Promise<void> {
    try {
        await ensureDataDir();
        await fs.writeFile(NOTIFICATION_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
    } catch (error) {
        console.error('Error saving notification config:', error);
        throw error;
    }
}
