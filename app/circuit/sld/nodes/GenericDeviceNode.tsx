// components/sld/nodes/GenericDeviceNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, XYPosition } from 'reactflow';
import { motion } from 'framer-motion';
import { GenericDeviceNodeData, CustomNodeType, DataPoint, SLDElementType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import { BoxIcon, AlertTriangle, CheckCircle2, XCircle, InfoIcon, Power } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    getDataPointValue,
    applyValueMapping,
    formatDisplayValue,
    getStandardNodeState,
    getNodeAppearanceFromState,
    getStandardStatusText,
    getDerivedStyle
} from './nodeUtils';

const GenericDeviceNode: React.FC<NodeProps<GenericDeviceNodeData>> = (props) => {
  const { data, selected, isConnectable, id, type, xPos, yPos, zIndex, dragging } = props;
  const nodePosition = useMemo((): XYPosition => ({ x: xPos, y: yPos }), [xPos, yPos]);
  const width = 90;
  const height = 110;

  const { isEditMode, currentUser, opcUaNodeValues, dataPoints, setSelectedElementForDetails, updateNodeConfig } = useAppStore(state => ({
    isEditMode: state.isEditMode,
    currentUser: state.currentUser,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
    opcUaNodeValues: state.opcUaNodeValues,
    dataPoints: state.dataPoints,
    updateNodeConfig: state.updateNodeConfig,
  }));

  const isNodeEditable = useMemo(() => isEditMode && currentUser?.role === 'admin', [isEditMode, currentUser]);

  const [editingLabel, setEditingLabel] = useState(data.label);
  const [currentOperationalStatus, setCurrentOperationalStatus] = useState<'on' | 'off'>(data.config?.operationalStatus === 'on' ? 'on' : 'off');

  useEffect(() => {
    setEditingLabel(data.label);
  }, [data.label]);

  useEffect(() => {
    setCurrentOperationalStatus(data.config?.operationalStatus === 'on' ? 'on' : 'off');
  }, [data.config?.operationalStatus]);

  const handleLabelChange = (newLabel: string) => {
    setEditingLabel(newLabel);
    if (updateNodeConfig) {
       updateNodeConfig(id, { ...data.config }, { ...data, label: newLabel });
    }
  };

  const handleLabelKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      handleLabelChange((event.target as HTMLInputElement).value);
      (event.target as HTMLInputElement).blur();
    } else if (event.key === 'Escape') {
      setEditingLabel(data.label);
      (event.target as HTMLInputElement).blur();
    }
  };
  
  const handleToggleOperationalStatus = () => {
    const newStatus = currentOperationalStatus === 'on' ? 'off' : 'on';
    setCurrentOperationalStatus(newStatus);
    if (updateNodeConfig) {
      updateNodeConfig(id, { ...data.config, operationalStatus: newStatus });
    }
  };

  const linkedDataValues = useMemo(() => {
    if (!data.dataPointLinks || !opcUaNodeValues || !dataPoints) {
      return [];
    }
    return data.dataPointLinks.map(link => {
      const dpMeta = dataPoints[link.dataPointId] as DataPoint | undefined;
      const label = dpMeta?.label || dpMeta?.name || link.dataPointId;
      const rawValue = getDataPointValue(link.dataPointId, dataPoints, opcUaNodeValues);
      const mappedValue = applyValueMapping(rawValue, link);
      const formattedValue = formatDisplayValue(mappedValue, link.format, dpMeta?.dataType);
      return {
        label: label,
        value: formattedValue,
        key: `${link.dataPointId}-${link.targetProperty}`
      };
    }).filter(item => item.value !== undefined && item.value !== null && item.value !== '-');
  }, [data.dataPointLinks, opcUaNodeValues, dataPoints]);

  const processedStatus = data.status || 'unknown';
  const isActive = currentOperationalStatus === 'on' && (processedStatus === 'nominal' || processedStatus === 'running' || processedStatus === 'active' || processedStatus === 'online');

  const standardNodeState = useMemo(() => {
    if (currentOperationalStatus === 'off') return 'OFFLINE';
    return getStandardNodeState(processedStatus, isActive, null, null, null, null, null);
  }, [processedStatus, isActive, currentOperationalStatus]);

  const appearance = useMemo(() => getNodeAppearanceFromState(standardNodeState, SLDElementType.GenericDevice), [standardNodeState]);
  const statusText = useMemo(() => getStandardStatusText(standardNodeState), [standardNodeState]);
  const derivedNodeStyles = useMemo(() => getDerivedStyle(data, dataPoints, opcUaNodeValues), [data, dataPoints, opcUaNodeValues]);

  const StatusIcon = useMemo(() => {
    if (standardNodeState === 'OFFLINE') return Power;
    return appearance.icon;
  }, [standardNodeState, appearance.icon]);

  const deviceTypeDisplay = data.config?.deviceType || 'Device';
  const firmwareVersion = data.config?.firmwareVersion;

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

      const faultWarningColor = standardNodeState.includes('FAULT') ? 'var(--sld-color-fault)' : 'var(--sld-color-warning)';
      if (standardNodeState.includes('FAULT') || standardNodeState.includes('WARNING')) {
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
          width: `${width}px`,
          height: `${height}px`,
          borderRadius: '0.5rem',
          ...derivedNodeStyles
      };
  }, [appearance, selected, isRecentStatusChange, sldAccentVar, standardNodeState, derivedNodeStyles]);

  const fullNodeObjectForDetails = useMemo((): CustomNodeType => ({
      id, type: type || SLDElementType.GenericDevice,
      position: nodePosition,
      data, selected: selected || false, dragging: dragging || false, zIndex: zIndex || 0, connectable: isConnectable, width, height
  }), [id, type, nodePosition, data, selected, dragging, zIndex, isConnectable]);

  return (
    <motion.div
      className={`sld-node generic-device-node group custom-node-hover flex flex-col items-center justify-start p-1.5 border-2 transition-all duration-150 ease-out ${isNodeEditable ? 'cursor-grab' : 'cursor-default'} ${appearance.animationClass || ''}`}
      style={nodeMainStyle as any}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 12 }}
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
      <Handle type="target" position={Position.Top} id="top_in" isConnectable={isConnectable} className="sld-handle-style" title="Input"/>
      <Handle type="source" position={Position.Bottom} id="bottom_out" isConnectable={isConnectable} className="sld-handle-style" title="Output"/>
      <Handle type="target" position={Position.Left} id="left_in" isConnectable={isConnectable} className="sld-handle-style" title="Side Input"/>
      <Handle type="source" position={Position.Right} id="right_out" isConnectable={isConnectable} className="sld-handle-style" title="Side Output"/>

      {isNodeEditable ? (
        <Input
          type="text"
          value={editingLabel}
          onChange={(e) => setEditingLabel(e.target.value)}
          onBlur={(e) => handleLabelChange(e.target.value)}
          onKeyDown={handleLabelKeyDown}
          className="text-[9px] font-semibold text-center truncate w-full h-5 p-0.5 border-0 focus-visible:ring-1 focus-visible:ring-primary bg-transparent hover:bg-muted/50"
          placeholder="Node Label"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <p className="text-[9px] font-semibold text-center truncate w-full" title={data.label} style={{ color: appearance.textColorVar }}>
          {editingLabel}
        </p>
      )}
      
      <StatusIcon size={20} className="my-0.5 transition-colors" style={{ color: appearance.iconColorVar }} />
      
      <p className="text-[8px] text-center truncate w-full leading-tight" title={statusText} style={{ color: appearance.statusTextColorVar }}>
        {statusText}
      </p>
      
      <p className="text-[8px] text-muted-foreground text-center truncate w-full leading-tight mb-0.5" title={deviceTypeDisplay}>
        {deviceTypeDisplay}
      </p>

      {firmwareVersion && (
        <p className="text-[7px] text-muted-foreground/80 text-center truncate w-full leading-tight" title={`Firmware: ${firmwareVersion}`}>
          FW: {firmwareVersion}
        </p>
      )}

      {isNodeEditable && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute bottom-0.5 left-0.5 h-5 w-5 rounded-full z-20 bg-background/60 hover:bg-secondary/80 p-0"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleOperationalStatus();
          }}
          title={`Toggle Status (Current: ${currentOperationalStatus === 'on' ? 'ON' : 'OFF'})`}
        >
          <Power className={`h-3 w-3 ${currentOperationalStatus === 'on' ? 'text-green-500' : 'text-red-500'}`} />
        </Button>
      )}

      {linkedDataValues.length > 0 && (
        <div className="data-display-area mt-0.5 w-full text-left text-[7px] overflow-y-auto max-h-[20px] px-0.5">
          {linkedDataValues.map(item => (
            <div key={item.key} className="flex justify-between items-center leading-tight">
              <span className="truncate flex-1 mr-0.5" title={item.label}>{item.label}:</span>
              <span className="font-semibold truncate max-w-[45%]" title={item.value}>{item.value}</span>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default memo(GenericDeviceNode);
