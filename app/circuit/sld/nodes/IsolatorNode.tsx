// components/sld/nodes/IsolatorNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position } from 'reactflow';
import { motion } from 'framer-motion';
import { BaseNodeData, CustomNodeType, DataPointLink, DataPoint, SLDElementType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon, AlertTriangle } from 'lucide-react';
import { Button } from "@/components/ui/button";

interface IsolatorNodeData extends BaseNodeData {
    elementType: SLDElementType.Isolator;
    config?: BaseNodeData['config'] & {
        poles?: number;
        loadBreak?: boolean;
    }
}

interface ExtendedNodeProps extends NodeProps<IsolatorNodeData> {
  width?: number;
  height?: number;
}

const IsolatorNode: React.FC<ExtendedNodeProps> = (props) => {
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

  const isOpenLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'isOpen'), [data.dataPointLinks]);
  const isOpenDataPointConfig = useMemo(() => isOpenLink ? dataPoints[isOpenLink.dataPointId] : undefined, [isOpenLink, dataPoints]);
  const isOpenOpcUaNodeId = useMemo(() => isOpenDataPointConfig?.nodeId, [isOpenDataPointConfig]);
  const reactiveIsOpenValue = useOpcUaNodeValue(isOpenOpcUaNodeId);

  const processedStatus = useMemo(() => {
    if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return data.status || 'open';
  }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

  const isOpen = useMemo(() => {
    if (isOpenLink && isOpenDataPointConfig && reactiveIsOpenValue !== undefined) {
      const mappedValue = applyValueMapping(reactiveIsOpenValue, isOpenLink);
      return mappedValue === true || String(mappedValue).toLowerCase() === 'true' || Number(mappedValue) === 1;
    }
    return processedStatus === 'open' || processedStatus === 'isolated';
  }, [isOpenLink, isOpenDataPointConfig, reactiveIsOpenValue, processedStatus]);

  const standardNodeState = useMemo(() =>
    getStandardNodeState(processedStatus, null, isOpen, null, null, null, null),
    [processedStatus, isOpen]
  );

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Isolator), [standardNodeState]);
  const displayStatusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const IsolatorArmSVG = ({ className, isOpen, color }: { className?: string, isOpen?: boolean, color: string }) => {
    const armVariants = {
      open: { rotate: -45, x: -4, y: 4 },
      closed: { rotate: 0, x: 0, y: 0 },
    };
    return (
      <motion.svg viewBox="0 0 10 24" width="12" height="28" 
        className={className} 
        initial={false} 
        animate={isOpen ? "open" : "closed"}
        transition={{ duration: 0.25, ease: "easeInOut" }}
        style={{ color }}
      >
        <motion.line 
            x1="5" y1="2" x2="5" y2="22" 
            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
            variants={armVariants}
            style={{ transformOrigin: "5px 12px" }}
        />
      </motion.svg>
    );
  };
  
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
          width: '50px',
          height: '70px',
          borderRadius: '0.375rem',
          ...derivedNodeStyles
      };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, standardNodeState, derivedNodeStyles]);

  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.Isolator,
      position: { x: xPos, y: yPos },
      data: { ...data, elementType: SLDElementType.Isolator } as any,
      selected: selected || false, dragging: dragging || false, zIndex: zIndex || 0,
      width: 50, height: 70,
      connectable: isConnectable || false,
  }), [id, type, xPos, yPos, data, selected, dragging, zIndex, isConnectable]);

  return (
    <motion.div
      className={`sld-node isolator-node group custom-node-hover flex flex-col items-center justify-between border-2 transition-all duration-150 ease-out ${isNodeEditable ? 'cursor-grab' : 'cursor-default'} ${appearance.animationClass || ''}`}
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
          <InfoIcon className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
        </Button>
      )}
      
      <div className={`node-content-wrapper flex flex-col items-center justify-between pt-1 pb-1.5 px-0.5 w-full h-full rounded-sm`}
        style={{ color: appearance.textColorVar }}
      >
        <p className="text-[9px] font-medium text-center truncate w-full leading-none" title={data.label}>
          {data.label}
        </p>
        
        <div className="flex flex-col items-center my-0.5 pointer-events-none h-[32px] justify-center relative">
           <div className="w-1.5 h-1.5 rounded-full absolute top-0" style={{backgroundColor: appearance.mainStatusColorVar}}></div>
           <IsolatorArmSVG className="transition-colors" isOpen={isOpen} color={appearance.mainStatusColorVar} />
           <div className="w-1.5 h-1.5 rounded-full absolute bottom-0" style={{backgroundColor: appearance.mainStatusColorVar}}></div>
           {(standardNodeState === 'FAULT' || standardNodeState === 'WARNING') && (
              <motion.div initial={{opacity:0}} animate={{opacity:1}} className="absolute">
                   <AlertTriangle size={14} style={{ color: appearance.iconColorVar }} />
              </motion.div>
           )}
        </div>
        
        <p className="text-[9px] font-bold leading-tight" style={{ color: appearance.statusTextColorVar }}>
          {displayStatusText}
        </p>
      </div>
    </motion.div>
  );
};

export default memo(IsolatorNode);
