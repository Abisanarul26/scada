// components/sld/nodes/RelayNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, XYPosition } from 'reactflow';
import { motion, AnimatePresence } from 'framer-motion';
import { BaseNodeData, CustomNodeType, SLDElementType, DataPointLink } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon, ShieldCheck, ShieldAlert, Zap } from 'lucide-react';
import { Button } from "@/components/ui/button";

interface RelayNodeData extends BaseNodeData {
  elementType: SLDElementType.Relay;
  width?: number;
  height?: number;
  config?: BaseNodeData['config'] & {
    relayType?: string;
    ansiCode?: string;
  };
  dataPointLinks?: DataPointLink[];
}

const RelayNode: React.FC<NodeProps<RelayNodeData>> = (props) => {
  const { 
    data, selected, isConnectable, id, type, 
    xPos, yPos, dragging, zIndex 
  } = props;

  const nodePosition = useMemo((): XYPosition => ({ x: xPos || 0, y: yPos || 0 }), [xPos, yPos]);
  const nodeWidthFromData = data.config?.width || data.width;
  const nodeHeightFromData = data.config?.height || data.height;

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

  const processedStatus = useMemo(() => {
    if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return String(data.status || 'unknown').toLowerCase();
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  const standardNodeState = useMemo(() =>
    getStandardNodeState(processedStatus, null, null, null, null, null, null),
    [processedStatus]
  );

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Relay), [standardNodeState]);
  const displayStatusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const [isRecentStatusChange, setIsRecentStatusChange] = useState(false);
  const prevDisplayStatusRef = useRef(displayStatusText);
  useEffect(() => {
    if (prevDisplayStatusRef.current !== displayStatusText) {
      setIsRecentStatusChange(true);
      const timer = setTimeout(() => setIsRecentStatusChange(false), 1200);
      prevDisplayStatusRef.current = displayStatusText;
      return () => clearTimeout(timer);
    }
  }, [displayStatusText]);
  
  const sldAccentVar = 'var(--sld-color-accent)';
  const calculatedMinWidth = 85;
  const calculatedMinHeight = 75;

  const nodeMainStyle = useMemo((): React.CSSProperties => {
    let currentBoxShadow = `0 0 7px 1.5px ${appearance.glowColorVar || 'rgba(0,0,0,0.1)'}`;
    let borderColorActual = selected ? sldAccentVar : appearance.borderColorVar;

    const faultWarningColor = standardNodeState.includes('FAULT') ? 'var(--sld-color-fault)' : 'var(--sld-color-warning)';
    if (standardNodeState.includes('FAULT') || standardNodeState.includes('WARNING')) {
        currentBoxShadow = `0 0 8px 1px ${faultWarningColor}`;
    }

    if (isRecentStatusChange) {
        currentBoxShadow = `0 0 13px 3px ${appearance.glowColorVar?.replace(/[\d\.]+\)$/, '0.65)')}`;
    }
    if (selected) {
        borderColorActual = sldAccentVar;
        currentBoxShadow = `0 0 14px 2.5px ${sldAccentVar}, 0 0 4px 1px ${sldAccentVar} inset`;
    }
    
    return {
      borderColor: derivedNodeStyles.borderColor || borderColorActual,
      borderWidth: '2px',
      boxShadow: currentBoxShadow,
      width: nodeWidthFromData ? `${nodeWidthFromData}px` : `${calculatedMinWidth}px`,
      height: nodeHeightFromData ? `${nodeHeightFromData}px` : `${calculatedMinHeight}px`,
      backgroundColor: derivedNodeStyles.backgroundColor || 'var(--sld-color-node-bg)',
      color: derivedNodeStyles.color || appearance.textColorVar,
      borderRadius: '0.5rem',
      ...derivedNodeStyles
    };
  }, [appearance, derivedNodeStyles, selected, isRecentStatusChange, sldAccentVar, nodeWidthFromData, nodeHeightFromData, standardNodeState]);
  
  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.Relay, position: nodePosition,
      data: data as any,
      selected, dragging, zIndex,
      width: nodeWidthFromData || calculatedMinWidth,
      height: nodeHeightFromData || calculatedMinHeight,
      connectable: isConnectable || false,
  }), [id, type, nodePosition, data, selected, dragging, zIndex, nodeWidthFromData, nodeHeightFromData, isConnectable, calculatedMinWidth, calculatedMinHeight]);

  const relayDisplayType = data.config?.ansiCode || data.config?.relayType || 'Relay';

  return (
    <motion.div
      className={`
        relay-node group sld-node relative flex flex-col items-center justify-between 
        rounded-lg border-2 backdrop-blur-sm 
        transition-colors duration-300 ease-in-out
        ${isNodeEditable ? 'cursor-grab' : 'cursor-pointer'}
        overflow-hidden p-1.5 ${appearance.animationClass || ''}
      `}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.9, y: 15 }}
      animate={{ 
        opacity: 1, scale: 1, y: 0,
        boxShadow: nodeMainStyle.boxShadow
      }} 
      exit={{ opacity: 0, scale: 0.88, transition: { duration: 0.15, ease: "easeOut"} }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      whileHover={{ 
        scale: isNodeEditable ? 1.035 : 1.02,
        borderColor: selected ? sldAccentVar : appearance.borderColorVar,
        boxShadow: selected 
            ? `0 0 18px 3.5px ${sldAccentVar}, 0 0 6px 1.5px ${sldAccentVar} inset`
            : `0 0 15px 3.5px ${appearance.glowColorVar?.replace(/[\d\.]+\)$/, '0.5)')}`
      }}
      onClick={(e) => { 
         if (!isNodeEditable && !isEditMode) {
            e.stopPropagation();
            setSelectedElementForDetails(fullNodeObjectForDetails);
        }
      }}
    >
      <Handle type="target" position={Position.Top} id="power_in" isConnectable={isConnectable} className="!w-2.5 !h-2.5 sld-handle-style !bg-red-500/90 dark:!bg-red-600/90 !border-red-600 dark:!border-red-500" title="Power Input / Monitored Circuit"/>
      <Handle type="target" position={Position.Left} id="ct_pt_in" isConnectable={isConnectable} className="!w-2.5 !h-2.5 sld-handle-style !bg-yellow-500/90 dark:!bg-yellow-600/90 !border-yellow-600 dark:!border-yellow-500" title="Measurement/Sensing Inputs (CT/PT)"/>
      <Handle type="source" position={Position.Right} id="trip_out" isConnectable={isConnectable} className="!w-2.5 !h-2.5 sld-handle-style !bg-orange-500/90 dark:!bg-orange-600/90 !border-orange-600 dark:!border-orange-500" title="Trip/Control Output"/>
      <Handle type="source" position={Position.Bottom} id="comms_out" isConnectable={isConnectable} className="!w-2.5 !h-2.5 sld-handle-style !bg-blue-500/90 dark:!bg-blue-600/90 !border-blue-600 dark:!border-blue-500" title="Communication/Status Output"/>

      {!isEditMode && (
        <Button variant="ghost" size="icon" title="View Details"
          className="absolute top-1 right-1 h-6 w-6 rounded-full z-20 group/infobtn
                     bg-transparent hover:bg-black/5 dark:hover:bg-white/5
                     p-0 backdrop-blur-sm transition-all duration-200" 
          onClick={(e) => { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }}
        >
          <InfoIcon className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
        </Button>
      )}
      
      <div className="flex flex-col items-center justify-between w-full h-full pointer-events-none">
        <p className="text-[10px] font-semibold text-center truncate w-full leading-tight -mb-0.5" title={data.label} style={{color: appearance.textColorVar}}>
          {data.label}
        </p>

        <div className="relative h-7 w-7 flex items-center justify-center my-0.5">
            <AnimatePresence mode="wait">
                <motion.div
                    key={`${appearance.icon.displayName || appearance.icon.name}-${processedStatus}`}
                    initial={{ opacity: 0, y: 8, scale: 0.75 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.75, transition: {duration: 0.15, ease: "easeIn"} }}
                    transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                    className="absolute"
                >
                    <appearance.icon
                        size={28}
                        style={{ color: appearance.iconColorVar }}
                        className={`transition-colors duration-300`}
                        strokeWidth={ (standardNodeState.includes('FAULT') || standardNodeState.includes('WARNING')) ? 2 : 1.75 }
                    />
                </motion.div>
            </AnimatePresence>
        </div>
        
        <div className="h-3.5 overflow-hidden mt-0.5"> 
            <AnimatePresence mode="wait">
                <motion.p
                    key={`status-${displayStatusText}`}
                    className={`text-[9px] font-semibold tracking-tighter leading-tight text-center w-full transition-colors duration-200`}
                    style={{ color: appearance.statusTextColorVar }}
                    title={`Status: ${displayStatusText}`}
                    initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.2, ease: "easeInOut" }}
                >
                    {displayStatusText}
                </motion.p>
            </AnimatePresence>
        </div>
        
        <p className="text-[8px] font-medium text-center truncate w-full leading-tight text-muted-foreground mt-auto" title={relayDisplayType}>
            {relayDisplayType}
        </p>
      </div>
    </motion.div>
  );
};

export default memo(RelayNode);
