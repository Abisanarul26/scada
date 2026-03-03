
import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

import crypto from 'crypto';
const tasksFilePath = path.join(process.cwd(), 'config', 'special_tasks.json');

// Helper to ensure file exists
async function ensureTasksFile() {
    try {
        await fs.access(tasksFilePath);
    } catch {
        await fs.writeFile(tasksFilePath, '[]');
    }
}

export async function GET() {
    await ensureTasksFile();
    try {
        const data = await fs.readFile(tasksFilePath, 'utf-8');
        const tasks = JSON.parse(data);
        return NextResponse.json(tasks);
    } catch (error) {
        console.error('Failed to read special tasks:', error);
        return NextResponse.json({ message: 'Failed to read tasks.' }, { status: 500 });
    }
}

const logDir = path.join(process.cwd(), 'logs', 'maintenance');

import { getEncryptionKey, encrypt } from '@/lib/maintenance-crypto';
import { MaintenanceNote } from '@/types/maintenance-note';

// Helper to save to maintenance log
async function logToMaintenanceNotes(task: any) {
    try {
        const encryptionKey = await getEncryptionKey();
        if (!encryptionKey) {
            console.error("No encryption key found, cannot log special task completion.");
            return;
        }

        const date = new Date(task.completedAt || new Date());
        const dateString = date.toISOString().split('T')[0];

        const note: MaintenanceNote = {
            id: crypto.randomUUID(),
            timestamp: date.toISOString(),
            deviceId: 'special-task',
            itemNumber: 0,
            tags: ['special-task', task.priority],
            text: `[Special Task Completed] ${task.title} - ${task.description}. Note: ${task.completionNote || 'No notes'}`,
            author: task.completedBy || 'System',
            imageFilename: task.completionImage,
            isScheduledCheck: false,
            isRead: false,
        };

        await fs.mkdir(logDir, { recursive: true });
        const logFilePath = path.join(logDir, `${dateString}.notes.log`);
        const encryptedLogData = encrypt(JSON.stringify(note), encryptionKey);
        await fs.appendFile(logFilePath, encryptedLogData + '\n');
    } catch (e) {
        console.error("Failed to log special task to notes:", e);
    }
}

export async function POST(request: Request) {
    await ensureTasksFile();
    try {
        const newTask = await request.json();

        // Read existing
        const data = await fs.readFile(tasksFilePath, 'utf-8');
        const tasks = JSON.parse(data);

        // Add or Update logic
        if (!newTask.id) {
            return NextResponse.json({ message: 'Task ID is required.' }, { status: 400 });
        }

        const index = tasks.findIndex((t: any) => t.id === newTask.id);

        // Check if task is just being completed
        const isCompleting = index > -1 && tasks[index].status !== 'completed' && newTask.status === 'completed';

        if (index > -1) {
            tasks[index] = { ...tasks[index], ...newTask };
        } else {
            tasks.push(newTask);
        }

        await fs.writeFile(tasksFilePath, JSON.stringify(tasks, null, 2));

        if (isCompleting) {
            await logToMaintenanceNotes(newTask);
        }

        return NextResponse.json({ message: 'Task saved successfully.', task: newTask });
    } catch (error) {
        console.error('Failed to save special task:', error);
        return NextResponse.json({ message: 'Failed to save task.' }, { status: 500 });
    }
}

export async function DELETE(request: Request) {
    await ensureTasksFile();
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');

        if (!id) return NextResponse.json({ message: 'ID required' }, { status: 400 });

        const data = await fs.readFile(tasksFilePath, 'utf-8');
        let tasks = JSON.parse(data);

        tasks = tasks.filter((t: any) => t.id !== id);

        await fs.writeFile(tasksFilePath, JSON.stringify(tasks, null, 2));
        return NextResponse.json({ message: 'Task deleted successfully.' });
    } catch (error) {
        return NextResponse.json({ message: 'Failed to delete task.' }, { status: 500 });
    }
}
