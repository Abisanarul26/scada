// components/sld/nodes/GridNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, Node } from 'reactflow';
import { motion } from 'framer-motion';
import { GridNodeData, CustomNodeType, SLDElementType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
  getDataPointValue,
  applyValueMapping,
  formatDisplayValue,
  getDerivedStyle,
  getStandardNodeState,
  getNodeAppearanceFromState,
  getStandardStatusText
} from './nodeUtils';
import { InfoIcon, Cable, Unplug } from 'lucide-react';
import { Button } from "@/components/ui/button";

const GridNode: React.FC<NodeProps<GridNodeData> & Pick<Node<GridNodeData>, 'position' | 'width' | 'height' | 'dragging' | 'zIndex'>> = (props) => {
  const { data, selected, isConnectable, id, type, position, zIndex, dragging, width, height, xPos: propX, yPos: propY } = props;
  const xPos = position?.x ?? propX ?? 0;
  const yPos = position?.y ?? propY ?? 0;

  const { isEditMode, currentUser, opcUaNodeValues, dataPoints, setSelectedElementForDetails } = useAppStore(state => ({
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
    opcUaNodeValues: state.opcUaNodeValues,
    dataPoints: state.dataPoints,
  }));

  const isNodeEditable = useMemo(() => isEditMode && (currentUser?.role === 'admin'), [isEditMode, currentUser]);

  // --- Reactive Status ---
  const statusLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'status'), [data.dataPointLinks]);
  const statusDataPointConfig = useMemo(() => statusLink ? dataPoints[statusLink.dataPointId] : undefined, [statusLink, dataPoints]);
  const statusOpcUaNodeId = useMemo(() => statusDataPointConfig?.nodeId, [statusDataPointConfig]);
  const reactiveStatusValue = useOpcUaNodeValue(statusOpcUaNodeId);

  const processedStatus = useMemo(() => {
    if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return String(data.status || 'connected').toLowerCase();
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  // Use standardized logic
  const standardNodeState = useMemo(() => getStandardNodeState(processedStatus, null, null, null, null, null, null), [processedStatus]);
  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Grid), [standardNodeState]);
  const statusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);

  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, opcUaNodeValues, dataPoints]);

  const voltageLevel = data.config?.voltageLevel || '11kV';
  
  const [isRecentStatusChange, setIsRecentStatusChange] = useState(false);
  const prevStatusRef = useRef(processedStatus);

  useEffect(() => {
    if (prevStatusRef.current !== processedStatus) {
      setIsRecentStatusChange(true);
      const timer = setTimeout(() => setIsRecentStatusChange(false), 700);
      prevStatusRef.current = processedStatus;
      return () => clearTimeout(timer);
    }
  }, [processedStatus]);

  const nodeMainStyle = {
      borderColor: derivedNodeStyles.borderColor || appearance.borderColorVar,
      boxShadow: selected
          ? `0 0 0 2px var(--sld-color-accent), 0 0 10px 2px var(--sld-color-accent)`
          : (derivedNodeStyles.boxShadow || (appearance.glowColorVar ? `0 0 10px ${appearance.glowColorVar}` : 'none')),
      backgroundColor: derivedNodeStyles.backgroundColor || 'var(--sld-color-node-bg)',
      color: derivedNodeStyles.color || appearance.textColorVar,
      ...derivedNodeStyles
  } as React.CSSProperties;

  return (
    <motion.div
      className={`
        sld-node grid-node group custom-node-hover w-[85px] h-[90px] rounded-lg shadow-lg
        flex flex-col items-center justify-between border-2
        ${isNodeEditable ? 'cursor-grab' : 'cursor-default'}
        ${appearance.animationClass || ''}
        transition-colors duration-200
      `}
      style={nodeMainStyle as any}
      initial="initial"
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
                id, type,
                position: { x: xPos, y: yPos },
                data, selected, dragging, zIndex,
                width: width === null ? undefined : width,
                height: height === null ? undefined : height,
                connectable: isConnectable,
            };
            setSelectedElementForDetails(fullNodeObject);
          }}
          title="View Details"
        >
          <InfoIcon className="h-3 w-3 text-primary/80" />
        </Button>
      )}

      <Handle type="source" position={Position.Bottom} id="bottom_out" isConnectable={isConnectable} className="sld-handle-style" title="Grid Connection"/>
      
      <div
        className={`node-content-wrapper flex flex-col items-center justify-between p-2 w-full h-full rounded-md
                    bg-card/50 dark:bg-neutral-800/50 backdrop-blur-sm
                    ${isRecentStatusChange ? 'animate-status-highlight' : ''}`}
      >
        <p className="text-[9px] font-semibold text-center truncate w-full" title={data.label}>
          {data.label}
        </p>
        
        <div className="my-1 pointer-events-none" style={{ color: appearance.mainStatusColorVar }}>
          <appearance.icon size={32} strokeWidth={1.5} />
        </div>
        
        <div className="flex items-center justify-center gap-1 mt-0.5">
          <div className={`w-2 h-2 rounded-full`} style={{ backgroundColor: appearance.iconColorVar }} />
          <p className="text-[9px] font-medium text-center truncate leading-tight" style={{ color: appearance.statusTextColorVar }}>
            {statusText}
          </p>
        </div>
        <p className="text-[9px] leading-none text-muted-foreground" title={`Voltage: ${voltageLevel}`}>
            {voltageLevel}
        </p>
      </div>
    </motion.div>
  );
};

export default memo(GridNode);
