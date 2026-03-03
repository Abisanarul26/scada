// components/sld/nodes/LoadNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position } from 'reactflow';
import { motion } from 'framer-motion';
import { LoadNodeData, CustomNodeType, DataPointLink, DataPoint, SLDElementType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    formatDisplayValue,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon, SlidersHorizontal, Activity } from 'lucide-react';
import { Button } from "@/components/ui/button";

interface ExtendedNodeProps extends NodeProps<LoadNodeData> {
  xPos: number;
  yPos: number;
  width?: number;
  height?: number;
}

const LoadNode: React.FC<ExtendedNodeProps> = (props) => {
  const { data, selected, isConnectable, id, type, xPos, yPos, zIndex, dragging, width, height } = props;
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

  const powerLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'powerConsumption' || link.targetProperty === 'power'), [data.dataPointLinks]);
  const powerDataPointConfig = useMemo(() => powerLink ? dataPoints[powerLink.dataPointId] : undefined, [powerLink, dataPoints]);
  const powerOpcUaNodeId = useMemo(() => powerDataPointConfig?.nodeId, [powerDataPointConfig]);
  const reactivePowerValue = useOpcUaNodeValue(powerOpcUaNodeId);

  const processedStatus = useMemo(() => {
    if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return data.status || 'off';
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  const powerConsumption = useMemo(() => {
    if (powerLink && powerDataPointConfig && reactivePowerValue !== undefined) {
      const mappedValue = applyValueMapping(reactivePowerValue, powerLink);
      const formatToUse = powerLink.format || { type: 'number', precision: 1, suffix: 'kW' };
      return formatDisplayValue(mappedValue, formatToUse, powerDataPointConfig?.dataType);
    }
    return data.config?.ratedPowerkW ? `${data.config.ratedPowerkW}kW` : (data.config?.loadType || 'Load');
  }, [powerLink, powerDataPointConfig, reactivePowerValue, data.config]);
  
  const isLoadActive = useMemo(() => 
    ['active', 'on', 'nominal', 'energized', 'running'].includes(processedStatus),
    [processedStatus]
  );

  const standardNodeState = useMemo(() =>
    getStandardNodeState(processedStatus, isLoadActive, null, null, null, null, null),
    [processedStatus, isLoadActive]
  );

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Load), [standardNodeState]);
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
  const baseWidth = width || 100;
  const baseHeight = height || 80;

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
          width: `${baseWidth}px`,
          height: `${baseHeight}px`,
          borderRadius: '0.375rem',
          ...derivedNodeStyles
      };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, baseWidth, baseHeight, standardNodeState, derivedNodeStyles]);
  
  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.Load,
      position: { x: xPos, y: yPos },
      data, selected: selected || false, dragging: dragging || false, zIndex: zIndex || 0,
      width: baseWidth, height: baseHeight,
      connectable: isConnectable || false,
  }), [id, type, xPos, yPos, data, selected, dragging, zIndex, baseWidth, baseHeight, isConnectable]);

  return (
    <motion.div
      className={`sld-node load-node group custom-node-hover flex flex-col items-center justify-between border-2 transition-all duration-300 ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
    >
      {!isEditMode && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full z-20 bg-background/60 hover:bg-secondary/80 p-0"
          onClick={(e) => { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }}
          title="View Details"
        >
          <InfoIcon className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
        </Button>
      )}

      <Handle type="target" position={Position.Top} id="top_in" isConnectable={isConnectable} className="sld-handle-style" style={{ background: appearance.mainStatusColorVar }} title="Power Input"/>

      <div className={`flex flex-col items-center justify-between p-1.5 w-full h-full rounded-md transition-colors duration-300`}>
        <p className="text-[9px] font-semibold text-center truncate w-full" title={data.label}>
          {data.label}
        </p>
        
        <div className="my-0.5 pointer-events-none">
            <SlidersHorizontal size={24} style={{ color: appearance.iconColorVar }} strokeWidth={1.5} />
        </div>

        <div className="flex flex-col items-center justify-center gap-0.5 w-full">
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: appearance.iconColorVar }}></div>
              <p className="text-[9px] font-medium text-center truncate leading-tight" style={{ color: appearance.statusTextColorVar }}>
                {statusText}
              </p>
            </div>
            <div className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground" title={`Consumption: ${powerConsumption}`}>
                <Activity size={8} className="opacity-70"/>
                <p>{powerConsumption}</p>
            </div>
        </div>
      </div>
    </motion.div>
  );
};

export default memo(LoadNode);
