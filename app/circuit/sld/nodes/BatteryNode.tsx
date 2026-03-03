// components/sld/nodes/BatteryNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, XYPosition } from 'reactflow';
import { motion, AnimatePresence } from 'framer-motion';
import { BatteryNodeData, CustomNodeType, SLDElementType, DataPoint } from '@/types/sld';

interface ExtendedNodeProps extends NodeProps<BatteryNodeData> {
  width?: number;
  height?: number;
}

import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    applyValueMapping,
    formatDisplayValue,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';
import { InfoIcon, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Button } from "@/components/ui/button";


interface DynamicBatteryVisualProps {
  socPercent: number | null;
  batteryAction: 'CHARGING' | 'DISCHARGING' | 'IDLE';
  absolutePowerWatts: number | null;
  powerFlowRatio: number;
  standardNodeState: string;
  appearance: {
    iconColorVar: string; 
    mainStatusColorVar: string; 
    glowColorVar?: string;
  };
  numBatteryModules?: number;
  maxOperationalPowerWatts?: number; 
}

const DynamicBatteryVisual: React.FC<DynamicBatteryVisualProps> = React.memo(({
  socPercent,
  batteryAction,
  absolutePowerWatts,
  powerFlowRatio, 
  standardNodeState,
  appearance,
  numBatteryModules = 3,
  maxOperationalPowerWatts,
}) => {
  const soc = socPercent === null ? 0 : Math.max(0, Math.min(100, socPercent));
  
  const absPowerForCount = absolutePowerWatts === null ? 0 : Math.abs(absolutePowerWatts);
  const maxPowerForFullParticleEffect = maxOperationalPowerWatts || 10000;
  const countScalingRatio = Math.min(10, absPowerForCount / maxPowerForFullParticleEffect);
  const maxConfiguredParticles = 50;
  const particleCount = (batteryAction !== 'IDLE' && absPowerForCount > 0.1)
    ? Math.max(1, Math.floor(countScalingRatio * maxConfiguredParticles)) 
    : 0;

  const normalizedAnimationIntensity = Math.min(1, Math.max(0.02, powerFlowRatio)); 
  const particleSizeActive = 2 + normalizedAnimationIntensity * 5;


  let fillBackgroundColor = appearance.iconColorVar;
  if (standardNodeState.includes('WARNING_LOW_SOC')) fillBackgroundColor = 'var(--sld-color-warning-dim, #f59e0b)';
  if (standardNodeState.includes('FAULT_LOW_SOC')) fillBackgroundColor = 'var(--sld-color-fault-dim, #ef4444)';
  if (standardNodeState === 'OFFLINE' || (standardNodeState === 'FAULT' && !standardNodeState.includes('LOW_SOC'))) fillBackgroundColor = 'var(--sld-color-offline-fill, #71717a)';


  const fillBreathingVariants = {
    idle: { opacity: 1 },
    charging: { 
        opacity: [1, 0.85, 1], 
        transition: { duration: 1.2 + (1 - normalizedAnimationIntensity) * 1.3, repeat: Infinity, ease: "easeInOut" as const } 
    },
    discharging: { 
        opacity: [1, 0.85, 1], 
        transition: { duration: 1.2 + (1 - normalizedAnimationIntensity) * 1.3, repeat: Infinity, ease: "easeInOut" as const }
    }
  };

  const BATTERY_VISUAL_TOTAL_HEIGHT = 52;
  const TERMINAL_HEIGHT = 4; 
  const FILLABLE_AREA_HEIGHT = BATTERY_VISUAL_TOTAL_HEIGHT - TERMINAL_HEIGHT; 
  const currentActualFillHeight = FILLABLE_AREA_HEIGHT * (soc / 100);

  return (
    <div className="relative w-[36px] h-[52px]">
      <div className="absolute inset-0 border-2 rounded-sm bg-background/5 dark:bg-neutral-800/5 shadow-inner"
           style={{ borderColor: 'var(--sld-color-border-subtle, #a1a1aa)' }}
      >
        <div className="absolute inset-0 flex flex-col justify-around items-stretch gap-px p-[3px] pointer-events-none">
            {[...Array(Math.max(1, numBatteryModules -1 ))].map((_, i) => (
            <div key={i} className="w-full h-px bg-current opacity-5" />
            ))}
        </div>
      </div>
      
      <div className="absolute bottom-0 left-0 w-full h-[calc(100%-4px)] overflow-hidden rounded-b-sm">
          <motion.div 
            className="absolute bottom-0 left-0 w-full"
            style={{ backgroundColor: fillBackgroundColor }}
            initial={{ height: '0%' }}
            animate={{ height: `${soc}%` }}
            transition={{ duration: 0.5, type: 'spring', stiffness: 110, damping: 19 }}
          >
            <motion.div 
              className="w-full h-full"
              variants={fillBreathingVariants}
              animate={batteryAction.toLowerCase()}
            />
          </motion.div>
      </div>

      <div 
        className="absolute -top-[3px] left-1/2 -translate-x-1/2 w-[calc(100%-12px)] h-[5px] rounded-t-sm"
        style={{ backgroundColor: 'var(--sld-color-border-subtle, #a1a1aa)' }}
      />

      <div className="absolute inset-0 overflow-visible pointer-events-none"> 
        <AnimatePresence>
          {batteryAction !== 'IDLE' && particleCount > 0 && Array.from({ length: particleCount }).map((_, i) => {
            const isCharging = batteryAction === 'CHARGING';
            const particleTravelDistanceBase = FILLABLE_AREA_HEIGHT * 0.8 * (soc / 100) + (FILLABLE_AREA_HEIGHT * 0.1);

            let yInitial: number;
            let yTarget: number;
            const halfParticleSize = particleSizeActive / 2;

            if (isCharging) {
                yInitial = -6; 
                yTarget = yInitial + particleTravelDistanceBase;
            } else {
                const topOfFillYRelToContainer = TERMINAL_HEIGHT + (FILLABLE_AREA_HEIGHT - currentActualFillHeight);
                let startDepthInFill = currentActualFillHeight * (0.15 + Math.random() * 0.7);

                if (soc < 3) { 
                    yInitial = TERMINAL_HEIGHT + FILLABLE_AREA_HEIGHT - (halfParticleSize + Math.random() * halfParticleSize);
                } else {
                    yInitial = topOfFillYRelToContainer + startDepthInFill;
                }
                
                yInitial = Math.max(TERMINAL_HEIGHT + halfParticleSize, yInitial);
                yInitial = Math.min(TERMINAL_HEIGHT + FILLABLE_AREA_HEIGHT - halfParticleSize, yInitial);

                yTarget = -6;
            }

            return (
            <motion.div
                key={`batt-particle-${i}-${batteryAction}`}
                className="absolute rounded-full"
                style={{
                    backgroundColor: isCharging ? 'var(--sld-color-charging, #60a5fa)' : appearance.iconColorVar,
                    width: particleSizeActive,
                    height: particleSizeActive,
                    left: `${Math.random() * 50 + 25}%`,
                    transform: 'translateX(-50%)',
                }}
                initial={{ 
                    y: yInitial, 
                    opacity: 0, 
                    scale: 0.4 + Math.random() * 0.2 
                }}
                animate={{
                    y: yTarget,
                    opacity: [0, 0.75 + normalizedAnimationIntensity * 0.2, 0],
                    scale: [0.4, 1 + normalizedAnimationIntensity * 0.15, 0.4]
                }}
                exit={{ opacity: 0, scale: 0 }}
                transition={{
                    duration: 1.1 + (1 - normalizedAnimationIntensity) * 0.9 + Math.random() * 0.3,
                    repeat: Infinity,
                    delay: i * ((1.1 + (1 - normalizedAnimationIntensity) * 0.9) / particleCount),
                    ease: "linear",
                }}
            />
            );
        })}
        </AnimatePresence>
      </div>
    </div>
  );
});
DynamicBatteryVisual.displayName = "DynamicBatteryVisual";


const BatteryNode: React.FC<ExtendedNodeProps> = (props) => {
  const { data, selected, isConnectable, id, type, xPos, yPos, zIndex, dragging, width, height } = props;
  const { isEditMode, currentUser, dataPoints, setSelectedElementForDetails, opcUaNodeValues } = useAppStore(state => ({
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
    dataPoints: state.dataPoints,
    opcUaNodeValues: state.opcUaNodeValues,
  }));

  const isNodeEditable = useMemo(() => isEditMode && currentUser?.role === 'admin', [isEditMode, currentUser]);

    // --- Data Hooks and Processed Values ---
    const statusLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'status'), [data.dataPointLinks]);
    const statusDataPointConfig = useMemo(() => statusLink ? dataPoints[statusLink.dataPointId] : undefined, [statusLink, dataPoints]);
    const statusOpcUaNodeId = useMemo(() => statusDataPointConfig?.nodeId, [statusDataPointConfig]);
    const reactiveStatusValue = useOpcUaNodeValue(statusOpcUaNodeId);

    const socLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'soc'), [data.dataPointLinks]);
    const socDataPointConfig = useMemo<DataPoint | undefined>(() => socLink ? dataPoints[socLink.dataPointId] : undefined, [socLink, dataPoints]);
    const socOpcUaNodeId = useMemo(() => socDataPointConfig?.nodeId, [socDataPointConfig]);
    const reactiveSocValue = useOpcUaNodeValue(socOpcUaNodeId);

    const powerFlowLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'powerFlow'), [data.dataPointLinks]);
    const powerFlowDataPointConfig = useMemo<DataPoint | undefined>(() => powerFlowLink ? dataPoints[powerFlowLink.dataPointId] : undefined, [powerFlowLink, dataPoints]);
    const powerFlowOpcUaNodeId = useMemo(() => powerFlowDataPointConfig?.nodeId, [powerFlowDataPointConfig]);
    const reactivePowerFlowValue = useOpcUaNodeValue(powerFlowOpcUaNodeId);

    const processedStatus = useMemo<string>(() => {
        if (statusLink && statusDataPointConfig && reactiveStatusValue !== undefined) {
        const mapped = applyValueMapping(reactiveStatusValue, statusLink);
        return String(mapped).toLowerCase();
        }
        return String(data.status || 'idle').toLowerCase();
    }, [statusLink, statusDataPointConfig, reactiveStatusValue, data.status]);

    const socPercent = useMemo<number | null>(() => {
        let rawSoc: string | number | boolean | undefined | null = data.config?.soc; 
        if (socLink && socDataPointConfig && reactiveSocValue !== undefined) {
            let valueToProcess: any = reactiveSocValue;
            if(typeof valueToProcess === 'number' && typeof socDataPointConfig.factor === 'number'){
                valueToProcess *= socDataPointConfig.factor;
            }
            rawSoc = applyValueMapping(valueToProcess, socLink);
        }
        if (rawSoc === null || rawSoc === undefined) return null;
        let numericVal = parseFloat(String(rawSoc));
        return isNaN(numericVal) ? null : Math.max(0, Math.min(100, numericVal)); 
    }, [socLink, socDataPointConfig, reactiveSocValue, data.config?.soc]);

    const processedPowerFlow = useMemo((): number | null => {
        if (powerFlowLink && powerFlowDataPointConfig && reactivePowerFlowValue !== undefined) {
            let valueToProcess: any = reactivePowerFlowValue;
            if(typeof valueToProcess === 'number' && typeof powerFlowDataPointConfig.factor === 'number'){
                 valueToProcess = valueToProcess * powerFlowDataPointConfig.factor;
            }
            const mappedValue = applyValueMapping(valueToProcess, powerFlowLink);
            if (typeof mappedValue === 'number') return mappedValue;
            if (typeof mappedValue === 'string') {
                const numericVal = parseFloat(mappedValue.replace(/[^\d.-]/g, ''));
                return isNaN(numericVal) ? null : numericVal;
            }
        }
        return null;
    }, [powerFlowLink, powerFlowDataPointConfig, reactivePowerFlowValue]);

    const batteryAction = useMemo((): 'CHARGING' | 'DISCHARGING' | 'IDLE' => {
        const statusLower = String(processedStatus).toLowerCase();
        const pwrFlow = processedPowerFlow; 
        const chargeKeywords = ['charging', 'charge'];
        const dischargeKeywords = ['discharging', 'discharge', 'supplying'];
    
        if (chargeKeywords.some(kw => statusLower.includes(kw))) return 'CHARGING';
        if (dischargeKeywords.some(kw => statusLower.includes(kw))) return 'DISCHARGING';
    
        if (pwrFlow !== null) {
            if (pwrFlow < -1.5) return 'CHARGING'; 
            if (pwrFlow > 1.5) return 'DISCHARGING';
        }
        return 'IDLE';
      }, [processedStatus, processedPowerFlow]);

  // Intelligent state derivation using nodeUtils
  const standardNodeState = useMemo(() =>
      getStandardNodeState(processedStatus, null, null, null, null, batteryAction, socPercent),
      [processedStatus, batteryAction, socPercent]
  );

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.Battery), [standardNodeState]);
  const displaySocText = socPercent !== null ? `${Math.round(socPercent)}%` : '--';
  const displayStatusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);

  const formattedPowerFlow = useMemo<string | null>(() => { 
    if (processedPowerFlow === null || (batteryAction === "IDLE" && Math.abs(processedPowerFlow) < 10) ) return null;
    
    const pwrDataPoint = powerFlowDataPointConfig;
    const linkFormat = powerFlowLink?.format;
    
    let precision: number = 0; 
    if(typeof linkFormat?.precision === 'number') {
        precision = linkFormat.precision;
    } else if (typeof pwrDataPoint?.decimalPlaces === 'number') {
        precision = pwrDataPoint.decimalPlaces;
    }

    const absPowerForDisplay = Math.abs(processedPowerFlow); 
    
    const suffix = linkFormat?.suffix || 'W'; 
    
    return formatDisplayValue(absPowerForDisplay, {type: 'number', precision, suffix}, pwrDataPoint?.dataType || 'Float');
}, [processedPowerFlow, batteryAction, powerFlowLink, powerFlowDataPointConfig]);

  const powerFlowRatio = useMemo(() => { 
    if (processedPowerFlow === null) return 0;
    const capacityAh = data.config?.capacityAh;
    const voltageNomV = data.config?.voltageNominalV;
    const ratedCapacityWh = (capacityAh && voltageNomV) ? (capacityAh * voltageNomV) : 5000;
    return Math.min(1, Math.max(0, Math.abs(processedPowerFlow) / ratedCapacityWh));
}, [processedPowerFlow, data.config]);

  const [isRecentStatusChange, setIsRecentStatusChange] = useState(false);
  const prevStatusRef = useRef(standardNodeState);
  useEffect(() => { 
    if (prevStatusRef.current !== standardNodeState) {
      setIsRecentStatusChange(true);
      const timer = setTimeout(() => setIsRecentStatusChange(false), 1000);
      prevStatusRef.current = standardNodeState;
      return () => clearTimeout(timer);
    }
}, [standardNodeState]);

  const baseNodeWidth = 70; 
  const baseNodeHeight = 100; 
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const nodeMainStyle = useMemo((): React.CSSProperties => {
    let currentBoxShadow = `0 0.5px 1px rgba(0,0,0,0.03), 0 0.25px 0.5px rgba(0,0,0,0.02)`; 
    const determinedBorderColor = standardNodeState.includes('FAULT') ? 'var(--sld-color-fault)' : 
                       standardNodeState.includes('WARNING') || standardNodeState.includes('LOW_SOC') ? 'var(--sld-color-warning)' : 
                       appearance.borderColorVar; 

    if (standardNodeState.includes('FAULT') || standardNodeState.includes('WARNING') || standardNodeState.includes('LOW_SOC')) {
        currentBoxShadow = `0 0 0 1.5px ${determinedBorderColor}, 0 0 6px 0.5px ${determinedBorderColor.replace(')', ', 0.5)').replace('var(','rgba(')}`;
    }
    const glowColorToUse = appearance.glowColorVar || appearance.mainStatusColorVar;
    if (isRecentStatusChange && glowColorToUse && glowColorToUse !== 'transparent' && (batteryAction === 'CHARGING' || batteryAction === 'DISCHARGING')) {
        currentBoxShadow = `0 0 9px 2px ${glowColorToUse.replace(')', ', 0.45)').replace('var(','rgba(')}`;
    }
    if (selected) {
        currentBoxShadow = `0 0 0 1.5px var(--sld-color-accent), 0 0 8px 1px ${'var(--sld-color-accent)'.replace(')', ', 0.35)').replace('var(','rgba(')}`;
    }
    return {
      borderColor: derivedNodeStyles.borderColor || (selected ? 'var(--sld-color-accent)' : determinedBorderColor),
      borderWidth: '1px', 
      boxShadow: currentBoxShadow, 
      color: derivedNodeStyles.color || appearance.textColorVar,
      backgroundColor: derivedNodeStyles.backgroundColor || 'var(--sld-color-node-bg)',
      width: width || `${baseNodeWidth}px`,
      height: height || `${baseNodeHeight}px`,
      borderRadius: '0.25rem',
      ...derivedNodeStyles
    };
}, [appearance, selected, isRecentStatusChange, standardNodeState, batteryAction, width, height, baseNodeWidth, baseNodeHeight, derivedNodeStyles]);

  const combinedHandleStyle = useMemo(() => {
    const baseBg = standardNodeState === 'OFFLINE' || standardNodeState.includes('FAULT') ? 'var(--sld-color-deenergized)' :
                  batteryAction === 'CHARGING' ? 'var(--sld-color-charging, #3b82f6)' : 
                  batteryAction === 'DISCHARGING' ? 'var(--sld-color-discharging, #16a34a)' : 
                  'var(--sld-color-idle, #06b6d4)';
    return {background: baseBg, borderColor: 'var(--sld-color-handle-border)'};
  }, [standardNodeState, batteryAction]);


  return (
    <motion.div
      className={`sld-node battery-node group relative flex flex-col items-center 
                  transition-colors duration-150 ease-out overflow-visible border ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.93, y:3 }}
      animate={{  
        opacity: 1, scale: selected && isNodeEditable ? 1.015 : 1, y:0,
        boxShadow: nodeMainStyle.boxShadow
    }}
      exit={{ 
        opacity: 0, scale: 0.92, y:2, transition: { duration: 0.08, ease: "easeOut" as const } 
    }}
      whileHover={ (isNodeEditable || !selected ) ? { 
        scale: 1.015, 
        boxShadow: selected 
            ? `0 0 0 2px var(--sld-color-accent), 0 0 10px 2px ${'var(--sld-color-accent)'.replace(')', ', 0.4)').replace('var(','rgba(')}`
            : `${nodeMainStyle.boxShadow}, 0 0 5px 1px ${(appearance.glowColorVar || appearance.mainStatusColorVar).replace(')', `, ${0.2 + powerFlowRatio * 0.3})`).replace('var(','rgba(')}`
        } : {}
    }
      title={data.label}
    >
        <Handle type="target" position={Position.Top} id="dc_io" 
            className="!w-3.5 !h-2.5 !-mt-[5px] sld-handle-style !z-10"
            style={combinedHandleStyle}
            isConnectable={isConnectable} 
            title={batteryAction === 'CHARGING' ? 'DC Input (Charging)' : (batteryAction === 'DISCHARGING' ? 'DC Output (Discharging)' : 'DC I/O')} 
        />
      {!isEditMode && (
        <Button variant="ghost" size="icon" title="View Details"
          className="absolute top-0.5 right-0.5 h-4 w-4 rounded-full z-20 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 p-0"
          onClick={(e) => {
            e.stopPropagation();
            const fullNodeObject: CustomNodeType = { id, type: type || SLDElementType.Battery, position: {x:xPos, y:yPos}, data, selected, dragging, zIndex, width: props.width || undefined, height: props.height || undefined, connectable:isConnectable };
            setSelectedElementForDetails(fullNodeObject);
          }}
        >
          <InfoIcon className="h-2.5 w-2.5 text-muted-foreground/70 group-hover:text-primary" />
        </Button>
      )}

      <div className={`flex flex-col items-center justify-between w-full h-full px-1 pt-1.5 pb-1 pointer-events-none select-none`}
        style={{ color: appearance.textColorVar }}
      >
        <div className="flex-shrink-0">
            <DynamicBatteryVisual 
                socPercent={socPercent}
                batteryAction={batteryAction}
                absolutePowerWatts={processedPowerFlow}
                powerFlowRatio={powerFlowRatio}    
                standardNodeState={standardNodeState}
                appearance={appearance}
                numBatteryModules={data.config?.numModules}
                maxOperationalPowerWatts={
                    data.config?.ratedPowerKW ? data.config.ratedPowerKW * 1000 : 
                    (data.config?.maxDischargePowerKW ? data.config.maxDischargePowerKW * 1000 : 
                    (data.config?.maxChargePowerKW ? data.config.maxChargePowerKW * 1000 : undefined))
                }
            />
        </div>

        <div className="flex flex-col items-center text-center -mt-1 flex-shrink-0">
            <p 
              className="text-[11px] font-bold leading-none"
              title={`State of Charge: ${displaySocText}`} 
              style={{ color: appearance.mainStatusColorVar }}
            >
              {displaySocText}
            </p>

            <div className="min-h-[9px] w-full mt-px">
                 <AnimatePresence mode="wait">
                    <motion.p 
                    key={displayStatusText}
                    className="text-[7px] font-medium leading-[8px] tracking-normal truncate w-full" 
                    title={`Status: ${displayStatusText}`} 
                    style={{ color: appearance.statusTextColorVar }}
                    initial={{opacity:0, y:1}} animate={{opacity:1, y:0}} exit={{opacity:0, y:-1}}
                    transition={{duration: 0.12, ease:"circOut" as const}}
                    >
                    {displayStatusText}
                    </motion.p>
                </AnimatePresence>
            </div>

            <div className="min-h-[9px] w-full flex items-center justify-center space-x-0.5 mt-px">
                {formattedPowerFlow && (batteryAction === 'CHARGING' || batteryAction === 'DISCHARGING') && (
                    <>
                        {batteryAction === 'CHARGING' ? 
                            <TrendingDown size={6} className="opacity-70 flex-shrink-0" style={{color: 'var(--sld-color-charging)'}}/> : 
                            <TrendingUp size={6} className="opacity-70 flex-shrink-0" style={{color: 'var(--sld-color-discharging)'}} />
                        }
                        <AnimatePresence mode="popLayout">
                        <motion.p
                            key={`pf-${formattedPowerFlow}`}
                            className="text-[7px] font-semibold leading-[8px] tracking-normal"
                            style={{ color: batteryAction === 'CHARGING' ? 'var(--sld-color-charging)' : 'var(--sld-color-discharging)' }}
                            initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
                            transition={{duration: 0.15}}
                        >
                            {formattedPowerFlow}
                        </motion.p>
                        </AnimatePresence>
                    </>
                )}
                {batteryAction === 'IDLE' && 
                    !standardNodeState.includes('FAULT') && 
                    standardNodeState !== 'OFFLINE' && (
                    <>
                        <Minus size={5} className="text-muted-foreground opacity-50 flex-shrink-0"/>
                        <p className="text-[6.5px] font-normal leading-[7px] text-muted-foreground/70 tracking-normal">Idle</p>
                    </>
                )}
            </div>
        </div>
      </div>
    </motion.div>
  );
};

export default memo(BatteryNode);
