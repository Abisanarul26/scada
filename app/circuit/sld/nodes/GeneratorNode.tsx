// components/sld/nodes/GeneratorNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, Node } from 'reactflow';
import { motion } from 'framer-motion';
import { GeneratorNodeData, CustomNodeType, SLDElementType } from '@/types/sld';
import { useAppStore } from '@/stores/appStore';
import { getDataPointValue, applyValueMapping, formatDisplayValue, getDerivedStyle, getStandardNodeState, getNodeAppearanceFromState, getStandardStatusText } from './nodeUtils';
import { InfoIcon, PlayCircle } from 'lucide-react';
import { Button } from "@/components/ui/button";

const GeneratorNode: React.FC<NodeProps<GeneratorNodeData> & Pick<Node<GeneratorNodeData>, 'position' | 'width' | 'height' | 'dragging' | 'zIndex'>> = (props) => {
  const { data, selected, isConnectable, id, type, position, zIndex, dragging, width, height } = props;
  const xPos = position.x;
  const yPos = position.y;
  const { isEditMode, currentUser, opcUaNodeValues, dataPoints, setSelectedElementForDetails } = useAppStore(state => ({
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
    opcUaNodeValues: state.opcUaNodeValues,
    dataPoints: state.dataPoints,
  }));

  const isNodeEditable = useMemo(() =>
    isEditMode && (currentUser?.role === 'admin'),
    [isEditMode, currentUser]
  );

  const processedStatus = useMemo(() => {
    const statusLink = data.dataPointLinks?.find(link => link.targetProperty === 'status');
    if (statusLink && dataPoints && dataPoints[statusLink.dataPointId] && opcUaNodeValues) {
      const rawValue = getDataPointValue(statusLink.dataPointId, dataPoints, opcUaNodeValues);
      return applyValueMapping(rawValue, statusLink);
    }
    return data.status || 'offline';
  }, [data.dataPointLinks, data.status, opcUaNodeValues, dataPoints]);

  const powerOutput = useMemo(() => {
    const powerLink = data.dataPointLinks?.find(
      link => link.targetProperty === 'powerOutput' || link.targetProperty === 'activePower'
    );
    if (powerLink && dataPoints && dataPoints[powerLink.dataPointId] && opcUaNodeValues) {
      const dpMeta = dataPoints[powerLink.dataPointId];
      const rawValue = getDataPointValue(powerLink.dataPointId, dataPoints, opcUaNodeValues);
      const mappedValue = applyValueMapping(rawValue, powerLink);
      return formatDisplayValue(mappedValue, powerLink.format, dpMeta?.dataType);
    }
    return data.config?.ratingKVA ? `${data.config.ratingKVA} kVA` : 'N/A';
  }, [data.dataPointLinks, data.config?.ratingKVA, opcUaNodeValues, dataPoints]);

  const standardNodeState = useMemo(() => getStandardNodeState(String(processedStatus), null, null, null, null, null, null), [processedStatus]);
  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Generator), [standardNodeState]);
  const statusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);
  
  const derivedNodeStyles = useMemo(() => 
    getDerivedStyle(data, dataPoints, opcUaNodeValues),
    [data, opcUaNodeValues, dataPoints]
  );

  // Generator Symbol SVG
  const GeneratorSymbolSVG = ({ className, isSpinning }: {className?: string, isSpinning?: boolean}) => {
    const variants = {
      spinning: { rotate: 360 },
      still: { rotate: 0 },
    };
    const transition = isSpinning ? { loop: Infinity, ease: "linear" as const, duration: 5 } : { duration: 0.5 };

    return (
      <motion.svg 
        viewBox="0 0 24 24" 
        width="32" 
        height="32" 
        className={className}
        variants={variants}
        animate={isSpinning ? "spinning" : "still"}
        transition={transition}
      >
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" fill="none"/>
          <text x="12" y="16" fontSize="12" textAnchor="middle" fontWeight="bold" fill="currentColor">G</text>
      </motion.svg>
    );
  };

  const isGeneratorRunning = useMemo(() => 
    standardNodeState === 'NOMINAL' || standardNodeState === 'STARTING' || standardNodeState === 'STOPPING',
    [standardNodeState]
  );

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

  // Combined Style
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
        sld-node generator-node group custom-node-hover w-[85px] h-[90px] rounded-lg shadow-lg
        flex flex-col items-center justify-between border-2
        ${isNodeEditable ? 'cursor-grab' : 'cursor-default'}
        ${appearance.animationClass && !isGeneratorRunning ? appearance.animationClass : ''}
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

      <Handle type="source" position={Position.Bottom} id="bottom_out" isConnectable={isConnectable} className="sld-handle-style" title="Output"/>
      <Handle type="target" position={Position.Top} id="top_control_in" isConnectable={isConnectable} className="sld-handle-style" title="Control/Fuel"/>

      <div
        className={`node-content-wrapper flex flex-col items-center justify-between p-2 w-full h-full rounded-md
                    bg-card/50 dark:bg-neutral-800/50 backdrop-blur-sm
                    ${isRecentStatusChange ? 'animate-status-highlight' : ''}`} 
      >
        <p className="text-[9px] font-semibold text-center truncate w-full" title={data.label}>
          {data.label}
        </p>
        
        <div className="my-0.5 pointer-events-none" style={{ color: appearance.mainStatusColorVar }}>
          <GeneratorSymbolSVG className="transition-colors" isSpinning={isGeneratorRunning} />
        </div>
        
        <div className="flex items-center justify-center gap-1 mt-0.5">
          <appearance.icon size={10} className={`${appearance.animationClass} text-[${appearance.iconColorVar}]`} style={{ color: appearance.iconColorVar }} />
          <p className="text-[9px] font-medium text-center truncate leading-tight" style={{ color: appearance.statusTextColorVar }}>
            {statusText}
          </p>
        </div>
        <p className="text-[9px] leading-none text-muted-foreground" title={`Power: ${powerOutput}`}>
            {powerOutput}
        </p>
      </div>
    </motion.div>
  );
};

export default memo(GeneratorNode);
