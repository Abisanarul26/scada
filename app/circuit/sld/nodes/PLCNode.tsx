// components/sld/nodes/PLCNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, XYPosition } from 'reactflow';
import { motion } from 'framer-motion';
import { PLCNodeData, CustomNodeType, DataPointLink, SLDElementType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon, Cpu, Network, AlertTriangle, CheckSquare } from 'lucide-react';
import { Button } from "@/components/ui/button";

const PLCNode: React.FC<NodeProps<PLCNodeData>> = (props) => {
  const { data, selected, isConnectable, id, type, dragging, zIndex, xPos, yPos } = props;
  const nodePosition = useMemo((): XYPosition => ({ x: xPos, y: yPos }), [xPos, yPos]);
  const width = 100;
  const height = 70;

  const { isEditMode, currentUser, opcUaNodeValues, dataPoints, setSelectedElementForDetails } = useAppStore(state => ({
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

  const processedStatus = useMemo(() => {
    if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return String(data.status || 'offline').toLowerCase();
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  const standardNodeState = useMemo(() => {
    // For PLC, running/ok usually means energized
    const isActive = processedStatus === 'running' || processedStatus === 'ok' || processedStatus === 'online';
    return getStandardNodeState(processedStatus, isActive, null, null, null, null, null);
  }, [processedStatus]);

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.PLC), [standardNodeState]);
  const statusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const StatusIcon = useMemo(() => {
    if (standardNodeState.includes('FAULT') || standardNodeState.includes('WARNING')) return AlertTriangle;
    if (standardNodeState === 'NOMINAL' || standardNodeState === 'ENERGIZED') return CheckSquare;
    return Cpu;
  }, [standardNodeState]);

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
      width: `${width}px`,
      height: `${height}px`,
      borderRadius: '0.5rem',
      ...derivedNodeStyles
    };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, standardNodeState, derivedNodeStyles]);

  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.PLC, position: nodePosition, data, selected, dragging, zIndex, connectable: isConnectable, width, height
  }), [id, type, nodePosition, data, selected, dragging, zIndex, isConnectable]);

  return (
    <motion.div
      className={`sld-node plc-node group custom-node-hover flex flex-col items-center justify-between rounded-lg border-2 transition-all duration-150 ease-out ${isNodeEditable ? 'cursor-grab' : 'cursor-default'} ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 12 }}
    >
      {!isEditMode && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full z-20 bg-background/60 hover:bg-secondary/80 p-0"
          onClick={(e) => {
            e.stopPropagation();
            const fullNodeObject: CustomNodeType = {
                id, type, position: nodePosition, data, selected, dragging, zIndex, connectable: isConnectable, width, height
            };
            setSelectedElementForDetails(fullNodeObject);
          }}
          title="View Details"
        >
          <InfoIcon className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
        </Button>
      )}

      <Handle type="target" position={Position.Top} id="power_in" isConnectable={isConnectable} className="sld-handle-style !-mt-1" title="Power In"/>
      <Handle type="source" position={Position.Bottom} id="network_out" isConnectable={isConnectable} className="sld-handle-style !-mb-1" title="Network/IO"/>
      <Handle type="target" position={Position.Left} id="digital_in" isConnectable={isConnectable} className="sld-handle-style !-ml-1" title="Digital Inputs"/>
      <Handle type="source" position={Position.Right} id="digital_out" isConnectable={isConnectable} className="sld-handle-style !-mr-1" title="Digital Outputs"/>

      <div className={`node-content-wrapper flex flex-col items-center justify-between p-2 w-full h-full rounded-md`}>
        <p className="text-[10px] font-semibold text-center truncate w-full" title={data.label} style={{ color: appearance.textColorVar }}>
          {data.label}
        </p>
        
        <StatusIcon size={22} className="my-0.5 transition-colors" style={{ color: appearance.iconColorVar }} />
        
        <p className="text-[9px] font-medium text-center truncate w-full leading-tight" style={{ color: appearance.statusTextColorVar }}>
          {statusText}
        </p>
      </div>
    </motion.div>
  );
};

export default memo(PLCNode);
