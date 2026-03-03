export interface SpecialTask {
    id: string;
    title: string;
    description: string;
    steps: string[]; // List of steps to follow
    scheduledDate: string; // ISO Date String (YYYY-MM-DD)
    time?: string; // Optional time (HH:mm)
    timeWindow?: number; // Optional window in hours
    status: 'pending' | 'completed' | 'missed';
    priority: 'normal' | 'high' | 'critical';
    assignedTo?: string; // Optional user ID or role
    linkedItemIds?: string[]; // IDs of MaintenanceItems linked to this task

    // Completion details
    completedAt?: string;
    completedBy?: string;
    completionImage?: string; // Main proof (optional if capturedImages used)
    completionNote?: string;

    // Detailed completion
    capturedImages?: { itemId?: string, filename: string }[];
    completedSteps?: boolean[];
}
