import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { DataPoint } from '@/config/dataPoints';
import { HelpCircle, Radio, Server, Database, Cpu, Settings2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EditDataPointModal } from '@/app/components/modals/EditDataPointModal';
import { getDeterministicStyle } from '@/lib/colorUtils';

// Helper to determine source icon
const getSourceIcon = (point: DataPoint) => {
    if (point.category === 'mqtt' || point.nodeId.toLowerCase().includes('mqtt')) return Radio;
    if (point.category === 'db' || point.nodeId.toLowerCase().includes('db')) return Database;
    if (point.category === 'external') return Cpu;
    return Server;
};

interface ModernControlCardProps {
    point: DataPoint;
    children: React.ReactNode;
    isDisabled: boolean;
    className?: string;
    onClick?: () => void;
    tooltipContent?: React.ReactNode;
    isEditMode?: boolean;
    onRemoveItem?: (id: string) => void;
}

export const ModernControlCard: React.FC<ModernControlCardProps> = ({
    point,
    children,
    isDisabled,
    className,
    onClick,
    tooltipContent,
    isEditMode,
    onRemoveItem
}) => {
    // Safety check for icon to prevent "got: object" error if icon is malformed
    let PointIcon: React.ElementType = HelpCircle;
    if (point.icon) {
        if (typeof point.icon === 'function') {
            PointIcon = point.icon;
        } else if (typeof point.icon === 'object' && point.icon !== null) {
            // Basic check for React component features (forwardRef, memo, etc)
            const iconObj = point.icon as any;
            if (iconObj['$$typeof'] || iconObj['render'] || iconObj['type']) {
                PointIcon = point.icon as React.ElementType;
            }
        }
    }
    const SourceIcon = getSourceIcon(point);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);

    // If in edit mode, the card click opens modal. Otherwise, it triggers the passed onClick (if any, although buttons usually handle their own click).
    // For control cards, often children have the click handler (e.g. Button), so we overlay a div in edit mode to capture interactions.

    const { borderColor: subtleBorder, color: iconColor } = getDeterministicStyle(point.id);

    return (
        <>
            <motion.div
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={!isDisabled ? { y: -4, transition: { duration: 0.2, ease: "circOut" } } : {}}
                className={cn(
                    "relative group flex flex-col justify-between overflow-hidden",
                    "bg-card border border-border/40",
                    "rounded-xl p-4 h-28 transition-all duration-300",
                    isDisabled && "opacity-50 grayscale-[0.8] cursor-not-allowed",
                    !isDisabled && !isEditMode && onClick && "cursor-pointer hover:shadow-lg hover:border-primary/30",
                    !isDisabled && !isEditMode && !onClick && "hover:shadow-md hover:border-border/60",
                    isEditMode && "cursor-pointer hover:border-primary/50 hover:shadow-md",
                    className
                )}
                style={{
                    borderColor: isDisabled ? "transparent" : subtleBorder
                }}
                onClick={() => {
                    if (isEditMode) {
                        setIsEditModalOpen(true);
                    } else if (!isDisabled && onClick) {
                        onClick();
                    }
                }}
            >
                {/* Decorative Top Line for Controls - Blue/Primary to indicate interactivity */}
                <div className="absolute top-0 left-3 right-3 h-[2px] bg-primary/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                {/* Header */}
                <div className="flex items-start justify-between w-full mb-2 z-10">
                    <div className="flex items-center gap-2 max-w-[85%]">
                        <div className={cn(
                            "p-1.5 rounded-md transition-colors duration-300",
                            "bg-primary/5"
                        )} style={{ color: iconColor }}>
                            <PointIcon className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest truncate">
                            {point.name}
                        </span>
                    </div>
                    <SourceIcon className="w-3 h-3 text-border group-hover:text-muted-foreground transition-colors" />
                </div>

                {/* Edit Mode Overlay to capture clicks over children (e.g. over the button) */}
                {isEditMode && (
                    <div className="absolute inset-0 z-20 bg-transparent" />
                )}

                {/* Edit Mode Remove Button */}
                <AnimatePresence>
                    {isEditMode && onRemoveItem && (
                        <motion.button
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0 }}
                            onClick={(e) => {
                                e.stopPropagation();
                                onRemoveItem(point.id);
                            }}
                            className="absolute top-3 right-3 bg-destructive text-destructive-foreground rounded-full p-1.5 shadow-md z-30 hover:bg-destructive/90"
                        >
                            <X className="w-3 h-3" />
                        </motion.button>
                    )}
                </AnimatePresence>

                {/* Control Area (Children) */}
                <div className="mt-auto w-full z-10">
                    <TooltipProvider delayDuration={400}>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <div>{children}</div>
                            </TooltipTrigger>
                            <TooltipContent side="bottom" className="text-xs bg-popover/95 backdrop-blur border-border/50 shadow-xl">
                                {tooltipContent}
                                <p className="opacity-70 mt-1 font-mono pt-1 border-t border-border/50 text-[10px]">{point.nodeId}</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                </div>
            </motion.div>

            <EditDataPointModal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                dataPoint={point}
            />
        </>
    );
};
