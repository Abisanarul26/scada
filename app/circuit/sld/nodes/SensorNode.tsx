// components/sld/nodes/SensorNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, XYPosition } from 'reactflow';
import { motion } from 'framer-motion';
import { SensorNodeData, CustomNodeType, DataPointLink, SLDElementType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    formatDisplayValue,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon, ScanEye, Thermometer, Wind, Droplets, Gauge, Rss } from 'lucide-react';
import { Button } from "@/components/ui/button";

const SensorNode: React.FC<NodeProps<SensorNodeData>> = (props) => {
  const {
    data, selected, isConnectable, id, type,
    xPos, yPos, dragging, zIndex
  } = props;

  const nodePosition = useMemo((): XYPosition => ({ x: xPos || 0, y: yPos || 0 }), [xPos, yPos]);
  const nodeWidthFromData = data.config?.width;
  const nodeHeightFromData = data.config?.height;

  const {
    isEditMode, currentUser, opcUaNodeValues, dataPoints, setSelectedElementForDetails
  } = useAppStore(state => ({
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
    opcUaNodeValues: state.opcUaNodeValues,
    dataPoints: state.dataPoints,
  }));

  const isNodeEditable = useMemo(() => isEditMode && currentUser?.role === 'admin', [isEditMode, currentUser]);

  const statusLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'status'), [data.dataPointLinks]);
  const statusDataPointConfig = useMemo(() => statusLink ? dataPoints[statusLink.dataPointId] : undefined, [statusLink, dataPoints]);
  const statusOpcUaNodeId = useMemo(() => statusDataPointConfig?.nodeId, [statusDataPointConfig]);
  const reactiveStatusValue = useOpcUaNodeValue(statusOpcUaNodeId);

  const valueLink = useMemo(() => data.dataPointLinks?.find(link => ['value', 'reading'].includes(link.targetProperty)), [data.dataPointLinks]);
  const valueDataPointConfig = useMemo(() => valueLink ? dataPoints[valueLink.dataPointId] : undefined, [valueLink, dataPoints]);
  const valueOpcUaNodeId = useMemo(() => valueDataPointConfig?.nodeId, [valueDataPointConfig]);
  const reactiveValue = useOpcUaNodeValue(valueOpcUaNodeId);

  const processedStatus = useMemo(() => {
    if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return String(data.status || 'offline').toLowerCase();
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  const standardNodeState = useMemo(() => {
    // For sensor, having a reading usually means it's working/energized
    const isActive = processedStatus === 'ok' || processedStatus === 'nominal' || processedStatus === 'reading' || reactiveValue !== undefined;
    return getStandardNodeState(processedStatus, isActive, null, null, null, null, null);
  }, [processedStatus, reactiveValue]);

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Sensor), [standardNodeState]);
  const statusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const SensorIcon = useMemo(() => {
    const sType = data.config?.sensorType?.toLowerCase();
    if (sType?.includes('temp')) return Thermometer;
    if (sType?.includes('wind')) return Wind;
    if (sType?.includes('flow') || sType?.includes('liquid')) return Droplets;
    if (sType?.includes('pressure') || sType?.includes('level')) return Gauge;
    if (sType?.includes('signal') || sType?.includes('wireless')) return Rss;
    return ScanEye;
  }, [data.config?.sensorType]);

  const displayValue = useMemo(() => {
    if (valueLink && valueDataPointConfig && reactiveValue !== undefined) {
        const mapped = applyValueMapping(reactiveValue, valueLink);
        return formatDisplayValue(mapped, valueLink.format, valueDataPointConfig.dataType);
    }
    return data.config?.measurementRange || '---';
  }, [valueLink, valueDataPointConfig, reactiveValue, data.config]);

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
  const calculatedMinWidth = 80;
  const calculatedMinHeight = 65;

  const nodeMainStyle = useMemo((): React.CSSProperties => {
    let currentBoxShadow = `0 0.5px 1px rgba(0,0,0,0.02), 0 0.25px 0.5px rgba(0,0,0,0.01)`;
    let borderColorActual = selected ? sldAccentVar : appearance.borderColorVar;

    if (standardNodeState.includes('FAULT') || standardNodeState.includes('WARNING')) {
      const color = standardNodeState.includes('FAULT') ? 'var(--sld-color-fault)' : 'var(--sld-color-warning)';
      currentBoxShadow = `0 0 0 1.5px ${color}, 0 0 8px 1px ${color.replace(')', ', 0.5)').replace('var(','rgba(')}`;
    }

    if (isRecentStatusChange && appearance.glowColorVar) {
        currentBoxShadow = `0 0 8px 2px ${appearance.glowColorVar.replace(')', ', 0.45)').replace('var(','rgba(')}`;
    }

    if (selected) {
        currentBoxShadow = `0 0 0 1.5px ${sldAccentVar}, 0 0 8px 1px ${sldAccentVar.replace(')', ', 0.4)').replace('var(','rgba(')}`;
    }

    return {
      borderColor: derivedNodeStyles.borderColor || borderColorActual,
      borderWidth: '1.5px',
      boxShadow: currentBoxShadow,
      backgroundColor: derivedNodeStyles.backgroundColor || 'var(--sld-color-node-bg)',
      color: derivedNodeStyles.color || appearance.textColorVar,
      width: typeof nodeWidthFromData === 'number' ? `${nodeWidthFromData}px` : `${calculatedMinWidth}px`,
      height: typeof nodeHeightFromData === 'number' ? `${nodeHeightFromData}px` : `${calculatedMinHeight}px`,
      borderRadius: '0.375rem',
      ...derivedNodeStyles
    };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, nodeWidthFromData, nodeHeightFromData, standardNodeState, derivedNodeStyles]);

  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.Sensor, position: nodePosition, data,
      selected: selected || false, dragging: dragging || false, zIndex: zIndex || 0,
      width: nodeWidthFromData || calculatedMinWidth, height: nodeHeightFromData || calculatedMinHeight,
      connectable: isConnectable || false,
  }), [id, type, nodePosition, data, selected, dragging, zIndex, nodeWidthFromData, nodeHeightFromData, isConnectable]);

  return (
    <motion.div
      className={`sld-node sensor-node group custom-node-hover flex flex-col items-center justify-between rounded-lg border-2 transition-all duration-150 ease-out ${isNodeEditable ? 'cursor-grab' : 'cursor-default'} ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 12 }}
    >
      {!isEditMode && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full z-20 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 p-0"
          onClick={(e) => { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }}
          title="View Details"
        >
          <InfoIcon className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
        </Button>
      )}

      <Handle type="target" position={Position.Top} id="in" isConnectable={isConnectable} className="sld-handle-style !-mt-1" title="Input"/>
      <Handle type="source" position={Position.Bottom} id="out" isConnectable={isConnectable} className="sld-handle-style !-mb-1" title="Output"/>

      <div className={`node-content-wrapper flex flex-col items-center justify-between p-1.5 w-full h-full rounded-md`}>
        <p className="text-[9px] font-medium text-center truncate w-full leading-tight" title={data.label} style={{ color: appearance.textColorVar }}>
          {data.label}
        </p>
        
        <SensorIcon size={20} className="my-0.5 transition-colors" style={{ color: appearance.iconColorVar }} />
        
        <div className="flex flex-col items-center gap-0 w-full">
             <p className="text-[8px] font-semibold text-center truncate w-full leading-tight" style={{ color: appearance.statusTextColorVar }}>
                {statusText}
            </p>
            <p className="text-[9px] font-bold text-center truncate w-full leading-tight text-muted-foreground" title={displayValue}>
                {displayValue}
            </p>
        </div>
      </div>
    </motion.div>
  );
};

export default memo(SensorNode);
