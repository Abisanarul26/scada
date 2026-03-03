// components/sld/nodes/WindTurbineNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, Node } from 'reactflow';
import { motion } from 'framer-motion';
import { GeneratorNodeData, CustomNodeType, DataPoint, SLDElementType, WindTurbineNodeData } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
  applyValueMapping,
  formatDisplayValue,
  getStandardNodeState,
  getNodeAppearanceFromState,
  getStandardStatusText,
  getDerivedStyle
} from './nodeUtils';
import { WindIcon, InfoIcon, ActivityIcon, CogIcon } from 'lucide-react';
import { Button } from "@/components/ui/button";

const WindTurbineGraphic = ({ className, powerRatio, color }: { className?: string; powerRatio: number, color?: string }) => {
  const isSpinning = powerRatio > 0;
  const duration = isSpinning ? Math.max(0.5, 4 - (powerRatio * 3.5)) : 0;

  const variants = {
    spinning: { rotate: 360 },
    still: { rotate: 0 },
  };
  const transition = isSpinning ? { repeat: Infinity, ease: 'linear' as const, duration } : { duration: 0.5 };

  const bladePath = "M 12 10.5 C 10 9, 10 3, 12 2 C 14 3, 14 9, 12 10.5 Z";

  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      stroke={color || "currentColor"}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      width="36"
      height="36"
    >
      <path d="M12 10.5V22" />
      <path d="M9 22h6" />
    <motion.g
        style={{ transformOrigin: 'center center' }}
        variants={variants}
        animate={isSpinning ? "spinning" : "still"}
        transition={transition}
      >
        <path d={bladePath} fill={color || "currentColor"} />
        <path d={bladePath} fill={color || "currentColor"} transform="rotate(120, 12, 10.5)" />
        <path d={bladePath} fill={color || "currentColor"} transform="rotate(240, 12, 10.5)" />
      </motion.g>
      <circle cx="12" cy="10.5" r="1.5" fill={color || "currentColor"} />
    </motion.svg>
  );
};

const WindTurbineNode: React.FC<NodeProps<WindTurbineNodeData>> = (props) => {
  const { data, selected, isConnectable, id, type, xPos, yPos, zIndex, dragging } = props;
  const width = (data as any).width;
  const height = (data as any).height;
  const safePosition = { x: xPos, y: yPos };
  const { isEditMode, currentUser, dataPoints, opcUaNodeValues, setSelectedElementForDetails } = useAppStore(state => ({
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
    dataPoints: state.dataPoints,
    opcUaNodeValues: state.opcUaNodeValues
  }));

  const isNodeEditable = useMemo(() => isEditMode && (currentUser?.role === 'admin'), [isEditMode, currentUser]);

  const statusLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'windTurbine.status' || link.targetProperty === 'status'), [data.dataPointLinks]);
  const statusDpConfig = useMemo(() => statusLink ? dataPoints[statusLink.dataPointId] : undefined, [statusLink, dataPoints]);
  const statusOpcUaNodeId = useMemo(() => statusDpConfig?.nodeId, [statusDpConfig]);
  const reactiveStatusValue = useOpcUaNodeValue(statusOpcUaNodeId);

  const powerLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'windTurbine.powerOutput' || link.targetProperty === 'powerOutput' || link.targetProperty === 'activePower'), [data.dataPointLinks]);
  const powerDpConfig = useMemo(() => powerLink ? dataPoints[powerLink.dataPointId] : undefined, [powerLink, dataPoints]);
  const powerOpcUaNodeId = useMemo(() => powerDpConfig?.nodeId, [powerDpConfig]);
  const reactivePowerValue = useOpcUaNodeValue(powerOpcUaNodeId);

  const windSpeedLink = useMemo(() => data.dataPointLinks?.find(link => link.targetProperty === 'windTurbine.windSpeed' || link.targetProperty === 'windSpeed'), [data.dataPointLinks]);
  const windSpeedDpConfig = useMemo(() => windSpeedLink ? dataPoints[windSpeedLink.dataPointId] : undefined, [windSpeedLink, dataPoints]);
  const windSpeedOpcUaNodeId = useMemo(() => windSpeedDpConfig?.nodeId, [windSpeedDpConfig]);
  const reactiveWindSpeedValue = useOpcUaNodeValue(windSpeedOpcUaNodeId);

  const processedStatus = useMemo<string>(() => {
    if (statusLink && statusDpConfig && reactiveStatusValue !== undefined) {
      return String(applyValueMapping(reactiveStatusValue, statusLink)).toLowerCase();
    }
    return String(data.status || 'offline').toLowerCase();
  }, [statusLink, statusDpConfig, reactiveStatusValue, data.status]);

  const currentNumericPower = useMemo<number | undefined>(() => {
    if (powerLink && powerDpConfig && reactivePowerValue !== undefined) {
      let valueToProcess: any = reactivePowerValue;
      if (typeof valueToProcess === 'number' && typeof powerDpConfig.factor === 'number') {
        valueToProcess *= powerDpConfig.factor;
      }
      const mapped = applyValueMapping(valueToProcess, powerLink);
      if (typeof mapped === 'number') return mapped;
      if (typeof mapped === 'string') {
        const p = parseFloat(mapped.replace(/[^\d.-]/g, ''));
        return isNaN(p) ? undefined : p;
      }
    }
    return undefined;
  }, [powerLink, powerDpConfig, reactivePowerValue]);

  const ratedPowerInWatts = useMemo(() => {
    const ratedInKW = data.config?.ratedPowerkW;
    if (typeof ratedInKW === 'number') {
        return ratedInKW * 1000;
    }
    return undefined;
  }, [data.config]);

  const isDeviceActive = useMemo<boolean>(() => {
      const activeStatuses = ['running', 'producing', 'online', 'active', 'energized', 'nominal'];
      return activeStatuses.includes(processedStatus);
  }, [processedStatus]);

  const standardNodeState = useMemo(() =>
    getStandardNodeState(processedStatus, isDeviceActive, null, null, null, null, null),
    [processedStatus, isDeviceActive]
  );

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.WindTurbine), [standardNodeState]);

  // --- UPDATED STATUS TEXT LOGIC FOR WIND TURBINE ---
  const displayStatusText = useMemo(() => {
    if (standardNodeState === 'ENERGIZED' || standardNodeState === 'NOMINAL' || standardNodeState.startsWith('PRODUCING')) {
        // Threshold for "Idle" text if power is low
        if (currentNumericPower !== undefined && Math.abs(currentNumericPower) < 0.01) { // < 10W if unit is kW, adjust if needed
             return "Idle";
        }
    }
    return getStandardStatusText(standardNodeState);
  }, [standardNodeState, currentNumericPower]);

  const powerRatio = useMemo<number>(() => {
    if (ratedPowerInWatts && ratedPowerInWatts > 0 && currentNumericPower !== undefined && currentNumericPower >= 0) {
        return Math.min(1, Math.max(0, currentNumericPower / (ratedPowerInWatts / 1000)));
    }
    return isDeviceActive ? 0.2 : 0;
  }, [currentNumericPower, ratedPowerInWatts, isDeviceActive]);

  const formattedWindSpeed = useMemo<string | null>(() => {
    if (windSpeedLink && windSpeedDpConfig && reactiveWindSpeedValue !== undefined) {
      const value = applyValueMapping(reactiveWindSpeedValue, windSpeedLink);
      const formatOptions = { type: 'number' as const, precision: 1, suffix: ` ${windSpeedDpConfig.unit || 'm/s'}` };
      return formatDisplayValue(value, formatOptions, windSpeedDpConfig.dataType);
    }
    return null;
  }, [windSpeedLink, windSpeedDpConfig, reactiveWindSpeedValue]);

  const formattedPowerOutput = useMemo<string>(() => {
    if (currentNumericPower === undefined) {
        return ratedPowerInWatts ? `${(ratedPowerInWatts / 1000).toFixed(0)} kW (Rated)` : 'N/A';
    }
    const formatOptions = { type: 'number' as const, precision: 1, suffix: ' kW' };
    return formatDisplayValue(currentNumericPower, formatOptions, powerDpConfig?.dataType);
  }, [currentNumericPower, ratedPowerInWatts, powerDpConfig?.dataType]);

  const [isRecentStatusChange, setIsRecentStatusChange] = useState(false);
  const prevStatusRef = useRef(standardNodeState);

  useEffect(() => {
    if (prevStatusRef.current !== standardNodeState) {
      setIsRecentStatusChange(true);
      const timer = setTimeout(() => setIsRecentStatusChange(false), 1300);
      prevStatusRef.current = standardNodeState;
      return () => clearTimeout(timer);
    }
  }, [standardNodeState]);

  const sldAccentVar = 'var(--sld-color-accent)';
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const nodeMainStyle = useMemo((): React.CSSProperties => {
      let currentBoxShadow = `0 0.5px 1px rgba(0,0,0,0.02), 0 0.25px 0.5px rgba(0,0,0,0.01)`;
      let borderColorActual = selected ? sldAccentVar : appearance.borderColorVar;

      const faultWarningColor = standardNodeState === 'FAULT' ? 'var(--sld-color-fault)' : 'var(--sld-color-warning)';
      if (standardNodeState === 'FAULT' || standardNodeState === 'WARNING') {
        currentBoxShadow = `0 0 0 1.5px ${faultWarningColor}, 0 0 8px 1px ${faultWarningColor.replace(')', ', 0.7)').replace('var(', 'rgba(')}`;
      }

      const glowColor = appearance.glowColorVar || appearance.mainStatusColorVar;
      if (isRecentStatusChange && glowColor && glowColor !== 'transparent' && standardNodeState !== 'FAULT' && standardNodeState !== 'WARNING') {
          currentBoxShadow = `0 0 8px 2px ${glowColor.replace(')', ', 0.45)').replace('var(', 'rgba(')}`;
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
          width: width ? `${width}px` : '90px',
          height: height ? `${height}px` : '110px',
          borderRadius: '0.5rem',
          ...derivedNodeStyles
      };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, width, height, standardNodeState, derivedNodeStyles]);

  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.WindTurbine,
      position: safePosition,
      data, selected: selected || false, dragging: dragging || false, zIndex: zIndex || 0,
      width: width || 90, height: height || 110,
      connectable: isConnectable || false,
  }), [id, type, safePosition, data, selected, dragging, zIndex, width, height, isConnectable]);

  return (
    <motion.div
      className={`sld-node wind-turbine-node group custom-node-hover flex flex-col items-center justify-between transition-all duration-300 ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
    >
      {!isEditMode && (
        <Button
          variant="ghost" size="icon"
          className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full z-20 bg-background/60 hover:bg-secondary/80 p-0"
          onClick={(e) => { e.stopPropagation(); setSelectedElementForDetails(fullNodeObjectForDetails); }}
          title="View Details"
        >
          <InfoIcon className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
        </Button>
      )}

      <Handle type="source" position={Position.Bottom} id="output" isConnectable={isConnectable} className="sld-handle-style" title="AC Output" />
      <Handle type="target" position={Position.Top} id="control" isConnectable={isConnectable} className="sld-handle-style" title="Control Input"/>

      <div className={`flex flex-col items-center justify-between p-1.5 w-full h-full rounded-md transition-colors duration-300`} >
        <p className="text-[9px] font-semibold text-center truncate w-full" title={data.label}>
          {data.label}
        </p>

        <div className="my-0.5 pointer-events-none flex items-center justify-center">
          <WindTurbineGraphic className="transition-colors" powerRatio={powerRatio} color={appearance.mainStatusColorVar} />
        </div>

        <div className="flex flex-col items-center justify-center gap-0.5 mt-0.5 w-full">
            <div className="flex items-center gap-1">
              <appearance.icon size={10} style={{ color: appearance.iconColorVar }} />
              <p className="text-[9px] font-medium text-center truncate leading-tight" style={{ color: appearance.statusTextColorVar }}>
                {displayStatusText}
              </p>
            </div>

            <div className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground" title={`Power: ${formattedPowerOutput}`}>
                <ActivityIcon size={8} className="opacity-70"/>
                <p>{formattedPowerOutput}</p>
            </div>
            {formattedWindSpeed && (
              <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80" title={`Wind Speed: ${formattedWindSpeed}`}>
                  <WindIcon size={8} className="opacity-70"/>
                  <p>{formattedWindSpeed}</p>
              </div>
            )}
        </div>
      </div>
    </motion.div>
  );
};

export default memo(WindTurbineNode);
