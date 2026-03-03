'use client';

import React from 'react';
import { ModernControlCard } from '@/app/components/dashboard/ModernControlCard';
import { Button } from '@/components/ui/button';
import { DataPoint as DataPointConfig } from '@/config/dataPoints';
import { HelpCircle } from 'lucide-react';

interface DataPointButtonProps {
    point: DataPointConfig;
    isDisabled: boolean; // Disable based on connection status
    sendData: (nodeId: string, value: boolean | number | string) => void;
    isEditMode?: boolean;
    onRemoveItem?: (id: string) => void;
}

const DataPointButton: React.FC<DataPointButtonProps> = React.memo(
    ({ point, isDisabled, sendData, isEditMode, onRemoveItem }) => {

        // Determine value to send (Activate/On)
        const onPayload = (point as any).onPayload;
        let valueToSend: any;

        if (onPayload !== undefined && onPayload !== '') {
            if (point.dataType === 'Boolean') {
                valueToSend = (onPayload.toLowerCase() === 'true' || onPayload === '1');
            } else if (point.dataType.includes('Int')) {
                const parsed = parseInt(onPayload, 10);
                valueToSend = IsNaN(parsed) ? 1 : parsed;
            } else if (point.dataType.includes('Float') || point.dataType.includes('Double')) {
                const parsed = parseFloat(onPayload);
                valueToSend = IsNaN(parsed) ? 1.0 : parsed;
            } else {
                valueToSend = onPayload;
            }
        } else {
            // Default Defaults if not configured
            valueToSend = point.dataType === 'Boolean' ? true : (point.dataType?.includes('Int') ? 1 : String(true));
        }

        // Helper for IsNaN because global isNaN can be finicky in TS sometimes without distinct check
        function IsNaN(v: number) { return Number.isNaN(v); }

        return (
            <ModernControlCard
                point={point}
                isDisabled={isDisabled}
                tooltipContent={<p>{point.description ?? 'Click to activate.'}</p>}
                className="hover:border-primary/50" // Extra hover visual
                isEditMode={isEditMode}
                onRemoveItem={onRemoveItem}
            >
                <Button
                    onClick={() => sendData(point.nodeId, valueToSend)}
                    disabled={isDisabled}
                    variant="default"
                    className="w-full h-9 text-xs font-semibold uppercase tracking-wider bg-primary/20 hover:bg-primary/30 text-primary border border-primary/20 shadow-none"
                >
                    Activate
                </Button>
            </ModernControlCard>
        );
    }
);

DataPointButton.displayName = 'DataPointButton';

export default DataPointButton;
