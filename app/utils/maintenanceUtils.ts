export const getTimeSlotInfo = (
    timeFrames: string,
    timeWindow: number,
    serverTime: Date,
    extensions?: Record<string, number>
) => {
    const now = serverTime;
    const todayKey = format(now, 'yyyy-MM-dd');
    const extensionMinutes = extensions?.[todayKey] || 0;

    const slots = (timeFrames || "").split(',').map(t => t.trim()).filter(t => t);

    const slotDetails = slots.map(slot => {
        const hour = parseInt(slot.replace(/(am|pm)/i, ''));
        const isPM = /pm/i.test(slot);
        let slotHour = isPM && hour < 12 ? hour + 12 : hour;
        if (!isPM && hour === 12) slotHour = 0;

        const halfWindow = (timeWindow || 60) / 2;
        const slotCenter = new Date(now);
        slotCenter.setHours(slotHour, 0, 0, 0);

        const slotStart = new Date(slotCenter.getTime() - halfWindow * 60000);
        const slotEnd = new Date(slotCenter.getTime() + halfWindow * 60000 + (extensionMinutes * 60000));

        return { time: slot, start: slotStart, end: slotEnd };
    });

    slotDetails.sort((a, b) => a.start.getTime() - b.start.getTime());

    const activeSlot = slotDetails.find(s => now >= s.start && now <= s.end);
    const nextSlot = slotDetails.find(s => now < s.start);

    return { activeSlot, nextSlot, allSlots: slotDetails };
};

import { MaintenanceItem } from '@/types/maintenance';
import { MaintenanceNote } from '@/types/maintenance-note';
import { format } from 'date-fns';

export const processDailyStatus = (
    items: MaintenanceItem[],
    maintenanceNotes: MaintenanceNote[],
    serverTime: Date | null,
    extensions?: Record<string, number>
) => {
    if (!serverTime) return [];

    const now = serverTime;
    const todayKey = format(now, 'yyyy-MM-dd');
    const extensionMinutes = extensions?.[todayKey] || 0;

    const dailyNotes = maintenanceNotes.filter(note => note.isScheduledCheck);

    return items.flatMap(item =>
        Array.from({ length: item.quantity }, (_, i) => {
            const itemNumber = i + 1;
            const instanceId = `${item.id}-${itemNumber}`;

            const timeSlots = (item.timeFrames || "").split(',').map(t => t.trim()).filter(t => t);

            const slotDetails = timeSlots.map(slot => {
                const hour = parseInt(slot.replace(/(am|pm)/i, ''));
                const isPM = /pm/i.test(slot);
                let slotHour = isPM && hour < 12 ? hour + 12 : hour;
                if (!isPM && hour === 12) slotHour = 0; // 12am is midnight

                const timeWindow = item.timeWindow || 60;
                const halfWindow = timeWindow / 2;

                // Use logic similar to getTimeSlotInfo but simplified for array gen
                const slotCenter = new Date(now);
                slotCenter.setHours(slotHour, 0, 0, 0);
                // Adjust date to match 'now' date

                const slotStart = new Date(slotCenter.getTime() - halfWindow * 60000);
                // Apply extension to the end time
                const slotEnd = new Date(slotCenter.getTime() + halfWindow * 60000 + (extensionMinutes * 60000));

                const noteInSlot = dailyNotes.find(note => {
                    const noteTime = new Date(note.timestamp);
                    const noteItem = items.find(i => i.id === note.deviceId);
                    return noteItem?.name === item.name &&
                        note.itemNumber === itemNumber &&
                        noteTime >= slotStart &&
                        noteTime <= slotEnd;
                });

                let status: 'completed' | 'missed' | 'pending' | 'active' = 'pending';
                if (noteInSlot) {
                    status = 'completed';
                } else if (now >= slotStart && now <= slotEnd) {
                    status = 'active';
                } else if (now > slotEnd) {
                    status = 'missed';
                }

                return {
                    time: slot,
                    status,
                    note: noteInSlot || null
                };
            });

            return {
                id: instanceId,
                name: `${item.name} #${itemNumber}`,
                color: item.color,
                slots: slotDetails
            };
        })
    );
};
