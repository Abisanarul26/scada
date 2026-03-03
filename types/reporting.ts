export interface ScheduledReport {
    id: string;
    name: string;
    description?: string;
    enabled: boolean;

    // Template
    template: string; // Markdown with {{DataPoint Name}} placeholders

    // Schedule
    schedule: {
        cron?: string;
        time: string; // "HH:mm"
        days: number[]; // 0=Sunday, 1=Monday...
    };

    recipients: string[]; // Email addresses
    lastRun?: Date;

    updatedAt?: Date;
    createdAt?: Date;
}
