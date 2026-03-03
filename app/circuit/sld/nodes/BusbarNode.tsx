// components/sld/nodes/BusbarNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, XYPosition } from 'reactflow';
import { motion } from 'framer-motion';
import { BusbarNodeData, CustomNodeType, SLDElementType, DataPoint } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    formatDisplayValue,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon } from 'lucide-react';
import { Button } from "@/components/ui/button";

interface ExtendedNodeProps extends NodeProps<BusbarNodeData> {
  width?: number;
  height?: number;
}

const BusbarNode: React.FC<ExtendedNodeProps> = (props) => {
  const { data, selected, isConnectable, id, type, xPos, yPos, zIndex, dragging, width, height } = props;
  const nodePosition = useMemo((): XYPosition => ({ x: xPos || 0, y: yPos || 0 }), [xPos, yPos]);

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

  const voltageLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'voltage'), [data.dataPointLinks]);
  const voltageDataPointConfig = useMemo(() => voltageLink ? dataPoints[voltageLink.dataPointId] : undefined, [voltageLink, dataPoints]);
  const voltageOpcUaNodeId = useMemo(() => voltageDataPointConfig?.nodeId, [voltageDataPointConfig]);
  const reactiveVoltageValue = useOpcUaNodeValue(voltageOpcUaNodeId);

  const processedStatus = useMemo(() => {
    if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return String(data.status || 'de-energized').toLowerCase();
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  const isEnergized = useMemo(() => {
    return ['energized', 'nominal', 'live', 'on'].includes(processedStatus);
  }, [processedStatus]);

  const standardNodeState = useMemo(() =>
    getStandardNodeState(processedStatus, isEnergized, null, null, null, null, null),
    [processedStatus, isEnergized]
  );

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Busbar), [standardNodeState]);
  const sldAccentVar = 'var(--sld-color-accent)';
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const displayInfo = useMemo(() => {
    if (voltageLink && voltageDataPointConfig && reactiveVoltageValue !== undefined) {
      const mappedValue = applyValueMapping(reactiveVoltageValue, voltageLink);
      return formatDisplayValue(mappedValue, voltageLink.format, voltageDataPointConfig?.dataType);
    }
    return data.label;
  }, [voltageLink, voltageDataPointConfig, reactiveVoltageValue, data.label]);

  const busbarWidth = data.config?.width || 150;
  const busbarHeight = data.config?.height || 12;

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

  const nodeMainStyle = useMemo((): React.CSSProperties => {
      let currentBoxShadow = 'none';
      let borderColorActual = selected ? sldAccentVar : appearance.borderColorVar;

      const faultWarningColor = standardNodeState.includes('FAULT') ? 'var(--sld-color-fault)' : 'var(--sld-color-warning)';
      if (standardNodeState.includes('FAULT') || standardNodeState.includes('WARNING')) {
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
          width: `${busbarWidth}px`,
          height: `${busbarHeight}px`,
          borderColor: derivedNodeStyles.borderColor || borderColorActual,
          borderWidth: '1.5px',
          boxShadow: currentBoxShadow,
          ...derivedNodeStyles
      };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, standardNodeState, busbarWidth, busbarHeight, derivedNodeStyles]);

  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.Busbar,
      position: nodePosition,
      data, selected: selected || false, dragging: dragging || false, zIndex: zIndex || 0,
      width: busbarWidth, height: busbarHeight,
      connectable: isConnectable || false,
  }), [id, type, nodePosition, data, selected, dragging, zIndex, busbarWidth, busbarHeight, isConnectable]);

  return (
    <motion.div
      className={`sld-node busbar-node group custom-node-hover rounded-sm flex items-center justify-center relative border-2 ${isNodeEditable ? 'cursor-pointer' : 'cursor-default'} ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 17 }}
      whileHover={{ scale: isNodeEditable ? 1.02 : 1.01 }}
    >
      {!isEditMode && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute -top-1 -right-1 h-5 w-5 rounded-full z-20 bg-background/70 hover:bg-secondary/90 p-0.5"
          onClick={(e) => { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }}
          title="View Details"
        >
          <InfoIcon className="h-3 w-3 text-muted-foreground" />
        </Button>
      )}

      <div
        className={`node-content-wrapper w-full h-full rounded-sm transition-colors duration-300`}
        style={{ backgroundColor: appearance.mainStatusColorVar }}
      />

      {[0.25, 0.5, 0.75].map(pos => (
        <Handle
          key={`top-${pos}`} type="target" position={Position.Top} id={`top-${pos * 100}`}
          style={{ left: `${pos * 100}%`, background: appearance.mainStatusColorVar, borderColor: 'var(--sld-color-handle-border)' }}
          isConnectable={isConnectable} className="sld-handle-style"
        />
      ))}
      {[0.25, 0.5, 0.75].map(pos => (
        <Handle
          key={`bottom-${pos}`} type="source" position={Position.Bottom} id={`bottom-${pos * 100}`}
          style={{ left: `${pos * 100}%`, background: appearance.mainStatusColorVar, borderColor: 'var(--sld-color-handle-border)' }}
          isConnectable={isConnectable} className="sld-handle-style"
        />
      ))}
      <Handle
        type="target" position={Position.Left} id="left" isConnectable={isConnectable} className="sld-handle-style"
        style={{ background: appearance.mainStatusColorVar, borderColor: 'var(--sld-color-handle-border)' }}
      />
      <Handle
        type="source" position={Position.Right} id="right" isConnectable={isConnectable} className="sld-handle-style"
        style={{ background: appearance.mainStatusColorVar, borderColor: 'var(--sld-color-handle-border)' }}
      />

      {(displayInfo || data.label) && (
        <div
          className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-center pointer-events-none"
          style={{ width: `${busbarWidth * 1.5}px` }}
        >
          <p className="text-[9px] font-medium truncate" style={{ color: appearance.textColorVar }} title={displayInfo || data.label}>
            {displayInfo || data.label}
          </p>
        </div>
      )}
    </motion.div>
  );
};

export default memo(BusbarNode);
