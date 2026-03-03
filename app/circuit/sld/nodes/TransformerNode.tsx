// components/sld/nodes/TransformerNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, XYPosition } from 'reactflow';
import { motion, AnimatePresence, Variants, Transition, MotionStyle } from 'framer-motion';
import { TransformerNodeData, CustomNodeType, SLDElementType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    formatDisplayValue,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { AlertTriangle, InfoIcon, Workflow } from 'lucide-react';
import { Button } from "@/components/ui/button";

const TransformerNode: React.FC<NodeProps<TransformerNodeData>> = (props) => {
  const { 
    data, selected, isConnectable, id, type, 
    xPos, yPos, dragging, zIndex 
  } = props;

  const nodePosition = useMemo((): XYPosition => ({ x: xPos || 0, y: yPos || 0 }), [xPos, yPos]);
  const nodeWidthFromData = (data as any).width; 
  const nodeHeightFromData = (data as any).height;

  const { isEditMode, currentUser, globalOpcUaNodeValues, dataPoints, setSelectedElementForDetails } = useAppStore(state => ({
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
    globalOpcUaNodeValues: state.opcUaNodeValues,
    dataPoints: state.dataPoints,
  }));
  
  const isNodeEditable = useMemo(() => isEditMode && currentUser?.role === 'admin', [isEditMode, currentUser]);

  const statusLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'status'), [data.dataPointLinks]);
  const statusDataPointConfig = useMemo(() => statusLink ? dataPoints[statusLink.dataPointId] : undefined, [statusLink, dataPoints]);
  const statusOpcUaNodeId = useMemo(() => statusDataPointConfig?.nodeId, [statusDataPointConfig]);
  const reactiveStatusValue = useOpcUaNodeValue(statusOpcUaNodeId);

  const tempLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'temperature'), [data.dataPointLinks]);
  const tempDpConfig = useMemo(() => tempLink ? dataPoints[tempLink.dataPointId] : undefined, [tempLink, dataPoints]);
  const tempOpcUaNodeId = useMemo(() => tempDpConfig?.nodeId, [tempDpConfig]);
  const reactiveTempValue = useOpcUaNodeValue(tempOpcUaNodeId);

  const loadLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'loadPercentage'), [data.dataPointLinks]);
  const loadDpConfig = useMemo(() => loadLink ? dataPoints[loadLink.dataPointId] : undefined, [loadLink, dataPoints]);
  const loadOpcUaNodeId = useMemo(() => loadDpConfig?.nodeId, [loadDpConfig]);
  const reactiveLoadValue = useOpcUaNodeValue(loadOpcUaNodeId);
  
  const processedStatus = useMemo(() => {
    if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return String(data.status || 'offline').toLowerCase();
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  const isTransformerEnergized = useMemo(() => 
    ['nominal', 'energized', 'online'].includes(processedStatus),
  [processedStatus]);

  const standardNodeState = useMemo(() =>
    getStandardNodeState(processedStatus, isTransformerEnergized, null, null, null, null, null),
    [processedStatus, isTransformerEnergized]
  );

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Transformer), [standardNodeState]);
  const displayStatusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, {}, globalOpcUaNodeValues), [data, dataPoints, globalOpcUaNodeValues]);

  const additionalInfo = useMemo(() => {
    if (tempLink && tempDpConfig && reactiveTempValue !== undefined) {
      const mappedValue = applyValueMapping(reactiveTempValue, tempLink);
      const formatted = formatDisplayValue(mappedValue, tempLink.format, tempDpConfig.dataType);
      if(formatted) return `Temp: ${formatted}`;
    }
    if (loadLink && loadDpConfig && reactiveLoadValue !== undefined) {
      const mappedValue = applyValueMapping(reactiveLoadValue, loadLink);
      const formatted = formatDisplayValue(mappedValue, loadLink.format, loadDpConfig.dataType);
      if(formatted) return `Load: ${formatted}`;
    }
    const pV = data.config?.primaryVoltage || 'HV';
    const sV = data.config?.secondaryVoltage || 'LV';
    return `${pV} / ${sV}`;
  }, [data.config, tempLink, tempDpConfig, reactiveTempValue, loadLink, loadDpConfig, reactiveLoadValue]);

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
  const calculatedMinWidth = 80;
  const calculatedMinHeight = 90;

  const nodeMainStyle = useMemo((): MotionStyle => {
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
      borderWidth: '1.5px',
      boxShadow: currentBoxShadow,
      width: typeof nodeWidthFromData === 'number' ? `${nodeWidthFromData}px` : `${calculatedMinWidth}px`,
      height: typeof nodeHeightFromData === 'number' ? `${nodeHeightFromData}px` : `${calculatedMinHeight}px`,
      backgroundColor: derivedNodeStyles.backgroundColor || 'var(--sld-color-node-bg)',
      color: derivedNodeStyles.color || appearance.textColorVar,
      borderRadius: '0.5rem',
      ...derivedNodeStyles
    } as MotionStyle;
  }, [appearance, derivedNodeStyles, selected, isRecentStatusChange, sldAccentVar, nodeWidthFromData, nodeHeightFromData, standardNodeState]);
  
  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
    id, type: type || SLDElementType.Transformer, position: nodePosition, data,
    selected: selected || false, dragging: dragging || false, zIndex: zIndex || 0, 
    width: nodeWidthFromData || calculatedMinWidth, height: nodeHeightFromData || calculatedMinHeight,
    connectable: isConnectable || false
  }), [id, type, nodePosition, data, selected, dragging, zIndex, nodeWidthFromData, nodeHeightFromData, isConnectable, calculatedMinWidth, calculatedMinHeight]);

  const TransformerSymbolSVG = ({ className, isEnergized }: {className?: string, isEnergized?: boolean}) => {
    const coilTransition: Transition = { duration: 1.8, repeat: Infinity, ease: "easeInOut" };
    const coilVariants: Variants = {
      energized: { opacity: [0.6, 1, 0.6], transition: coilTransition },
      offline: { opacity: 1 },
    };

    return (
      <motion.svg viewBox="0 0 24 24" width="30" height="30" className={className} initial={false} style={{ color: appearance.mainStatusColorVar }}>
        <motion.circle 
          cx="7" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.8" fill="none" 
          variants={coilVariants} animate={isEnergized ? "energized" : "offline"}
        />
        <motion.circle 
          cx="17" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.8" fill="none" 
          variants={coilVariants} animate={isEnergized ? "energized" : "offline"}
          transition={{ ...coilTransition, delay: 0.4 }} 
        />
        <line x1="11.5" y1="6" x2="11.5" y2="18" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
        <line x1="12.5" y1="6" x2="12.5" y2="18" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
      </motion.svg>
    );
  };

  return (
    <motion.div
      className={`transformer-node group sld-node relative flex flex-col items-center justify-between rounded-lg border backdrop-blur-sm transition-colors duration-300 ease-in-out ${isNodeEditable ? 'cursor-grab' : 'cursor-pointer'} overflow-hidden ${appearance.animationClass || ''}`}
      style={nodeMainStyle}
      initial={{ opacity: 0, scale: 0.88, y: 15 }}
      animate={{ opacity: 1, scale: 1, y: 0, boxShadow: String(nodeMainStyle.boxShadow) }}
      exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.15, ease: "easeOut"} }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      whileHover={{ scale: isNodeEditable ? 1.035 : 1.02 }}
      onClick={(e) => { if (!isNodeEditable && !isEditMode) { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }}}
    >
      <Handle type="target" position={Position.Top} id="primary_in" isConnectable={isConnectable} className="sld-handle-style !z-20" title="Primary Input"/>
      <Handle type="source" position={Position.Bottom} id="secondary_out" isConnectable={isConnectable} className="sld-handle-style !z-20" title="Secondary Output"/>

      {!isEditMode && (<Button variant="ghost" size="icon" title="View Details" className="absolute top-1 right-1 h-6 w-6 rounded-full z-20 group/infobtn bg-transparent hover:bg-black/5 dark:hover:bg-white/5 p-0" onClick={(e) => { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }}><InfoIcon className={`h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors`} /> </Button>)}
      
      <div className="flex flex-col items-center justify-between w-full h-full px-1.5 py-1 pointer-events-none space-y-0.5">
        <p className="text-xs font-bold leading-tight text-center w-full" title={data.label} style={{ color: appearance.textColorVar }}>
          {data.label}
        </p>

        <div className="h-3.5 overflow-hidden">
            <AnimatePresence mode="wait">
                <motion.p
                    key={`status-${displayStatusText}`}
                    className={`text-[9px] font-medium tracking-tight leading-tight text-center w-full transition-colors duration-200`}
                    title={`Status: ${displayStatusText}`}
                    style={{ color: appearance.statusTextColorVar }}
                    initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}
                >
                    {displayStatusText}
                </motion.p>
            </AnimatePresence>
        </div>
        
        <div className="flex-shrink-0 my-0.5">
            <TransformerSymbolSVG isEnergized={isTransformerEnergized} />
        </div>
        
        <p className={`text-[9px] font-medium text-center truncate w-full leading-tight transition-colors duration-200`} title={additionalInfo} style={{ color: appearance.statusTextColorVar }}>
          {additionalInfo}
        </p>
      </div>
    </motion.div>
  );
};

export default memo(TransformerNode);
