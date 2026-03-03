import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import { ScheduledReport } from '@/types/reporting';
import { DataPoint } from '@/config/dataPoints';
import { dataPoints } from '@/config/dataPoints';

// Reuse AlertService config for SMTP
const CONFIG_DIR = path.join(process.cwd(), 'config');
const SMTP_FILE = path.join(CONFIG_DIR, 'smtp.config.json');
const REPORT_CONFIG_FILE = path.join(CONFIG_DIR, 'reports.config.json');

class ReportingService {
    private static instance: ReportingService;
    private reports: ScheduledReport[] = [];
    private smtpConfig: any | null = null;

    // Cache current node values for report generation
    // Ideally this would come from a shared store or database query
    // For now, we'll assume we can fetch snapshot data via an internal helper or shared state?
    // Since this is server-side, we might need a way to get the *latest* known values.
    // We can import `activeOpcNodeValues` from a server-side store if it existed.
    // Alternatively, we'll just skip detailed data fetching for this MVP and setup the structure.
    // Or better: Let's assume we can read the `alert-service` logic or similar.
    // For this implementation, I will create a placeholder `getDataSnaphot()` method.

    private constructor() {
        this.loadReports();
        this.loadSmtpConfig();
        this.startScheduler();
    }

    public static getInstance(): ReportingService {
        if (!ReportingService.instance) {
            ReportingService.instance = new ReportingService();
        }
        return ReportingService.instance;
    }

    private startScheduler() {
        // Run every minute
        setInterval(() => this.checkSchedule(), 60 * 1000);
    }

    private checkSchedule() {
        const now = new Date();
        const currentDay = now.getDay();
        const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        this.reports.forEach(report => {
            if (!report.enabled) return;

            // Check Day matches
            if (report.schedule.days && !report.schedule.days.includes(currentDay)) return;

            // Check Time matches
            // Simple string compare is robust enough for minute-level
            if (report.schedule.time === currentTimeStr) {
                // Check debounce: if ran less than 59 seconds ago, skip
                // Ideally track `lastRun` date
                const lastRun = report.lastRun ? new Date(report.lastRun) : new Date(0);
                if (now.getTime() - lastRun.getTime() < 60 * 1000) return;

                this.generateAndSend(report);
            }
        });
    }

    public async generateAndSend(report: ScheduledReport) {
        console.log(`[ReportingService] Generating report: ${report.name}`);

        // 1. Generate Content
        const content = await this.renderTemplate(report.template);

        // 2. Send
        await this.sendEmail(report, content);

        // 3. Update Last Run
        report.lastRun = new Date();
        this.saveReports();
    }

    public async testReport(report: ScheduledReport): Promise<boolean> {
        try {
            await this.generateAndSend(report);
            return true;
        } catch (e) {
            console.error(e);
            return false;
        }
    }

    // --- TEMPLATE ENGINE ---

    private async renderTemplate(template: string): Promise<string> {
        // Replace {{DataPointName}} with values.
        // We need a way to get values. 
        // For MVP, lets mockup or read from a file if available?
        // Actually, we can fetch from our own API if running locally? No that's hacky.
        // Let's import `getServerRules` style logic? No rules don't have values.

        // Let's assume we maintain a simple in-memory cache of "latest known values" pushed by the OPC UA / MQTT ingestion.
        // Since we don't have that globally accessible server-side variable easily exposed here without refactoring the ingestion loop...
        // We will just replace with "N/A (Server)" for now, and add a TODO to integrate with the Ingestion Store.
        // Wait! The User wants this to work.
        // The `AlertService` receives data in `evaluateData`.
        // We could make `AlertService` expose the latest data map!

        // Dynamic import to avoid cycles?
        // Or better: The ingestion loop calls `ReportingService.updateData(data)`

        let rendered = template;

        // Regex for {{ Name }}
        const regex = /\{\{(.*?)\}\}/g;

        rendered = rendered.replace(regex, (match, p1) => {
            const pointName = p1.trim();
            // Lookup DataPoint
            const dp = dataPoints.find(d => d.name === pointName || d.id === pointName);
            if (dp) {
                const val = this.latestData[dp.id] ?? this.latestData[dp.name] ?? "No Data";
                return String(val);
            }
            return match; // Keep if not found? Or show error?
        });

        return rendered;
    }

    // Capture latest data
    private latestData: Record<string, any> = {};

    public updateData(data: Record<string, any>) {
        this.latestData = { ...this.latestData, ...data };
    }

    // --- PERSISTENCE ---

    private loadReports() {
        try {
            if (fs.existsSync(REPORT_CONFIG_FILE)) {
                this.reports = JSON.parse(fs.readFileSync(REPORT_CONFIG_FILE, 'utf-8'));
            }
        } catch (e) {
            console.error('[ReportingService] Failed to load reports', e);
        }
    }

    private saveReports() {
        try {
            fs.writeFileSync(REPORT_CONFIG_FILE, JSON.stringify(this.reports, null, 2));
        } catch (e) {
            console.error('[ReportingService] Failed to save reports', e);
        }
    }

    // --- CRUD API Helpers ---
    public getReports() { return this.reports; }

    public updateReports(newReports: ScheduledReport[]) {
        this.reports = newReports;
        this.saveReports();
    }

    // --- EMAIL ---

    private loadSmtpConfig() {
        try {
            if (fs.existsSync(SMTP_FILE)) {
                this.smtpConfig = JSON.parse(fs.readFileSync(SMTP_FILE, 'utf-8'));
            }
        } catch (e) { }
    }

    private async sendEmail(report: ScheduledReport, content: string) {
        if (!this.smtpConfig || !report.recipients || report.recipients.length === 0) {
            console.log('[ReportingService] Skipping email (no config or recipients)');
            return;
        }

        try {
            const transporter = nodemailer.createTransport({
                host: this.smtpConfig.host,
                port: this.smtpConfig.port,
                secure: this.smtpConfig.secure,
                auth: {
                    user: this.smtpConfig.user,
                    pass: this.smtpConfig.pass
                }
            });

            // Iterate recipients
            for (const recipient of report.recipients) {
                await transporter.sendMail({
                    from: `"AV Reporting" <${this.smtpConfig.user}>`,
                    to: recipient,
                    subject: `[Report] ${report.name} - ${new Date().toLocaleDateString()}`,
                    // Simple Markdown->HTML or just Text?
                    // Let's send Text for now, or Html with whitespace preserved
                    text: content,
                    html: `<div style="font-family: sans-serif; white-space: pre-wrap;">${content}</div>`
                });
            }
            console.log(`[ReportingService] Sent report '${report.name}' to ${report.recipients.length} recipients.`);
        } catch (error) {
            console.error('[ReportingService] Failed to send email:', error);
        }
    }
}

export default ReportingService.getInstance();
