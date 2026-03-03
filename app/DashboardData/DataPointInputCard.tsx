// src/components/dashboard/DataPointInputCard.tsx
'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { ModernControlCard } from '@/app/components/dashboard/ModernControlCard';
import { Input } from '@/components/ui/input';
import { DataPoint as DataPointConfig } from '@/config/dataPoints';
import { NodeData } from './dashboardInterfaces';
import { Save, Edit3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { formatValueWithPrefix } from '@/lib/formatUtils';

import { useOpcUaNodeValue } from '@/stores/appStore'; // ADDED

interface DataPointInputCardProps {
    point: DataPointConfig;
    // nodeValue: NodeData[string]; // REMOVED
    isDisabled: boolean; // General disable, e.g., OPC connection lost
    sendData: (nodeId: string, value: boolean | number | string) => void;
    isEditMode: boolean; // From dashboard - is overall editing enabled?
    onRemoveItem?: (id: string) => void;
}

const DataPointInputCard: React.FC<DataPointInputCardProps> = React.memo(
    ({ point, isDisabled, sendData, isEditMode, onRemoveItem }) => { // removed nodeValue
        const nodeValue = useOpcUaNodeValue(point.nodeId); // ADDED
        const [currentValue, setCurrentValue] = useState<string>(

            nodeValue !== undefined && nodeValue !== null ? String(nodeValue) : ''
        );
        const [isCardFocused, setIsCardFocused] = useState(false); // User is interacting with this specific card's input
        const inputRef = useRef<HTMLInputElement>(null);

        useEffect(() => {
            if (!isCardFocused) {
                setCurrentValue(nodeValue !== undefined && nodeValue !== null ? String(nodeValue) : '');
            }
        }, [nodeValue, isCardFocused]);

        const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
            setCurrentValue(event.target.value);
        };

        const validateAndSendData = useCallback(() => {
            if (isDisabled || !point.isWritable) {
                toast.warning('Cannot send data', { description: 'Input is disabled or data point is not writable.' });
                return;
            }
            // ... (rest of validation logic remains the same)
            const trimmedValue = currentValue.trim();

            if (trimmedValue === '' && (point.dataType !== 'String' && point.dataType !== 'DateTime' && point.dataType !== 'LocalizedText')) {
                toast.error('Invalid input', { description: 'Input value cannot be empty for non-string types.' });
                return;
            }

            let finalValueToSend: string | number | boolean;

            switch (point.dataType) {
                case 'Int16': case 'Int32': case 'UInt16': case 'UInt32':
                case 'Byte': case 'SByte': case 'Int64': case 'UInt64':
                    const parsedInt = parseInt(trimmedValue, 10);
                    if (isNaN(parsedInt) || !Number.isInteger(Number(trimmedValue))) {
                        toast.error('Invalid input', { description: `Value must be a whole integer for ${point.dataType}.` });
                        return;
                    }
                    finalValueToSend = parsedInt;
                    break;
                case 'Float': case 'Double':
                    const parsedFloat = parseFloat(trimmedValue);
                    if (isNaN(parsedFloat)) {
                        toast.error('Invalid input', { description: `Value must be a number for ${point.dataType}.` });
                        return;
                    }
                    finalValueToSend = parsedFloat;
                    break;
                case 'Boolean':
                    if (trimmedValue.toLowerCase() === 'true' || trimmedValue === '1') finalValueToSend = true;
                    else if (trimmedValue.toLowerCase() === 'false' || trimmedValue === '0') finalValueToSend = false;
                    else {
                        toast.error('Invalid input', { description: `Value for Boolean must be 'true', 'false', '1', or '0'.` });
                        return;
                    }
                    break;
                case 'String': case 'LocalizedText': case 'DateTime':
                    finalValueToSend = trimmedValue;
                    break;
                default:
                    if (point.isWritable) {
                        console.warn(`Attempting to send value for dataType ${point.dataType} as string.`);
                        finalValueToSend = trimmedValue;
                    } else {
                        toast.error('Unsupported type', { description: `Data point ${point.name} has an unsupported type for input: ${point.dataType}.` });
                        return;
                    }
                    break;
            }

            if (typeof finalValueToSend === 'number') {
                if (point.min !== undefined && finalValueToSend < point.min) {
                    toast.error('Validation Error', { description: `Value for ${point.label || point.name} must be >= ${point.min}.` });
                    return;
                }
                if (point.max !== undefined && finalValueToSend > point.max) {
                    toast.error('Validation Error', { description: `Value for ${point.label || point.name} must be <= ${point.max}.` });
                    return;
                }
            }

            sendData(point.nodeId, finalValueToSend);
            toast.success('Data sent', { description: `${point.label || point.name} updated to ${String(finalValueToSend)}.` });
            setIsCardFocused(false); // Exit editing mode for this card
        }, [currentValue, point, isDisabled, sendData]);

        const handleKeyPress = (event: React.KeyboardEvent<HTMLInputElement>) => {
            if (event.key === 'Enter') {
                validateAndSendData();
                (event.target as HTMLInputElement).blur(); // also calls handleBlur, setting isCardFocused to false
            }
            if (event.key === 'Escape') {
                // Revert to original nodeValue and exit focus
                setCurrentValue(nodeValue !== undefined && nodeValue !== null ? String(nodeValue) : '');
                setIsCardFocused(false);
                (event.target as HTMLInputElement).blur();
            }
        };

        const handleInputFocus = () => {
            setIsCardFocused(true);
        };

        const handleInputBlur = () => {
            // Delay blur slightly to allow save button click
            setTimeout(() => {
                // Check if focus is still within the card (e.g., moved to Save button)
                // This is a bit tricky, often handled by keeping a ref to the card and checking relatedTarget
                // For simplicity now, just setting to false. If save button click is missed, a dedicated "edit" button helps.
                setIsCardFocused(false);
                // Optionally: if value changed, ask to save or revert. Current logic reverts if not explicitly saved.
                if (currentValue !== (nodeValue !== undefined && nodeValue !== null ? String(nodeValue) : '')) {
                    // If value changed but not saved, revert it.
                    // setCurrentValue(nodeValue !== undefined && nodeValue !== null ? String(nodeValue) : '');
                    // toast.info("Changes not saved", {description: "Input reverted to original value."})
                    // For now, let's keep the changed value to allow saving via button even after blur
                }
            }, 100);
        };

        const handleEditClick = () => {
            if (!isDisabled && point.isWritable && isEditMode) {
                setIsCardFocused(true);
                setTimeout(() => inputRef.current?.focus(), 0); // Focus the input after state update
            }
        };

        // This is true if dashboard allows edit AND point is writable AND not generally disabled
        const canEverEdit = isEditMode && point.isWritable && !isDisabled;
        // This is true if the card is actively being edited (input field is focused)
        const isActivelyEditing = isCardFocused && canEverEdit;

        const valueHasChanged = currentValue !== (nodeValue !== undefined && nodeValue !== null ? String(nodeValue) : '');

        // Parse current value for display formatting
        const numericValue = parseFloat(currentValue);
        const isNumeric = !isNaN(numericValue) && (point.dataType !== 'String' && point.dataType !== 'Boolean' && point.dataType !== 'DateTime');

        let valPart = currentValue;
        let unitPart = point.unit || '';

        if (isNumeric) {
            const formatted = formatValueWithPrefix(numericValue, point.unit, point.precision || 2);
            const parts = formatted.split(' ');
            valPart = parts[0];
            unitPart = parts.slice(1).join(' ');
        } else if (currentValue === '' && (point.dataType !== 'String')) {
            valPart = 'N/A';
        }

        const displayValue = valPart;
        const displayUnit = unitPart;

        return (
            <ModernControlCard
                point={point}
                isDisabled={isDisabled}
                isEditMode={isEditMode}
                onRemoveItem={onRemoveItem}
                tooltipContent={
                    <div className="space-y-1">
                        <p className="font-semibold">{point.label || point.name}</p>
                        {point.description && <p>{point.description}</p>}
                        <div className="pt-2 border-t border-border/50 text-[10px] space-y-0.5 opacity-80">
                            <p>Type: {point.dataType}</p>
                            {point.unit && <p>Unit: {point.unit}</p>}
                            {point.min !== undefined && <p>Min: {point.min}</p>}
                            {point.max !== undefined && <p>Max: {point.max}</p>}
                            {!point.isWritable && <p className="text-orange-400">Read-only</p>}
                            {isEditMode && point.isWritable && <p className="text-sky-400">Editing Enabled</p>}
                        </div>
                    </div>
                }
            >
                <div className="flex items-center justify-end w-full h-full gap-2">
                    {isActivelyEditing ? (
                        <>
                            <Input
                                ref={inputRef}
                                type="text"
                                value={currentValue}
                                onChange={handleInputChange}
                                onKeyDown={handleKeyPress}
                                onFocus={handleInputFocus}
                                onBlur={handleInputBlur}
                                disabled={isDisabled || !point.isWritable}
                                aria-label={`${point.label || point.name} input`}
                                className="
                                    w-full max-w-[160px] 
                                    h-10 text-xl text-right px-2
                                    bg-transparent hover:bg-muted/50 focus:bg-background/80
                                    border-input/50 focus:border-primary
                                    transition-all font-semibold
                                "
                                placeholder={point.unit || "value"}
                            />
                            <Button
                                size="icon"
                                variant="ghost"
                                onClick={validateAndSendData}
                                disabled={isDisabled || !point.isWritable || !valueHasChanged}
                                className="h-10 w-10 text-muted-foreground hover:text-green-500 hover:bg-green-500/10 shrink-0"
                                title="Save"
                            >
                                <Save className="h-5 w-5" />
                            </Button>
                        </>
                    ) : (
                        <div
                            className={cn(
                                "flex items-end justify-end gap-1.5 w-full",
                                canEverEdit ? 'cursor-pointer group/value' : ''
                            )}
                            onClick={handleEditClick}
                            title={canEverEdit ? "Click to edit" : undefined}
                        >
                            <div className="font-bold tracking-tight text-foreground leading-none flex items-baseline gap-1">
                                <span className={cn(
                                    "text-3xl sm:text-4xl transition-colors",
                                    canEverEdit && "group-hover/value:text-primary/90"
                                )}>
                                    {displayValue}
                                </span>
                            </div>

                            {/* Unit Display - specific height */}
                            {displayUnit && (
                                <span className="text-[0.4em] font-medium text-muted-foreground uppercase tracking-wide mb-1">
                                    {displayUnit}
                                </span>
                            )}

                            {/* subtle edit hint */}
                            {canEverEdit && (
                                <Edit3 className="h-4 w-4 text-muted-foreground/20 group-hover/value:text-primary/50 transition-colors ml-1 mb-1" />
                            )}
                        </div>
                    )}
                </div>
            </ModernControlCard>
        );
    }
);

DataPointInputCard.displayName = 'DataPointInputCard';

export default DataPointInputCard;