// components/sld/nodes/DataLabelNode.tsx
import React, { memo, useMemo, useState, useEffect, useRef } from 'react';
import { NodeProps, Handle, Position, useReactFlow, Node as ReactFlowNode } from 'reactflow';
import { motion } from 'framer-motion';
import { CustomNodeType, DataPointLink, DataPoint, TextLabelNodeData as TextLabelNodeDataType } from '@/types/sld';
import { useAppStore, useOpcUaNodeValue } from '@/stores/appStore';
import { 
    getDataPointValue, 
    applyValueMapping, 
    formatDisplayValue,
    getDerivedStyle, // We can use this for dynamic styling of the label itself
    processDataValue
} from './nodeUtils'; 
import { InfoIcon } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { TextLabelConfigPopover } from '../ui/TextLabelConfigPopover';

interface DataLabelNodeType extends Omit<TextLabelNodeDataType, 'elementType'> {
  elementType: 'dataLabel'; 
  dataPointLinks?: DataPointLink[];
}

const DataLabelNode: React.FC<NodeProps<DataLabelNodeType>> = (props) => {
  const { data, selected, isConnectable, id, type, xPos, yPos, zIndex, dragging } = props;
  const position = { x: xPos, y: yPos };
  const { setNodes } = useReactFlow();
  const { isEditMode, currentUser, dataPoints, setSelectedElementForDetails } = useAppStore(state => ({
    isEditMode: state.isEditMode && state.currentUser?.role === 'admin',
    currentUser: state.currentUser,
    setSelectedElementForDetails: state.setSelectedElementForDetails,
    dataPoints: state.dataPoints, 
  }));
  
  const { opcUaNodeValues } = useAppStore(state => ({
    opcUaNodeValues: state.opcUaNodeValues,
  }));

  const mainDisplayLink = useMemo(() => 
    data.dataPointLinks?.find(link => link.targetProperty === 'value' || link.targetProperty === 'text'),
    [data.dataPointLinks]
  );

  const { displayText, unitText } = useMemo(() => {
    if (mainDisplayLink && dataPoints && dataPoints[mainDisplayLink.dataPointId] && opcUaNodeValues) {
      const dpMeta = dataPoints[mainDisplayLink.dataPointId] as DataPoint;
      const rawValue = getDataPointValue(mainDisplayLink.dataPointId, dataPoints, opcUaNodeValues);

      // Apply processing (expression, inversion, factor)
      const processedValue = processDataValue(rawValue, dpMeta, mainDisplayLink);

      const mappedValue = applyValueMapping(processedValue, mainDisplayLink);
      const formattedText = formatDisplayValue(mappedValue, mainDisplayLink.format, dpMeta?.dataType);
      const unit = mainDisplayLink.format?.suffix || dpMeta?.unit || '';
      return { displayText: formattedText, unitText: unit };
    }
    return { displayText: data.text || data.label || '---', unitText: '' };
  }, [mainDisplayLink, data.label, data.text, opcUaNodeValues, dataPoints]);

  const derivedNodeStyles = useMemo(() => 
    getDerivedStyle(data, dataPoints, opcUaNodeValues),
    [data, opcUaNodeValues, dataPoints]
  );

  const finalNodeStyle = useMemo(() => {
    const staticStyles: React.CSSProperties = {
        padding: '4px 8px',
        fontSize: '11px',
        lineHeight: '1.3',
        color: 'var(--foreground)',
        backgroundColor: 'var(--card-muted)',
        textAlign: data.styleConfig?.textAlign || 'left',
        minWidth: '50px',
        display: 'flex',
        alignItems: 'baseline',
        gap: '4px',
    };
    if (data.styleConfig) {
        if (data.styleConfig.fontSize) staticStyles.fontSize = data.styleConfig.fontSize;
        if (data.styleConfig.color) staticStyles.color = data.styleConfig.color;
        if (data.styleConfig.fontWeight) staticStyles.fontWeight = String(data.styleConfig.fontWeight);
        if (data.styleConfig.fontStyle) staticStyles.fontStyle = data.styleConfig.fontStyle;
        if (data.styleConfig.backgroundColor) staticStyles.backgroundColor = data.styleConfig.backgroundColor;
        if (data.styleConfig.padding) staticStyles.padding = data.styleConfig.padding;
        if (data.styleConfig.fontFamily) staticStyles.fontFamily = data.styleConfig.fontFamily;
    }
    return { ...staticStyles, ...derivedNodeStyles };
  }, [data.styleConfig, derivedNodeStyles]);

  const showHandles = isConnectable && isEditMode;

  const nodeForPopover: ReactFlowNode<DataLabelNodeType> = {
    id,
    type,
    data,
    position: position,
    selected,
    dragging: !!dragging,
    zIndex: zIndex || 0,
  };
  
  const handleStyleConfigUpdate = (newStyleConfig: TextLabelNodeDataType['styleConfig']) => {
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === id) {
          const updatedNodeData: DataLabelNodeType = {
            ...n.data,
            styleConfig: { ...(n.data.styleConfig || {}), ...newStyleConfig },
          };
          return { ...n, data: updatedNodeData };
        }
        return n;
      })
    );
  };

  const handleLabelUpdate = (newLabel: string) => {
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === id) {
          const updatedNodeData: DataLabelNodeType = { ...n.data, label: newLabel };
          return { ...n, data: updatedNodeData };
        }
        return n;
      })
    );
  };
  
  const handleTextUpdate = (newText: string) => {
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === id) {
          const updatedNodeData: DataLabelNodeType = { ...n.data, text: newText };
          return { ...n, data: updatedNodeData };
        }
        return n;
      })
    );
  };

  const [isRecentChange, setIsRecentChange] = useState(false);
  const prevDisplayValueRef = useRef(displayText);

  useEffect(() => {
    if (prevDisplayValueRef.current !== displayText) {
      setIsRecentChange(true);
      const timer = setTimeout(() => setIsRecentChange(false), 700);
      prevDisplayValueRef.current = displayText;
      return () => clearTimeout(timer);
    }
  }, [displayText]);

  const NodeContentWithAnimation = (
    <div
      className={`
        sld-node data-label-node node-content-wrapper group custom-node-hover 
        whitespace-pre-wrap leading-tight outline-none
        transition-all duration-150 ease-in-out 
        ${isEditMode ? 'cursor-pointer focus:ring-1 focus:ring-blue-500' : ''} 
        ${!data.styleConfig?.padding ? 'p-1' : ''} 
        ${!data.styleConfig?.fontSize ? 'text-sm' : ''}
        ${!data.styleConfig?.backgroundColor ? 'bg-transparent' : ''}
        ${isRecentChange ? 'animate-status-highlight' : ''}
      `}
      style={finalNodeStyle}
      tabIndex={isEditMode ? 0 : -1}
    >
      {showHandles && <Handle type="target" position={Position.Top} className="sld-handle-style" />}
      {data.label && <span className="font-medium whitespace-nowrap opacity-90 mr-1">{data.label}:</span>}
      <span className="font-semibold font-mono whitespace-nowrap">{displayText}</span>
      {unitText && <span className="text-[0.9em] opacity-70 whitespace-nowrap ml-0.5">{unitText}</span>}
      {showHandles && <Handle type="source" position={Position.Bottom} className="sld-handle-style" />}
    </div>
  );


  return (
    <> 
      {isEditMode && false ? ( 
          <TextLabelConfigPopover
            node={nodeForPopover as unknown as ReactFlowNode<TextLabelNodeDataType>} 
            onUpdateNodeStyle={handleStyleConfigUpdate}
            onUpdateNodeLabel={handleLabelUpdate} 
            onUpdateNodeText={handleTextUpdate}   
            isEditMode={isEditMode} 
          >
            {NodeContentWithAnimation}
          </TextLabelConfigPopover>
        ) : (
          <div className="relative">
            {NodeContentWithAnimation}
            {!isEditMode && (
              <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-0 right-0 h-5 w-5 rounded-full z-20 bg-background/60 hover:bg-secondary/80 p-0"
                  style={{top: '2px', right: '2px'}}
                  onClick={(e) => {
                      const nodeObjectForDetailView = {
                          id, type, data, selected: !!selected, dragging: !!dragging, zIndex: zIndex || 0,
                          position: position, 
                          connectable: isConnectable,
                      } as unknown as CustomNodeType;
                      setSelectedElementForDetails(nodeObjectForDetailView);
                      e.stopPropagation();
                  }}
                  title="View Details"
              >
                  <InfoIcon className="h-3 w-3 text-primary/80" />
              </Button>
              )}
            </div>
        )}
    </>
  );
};
export default memo(DataLabelNode);
