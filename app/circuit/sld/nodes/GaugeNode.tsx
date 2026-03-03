// app/circuit/sld/nodes/GaugeNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position } from 'reactflow';
import { motion } from 'framer-motion';
import { BaseNodeData, CustomNodeType, DataPointLink, DataPoint } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import {
    getDataPointValue,
    applyValueMapping,
    formatDisplayValue,
    getStandardNodeState,
    getNodeAppearanceFromState,
    NodeAppearance,
    processDataValue
} from './nodeUtils';

export interface GaugeNodeData extends BaseNodeData {
  config?: BaseNodeData['config'] & {
    minVal?: number;
    maxVal?: number;
    valueDataPointLink?: DataPointLink;
    unit?: string;
  };
}

const GaugeNode: React.FC<NodeProps<GaugeNodeData>> = (props) => {
  const { data, selected, isConnectable, id } = props;

  const { opcUaNodeValues, dataPoints, isEditMode, currentUser } = useAppStore(state => ({
    opcUaNodeValues: state.opcUaNodeValues,
    dataPoints: state.dataPoints,
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
  }));

  const isNodeEditable = useMemo(() =>
    isEditMode && (currentUser?.role === 'admin'),
    [isEditMode, currentUser]
  );

  const minVal = data.config?.minVal ?? 0;
  const maxVal = data.config?.maxVal ?? 100;
  const unit = data.config?.unit ?? '';

  const primaryValueLink = data.config?.valueDataPointLink;
  
  const fallbackValueLink = useMemo(() => {
    if (!primaryValueLink && data.dataPointLinks && data.dataPointLinks.length > 0) {
      return data.dataPointLinks[0];
    }
    return undefined;
  }, [primaryValueLink, data.dataPointLinks]);

  const valueLink = primaryValueLink || fallbackValueLink;

  const reactiveNodeValue = useOpcUaNodeValue(primaryValueLink?.dataPointId);

  const { numericValue, formattedValue, displayUnit } = useMemo(() => {
    if (!valueLink || !valueLink.dataPointId || !dataPoints) {
      return { numericValue: null, formattedValue: "N/A", displayUnit: unit || '' };
    }

    const dpMeta = dataPoints[valueLink.dataPointId] as DataPoint | undefined;
    let rawValue: any;

    if (primaryValueLink && primaryValueLink.dataPointId === valueLink.dataPointId) {
      rawValue = reactiveNodeValue;
    } else {
      rawValue = opcUaNodeValues[valueLink.dataPointId] ?? null;
    }
    
    // Process value (factor, expression, invert)
    const processedValue = processDataValue(rawValue, dpMeta, valueLink);

    // Apply mapping if any (applies to both reactive and fallback paths)
    const mappedValue = applyValueMapping(processedValue, valueLink);
    
    let currentNumericValue: number | null = null;
    if (typeof mappedValue === 'number') {
      currentNumericValue = mappedValue;
    } else if (typeof mappedValue === 'string') {
      const parsed = parseFloat(mappedValue);
      if (!isNaN(parsed)) {
        currentNumericValue = parsed;
      }
    } else if (typeof mappedValue === 'boolean') {
      currentNumericValue = mappedValue ? 1 : 0; 
    }

    const displayFormat = valueLink.format || { type: dpMeta?.dataType === 'Boolean' ? 'boolean' : (dpMeta?.dataType === 'String' ? 'string' : 'number') };
    const finalFormattedValue = formatDisplayValue(mappedValue, displayFormat, dpMeta?.dataType);
    
    const finalUnit = unit || dpMeta?.unit || valueLink.format?.suffix || '';

    return { 
        numericValue: currentNumericValue, 
        formattedValue: finalFormattedValue, 
        displayUnit: finalUnit 
    };
  }, [valueLink, primaryValueLink, reactiveNodeValue, opcUaNodeValues, dataPoints, unit]);

  const clampedValue = useMemo(() => {
    if (numericValue === null) return minVal; 
    return Math.min(Math.max(numericValue, minVal), maxVal);
  }, [numericValue, minVal, maxVal]);

  const percentage = useMemo(() => {
    if (maxVal === minVal) return 0;
    return ((clampedValue - minVal) / (maxVal - minVal)) * 100;
  }, [clampedValue, minVal, maxVal]);

  const svgWidth = 80;
  const svgHeight = 45;
  const arcRadius = 30;
  const arcStrokeWidth = 8;
  const arcCenterX = svgWidth / 2;
  const arcCenterY = svgHeight - arcStrokeWidth / 2 - 2;

  const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
    const angleInRadians = (angleInDegrees - 180) * Math.PI / 180.0;
    return {
      x: centerX + (radius * Math.cos(angleInRadians)),
      y: centerY + (radius * Math.sin(angleInRadians))
    };
  };

  const describeArc = (cx: number, cy: number, radius: number, startAngle: number, endAngle: number) => {
    const start = polarToCartesian(cx, cy, radius, endAngle);
    const end = polarToCartesian(cx, cy, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
  };

  
  const backgroundArcPath = describeArc(arcCenterX, arcCenterY, arcRadius, 0, 180);
  const valueArcAngle = (percentage / 100) * 180;
  const valueArcPath = describeArc(arcCenterX, arcCenterY, arcRadius, 0, valueArcAngle);

  const nodeWidth = 90;
  const nodeHeight = 75;

  const standardNodeState = useMemo(() => getStandardNodeState(null, null, null, "DATA_DISPLAY", null, null, null), []);
  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState), [standardNodeState]);
  const sldAccentVar = 'var(--sld-color-accent)';

  const [isRecentChange, setIsRecentChange] = useState(false);
  const prevFormattedValueRef = useRef(formattedValue);

  useEffect(() => {
    if (prevFormattedValueRef.current !== formattedValue) {
      setIsRecentChange(true);
      const timer = setTimeout(() => setIsRecentChange(false), 700);
      prevFormattedValueRef.current = formattedValue;
      return () => clearTimeout(timer);
    }
  }, [formattedValue]);

  return (
    <motion.div
      className={`
        sld-node gauge-node group custom-node-hover w-[${nodeWidth}px] h-[${nodeHeight}px] rounded-lg shadow-md
        flex flex-col items-center justify-center
        border-2
        ${isNodeEditable ? 'cursor-grab' : 'cursor-default'}
        ${selected ? `ring-2 ring-offset-2 ring-offset-black/10 dark:ring-offset-white/10` : ''}
      `}
      style={{
        borderColor: appearance.borderColorVar,
        '--ring-color': selected ? sldAccentVar : 'transparent',
      } as any}
      title={data.label}
      initial={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 12 }}
    >
      <Handle type="target" position={Position.Top} id="top_in" isConnectable={isConnectable} className="sld-handle-style" style={{ background: 'var(--sld-color-handle-bg)', borderColor: 'var(--sld-color-handle-border)' }}/>
      <Handle type="source" position={Position.Bottom} id="bottom_out" isConnectable={isConnectable} className="sld-handle-style" style={{ background: 'var(--sld-color-handle-bg)', borderColor: 'var(--sld-color-handle-border)' }}/>
      <Handle type="target" position={Position.Left} id="left_in" isConnectable={isConnectable} className="sld-handle-style !-ml-1.5" style={{ background: 'var(--sld-color-handle-bg)', borderColor: 'var(--sld-color-handle-border)' }}/>
      <Handle type="source" position={Position.Right} id="right_out" isConnectable={isConnectable} className="sld-handle-style !-mr-1.5" style={{ background: 'var(--sld-color-handle-bg)', borderColor: 'var(--sld-color-handle-border)' }}/>

      <div className={`
          node-content-wrapper flex flex-col items-center justify-center p-1 w-full h-full rounded-sm
          text-foreground
          ${isRecentChange ? 'animate-status-highlight' : ''}
        `}
        style={{ 
          background: 'var(--sld-color-node-bg)',
          color: appearance.textColorVar,
        }}
      >
        <p className="text-[9px] font-semibold text-center truncate w-full px-1" title={data.label} style={{ color: appearance.textColorVar }}>
          {data.label}
        </p>

        <div className="relative flex flex-col items-center justify-center w-full">
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto max-h-[${svgHeight-10}px] mt-0.5">
            <path d={backgroundArcPath} strokeDasharray="2 2" stroke="var(--sld-color-neutral-bg-dark)" strokeWidth={arcStrokeWidth-2} fill="none" />
            {numericValue !== null && (
              <path d={valueArcPath} style={{ stroke: appearance.mainStatusColorVar }} strokeWidth={arcStrokeWidth} fill="none" strokeLinecap="round"/>
            )}
          </svg>
          <div className="absolute flex flex-col items-center justify-center" style={{ top: arcCenterY - arcRadius - 5}}>
              <span className="text-[12px] font-bold" style={{ color: appearance.mainStatusColorVar }} title={`${formattedValue} ${displayUnit}`}>
                  {formattedValue}
              </span>
              {displayUnit && <span className="text-[7px] -mt-0.5" style={{ color: appearance.statusTextColorVar }}>{displayUnit}</span>}
          </div>
        </div>
         <p className="text-[7px] text-center w-full mt-auto leading-tight" title={`Range: ${minVal} - ${maxVal}`} style={{ color: appearance.statusTextColorVar }}>
          {minVal} ... {maxVal}
        </p>
      </div>
    </motion.div>
  );
};

export default memo(GaugeNode);
