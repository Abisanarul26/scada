// components/sld/nodes/PTNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, XYPosition } from 'reactflow';
import { motion } from 'framer-motion';
import { BaseNodeData, CustomNodeType, SLDElementType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon } from 'lucide-react';
import { Button } from "@/components/ui/button";

interface PTNodeData extends BaseNodeData {
    elementType: SLDElementType.PT;
    config?: BaseNodeData['config'] & {
        ratio?: string;
        accuracyClass?: string;
        burdenVA?: number;
    }
}

type ExtendedNodeProps = NodeProps<PTNodeData> & {
  width?: number;
  height?: number;
};

const PTNode: React.FC<ExtendedNodeProps> = (props) => {
  const { data, selected, isConnectable, id, type, xPos, yPos, zIndex, dragging, width, height } = props;
  const nodePosition = useMemo((): XYPosition => ({ x: xPos, y: yPos }), [xPos, yPos]);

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
    return String(data.status || 'ok').toLowerCase();
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  const standardNodeState = useMemo(() => {
    const isActive = processedStatus === 'ok' || processedStatus === 'nominal';
    return getStandardNodeState(processedStatus, isActive, null, null, null, null, null);
  }, [processedStatus]);

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.PT), [standardNodeState]);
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
          width: width ? `${width}px` : '60px',
          height: height ? `${height}px` : '70px',
          borderRadius: '0.375rem',
          ...derivedNodeStyles
      };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, standardNodeState, derivedNodeStyles, width, height]);

  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.PT, position: nodePosition,
      data: data as any,
      selected, dragging: dragging || false, zIndex: zIndex || 0, connectable: isConnectable, width, height
  }), [id, type, nodePosition, data, selected, dragging, zIndex, isConnectable, width, height]);

  const ptSymbolSVG = (
    <svg viewBox="0 0 24 24" width="28" height="28" style={{ color: appearance.iconColorVar }} className="transition-colors">
      <path d="M6 7 C 6 4, 10 4, 10 7 S 14 10, 14 7 S 18 4, 18 7" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <line x1="12" y1="8" x2="12" y2="16" stroke="currentColor" strokeWidth="1" opacity="0.5" />
      <path d="M6 17 C 6 14, 10 14, 10 17 S 14 20, 14 17 S 18 14, 18 17" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <line x1="12" y1="0" x2="12" y2="5.5" stroke="currentColor" strokeWidth="1.5"/>
      <circle cx="12" cy="2.5" r="1.5" fill="currentColor"/> 
    </svg>
  );

  return (
    <motion.div
      className={`sld-node pt-node group custom-node-hover flex flex-col items-center justify-between pt-1 pb-1.5 px-1 border-2 transition-all duration-150 ease-out ${isNodeEditable ? 'cursor-grab' : 'cursor-default'} ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 10 }}
    >
      {!isEditMode && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full z-20 bg-background/60 hover:bg-secondary/80 p-0"
          onClick={(e) => { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }}
          title="View Details"
        >
          <InfoIcon className="h-3 w-3 text-primary/80" />
        </Button>
      )}

      <Handle type="target" position={Position.Top} id="primary_tap" isConnectable={isConnectable} className="sld-handle-style !-mt-0.5" title="Primary Tap"/>
      <Handle type="source" position={Position.Bottom} id="secondary_signal_out" isConnectable={isConnectable} className="sld-handle-style !bg-purple-400 !border-purple-500" title="Secondary Signal"/>

      <p className="text-[8px] font-semibold text-center truncate w-full leading-tight" title={data.label} style={{ color: appearance.textColorVar }}>
        {data.label}
      </p>
      
      <div className="my-0.5 pointer-events-none">
        {ptSymbolSVG}
      </div>
      
      <p className="text-[7px] text-center truncate w-full leading-none text-muted-foreground" title={data.config?.ratio}>
        {data.config?.ratio || 'PT'}
      </p>
    </motion.div>
  );
};

export default memo(PTNode);
