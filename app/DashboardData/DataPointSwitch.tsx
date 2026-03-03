// src/components/dashboard/DataPointSwitch.tsx
import React from 'react';
import { ModernControlCard } from '@/app/components/dashboard/ModernControlCard';
import { Switch } from '@/components/ui/switch';
import { DataPoint as DataPointConfig } from '@/config/dataPoints';
import { NodeData } from './dashboardInterfaces';
import { cn } from '@/lib/utils';

import { useOpcUaNodeValue } from '@/stores/appStore'; // ADDED

interface DataPointSwitchProps {
    point: DataPointConfig;
    // nodeValue: NodeData[string]; // REMOVED
    isDisabled: boolean;
    sendData: (nodeId: string, value: boolean | number | string) => void;
    isEditMode?: boolean;
    onRemoveItem?: (id: string) => void;
}

const DataPointSwitch: React.FC<DataPointSwitchProps> = React.memo(
    ({ point, isDisabled, sendData, isEditMode, onRemoveItem }) => { // removed nodeValue
        const nodeValue = useOpcUaNodeValue(point.nodeId); // ADDED
        // Determine checked state based on raw value
        let isChecked = false;

        // Logic to determine if "Checked" matches the current nodeValue
        // We should ideally compare against "onPayload" if set, but standard boolean/int checks are usually sufficient for display status
        if (typeof nodeValue === 'boolean') isChecked = nodeValue;
        else if (typeof nodeValue === 'number') isChecked = nodeValue === 1;
        else if (typeof nodeValue === 'string') isChecked = nodeValue === 'true' || nodeValue === '1';

        // Determine if the switch itself should be disabled
        const switchDisabled = isDisabled || nodeValue === undefined || nodeValue === null || nodeValue === 'Error';

        const handleCheckedChange = (checked: boolean) => {
            const onPayloadStr = (point as any).onPayload;
            const offPayloadStr = (point as any).offPayload;

            // Helper to parse payload
            const parse = (str: string | undefined, defaultVal: any) => {
                if (str === undefined || str === '') return defaultVal;
                if (point.dataType === 'Boolean') return str.toLowerCase() === 'true' || str === '1';
                if (point.dataType.includes('Int')) {
                    const p = parseInt(str, 10);
                    return Number.isNaN(p) ? defaultVal : p;
                }
                if (point.dataType.includes('Float') || point.dataType.includes('Double')) {
                    const p = parseFloat(str);
                    return Number.isNaN(p) ? defaultVal : p;
                }
                return str;
            }

            // defaults
            const defaultOn = point.dataType === 'Boolean' ? true : (point.dataType?.includes('Int') ? 1 : '1');
            const defaultOff = point.dataType === 'Boolean' ? false : (point.dataType?.includes('Int') ? 0 : '0');

            const valToSend = checked
                ? parse(onPayloadStr, defaultOn)
                : parse(offPayloadStr, defaultOff);

            sendData(point.nodeId, valToSend);
        }

        return (
            <ModernControlCard
                point={point}
                isDisabled={switchDisabled}
                tooltipContent={
                    <>
                        <p>{point.description ?? 'Toggle setting.'}</p>
                        <p className="mt-1">Current State: <span className="font-mono">{isChecked ? 'ON' : 'OFF'}</span></p>
                    </>
                }
                isEditMode={isEditMode}
                onRemoveItem={onRemoveItem}
            >
                <div className="flex items-center justify-end w-full h-full pb-1">
                    <span
                        className={cn(
                            "text-xs font-mono mr-3 font-semibold transition-colors",
                            isChecked ? "text-primary" : "text-muted-foreground/50"
                        )}
                    >
                        {isChecked ? 'ON' : 'OFF'}
                    </span>
                    <Switch
                        checked={isChecked}
                        onCheckedChange={handleCheckedChange}
                        disabled={switchDisabled}
                        aria-label={point.name}
                        className="data-[state=checked]:bg-primary"
                    />
                </div>
            </ModernControlCard>
        );
    }
);

DataPointSwitch.displayName = 'DataPointSwitch';

export default DataPointSwitch;
