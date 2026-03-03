// components/sld/nodes/nodeUtils.ts
import { DataPointLink, RealTimeData, DataPoint, CustomFlowEdgeData, BaseNodeData, SLDElementType } from '@/types/sld';
import { calculateDataPointValue } from '@/lib/dataPointCalculation';
import { format as formatDate } from 'date-fns';

// Helper to get a data point value safely
export function getDataPointValue(
  internalDataPointId: string | undefined,
  allDataPoints: Record<string, DataPoint> | undefined | null,
  primaryOpcUaValues?: Record<string, string | number | boolean> | undefined | null,
  globalOpcUaNodeValues?: Record<string, string | number | boolean> | undefined | null,
): string | number | boolean | undefined {
  if (!internalDataPointId || !allDataPoints) {
    return undefined;
  }
  const dpConfig = allDataPoints[internalDataPointId];
  if (!dpConfig || !dpConfig.nodeId) {
    return undefined;
  }

  const nodeId = dpConfig.nodeId;

  // Check primary (reactive) values first
  if (primaryOpcUaValues && nodeId in primaryOpcUaValues) {
    return primaryOpcUaValues[nodeId];
  }

  // Fallback to global values
  if (globalOpcUaNodeValues && nodeId in globalOpcUaNodeValues) {
    return globalOpcUaNodeValues[nodeId];
  }

  return undefined;
}

// Helper to process data value with math expression and inversion
export function processDataValue(rawValue: any, dataPoint: DataPoint | undefined, link: DataPointLink): any {
  let processedValue = rawValue;

  if (processedValue === undefined || processedValue === null) {
    return processedValue;
  }

  // 1. Calculate Base Value (Factor, Equation, High/Low) using shared logic
  if (dataPoint) {
    // We pass empty objects for nodeValues/dataPoints if not available, as calculateDataPointValue handles missing args gracefully for simple factor/equation
    // For High/Low byte support in SLD, we might need global values, but for now we focus on Factor/Equation
    const calculated = calculateDataPointValue(processedValue, dataPoint, {}, {});
    if (calculated !== undefined && calculated !== null) {
      processedValue = calculated;
    }
  }

  // 2. Apply Expression (from DataLink config)
  if (link.expression && typeof processedValue === 'number') {
    try {
      // Safe evaluation replacement
      const expr = link.expression.replace(/x/gi, String(processedValue));
      // eslint-disable-next-line no-new-func
      const evalFunc = new Function('return ' + expr);
      const result = evalFunc();
      if (typeof result === 'number' && !isNaN(result)) {
        processedValue = result;
      } else {
        console.warn(`Invalid result from expression '${link.expression}' with value ${processedValue}: ${result}`);
      }
    } catch (e) {
      console.error(`Error evaluating expression '${link.expression}' with value ${processedValue}`, e);
    }
  }

  // 3. Apply Inversion (from DataLink config)
  if (link.invert) {
    if (typeof processedValue === 'number') {
      processedValue = -processedValue;
    } else if (typeof processedValue === 'boolean') {
      processedValue = !processedValue;
    } else if (String(processedValue).toLowerCase() === 'true') {
      processedValue = false;
    } else if (String(processedValue).toLowerCase() === 'false') {
      processedValue = true;
    }
  }

  return processedValue;
}

// Helper to apply value mapping rules
export function applyValueMapping(rawValue: any, link: DataPointLink): any {
  if (rawValue === undefined || rawValue === null || !link.valueMapping) {
    if (link.valueMapping?.defaultValue !== undefined) {
      if (String(link.valueMapping.defaultValue).includes('{passthrough_value}')) {
        return String(link.valueMapping.defaultValue).replace('{passthrough_value}', String(rawValue !== undefined && rawValue !== null ? rawValue : ''));
      }
      return link.valueMapping.defaultValue;
    }
    return rawValue;
  }

  const { type, mapping, defaultValue } = link.valueMapping;

  try {
    for (const rule of mapping) {
      switch (type) {
        case 'exact':
          // eslint-disable-next-line eqeqeq
          if (String(rawValue) == String(rule.match)) {
            return rule.value;
          }
          break;
        case 'boolean': {
          const boolValue =
            rawValue === true ||
            String(rawValue).toLowerCase() === 'true' ||
            (typeof rawValue === 'number' && rawValue !== 0) ||
            String(rawValue) === '1';

          if (mapping && mapping.length >= 2) {
            return boolValue ? mapping[0].value : mapping[1].value;
          } else if (mapping && mapping.length === 1 && rule.match !== undefined) {
            // eslint-disable-next-line eqeqeq
            if (String(rawValue) == String(rule.match)) return rule.value;
          }
          break;
        }
        case 'range':
          if (typeof rawValue === 'number' &&
            rawValue >= (rule.min ?? -Infinity) &&
            rawValue < (rule.max ?? Infinity)) {
            return rule.value;
          }
          break;
        case 'threshold':
          if (typeof rawValue === 'number' && rule.threshold !== undefined && rawValue >= rule.threshold) {
            return rule.value;
          }
          break;
        default:
          console.warn(`applyValueMapping: Unsupported mapping type '${type}'`);
          break;
      }
    }

    if (defaultValue !== undefined) {
      if (String(defaultValue).includes('{passthrough_value}')) {
        return String(defaultValue).replace('{passthrough_value}', String(rawValue));
      }
      return defaultValue;
    }

    return rawValue;

  } catch (error) {
    console.error("Error applying value mapping:", error, { rawValue, link });
    return defaultValue !== undefined ? defaultValue : rawValue;
  }
}

// Helper to format display values
export function formatDisplayValue(
  value: any,
  linkFormat?: DataPointLink['format'],
  dataTypeFromDataPoint?: DataPoint['dataType']
): string {
  if (value === undefined || value === null) return '-';

  const format: DataPointLink['format'] = linkFormat || { type: 'string' };

  let effectiveFormatType = format.type;
  if (!effectiveFormatType && dataTypeFromDataPoint) {
    const dtLower = dataTypeFromDataPoint.toLowerCase();
    if (dtLower.includes('bool')) effectiveFormatType = 'boolean';
    else if (dtLower.includes('int') || dtLower.includes('float') || dtLower.includes('double') || dtLower.includes('byte')) effectiveFormatType = 'number';
    else if (dtLower.includes('date')) effectiveFormatType = 'dateTime';
    else effectiveFormatType = 'string';
  } else if (!effectiveFormatType) {
    if (typeof value === 'boolean') effectiveFormatType = 'boolean';
    else if (typeof value === 'number') effectiveFormatType = 'number';
    else if (value instanceof Date) effectiveFormatType = 'dateTime';
    else effectiveFormatType = 'string';
  }


  try {
    switch (effectiveFormatType) {
      case 'number':
        const num = Number(value);
        if (isNaN(num)) return String(value);

        const options: Intl.NumberFormatOptions = {};
        if (format.precision !== undefined && Number.isFinite(format.precision)) {
          options.minimumFractionDigits = format.precision;
          options.maximumFractionDigits = format.precision;
        } else if (dataTypeFromDataPoint?.toLowerCase().includes('int')) {
          options.minimumFractionDigits = 0;
          options.maximumFractionDigits = 0;
        }

        let formattedValue = num.toLocaleString(undefined, options);
        if (format.prefix) formattedValue = format.prefix + formattedValue;
        if (format.suffix) formattedValue = formattedValue + format.suffix;
        return formattedValue;

      case 'boolean':
        const boolValue =
          value === true ||
          String(value).toLowerCase() === 'true' ||
          (typeof value === 'number' && value !== 0 && !isNaN(value)) ||
          String(value) === '1';
        return boolValue ? (format.trueLabel ?? 'True') : (format.falseLabel ?? 'False');

      case 'dateTime':
        try {
          const date = new Date(value);
          if (isNaN(date.getTime())) return String(value);

          if (!format.dateTimeFormat) return date.toLocaleString();
          if (format.dateTimeFormat) {
            return formatDate(date, format.dateTimeFormat);
          }
          return date.toISOString().substring(0, 19).replace("T", " ");

        } catch { return String(value); }

      case 'string':
      default:
        let strValue = String(value);
        if (format.prefix) strValue = `${format.prefix}${strValue}`;
        if (format.suffix) strValue = `${format.suffix}${strValue}`;
        return strValue;
    }
  } catch (error) {
    console.error("Error formatting value:", error, { value, format, dataTypeFromDataPoint });
    return String(value);
  }
}


export interface NodeDataForStyle extends BaseNodeData {
  styleConfig?: Record<string, any>;
}


interface ExtendedCSSProperties extends React.CSSProperties {
  [key: `--${string}`]: string;
}

export function getDerivedStyle(
  data: NodeDataForStyle | CustomFlowEdgeData,
  allDataPointsMetadatas: Record<string, DataPoint>,
  primaryOpcUaValues?: Record<string, string | number | boolean> | undefined | null,
  globalOpcUaNodeValues?: Record<string, string | number | boolean> | undefined | null
): ExtendedCSSProperties {
  const derivedStyle: ExtendedCSSProperties = {};
  if (!data.dataPointLinks) return derivedStyle;

  data.dataPointLinks.forEach(link => {
    const dpMetadata = allDataPointsMetadatas[link.dataPointId];
    if (!dpMetadata) return;

    const rawValue = getDataPointValue(link.dataPointId, allDataPointsMetadatas, primaryOpcUaValues, globalOpcUaNodeValues);

    // Process value (factor, expression, invert)
    const processedValue = processDataValue(rawValue, dpMetadata, link);

    let targetValue = applyValueMapping(processedValue, link);

    if (link.format && (typeof targetValue === 'number' || typeof targetValue === 'boolean')) {
      targetValue = formatDisplayValue(targetValue, link.format, dpMetadata.dataType);
    }


    if (targetValue !== undefined && targetValue !== null) {
      switch (link.targetProperty) {
        case 'fillColor':
        case 'backgroundColor':
          derivedStyle.backgroundColor = String(targetValue); break;
        case 'strokeColor':
        case 'borderColor':
          derivedStyle.borderColor = String(targetValue); break;
        case 'textColor':
        case 'color':
          derivedStyle.color = String(targetValue); break;
        case 'visible':
        case 'visibility':
          derivedStyle.display = targetValue === 'visible' || targetValue === true || String(targetValue).toLowerCase() === 'true' || Number(targetValue) > 0 ? undefined : 'none';
          break;
        case 'opacity':
          const opacityVal = parseFloat(String(targetValue));
          if (!isNaN(opacityVal)) derivedStyle.opacity = Math.max(0, Math.min(1, opacityVal));
          break;
        default:
          derivedStyle[`--${link.targetProperty}`] = String(targetValue);
          break;
      }
    }
  });

  return derivedStyle;
}

export function getDerivedPrimaryDisplay(
  data: NodeDataForStyle | CustomFlowEdgeData,
  allDataPointsMetadatas: Record<string, DataPoint>,
  primaryOpcUaValues?: Record<string, string | number | boolean> | undefined | null,
  globalOpcUaNodeValues?: Record<string, string | number | boolean> | undefined | null,
  targetPropertyForDisplay: string = 'value'
): string | null {
  const displayLink = data.dataPointLinks?.find(link => link.targetProperty === targetPropertyForDisplay);
  if (!displayLink) return null;

  const dpMetadata = allDataPointsMetadatas[displayLink.dataPointId];
  if (!dpMetadata) return null;

  const rawValue = getDataPointValue(displayLink.dataPointId, allDataPointsMetadatas, primaryOpcUaValues, globalOpcUaNodeValues);

  // Process value (factor, expression, invert)
  const processedValue = processDataValue(rawValue, dpMetadata, displayLink);

  const mappedValue = applyValueMapping(processedValue, displayLink);

  return formatDisplayValue(mappedValue, displayLink.format, dpMetadata.dataType);
}

// --- Text Measurement Utility ---
let sharedCanvasContext: CanvasRenderingContext2D | null = null;

function getCanvasContext(): CanvasRenderingContext2D {
  if (!sharedCanvasContext) {
    const canvas = document.createElement('canvas');
    sharedCanvasContext = canvas.getContext('2d');
  }
  if (!sharedCanvasContext) {
    console.error("Failed to get 2D canvas context for text measurement.");
    return {
      measureText: (text: string) => ({ width: text.length * 8, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 })
    } as unknown as CanvasRenderingContext2D;
  }
  return sharedCanvasContext;
}

interface TextMeasurementOptions {
  text: string;
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string | number;
  fontStyle?: string;
  padding?: string;
  lineHeightFactor?: number;
}

interface TextDimensions {
  width: number;
  height: number;
  padding: { top: number; right: number; bottom: number; left: number };
}

export function measureTextNode(options: TextMeasurementOptions): TextDimensions {
  const {
    text,
    fontFamily = 'Arial, sans-serif',
    fontSize = '14px',
    fontWeight = 'normal',
    fontStyle = 'normal',
    padding: paddingString = '4px',
    lineHeightFactor = 1.2,
  } = options;

  const ctx = getCanvasContext();
  ctx.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;

  const lines = text.split('\n');
  let maxWidth = 0;

  lines.forEach(line => {
    const metrics = ctx.measureText(line);
    if (metrics.width > maxWidth) {
      maxWidth = metrics.width;
    }
  });

  const numericFontSize = parseFloat(fontSize);
  if (isNaN(numericFontSize)) {
    console.warn(`measureTextNode: Invalid fontSize '${fontSize}'. Defaulting to 14px for height calc.`);
  }
  const singleLineHeight = (isNaN(numericFontSize) ? 14 : numericFontSize) * lineHeightFactor;
  const totalTextHeight = lines.length * singleLineHeight;

  const paddingValues = (paddingString || '0').split(' ').map(p => parseFloat(p));
  let parsedPadding = { top: 0, right: 0, bottom: 0, left: 0 };

  if (paddingValues.length === 1) {
    parsedPadding = { top: paddingValues[0], right: paddingValues[0], bottom: paddingValues[0], left: paddingValues[0] };
  } else if (paddingValues.length === 2) {
    parsedPadding = { top: paddingValues[0], right: paddingValues[1], bottom: paddingValues[0], left: paddingValues[1] };
  } else if (paddingValues.length === 3) {
    parsedPadding = { top: paddingValues[0], right: paddingValues[1], bottom: paddingValues[2], left: paddingValues[1] };
  } else if (paddingValues.length === 4) {
    parsedPadding = { top: paddingValues[0], right: paddingValues[1], bottom: paddingValues[2], left: paddingValues[3] };
  }

  Object.keys(parsedPadding).forEach(key => {
    const k = key as keyof typeof parsedPadding;
    if (isNaN(parsedPadding[k])) parsedPadding[k] = 0;
  });


  return {
    width: maxWidth + parsedPadding.left + parsedPadding.right,
    height: totalTextHeight + parsedPadding.top + parsedPadding.bottom,
    padding: parsedPadding,
  };
}

// === NEW FUNCTIONS FOR STANDARDIZED STYLING ===

import {
  Zap,
  ZapOff,
  AlertTriangle,
  XCircle,
  Info as InfoIcon,
  LucideIcon,
  Sun,
  Moon,
  BatteryCharging as BatteryChargingIcon,
  BatteryFull as BatteryFullIcon,
  BatteryMedium as BatteryMediumIcon,
  BatteryLow as BatteryLowIcon,
  BatteryWarning as BatteryWarningIcon,
  MinusCircle,
  Gauge,
  TabletsIcon,
  CircleDotIcon,
  CircleIcon as OpenCircleIcon,
  CheckCircle2,
  PlayCircle,
  StopCircle,
  Loader2,
  Plug,
  Unplug
} from 'lucide-react';

export interface NodeAppearance {
  icon: LucideIcon;
  iconColorVar: string;
  borderColorVar: string;
  textColorVar: string;
  statusTextColorVar: string;
  glowColorVar?: string;
  mainStatusColorVar: string;
  armColorVar?: string;
  animationClass?: string;
}

/**
 * Determines a standardized state string based on various inputs.
 * This helps decouple raw data from styling decisions.
 */
export function getStandardNodeState(
  processedStatus?: string | null,
  isEnergized?: boolean | null,
  isOpen?: boolean | null,
  customState?: string | null,
  panelOutputState?: 'PRODUCING_HIGH' | 'PRODUCING_MEDIUM' | 'PRODUCING_LOW' | 'IDLE_DAY' | 'IDLE_NIGHT' | null,
  batteryAction?: 'CHARGING' | 'DISCHARGING' | 'IDLE' | null,
  socPercent?: number | null
): string {
  if (customState) return customState.toUpperCase();

  const statusUpper = processedStatus?.toUpperCase();

  // Critical States
  if (statusUpper === 'FAULT' || statusUpper === 'TRIPPED' || statusUpper === 'ALARM' || statusUpper === 'FAILURE') return 'FAULT';
  if (socPercent !== null && socPercent !== undefined && socPercent < 10) return 'FAULT_VERY_LOW_SOC';

  // Warning States
  if (statusUpper === 'WARNING' || statusUpper === 'WARN') return 'WARNING';
  if (socPercent !== null && socPercent !== undefined && socPercent < 20) return 'WARNING_LOW_SOC';

  // Transient States
  if (statusUpper === 'STARTING' || statusUpper === 'SYNCING') return 'STARTING';
  if (statusUpper === 'STOPPING') return 'STOPPING';

  // Panel States
  if (panelOutputState) return panelOutputState;

  // Battery States
  if (batteryAction) {
    if (batteryAction === 'CHARGING') return 'CHARGING';
    if (batteryAction === 'DISCHARGING') return 'DISCHARGING';
    if (batteryAction === 'IDLE') return 'IDLE_BATTERY';
  }

  // Grid/Connection States
  if (statusUpper === 'CONNECTED' || statusUpper === 'GRID_TIED') return 'CONNECTED';
  if (statusUpper === 'ISLANDED') return 'ISLANDED';
  if (statusUpper === 'DISCONNECTED') return 'DISCONNECTED';

  // Fallback Critical/Warning checks if status string wasn't caught above
  if (statusUpper?.includes('FAULT') || statusUpper?.includes('TRIPPED') || statusUpper?.includes('ALARM')) return 'FAULT';
  if (statusUpper?.includes('WARN')) return 'WARNING';

  // Offline/Standby
  if (statusUpper === 'OFFLINE' || statusUpper === 'UNAVAILABLE' || statusUpper === 'DISABLED' || statusUpper === 'DEAD') return 'OFFLINE';
  if (statusUpper === 'STANDBY' || statusUpper === 'IDLE' || statusUpper === 'READY') return 'STANDBY';

  // Breaker/Switch Specific
  if (isOpen !== null && isOpen !== undefined) {
    if (isEnergized === false && !statusUpper) return 'DEENERGIZED_OPEN';
    if (isEnergized === true && isOpen === false) return 'ENERGIZED_CLOSED';
    if (isEnergized === true && isOpen === true) return 'ENERGIZED_OPEN';
    if (isEnergized === false && isOpen === false) return 'DEENERGIZED_CLOSED';
    return isOpen ? 'NOMINAL_OPEN' : 'NOMINAL_CLOSED';
  }

  // Generic Energization
  if (isEnergized === true) return 'ENERGIZED';
  if (isEnergized === false) return 'DEENERGIZED';

  // Running/Active
  if (statusUpper === 'NOMINAL' || statusUpper === 'NORMAL' || statusUpper === 'OK' || statusUpper === 'RUNNING' || statusUpper === 'ACTIVE' || statusUpper === 'ON' || statusUpper === 'CLOSED') return 'NOMINAL';

  return 'UNKNOWN';
}

export function getStandardStatusText(standardState: string): string {
  switch (standardState) {
    case 'FAULT': return 'FAULT';
    case 'FAULT_VERY_LOW_SOC': return 'CRITICAL BATTERY';
    case 'WARNING': return 'WARNING';
    case 'WARNING_LOW_SOC': return 'LOW BATTERY';
    case 'STARTING': return 'STARTING';
    case 'STOPPING': return 'STOPPING';
    case 'PRODUCING_HIGH': return 'PRODUCING';
    case 'PRODUCING_MEDIUM': return 'PRODUCING';
    case 'PRODUCING_LOW': return 'LOW OUTPUT';
    case 'IDLE_DAY': return 'IDLE';
    case 'IDLE_NIGHT': return 'NIGHT';
    case 'CHARGING': return 'CHARGING';
    case 'DISCHARGING': return 'DISCHARGING';
    case 'IDLE_BATTERY': return 'IDLE';
    case 'CONNECTED': return 'CONNECTED';
    case 'ISLANDED': return 'ISLANDED';
    case 'DISCONNECTED': return 'DISCONNECTED';
    case 'OFFLINE': return 'OFFLINE';
    case 'STANDBY': return 'STANDBY';
    case 'DEENERGIZED_OPEN': return 'OPEN';
    case 'ENERGIZED_CLOSED': return 'CLOSED';
    case 'ENERGIZED_OPEN': return 'OPEN';
    case 'DEENERGIZED_CLOSED': return 'CLOSED';
    case 'NOMINAL_OPEN': return 'OPEN';
    case 'NOMINAL_CLOSED': return 'CLOSED';
    case 'ENERGIZED': return 'ON';
    case 'DEENERGIZED': return 'OFF';
    case 'NOMINAL': return 'RUNNING';
    case 'UNKNOWN': return 'UNKNOWN';
    default: return standardState.replace(/_/g, ' ');
  }
}

/**
 * Returns an appearance object based on the standardized state.
 */
export function getNodeAppearanceFromState(standardState: string, elementType?: string): NodeAppearance {
  const defaultNodeText = 'var(--sld-color-text)';

  // Common Colors
  const cFault = 'var(--sld-color-fault)';
  const cWarning = 'var(--sld-color-warning)';
  const cNominal = 'var(--sld-color-nominal)'; // Greenish usually
  const cEnergized = 'var(--sld-color-energized)'; // Often same as nominal or specific color
  const cStandby = 'var(--sld-color-standby)'; // Blue/Gray
  const cDeenergized = 'var(--sld-color-deenergized)'; // Gray
  const cAccent = 'var(--sld-color-accent)';

  // Battery Colors
  const cCharging = 'var(--sld-color-charging)';
  const cDischarging = 'var(--sld-color-discharging)';
  const cBatLow = 'var(--sld-color-battery-low)';
  const cBatCrit = 'var(--sld-color-battery-critical)';
  const cBatIdle = 'var(--sld-color-battery-idle)';

  switch (standardState) {
    // === ERROR / WARNING ===
    case 'FAULT':
      return {
        icon: XCircle,
        iconColorVar: cFault,
        borderColorVar: cFault,
        textColorVar: defaultNodeText,
        statusTextColorVar: cFault,
        glowColorVar: cFault,
        mainStatusColorVar: cFault,
        animationClass: 'animate-pulse'
      };
    case 'FAULT_VERY_LOW_SOC':
      return {
        icon: BatteryWarningIcon,
        iconColorVar: cBatCrit,
        borderColorVar: cBatCrit,
        textColorVar: defaultNodeText,
        statusTextColorVar: cBatCrit,
        glowColorVar: cBatCrit,
        mainStatusColorVar: cBatCrit,
        animationClass: 'animate-pulse'
      };
    case 'WARNING':
      return {
        icon: AlertTriangle,
        iconColorVar: cWarning,
        borderColorVar: cWarning,
        textColorVar: defaultNodeText,
        statusTextColorVar: cWarning,
        glowColorVar: cWarning,
        mainStatusColorVar: cWarning,
        animationClass: 'animate-pulse'
      };
    case 'WARNING_LOW_SOC':
      return {
        icon: BatteryLowIcon,
        iconColorVar: cBatLow,
        borderColorVar: cBatLow,
        textColorVar: defaultNodeText,
        statusTextColorVar: cBatLow,
        glowColorVar: cBatLow,
        mainStatusColorVar: cBatLow,
        animationClass: 'animate-pulse'
      };

    // === TRANSIENT ===
    case 'STARTING':
      return {
        icon: Loader2,
        iconColorVar: cAccent,
        borderColorVar: cAccent,
        textColorVar: defaultNodeText,
        statusTextColorVar: cAccent,
        glowColorVar: cAccent,
        mainStatusColorVar: cAccent,
        animationClass: 'animate-spin'
      };
    case 'STOPPING':
      return {
        icon: Loader2,
        iconColorVar: cWarning,
        borderColorVar: cWarning,
        textColorVar: defaultNodeText,
        statusTextColorVar: cWarning,
        glowColorVar: cWarning,
        mainStatusColorVar: cWarning,
        animationClass: 'animate-spin' // Could reverse spin in CSS if desired
      };

    // === PANEL ===
    case 'PRODUCING_HIGH':
    case 'PRODUCING_MEDIUM':
      return {
        icon: Sun,
        iconColorVar: cEnergized,
        borderColorVar: cEnergized,
        textColorVar: defaultNodeText,
        statusTextColorVar: cEnergized,
        glowColorVar: cEnergized,
        mainStatusColorVar: cEnergized,
        animationClass: 'animate-pulse-slow' // Slow pulse for production
      };
    case 'PRODUCING_LOW':
      return {
        icon: Sun,
        iconColorVar: cStandby,
        borderColorVar: cStandby,
        textColorVar: defaultNodeText,
        statusTextColorVar: cStandby,
        mainStatusColorVar: cStandby,
      };
    case 'IDLE_DAY':
    case 'IDLE_NIGHT':
      return {
        icon: standardState === 'IDLE_NIGHT' ? Moon : Sun,
        iconColorVar: cDeenergized,
        borderColorVar: cDeenergized,
        textColorVar: defaultNodeText,
        statusTextColorVar: cDeenergized,
        mainStatusColorVar: cDeenergized,
      };

    // === BATTERY ===
    case 'CHARGING':
      return {
        icon: BatteryChargingIcon,
        iconColorVar: cCharging,
        borderColorVar: cCharging,
        textColorVar: defaultNodeText,
        statusTextColorVar: cCharging,
        glowColorVar: cCharging,
        mainStatusColorVar: cCharging,
        animationClass: 'animate-pulse'
      };
    case 'DISCHARGING':
      return {
        icon: Zap,
        iconColorVar: cDischarging,
        borderColorVar: cDischarging,
        textColorVar: defaultNodeText,
        statusTextColorVar: cDischarging,
        glowColorVar: cDischarging,
        mainStatusColorVar: cDischarging,
      };
    case 'IDLE_BATTERY':
      return {
        icon: BatteryMediumIcon,
        iconColorVar: cBatIdle,
        borderColorVar: cBatIdle,
        textColorVar: defaultNodeText,
        statusTextColorVar: cBatIdle,
        mainStatusColorVar: cBatIdle,
      };

    // === GRID / CONNECTION ===
    case 'CONNECTED':
      return {
        icon: Plug,
        iconColorVar: cEnergized,
        borderColorVar: cEnergized,
        textColorVar: defaultNodeText,
        statusTextColorVar: cEnergized,
        mainStatusColorVar: cEnergized,
      };
    case 'ISLANDED':
      return {
        icon: Unplug,
        iconColorVar: cWarning,
        borderColorVar: cWarning,
        textColorVar: defaultNodeText,
        statusTextColorVar: cWarning,
        mainStatusColorVar: cWarning,
      };
    case 'DISCONNECTED':
      return {
        icon: Unplug,
        iconColorVar: cDeenergized,
        borderColorVar: cDeenergized,
        textColorVar: defaultNodeText,
        statusTextColorVar: cDeenergized,
        mainStatusColorVar: cDeenergized,
      };

    // === STANDARD STATES ===
    case 'OFFLINE':
    case 'DEENERGIZED':
    case 'DEENERGIZED_OPEN':
    case 'DEENERGIZED_CLOSED':
      return {
        icon: elementType === SLDElementType.Breaker ? OpenCircleIcon : ZapOff,
        iconColorVar: cDeenergized,
        borderColorVar: cDeenergized,
        textColorVar: defaultNodeText,
        statusTextColorVar: cDeenergized,
        mainStatusColorVar: cDeenergized,
        armColorVar: cDeenergized,
      };

    case 'STANDBY':
      return {
        icon: InfoIcon,
        iconColorVar: cStandby,
        borderColorVar: cStandby,
        textColorVar: defaultNodeText,
        statusTextColorVar: cStandby,
        mainStatusColorVar: cStandby,
      };

    case 'ENERGIZED':
    case 'NOMINAL':
    case 'ENERGIZED_CLOSED':
    case 'NOMINAL_CLOSED':
      {
        let icon = Zap;
        let anim = '';
        if (elementType === SLDElementType.Generator) { icon = PlayCircle; anim = 'animate-spin-slow'; } // Custom for Gen
        else if (elementType === SLDElementType.Meter) icon = TabletsIcon;
        else if (elementType === SLDElementType.Contactor) icon = CircleDotIcon;
        else if (elementType === SLDElementType.Fuse) icon = MinusCircle;

        return {
          icon: icon,
          iconColorVar: cEnergized,
          borderColorVar: cEnergized,
          textColorVar: defaultNodeText,
          statusTextColorVar: cEnergized,
          mainStatusColorVar: cEnergized,
          armColorVar: cEnergized,
          animationClass: anim
        };
      }

    case 'ENERGIZED_OPEN':
    case 'NOMINAL_OPEN':
      return {
        icon: elementType === SLDElementType.Contactor ? OpenCircleIcon : ZapOff,
        iconColorVar: cNominal,
        borderColorVar: cNominal,
        textColorVar: defaultNodeText,
        statusTextColorVar: cNominal,
        mainStatusColorVar: cNominal,
        armColorVar: cDeenergized,
      };

    case 'UNKNOWN':
    default:
      return {
        icon: InfoIcon,
        iconColorVar: cDeenergized,
        borderColorVar: cDeenergized,
        textColorVar: defaultNodeText,
        statusTextColorVar: cDeenergized,
        mainStatusColorVar: cDeenergized,
      };
  }
}
