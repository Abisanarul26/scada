// components/sld/nodes/MotorNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position } from 'reactflow';
import { motion, Transition } from 'framer-motion';
import { BaseNodeData, CustomNodeType, CustomNodeData, SLDElementType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    formatDisplayValue,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon } from 'lucide-react';
import { Button } from "@/components/ui/button";

interface MotorNodeData extends BaseNodeData {
    elementType: SLDElementType.Motor;
    config?: BaseNodeData['config'] & {
        ratedPowerkW?: number;
        voltage?: string;
        phase?: 1 | 3;
    }
}

const MotorNode: React.FC<NodeProps<MotorNodeData>> = (props) => {
  const { data, selected, isConnectable, id, type, zIndex, dragging, xPos, yPos } = props;
  const { isEditMode, currentUser, opcUaNodeValues, dataPoints, setSelectedElementForDetails } = useAppStore(state => ({
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
    opcUaNodeValues: state.opcUaNodeValues,
    dataPoints: state.dataPoints,
  }));

  const isNodeEditable = useMemo(() => isEditMode && (currentUser?.role === 'admin'), [isEditMode, currentUser]);

  const statusLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'status'), [data.dataPointLinks]);
  const statusDataPointConfig = useMemo(() => statusLink ? dataPoints[statusLink.dataPointId] : undefined, [statusLink, dataPoints]);
  const statusOpcUaNodeId = useMemo(() => statusDataPointConfig?.nodeId, [statusDataPointConfig]);
  const reactiveStatusValue = useOpcUaNodeValue(statusOpcUaNodeId);

  const powerLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'powerConsumption' || link.targetProperty === 'activePower'), [data.dataPointLinks]);
  const powerDataPointConfig = useMemo(() => powerLink ? dataPoints[powerLink.dataPointId] : undefined, [powerLink, dataPoints]);
  const powerOpcUaNodeId = useMemo(() => powerDataPointConfig?.nodeId, [powerDataPointConfig]);
  const reactivePowerValue = useOpcUaNodeValue(powerOpcUaNodeId);

  const processedStatus = useMemo(() => {
    if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return data.status || 'stopped';
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  const powerDisplay = useMemo(() => {
    if (powerLink && powerDataPointConfig && reactivePowerValue !== undefined) {
        const mappedValue = applyValueMapping(reactivePowerValue, powerLink);
        return formatDisplayValue(mappedValue, powerLink.format, powerDataPointConfig?.dataType);
    }
    return data.config?.ratedPowerkW ? `${data.config.ratedPowerkW}kW` : 'N/A';
  }, [powerLink, powerDataPointConfig, reactivePowerValue, data.config]);

  const isRunning = useMemo(() =>
    ['running', 'on', 'active', 'energized'].includes(processedStatus),
    [processedStatus]
  );

  const standardNodeState = useMemo(() =>
    getStandardNodeState(processedStatus, isRunning, null, null, null, null, null),
    [processedStatus, isRunning]
  );

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Motor), [standardNodeState]);
  const statusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const [isRecentStatusChange, setIsRecentStatusChange] = useState(false);
  const prevStatusRef = useRef(standardNodeState);

  useEffect(() => {
    if (prevStatusRef.current !== standardNodeState) {
      setIsRecentStatusChange(true);
      const timer = setTimeout(() => setIsRecentStatusChange(false), 700);
      prevStatusRef.current = standardNodeState;
      return () => clearTimeout(timer);
    }
  }, [standardNodeState]);

  const sldAccentVar = 'var(--sld-color-accent)';
  const nodeMainStyle = useMemo((): React.CSSProperties => {
      let currentBoxShadow = `0 0.5px 1px rgba(0,0,0,0.02), 0 0.25px 0.5px rgba(0,0,0,0.01)`;
      let borderColorActual = selected ? sldAccentVar : appearance.borderColorVar;

      const faultWarningColor = standardNodeState === 'FAULT' ? 'var(--sld-color-fault)' : 'var(--sld-color-warning)';
      if (standardNodeState === 'FAULT' || standardNodeState === 'WARNING') {
        currentBoxShadow = `0 0 0 1.5px ${faultWarningColor}, 0 0 8px 1px ${faultWarningColor.replace(')', ', 0.7)').replace('var(', 'rgba(')}`;
      }

      if (isRecentStatusChange && appearance.glowColorVar && appearance.glowColorVar !== 'transparent' && standardNodeState !== 'FAULT' && standardNodeState !== 'WARNING') {
          currentBoxShadow = `0 0 8px 2px ${appearance.glowColorVar.replace(')', ', 0.45)').replace('var(', 'rgba(')}`;
      }
      if (selected) {
          borderColorActual = sldAccentVar;
          currentBoxShadow = `0 0 0 1.5px ${borderColorActual}, 0 0 8px 1px ${borderColorActual.replace(')', ', 0.4)').replace('var(', 'rgba(')}, ${currentBoxShadow}`;
      }

      return {
          borderColor: derivedNodeStyles.borderColor || borderColorActual,
          borderWidth: '1.5px',
          boxShadow: currentBoxShadow,
          backgroundColor: derivedNodeStyles.backgroundColor || 'var(--sld-color-node-bg)',
          color: derivedNodeStyles.color || appearance.textColorVar,
          width: '80px',
          height: '90px',
          borderRadius: '9999px', // Rounded full for motor
          ...derivedNodeStyles
      };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, standardNodeState, derivedNodeStyles]);
  
  const MotorSymbolSVG = ({ className, isSpinning, color }: { className?: string, isSpinning?: boolean, color: string }) => {
    const variants = {
      spinning: { rotate: 360 },
      still: { rotate: 0 },
    };
    const transition: Transition = isSpinning 
      ? { repeat: Infinity, ease: "linear", duration: 2 } 
      : { duration: 0.5 };

    return (
      <motion.svg 
        viewBox="0 0 24 24" width="30" height="30" 
        className={className}
        variants={variants}
        animate={isSpinning ? "spinning" : "still"}
        transition={transition}
        style={{ color: color }}
      >
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" fill="none"/>
        <text x="12" y="16.5" fontSize="12" textAnchor="middle" fontWeight="bold" fill="currentColor">M</text>
      </motion.svg>
    );
  };

  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.Motor,
      position: { x: xPos || 0, y: yPos || 0 },
      data: data as unknown as CustomNodeData,
      selected: selected || false, dragging: dragging || false, zIndex: zIndex || 0,
      width: 80, height: 90,
      connectable: isConnectable || false,
  }), [id, type, xPos, yPos, data, selected, dragging, zIndex, isConnectable]);

  return (
    <motion.div
      className={`sld-node motor-node group custom-node-hover flex flex-col items-center justify-between p-2 border-2 transition-all duration-300 ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 12 }}
    >
      {!isEditMode && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-0 right-0 h-5 w-5 rounded-full z-20 bg-background/60 hover:bg-secondary/80 p-0"
          onClick={(e) => { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }}
          title="View Details"
        >
          <InfoIcon className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
        </Button>
      )}

      <Handle type="target" position={Position.Top} id="top_power_in" isConnectable={isConnectable} className="sld-handle-style" style={{ background: appearance.mainStatusColorVar }} title="Power Input"/>

      <p className="text-[9px] font-semibold text-center truncate w-full" style={{ color: appearance.textColorVar }} title={data.label}>
        {data.label}
      </p>
      
      <div className="my-0.5 pointer-events-none">
        <MotorSymbolSVG className="transition-colors" isSpinning={isRunning} color={appearance.mainStatusColorVar} />
      </div>
      
      <div className="flex flex-col items-center justify-center gap-0 w-full">
         <div className="flex items-center gap-1">
            <appearance.icon size={10} style={{ color: appearance.iconColorVar }} />
            <p className="text-[9px] font-medium text-center truncate leading-tight" style={{ color: appearance.statusTextColorVar }}>
            {statusText}
            </p>
         </div>
         <p className="text-[8px] leading-tight text-muted-foreground" title={`Power: ${powerDisplay}`}>
            {powerDisplay}
         </p>
      </div>
    </motion.div>
  );
};

export default memo(MotorNode);
