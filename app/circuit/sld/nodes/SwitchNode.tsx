// components/sld/nodes/SwitchNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, XYPosition } from 'reactflow';
import { motion } from 'framer-motion';
import { SwitchNodeData, CustomNodeType, SLDElementType, SwitchType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon, ZapIcon as PowerCircleIcon, AlertTriangleIcon } from 'lucide-react';
import { Button } from "@/components/ui/button";
import clsx from 'clsx';

interface SwitchVisualProps {
  switchType: SwitchType;
  currentPosition: 'OFF' | 'POS1' | 'POS2' | 'UNKNOWN';
  isOn: boolean;
  appearance: {
    iconColorVar: string;
    borderColorVar: string;
    mainStatusColorVar: string;
    statusTextColorVar: string;
    textColorVar: string;
  };
  standardNodeState: string;
}

const SwitchVisual: React.FC<SwitchVisualProps> = React.memo(({
  switchType,
  currentPosition,
  isOn,
  appearance,
  standardNodeState,
}) => {
  const terminalColor = 'var(--sld-color-border-subtle, hsl(220, 15%, 65%))';
  
  let leverRotation = 0;
  let activeLeverColor = 'var(--sld-color-deenergized)';

  if (switchType === 'two-way') {
    leverRotation = isOn ? -30 : 30; 
    if (isOn) activeLeverColor = appearance.mainStatusColorVar;
  } else {
    if (currentPosition === 'POS1') {
      leverRotation = -40;
      activeLeverColor = appearance.mainStatusColorVar;
    } else if (currentPosition === 'POS2') {
      leverRotation = 40;
      activeLeverColor = appearance.mainStatusColorVar; // Or a specific Pos2 color if supported
    } else {
      leverRotation = 0; 
    }
  }

  const svgViewBox = switchType === 'three-way' ? "0 0 40 48" : "0 0 40 40";
  const commonTerminalY = switchType === 'three-way' ? 8 : 32;
  const pos1TerminalY = switchType === 'three-way' ? 32 : 8;
  const leverBaseY = switchType === 'three-way' ? 10 : 30;
  const leverTipY = switchType === 'three-way' ? 20 : 20;
  const leverPivotOrigin = `20 ${leverBaseY + 2}`;

  return (
    <svg viewBox={svgViewBox} width="100%" height="100%" className="drop-shadow-sm">
      <rect x="5" y="5" width="30" height="30" rx="3" ry="3" 
        fill="var(--sld-color-node-bg-subtle)"
        stroke={appearance.borderColorVar} strokeWidth="1.2" />

      <circle cx="20" cy={commonTerminalY} r="2.5" fill={terminalColor} />
      <circle cx={switchType === 'three-way' ? 10 : 20} cy={pos1TerminalY} r="2.5" fill={terminalColor} />
      {switchType === 'three-way' && <circle cx="30" cy={pos1TerminalY} r="2.5" fill={terminalColor} />}

      <motion.line
        x1="20" y1={leverBaseY}
        x2="20" y2={leverTipY}
        stroke={activeLeverColor}
        strokeWidth="3.5"
        strokeLinecap="round"
        style={{ transformOrigin: leverPivotOrigin }}
        initial={false}
        animate={{ rotate: leverRotation, stroke: activeLeverColor }}
        transition={{ type: "spring", stiffness: 280, damping: 20 }}
      />
      <motion.circle 
        cx="20" 
        cy={leverTipY - 2} 
        r="2.5" 
        fill={activeLeverColor}
        style={{ filter: `brightness(0.85)`, transformOrigin: leverPivotOrigin }}
        initial={false}
        animate={{ rotate: leverRotation }}
        transition={{ type: "spring", stiffness: 280, damping: 20 }}
      />
    </svg>
  );
});
SwitchVisual.displayName = "SwitchVisual";


const SwitchNode: React.FC<NodeProps<SwitchNodeData>> = (props) => {
  const { data, selected, isConnectable, id, type } = props;
  
  const nodeWidthFromData = data.width; 
  const nodeHeightFromData = data.height;
  const nodePosition = useMemo((): XYPosition => ({ x: props.xPos || 0, y: props.yPos || 0 }), [props.xPos, props.yPos]);


  const { isEditMode, currentUser, dataPoints, opcUaNodeValues, setSelectedElementForDetails } = useAppStore(state => ({
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
    dataPoints: state.dataPoints,
    opcUaNodeValues: state.opcUaNodeValues,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
  }));

  const isNodeEditable = useMemo(() => isEditMode && (currentUser?.role === 'admin'), [isEditMode, currentUser]);
  const switchType = useMemo((): SwitchType => data.config?.switchType || 'two-way', [data.config?.switchType]);

  const stateLink = useMemo(() => 
    data.dataPointLinks?.find(link => link.targetProperty === 'switch.isOn' || link.targetProperty === 'switch.position' || link.targetProperty === 'value') ||
    (data.dataPointLinks?.length === 1 ? data.dataPointLinks[0] : undefined),
    [data.dataPointLinks]
  );
  const stateDataPointConfig = useMemo(() => stateLink ? dataPoints[stateLink.dataPointId] : undefined, [stateLink, dataPoints]);
  const stateOpcUaNodeId = useMemo(() => stateDataPointConfig?.nodeId, [stateDataPointConfig]);
  const reactiveStateValue = useOpcUaNodeValue(stateOpcUaNodeId);

  const pos1StateLink = useMemo(() => data.dataPointLinks?.find(l => l.targetProperty === 'switch.isPos1Active'), [data.dataPointLinks]);
  const pos1ReactiveValue = useOpcUaNodeValue(pos1StateLink ? dataPoints[pos1StateLink.dataPointId]?.nodeId : undefined);
  
  const pos2StateLink = useMemo(() => data.dataPointLinks?.find(l => l.targetProperty === 'switch.isPos2Active'), [data.dataPointLinks]);
  const pos2ReactiveValue = useOpcUaNodeValue(pos2StateLink ? dataPoints[pos2StateLink.dataPointId]?.nodeId : undefined);


  const processedStatus = useMemo<string>(() => {
    const generalStatusLink = data.dataPointLinks?.find(link => link.targetProperty === 'status');
    if (generalStatusLink && dataPoints[generalStatusLink.dataPointId] ) {
      const statusDpValue = opcUaNodeValues?.[dataPoints[generalStatusLink.dataPointId]?.nodeId];
      if(statusDpValue !== undefined) return String(applyValueMapping(statusDpValue, generalStatusLink)).toLowerCase();
    }
    return String(data.status || 'ok').toLowerCase();
  }, [data.dataPointLinks, data.status, dataPoints, opcUaNodeValues]);

  const { currentPosition, isSwitchOn } = useMemo(() => {
    let pos: 'OFF' | 'POS1' | 'POS2' | 'UNKNOWN' = 'UNKNOWN';
    let isOn_calc = false;

    const isValueTrueLike = (val: any): boolean => {
        if (val === undefined || val === null) return false;
        const strVal = String(val).toLowerCase().trim();
        return strVal === 'true' || strVal === 'on' || strVal === '1' || strVal === 'yes' || Number(val) !== 0;
    };

    if (stateLink && stateDataPointConfig && reactiveStateValue !== undefined) {
      const mappedValue = applyValueMapping(reactiveStateValue, stateLink);
      
      if (switchType === 'two-way') {
        isOn_calc = isValueTrueLike(mappedValue);
        pos = isOn_calc ? 'POS1' : 'OFF'; 
      } else { // three-way
        const valStr = String(mappedValue);
        const SVO = data.config?.stateValueOff ?? "0";
        const SVO1 = data.config?.stateValuePos1 ?? "1";
        const SVO2 = data.config?.stateValuePos2 ?? "2";

        if (valStr === String(SVO1)) { pos = 'POS1'; isOn_calc = true; }
        else if (valStr === String(SVO2)) { pos = 'POS2'; isOn_calc = true; }
        else if (valStr === String(SVO)) { pos = 'OFF'; isOn_calc = false; }
        else {
             const pos1Active = pos1StateLink && pos1ReactiveValue !== undefined && isValueTrueLike(applyValueMapping(pos1ReactiveValue,pos1StateLink));
             const pos2Active = pos2StateLink && pos2ReactiveValue !== undefined && isValueTrueLike(applyValueMapping(pos2ReactiveValue,pos2StateLink));
             if (pos1Active) {pos = 'POS1'; isOn_calc = true;}
             else if(pos2Active) {pos = 'POS2'; isOn_calc = true;}
             else pos = 'OFF';
        }
      }
    } else if (switchType === 'two-way'){
      isOn_calc = !(data.config?.normallyOpen ?? true);
      pos = isOn_calc ? 'POS1' : 'OFF';
    } else { 
        pos = data.config?.defaultPosition || 'OFF';
        if (pos === 'POS1' || pos === 'POS2') isOn_calc = true;
    }
    return { currentPosition: pos, isSwitchOn: isOn_calc };
  }, [switchType, stateLink, stateDataPointConfig, reactiveStateValue, data.config, 
      pos1StateLink, pos1ReactiveValue, pos2StateLink, pos2ReactiveValue]);
  

  const standardNodeState = useMemo(() => {
    return getStandardNodeState(processedStatus, null, isSwitchOn, null, null, null, null);
  }, [processedStatus, isSwitchOn]);

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Switch), [standardNodeState]);
  const sldAccentVar = 'var(--sld-color-accent)';
  const displayStatusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const [isRecentStatusChange, setIsRecentStatusChange] = useState(false);
  const prevStandardStateRef = useRef(standardNodeState);
  useEffect(() => {
    if (prevStandardStateRef.current !== standardNodeState && standardNodeState !== 'UNKNOWN') {
      setIsRecentStatusChange(true);
      const timer = setTimeout(() => setIsRecentStatusChange(false), 1200);
      prevStandardStateRef.current = standardNodeState;
      return () => clearTimeout(timer);
    }
  }, [standardNodeState]);

  const calculatedMinWidth = 60; 
  const calculatedMinHeight = switchType === 'three-way' ? 80 : 75;

  const nodeMainStyle = useMemo((): React.CSSProperties => { 
    let currentBoxShadow = `0 1px 2px hsla(var(--shadow-color), 0.07), 0 0.5px 1px hsla(var(--shadow-color), 0.04)`;
    let borderColorActual = selected ? sldAccentVar : appearance.borderColorVar;

    if (isRecentStatusChange && appearance.glowColorVar && appearance.glowColorVar !== 'transparent') {
      currentBoxShadow = `0 0 0 1px ${appearance.glowColorVar.replace(')', ', 0.6)').replace('var(','rgba(')}, 0 0 8px 2px ${appearance.glowColorVar.replace(')', ', 0.3)').replace('var(','rgba(')}`;
    } else if (selected) {
      currentBoxShadow = `0 0 0 1.5px ${sldAccentVar}, 0 2px 8px 0px ${sldAccentVar.replace(')', ', 0.3)').replace('var(','rgba(')}`;
    } else if (standardNodeState.includes('FAULT') || standardNodeState.includes('WARNING')){
      const faultColor = standardNodeState.includes('FAULT') ? 'var(--sld-color-fault)' : 'var(--sld-color-warning)';
      currentBoxShadow = `0 0 0 1.5px ${faultColor}, 0 0 7px 0px ${faultColor}`;
    }

    return {
      borderColor: derivedNodeStyles.borderColor || borderColorActual,
      borderWidth: '1px', boxShadow: currentBoxShadow,
      color: appearance.textColorVar,
      backgroundColor: derivedNodeStyles.backgroundColor || 'var(--sld-color-node-bg)',
      minWidth: `${calculatedMinWidth}px`, minHeight: `${calculatedMinHeight}px`,
      width: nodeWidthFromData ? `${nodeWidthFromData}px` : `${calculatedMinWidth}px`,
      height: nodeHeightFromData ? `${nodeHeightFromData}px` : `${calculatedMinHeight}px`,
      borderRadius: '0.375rem', 
      ...derivedNodeStyles
    };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, nodeWidthFromData, nodeHeightFromData, standardNodeState, derivedNodeStyles]);
  

  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
    id, type: type || SLDElementType.Switch, position: nodePosition, data, selected: selected || false, dragging: props.dragging || false, 
    zIndex: props.zIndex || 0, width: nodeWidthFromData || calculatedMinWidth, height: nodeHeightFromData || calculatedMinHeight, 
    connectable: isConnectable !== undefined ? isConnectable : true,
  }), [id, type, nodePosition, data, selected, props.dragging, props.zIndex, nodeWidthFromData, nodeHeightFromData, isConnectable]);

  const switchPoleText = data.config?.numPoles ? `${data.config.numPoles}-POLE` : '';

  return (
    <motion.div
      className={`sld-node switch-node group custom-node-hover flex flex-col items-center justify-between border overflow-hidden p-1 relative
        transition-all duration-150 ease-out text-center ${isNodeEditable ? 'cursor-grab' : 'cursor-default'} ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
    >
      {!isEditMode && (
        <Button variant="ghost" size="icon"
          className="absolute top-0 right-0 h-5 w-5 rounded-full z-20 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 p-0 opacity-50 group-hover:opacity-100 transition-opacity"
          onClick={(e) => { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }} title="View Details"
        >
          <InfoIcon className="h-2.5 w-2.5 text-muted-foreground" />
        </Button>
      )}

      <Handle type="target" position={Position.Top} id="common_in" style={{background: appearance.mainStatusColorVar }} className="sld-handle-style"/>
      <Handle type="source" position={Position.Bottom} id="out" style={{background: appearance.mainStatusColorVar }} className="sld-handle-style"/>
      
       <p className="text-[7px] sm:text-[8px] font-medium text-center truncate w-full leading-none pt-0.5" title={data.label} style={{color: appearance.textColorVar}}>
          {data.label || 'Switch'}
        </p>
        
      <div className="flex-grow flex items-center justify-center w-full h-auto px-0.5 my-0.5">
        <div className="w-[28px] h-[28px] sm:w-[32px] sm:h-[32px] flex-shrink-0">
            <SwitchVisual 
                switchType={switchType}
                isOn={isSwitchOn}
                currentPosition={currentPosition}
                appearance={appearance}
                standardNodeState={standardNodeState}
            />
        </div>
      </div>
        
      <div className="flex flex-col items-center text-center w-full leading-tight pb-0.5">
        <div className="text-[8px] sm:text-[9px] font-semibold leading-none" style={{ color: appearance.statusTextColorVar }}>
            {displayStatusText}
        </div>
        {switchPoleText && <p className="text-[6px] sm:text-[7px] text-muted-foreground leading-none">{switchPoleText}</p>}
      </div>

    </motion.div>
  );
};

export default memo(SwitchNode);
