
"use client";

import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import {
  ComposedChart,
  BarChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import {
  motion,
  AnimatePresence,
  useSpring,
  useTransform,
} from "framer-motion";
import { NodeData } from "@/app/DashboardData/dashboardInterfaces";
import { DataPoint } from "@/config/dataPoints";
import { useTheme } from "next-themes";
import { useAppStore } from "@/stores/appStore"; // ADDED
import {
  Loader2,
  Zap,
  ShoppingCart,
  Send,
  Leaf,
  AlertTriangleIcon,
  Wind,
  Sun,
  CloudSun,
  CloudMoon,
  Moon,
  BatteryCharging,
  BatteryFull,
  Battery,
  Home,
  Factory,
  Building,
  Waves,
  Thermometer,
  Gauge,
  Activity,
  Server,
  Cloud,
  Cog,
  Plug,
  Scale,
  type LucideIcon,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Radio,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { startOfDay, endOfDay, isToday, getTime, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, format } from "date-fns";

const iconMap: Record<string, LucideIcon> = {
  Zap,
  Wind,
  Sun,
  CloudSun,
  CloudMoon,
  Moon,
  BatteryCharging,
  BatteryFull,
  Battery,
  PlugZap: Plug,
  Plug,
  ShoppingCart,
  Home,
  Factory,
  Building,
  Waves,
  Thermometer,
  Gauge,
  Activity,
  Send,
  Server,
  Cloud,
  Cog,
};

import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  PowerTimelineGraphConfig,
  TimelineSeries,
} from "./PowerTimelineGraphConfigurator";

export type PowerUnit = "W" | "kW" | "MW" | "GW";
export type TimeScale =
  | "1d"
  | "7d"
  | "30d"
  | "1mo"
  | "1y"
  | "custom";


const POWER_PRECISION: Record<PowerUnit, number> = {
  W: 0,
  kW: 2,
  MW: 3,
  GW: 4,
};
const MAX_POINTS_FOR_RECHARTS = 1200;

const AnimatedNumber = ({
  value,
  precision,
}: {
  value: number;
  precision: number;
}) => {
  const spring = useSpring(value, { mass: 0.8, stiffness: 100, damping: 20 });
  const display = useTransform(spring, (current) =>
    parseFloat(current.toFixed(precision))
  );
  useEffect(() => {
    spring.set(value);
  }, [spring, value]);
  return <motion.span>{display}</motion.span>;
};

type ChartDataPoint = {
  timestamp: number;
  [key: string]: number;
};

interface PowerTimelineGraphProps {
  // nodeValues: NodeData; // REMOVED
  allPossibleDataPoints: DataPoint[];
  config: PowerTimelineGraphConfig;
  timeScale: TimeScale;
  isLiveSourceAvailable?: boolean;
  useDemoDataSource?: boolean;
  useWindDemoDataSource?: boolean;
  selectedDate?: Date;
  onLiveModeClick?: () => void;
  customRange?: { start: Date; end: Date; delay?: number } | null;
  activeTab: "power" | "energy";
}

const timeScaleConfig: Record<
  TimeScale,
  { durationMs: number; liveUpdateIntervalMs: number; tickInterval: number; maxPoints?: number }
> = {
  "1d": {
    durationMs: 24 * 60 * 60 * 1000,
    liveUpdateIntervalMs: 2000,
    tickInterval: 4 * 60 * 60 * 1000,
    maxPoints: 2000,
  },
  "7d": {
    durationMs: 7 * 24 * 60 * 60 * 1000,
    liveUpdateIntervalMs: 60000,
    tickInterval: 1 * 24 * 60 * 60 * 1000,
    maxPoints: 1000,
  },
  "30d": {
    durationMs: 30 * 24 * 60 * 60 * 1000,
    liveUpdateIntervalMs: 60000,
    tickInterval: 5 * 24 * 60 * 60 * 1000,
    maxPoints: 1000,
  },
  "1mo": {
    durationMs: 30 * 24 * 60 * 60 * 1000,
    liveUpdateIntervalMs: 60000,
    tickInterval: 2 * 24 * 60 * 60 * 1000,
    maxPoints: 1000,
  },
  "1y": {
    durationMs: 365 * 24 * 60 * 60 * 1000,
    liveUpdateIntervalMs: 60000,
    tickInterval: 30 * 24 * 60 * 60 * 1000,
    maxPoints: 1000,
  },
  "custom": {
    durationMs: 24 * 60 * 60 * 1000,
    liveUpdateIntervalMs: 60000,
    tickInterval: 4 * 60 * 60 * 1000,
    maxPoints: 2000,
  },
};

const unitToFactorMap: Record<PowerUnit | string, number> = {
  W: 1,
  kW: 1000,
  MW: 1000000,
  GW: 1000000000,
};

const isPowerUnit = (unit?: string): boolean => {
  if (!unit) return false;
  return ["W", "kW", "MW", "GW"].includes(unit);
};

const convertToWatts = (v: number, u?: string): number => {
  if (typeof v !== "number" || !isFinite(v)) return 0;
  if (!u || !u.trim()) return v;
  const unitClean = u.trim();
  const factor = unitToFactorMap[unitClean as PowerUnit];
  return factor !== undefined ? v * factor : v;
};

const convertFromWatts = (v: number, targetUnit: string): number => {
  if (typeof v !== "number" || !isFinite(v)) return 0;
  if (unitToFactorMap[targetUnit]) {
    return v / unitToFactorMap[targetUnit];
  }
  return v;
};

// Helper to parse backend timestamp
// Now simply handles ISO strings or numbers from Proxy
function parseBackendTimestamp(dateStr: string | number): number {
  if (typeof dateStr === 'number') return dateStr;
  if (!dateStr) return NaN;
  
  try {
    if (typeof dateStr === 'string') {
      if (dateStr.includes("/")) {
        // Format: "15/02/2026 18:00:00.000" (DD/MM/YYYY)
        const [datePart, timePart] = dateStr.trim().split(" ");
        const [day, month, year] = datePart.split("/");
        
        if (!day || !month || !year) return NaN;

        const [time, ms = "0"] = (timePart || "00:00:00").split(".");
        const [hours, minutes, seconds] = time.split(":");

        const d = new Date(
          parseInt(year, 10),
          parseInt(month, 10) - 1,
          parseInt(day, 10),
          parseInt(hours || "0", 10),
          parseInt(minutes || "0", 10),
          parseInt(seconds || "0", 10),
          parseInt(ms || "0", 10)
        );
        return d.getTime();
      } else if (dateStr.includes("T") || dateStr.includes("-")) {
        const t = new Date(dateStr).getTime();
        if (!isNaN(t)) return t;
      }
    }
    const t = new Date(dateStr).getTime();
    return isNaN(t) ? NaN : t;
  } catch (e) {
    console.error("Failed to parse timestamp in frontend:", dateStr, e);
    return NaN;
  }
};

const aggregateData = (data: ChartDataPoint[], timeScale: TimeScale, seriesIds: string[], customDelay?: number): ChartDataPoint[] => {
  if (data.length === 0) return [];
  if (!['1d', '7d', '30d', '1mo', '1y', 'custom'].includes(timeScale)) return data;

  const aggregated: Record<string, ChartDataPoint> = {};

  // For 1d, 7d, 30d/1mo, 1y, custom, we want to ensure buckets are correctly initialized
  // especially for spare historical data.
  
  const aggregatedSums: Record<string, { count: number, sums: Record<string, number>, timestamp: number, firstPoint?: ChartDataPoint, lastPoint?: ChartDataPoint }> = {};
  const sortedData = [...data].sort((a, b) => a.timestamp - b.timestamp);

  sortedData.forEach(point => {
    const date = new Date(point.timestamp);
    let key = "";
    let normalizedTimestamp = 0;

    if (timeScale === '1d' || (timeScale === 'custom' && !customDelay)) {
      const d = new Date(date);
      d.setMinutes(0, 0, 0);
      normalizedTimestamp = d.getTime();
      key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`;
    } else if (timeScale === 'custom' && customDelay) {
      // Use customDelay (in minutes) for bucketing
      const ms = customDelay * 60 * 1000;
      normalizedTimestamp = Math.floor(date.getTime() / ms) * ms;
      key = `custom-${normalizedTimestamp}`;
    } else if (timeScale === '7d' || timeScale === '30d' || timeScale === '1mo') {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      normalizedTimestamp = d.getTime();
      key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    } else if (timeScale === '1y') {
      const d = new Date(date);
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      normalizedTimestamp = d.getTime();
      key = `${d.getFullYear()}-${d.getMonth()}`;
    }

    if (!aggregatedSums[key]) {
      aggregatedSums[key] = { count: 0, sums: {}, timestamp: normalizedTimestamp, firstPoint: point, lastPoint: point };
    }

    aggregatedSums[key].count++;
    aggregatedSums[key].lastPoint = point; // Update last point
    
    seriesIds.forEach(id => {
      if (point[id] !== undefined) {
        // For energy counters which only increase, we might want max instead of average,
        // but for now, average is safer for mixed series. 
        // We'll use Max for energy series detection later if needed.
        if (!aggregatedSums[key].sums[id]) aggregatedSums[key].sums[id] = 0;
        aggregatedSums[key].sums[id] += point[id];
      }
    });
  });

  Object.values(aggregatedSums).forEach(item => {
    const result: ChartDataPoint = { timestamp: item.timestamp };
    seriesIds.forEach(id => {
      if (timeScale === '1y') {
        if (item.firstPoint && item.lastPoint && item.firstPoint[id] !== undefined && item.lastPoint[id] !== undefined) {
          result[id] = item.lastPoint[id] - item.firstPoint[id];
        } else {
          result[id] = 0;
        }
      } else {
        if (item.sums[id] !== undefined) {
          // Use the sum directly (not average) — each bucket represents the total value for that period
          result[id] = item.sums[id];
        }
      }
    });

    const d = new Date(item.timestamp);
    let key = "";
    if (timeScale === '1d' || (timeScale === 'custom' && !customDelay)) key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`;
    else if (timeScale === 'custom' && customDelay) key = `custom-${item.timestamp}`;
    else if (timeScale === '7d' || timeScale === '30d' || timeScale === '1mo') key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    else if (timeScale === '1y') key = `${d.getFullYear()}-${d.getMonth()}`;

    aggregated[key] = { ...aggregated[key], ...result };
  });

  return Object.values(aggregated).sort((a, b) => a.timestamp - b.timestamp);
};

// Fill missing date buckets with zero so every X-axis date always has a bar
const fillMissingBuckets = (
  data: ChartDataPoint[],
  timeScale: TimeScale,
  startTime: number,
  endTime: number,
  seriesIds: string[],
  customDelay?: number
): ChartDataPoint[] => {
  const dataMap = new Map<number, ChartDataPoint>();
  data.forEach(p => dataMap.set(p.timestamp, p));

  const buckets: number[] = [];

  if (timeScale === '1d') {
    // Hourly buckets
    const start = new Date(startTime);
    start.setMinutes(0, 0, 0);
    for (let t = start.getTime(); t <= endTime; t += 60 * 60 * 1000) {
      buckets.push(t);
    }
  } else if (timeScale === '7d' || timeScale === '30d' || timeScale === '1mo') {
    // Daily buckets
    const start = new Date(startTime);
    start.setHours(0, 0, 0, 0);
    for (let t = start.getTime(); t <= endTime; t += 24 * 60 * 60 * 1000) {
      buckets.push(t);
    }
  } else if (timeScale === '1y') {
    // Monthly buckets (1st of each month)
    const s = new Date(startTime);
    s.setDate(1);
    s.setHours(0, 0, 0, 0);
    let m = s.getMonth();
    let y = s.getFullYear();
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const d = new Date(y, m, 1, 0, 0, 0, 0);
      if (d.getTime() > endTime) break;
      buckets.push(d.getTime());
      m++;
      if (m > 11) { m = 0; y++; }
    }
  } else if (timeScale === 'custom' && customDelay) {
    const ms = customDelay * 60 * 1000;
    const start = Math.floor(startTime / ms) * ms;
    for (let t = start; t <= endTime; t += ms) {
      buckets.push(t);
    }
  }

  if (buckets.length === 0) return data;

  return buckets.map(ts => {
    const existing = dataMap.get(ts);
    if (existing) return existing;
    // No data for this bucket — create a zero-value entry
    const empty: ChartDataPoint = { timestamp: ts };
    seriesIds.forEach(id => { empty[id] = 0; });
    return empty;
  });
};



const historicalOnlyScales: TimeScale[] = ["1d", "7d", "30d", "1mo", "1y"];
const hybridScales: TimeScale[] = [];

const PowerTimelineGraph: React.FC<PowerTimelineGraphProps> = ({
  // nodeValues, // REMOVED
  allPossibleDataPoints,
  config,
  timeScale,
  isLiveSourceAvailable = true,
  useDemoDataSource = false,
  useWindDemoDataSource = false,
  selectedDate = new Date(),
  onLiveModeClick,
  customRange = null,
  activeTab, // LIFTED STATE
}) => {
  // Removed standard subscription to prevent global re-renders
  // const nodeValues = useAppStore((state) => state.opcUaNodeValues);

  const { series: timelineSeries } = config;
  const [chartData, setChartData] = useState<any[]>([]);
  const { resolvedTheme } = useTheme();

  const [isGraphReady, setIsGraphReady] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Zoom and Pan State
  const [customDomain, setCustomDomain] = useState<[number, number] | null>(
    null
  );
  const [isPanning, setIsPanning] = useState(false);
  const [lastPanX, setLastPanX] = useState<number | null>(null);

  // Hover State for Cards
  const [hoveredValues, setHoveredValues] = useState<Record<
    string,
    number
  > | null>(null);
  const [lockedValues, setLockedValues] = useState<Record<
    string,
    number
  > | null>(null);

  const chartRef = useRef<HTMLDivElement>(null);

  const [animationKey, setAnimationKey] = useState(Date.now());
  const [lastUpdatedDisplayTime, setLastUpdatedDisplayTime] =
    useState<string>("N/A");

  // Auto-refresh state
  const [lastRefreshTime, setLastRefreshTime] = useState<number>(Date.now());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const autoRefreshTimer = useRef<NodeJS.Timeout | null>(null);

  const [currentMode, setCurrentMode] = useState<"live" | "historical">("live");
  const [historicalViewTime, setHistoricalViewTime] = useState<number>(
    Date.now()
  );

  const dataBufferRef = useRef<ChartDataPoint[]>([]);
  const graphUpdateTimer = useRef<NodeJS.Timeout | null>(null);
  const fetchedHistoryRanges = useRef<{ start: number; end: number, delay?: number }[]>([]);

  // const [activeTab, setActiveTab] = useState<"power" | "energy">("power"); // REMOVED (Lifted)

  const [seriesVisibility, setSeriesVisibility] = useState<
    Record<string, boolean>
  >({});

  // Store units dynamically resolved from data (live or historical)
  const [dynamicSeriesUnits, setDynamicSeriesUnits] = useState<Record<string, string>>({});

  // Reset caches and loading states when configuration changes
  useEffect(() => {
    console.log("Timeline configuration changed. Resetting cache and buffer.");
    dataBufferRef.current = [];
    fetchedHistoryRanges.current = [];
    setDynamicSeriesUnits({});
    
    // Force reset of rendering states
    setIsGraphReady(false);
    setIsLoadingHistory(true);
    setChartData([]);
    
    // Increment animation key to force a fresh component mount/render if needed
    setAnimationKey(Date.now());
  }, [timelineSeries]);

  const getResolvedUnit = useCallback((series: TimelineSeries) => {
    // 1. Dynamic Unit from History/Live Data
    let unit = dynamicSeriesUnits[series.id];

    // Check underlying DP IDs if series ID didn't match
    if (!unit) {
      const firstDpId = series.dataSequence?.[0]?.id || series.dpIds?.[0];
      if (firstDpId) {
        unit = dynamicSeriesUnits[firstDpId];
      }
    }

    // 2. Prioritize Dynamic Unit > Manual Config > Static DP Config > Default "W"
    if (unit) return unit;
    if (series.unit) return series.unit;

    // Fallback to static data point definition
    const firstDpId = series.dataSequence?.[0]?.id || series.dpIds?.[0];
    if (firstDpId) {
      const dp = allPossibleDataPoints.find(d => d.id === firstDpId);
      if (dp && dp.unit) return dp.unit;
    }

    return "W";
  }, [dynamicSeriesUnits, allPossibleDataPoints]);



  const isSelectedDateToday = useMemo(
    () => isToday(selectedDate),
    [selectedDate]
  );

  // Mode switching effect
  useEffect(() => {
    if (timeScale === "1d") {
      if (isSelectedDateToday) {
        setCurrentMode("live");
      } else {
        setCurrentMode("historical");
      }
    } else if (hybridScales.includes(timeScale)) {
      setCurrentMode("live");
    } else {
      setCurrentMode("historical");
    }
    setCustomDomain(null);
    setHoveredValues(null);
    setLockedValues(null);
  }, [timeScale, isSelectedDateToday, customRange]); // ADDED customRange

  const calculateSeriesValue = useCallback(
    (series: TimelineSeries, valuesMap?: Record<string, number>, snapshotNodeValues?: NodeData): number => {
      let sequence = series.dataSequence;
      if (
        (!sequence || sequence.length === 0) &&
        series.dpIds &&
        series.dpIds.length > 0
      ) {
        sequence = series.dpIds.map((id) => ({ id, operator: "+" }));
      }

      if (!sequence || sequence.length === 0) return 0;

      let result = 0;

      sequence.forEach((item, index) => {
        const dp = allPossibleDataPoints.find((p) => p.id === item.id);
        let val = 0;

        if (valuesMap && dp && dp.id in valuesMap) {
          val = valuesMap[dp.id] || 0;
        } else if (snapshotNodeValues && dp) {
          const rawValueFromNode = snapshotNodeValues[dp.nodeId];
          let numericValue = 0;
          let unitForConversion = dp.unit;

          if (
            typeof rawValueFromNode === "object" &&
            rawValueFromNode !== null
          ) {
            if ("value" in rawValueFromNode) {
              const typedValue = rawValueFromNode as {
                value: unknown;
                unit?: string;
              };
              numericValue = Number(typedValue.value);
              if (typeof typedValue.unit === "string") {
                unitForConversion = typedValue.unit;
              }
            }
          } else if (typeof rawValueFromNode === "number") {
            numericValue = rawValueFromNode;
          }
          const factor = dp.factor || 1;
          let valueOfInterest = isFinite(numericValue)
            ? numericValue * factor
            : 0;
          val = convertToWatts(valueOfInterest, unitForConversion);
        } else if (useDemoDataSource) {
          val = 0;
        }

        if (index === 0) {
          result = val;
        } else {
          switch (item.operator) {
            case "+":
              result += val;
              break;
            case "-":
              result -= val;
              break;
            case "*":
              result *= val;
              break;
            case "/":
              result = val !== 0 ? result / val : 0;
              break;
            default:
              result += val;
          }
        }
      });

      const multiplier = series.multiplier || 1;
      result = result * multiplier;
      return series.invert ? result * -1 : result;
    },
    [allPossibleDataPoints, useDemoDataSource]
  );



  const fetchHistoricalData = useCallback(
    async (startTime: number, endTime: number) => {
      if (useDemoDataSource || useWindDemoDataSource) {
        setIsLoadingHistory(false);
        setIsInitialLoad(false);
        return;
      }

      const alreadyFetched = fetchedHistoryRanges.current.some(
        (r) => r.start <= startTime && r.end >= endTime
      );

      if (alreadyFetched && currentMode === "live") {
        return;
      }

      setIsLoadingHistory(true);

      try {
        const historyPointsMap = new Map<number, Record<string, number>>();
        const startStr = new Date(startTime).toISOString().slice(0, 19);
        const endStr = new Date(endTime).toISOString().slice(0, 19);

        const uniqueDpIds = new Set<string>();
        timelineSeries.forEach((s) => {
          if (s.dataSequence) {
            s.dataSequence.forEach((item) => uniqueDpIds.add(item.id));
          } else if (s.dpIds) {
            s.dpIds.forEach((id) => uniqueDpIds.add(id));
          }
        });

        const dpConfigs = Array.from(uniqueDpIds)
          .map((id) => allPossibleDataPoints.find((p) => p.id === id))
          .filter(Boolean) as DataPoint[];

        const rawDataCache: Record<
          string,
          { timestamp: number; value: number }[]
        > = {};

        // Fetch data for each data point
        const promises = dpConfigs.map(async (dpConfig) => {
          if (!dpConfig.nodeId) return;

          try {
            const isCustom = !!customRange;
            const customDelay = customRange?.delay;

            let url = `/api/proxy/history?nodeId=${encodeURIComponent(
              dpConfig.nodeId
            )}&start=${startStr}&end=${endStr}&timeScale=${timeScale}&unit=${encodeURIComponent(
              dpConfig.unit || ""
            )}`;

            if (isCustom) {
              url += `&custom=true`;
              if (customDelay !== undefined) {
                url += `&delay=${customDelay}`;
              }
            }

            console.log(`Fetching historical data for ${dpConfig.id}:`, url);

            const res = await fetch(url);

            if (res.status === 404) {
              console.warn(`No data available for ${dpConfig.name}`);
              return;
            }

            if (!res.ok) {
              console.warn(`Fetch failed for ${dpConfig.name}: ${res.status}`);
              return;
            }

            const json = await res.json();


            let unitFromHistory = "";
            let rawData = [];

            if (Array.isArray(json) && json.length > 0) {
              const metadata = json[0];
              if (metadata && typeof metadata === 'object' && 'unit' in metadata) {
                unitFromHistory = metadata.unit;
              }
              if (json.length > 1) {
                rawData = json.slice(1);
              }
            }


            if (unitFromHistory) {
              setDynamicSeriesUnits(prev => {

                if (prev[dpConfig.id] === unitFromHistory) return prev;
                return { ...prev, [dpConfig.id]: unitFromHistory };
              });
            }

            if (rawData.length > 0) {
              rawDataCache[dpConfig.id] = rawData.map((item: any) => {
                let val = Number(item.value) || 0;
                const factor = dpConfig.factor || 1;

                return {
                  timestamp: typeof item.timestamp === 'string' ? new Date(item.timestamp).getTime() : item.timestamp,
                  value: val * factor,
                };
              });

              console.log(
                `Got ${rawDataCache[dpConfig.id].length} points for ${dpConfig.name
                }`
              );
            }
          } catch (e) {
            console.warn(`History fetch failed for ${dpConfig.name}:`, e);
          }
        });
        await Promise.all(promises);

        // Efficiently combine data from all data points by timestamp
        const allTimestamps = new Set<number>();
        Object.values(rawDataCache).forEach((dataList) => {
          dataList.forEach((pt) => allTimestamps.add(pt.timestamp));
        });

        const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b);
        
        // Use a pointer-based approach to merge data for O(N + T) complexity
        const pointers: Record<string, number> = {};
        Object.keys(rawDataCache).forEach(dpId => pointers[dpId] = 0);

        const historyArray: ChartDataPoint[] = sortedTimestamps.map(ts => {
          const valuesAtTs: Record<string, number> = {};
          
          Object.keys(rawDataCache).forEach(dpId => {
            const list = rawDataCache[dpId];
            let ptr = pointers[dpId];
            
            // Move pointer to the best matching timestamp (within 2s window)
            // Since sortedTimestamps and list are both sorted, we just advance
            while (ptr < list.length && list[ptr].timestamp < ts - 2000) {
              ptr++;
            }
            
            if (ptr < list.length && Math.abs(list[ptr].timestamp - ts) < 2000) {
              valuesAtTs[dpId] = list[ptr].value;
              // Add raw value with prefix for Tooltip usage
              valuesAtTs[`dp_${dpId}`] = list[ptr].value;
            }
            pointers[dpId] = ptr;
          });

          const pointObj: ChartDataPoint = { timestamp: ts };
          
          // Map individual DP raw values into the point object
          Object.entries(valuesAtTs).forEach(([key, val]) => {
            pointObj[key] = val;
          });

          // Calculate series values using these data point values
          timelineSeries.forEach((series) => {
            pointObj[series.id] = calculateSeriesValue(series, valuesAtTs);
          });

          return pointObj;
        });

        console.log(`Processed ${historyArray.length} merged data points`);

        console.log(`Processed ${historyArray.length} data points`);

        if (historyArray.length > 0) {
          // Merge with existing data, avoiding duplicates
          const currentBuffer = dataBufferRef.current;
          const newPoints = historyArray;
          
          // Merge and sort by timestamp
          const combined = [...currentBuffer, ...newPoints].sort((a, b) => a.timestamp - b.timestamp);
          
          // De-duplicate: if duplicate timestamps, the one from newPoints (later in array) wins
          const unique: ChartDataPoint[] = [];
          for (let i = 0; i < combined.length; i++) {
            if (i === 0 || combined[i].timestamp !== combined[i-1].timestamp) {
              unique.push(combined[i]);
            } else {
              // Same timestamp: merge properties
              unique[unique.length - 1] = { ...unique[unique.length - 1], ...combined[i] };
            }
          }
          dataBufferRef.current = unique;
          setAnimationKey(Date.now());
        }

        // Always mark as fetched to prevent infinite retries
        fetchedHistoryRanges.current.push({ 
          start: startTime, 
          end: endTime, 
          delay: customRange?.delay 
        });

        setIsLoadingHistory(false);
        setIsInitialLoad(false);
        setIsGraphReady(true);
      } catch (error) {
        console.error("Failed to fetch historical data:", error);
        setIsLoadingHistory(false);
        setIsInitialLoad(false);
        setIsGraphReady(true);
      }
    },
    [
      timelineSeries,
      allPossibleDataPoints,
      useDemoDataSource,
      useWindDemoDataSource,
      timeScale,
      calculateSeriesValue,
      customRange,
    ]
  );

  // Trigger historical fetch
  useEffect(() => {
    const shouldFetch = timelineSeries.length > 0 && !useDemoDataSource;
    if (!shouldFetch) return;

    let viewStartTime: number;
    let viewEndTime: number;

    if (customRange) {
      viewStartTime = customRange.start.getTime();
      viewEndTime = customRange.end.getTime();
    } else if (timeScale === "1d") {
      viewStartTime = getTime(startOfDay(selectedDate));
      viewEndTime = isSelectedDateToday
        ? Date.now()
        : getTime(endOfDay(selectedDate));
    } else if (timeScale === "7d") {
      // Rolling 7 Days - shift start to midnight of the 7th day ago for full coverage
      const end = isSelectedDateToday ? Date.now() : getTime(endOfDay(selectedDate));
      viewEndTime = end;
      const d = new Date(end);
      d.setDate(d.getDate() - 6);
      d.setHours(0, 0, 0, 0);
      viewStartTime = d.getTime();
    } else if (timeScale === "30d") {
      // Rolling 30 days
      const end = isSelectedDateToday ? Date.now() : getTime(endOfDay(selectedDate));
      viewEndTime = end;
      viewStartTime = end - (30 * 24 * 60 * 60 * 1000);
    } else if (timeScale === "1mo") {
      viewStartTime = getTime(startOfMonth(selectedDate));
      viewEndTime = getTime(endOfMonth(selectedDate));
    } else if (timeScale === "1y") {
      viewStartTime = getTime(startOfYear(selectedDate));
      viewEndTime = getTime(endOfYear(selectedDate));
    } else {
      const currentConfig = timeScaleConfig[timeScale] || timeScaleConfig["1d"];
      const { durationMs } = currentConfig;
      viewEndTime = Date.now();
      viewStartTime = viewEndTime - durationMs;
    }

    // Unified fetch logic with cache check
    const isCached = fetchedHistoryRanges.current.some((r) => {
      // Allow for some tolerance (e.g. 1 minute) at the end time for live updates
      const endTolerance = currentMode === "live" ? 60000 : 0;
      const rangeMatch = r.start <= viewStartTime && r.end >= viewEndTime - endTolerance;
      const delayMatch = r.delay === customRange?.delay;
      return rangeMatch && delayMatch;
    });

    if (!isCached) {
      fetchHistoricalData(viewStartTime, viewEndTime);
    }
  }, [
    currentMode,
    historicalViewTime,
    timeScale,
    timelineSeries.length,
    useDemoDataSource,
    selectedDate,
    isSelectedDateToday,
    fetchHistoricalData,
    customRange, // ADDED
  ]);

  // Series Visibility initialization
  useEffect(() => {
    const initialVisibility: Record<string, boolean> = {};
    timelineSeries.forEach((s) => {
      initialVisibility[s.id] = s.visible;
    });
    setSeriesVisibility(initialVisibility);
  }, [timelineSeries]);

  const handleVisibilityToggle = (seriesId: string) => {
    setSeriesVisibility((prev) => ({ ...prev, [seriesId]: !prev[seriesId] }));
  };

  // Auto-refresh functionality - refresh every 1 minute in live mode
  const handleManualRefresh = useCallback(() => {
    if (currentMode === "live") {
      setIsRefreshing(true);
      setLastRefreshTime(Date.now());
      setAnimationKey(Date.now());
      // Trigger re-fetch by clearing history ranges
      fetchedHistoryRanges.current = [];
      setTimeout(() => setIsRefreshing(false), 1000);
    }
  }, [currentMode]);

  useEffect(() => {
    // Auto-refresh every 1 minute (60000ms) in live mode
    if (currentMode === "live" && !historicalOnlyScales.includes(timeScale)) {
      autoRefreshTimer.current = setInterval(() => {
        setLastRefreshTime(Date.now());
        setAnimationKey(Date.now());
        // Trigger re-fetch by clearing history ranges
        fetchedHistoryRanges.current = [];
      }, 5000); // 5 seconds

      return () => {
        if (autoRefreshTimer.current) {
          clearInterval(autoRefreshTimer.current);
          autoRefreshTimer.current = null;
        }
      };
    }
  }, [currentMode, timeScale, historicalOnlyScales]);

  const visibleSeries = useMemo(
    () => timelineSeries.filter((s) => seriesVisibility[s.id]),
    [timelineSeries, seriesVisibility]
  );
  const drawableSeries = useMemo(
    () => visibleSeries.filter((s) => s.drawOnGraph && s.role !== "gridFeed"),
    [visibleSeries]
  );



  const chartConfig = useMemo((): ChartConfig => {
    const dynamicConfig: ChartConfig = {
      netPower: {
        label: "Net Power",
        icon: Scale,
        color: "hsl(var(--chart-5))",
      },
    };
    timelineSeries.forEach((series) => {
      const LucideIcon = iconMap[series.icon] || Zap;
      dynamicConfig[series.id] = {
        label: series.name,
        color: series.color,
        icon: LucideIcon,
      };
    });
    return dynamicConfig;
  }, [timelineSeries]);

  const processDataPoint = useCallback(
    (
      timestamp: number,
      seriesValues: { [key: string]: number }
    ): ChartDataPoint => {
      return { timestamp, ...seriesValues };
    },
    []
  );

  const effectiveUseDemoData = useMemo(
    () =>
      (useDemoDataSource || useWindDemoDataSource) && currentMode === "live",
    [useDemoDataSource, useWindDemoDataSource, currentMode]
  );

  const effectiveIsLive = useMemo(() => {
    if (timeScale === "1d") {
      return isSelectedDateToday && isLiveSourceAvailable;
    }
    return (
      currentMode === "live" &&
      (isLiveSourceAvailable || effectiveUseDemoData) &&
      !historicalOnlyScales.includes(timeScale)
    );
  }, [
    currentMode,
    isLiveSourceAvailable,
    effectiveUseDemoData,
    timeScale,
    isSelectedDateToday,
  ]);

  const generateDemoValues = useCallback(() => {
    const now = new Date();
    const totalMinutesInDay = now.getHours() * 60 + now.getMinutes();
    const seriesValues: { [key: string]: number } = {};
    if (timelineSeries[0]) {
      const solarPotential = Math.sin(
        ((totalMinutesInDay - 6 * 60) * Math.PI) / (13 * 60)
      );
      const solarValueInWatts = Math.max(0, solarPotential * 25000);
      seriesValues[timelineSeries[0].id] = solarValueInWatts;
    }
    if (timelineSeries[1]) {
      const usageValueInWatts =
        (8 + Math.sin((totalMinutesInDay / 120) * Math.PI) * 4) * 1000;
      seriesValues[timelineSeries[1].id] = usageValueInWatts;
    }
    return seriesValues;
  }, [timelineSeries]);

  const currentData = useMemo(() => {
    const dpsAreConfigured =
      timelineSeries.length > 0 &&
      timelineSeries.some(
        (s) =>
          (s.dpIds && s.dpIds.length > 0) ||
          (s.dataSequence && s.dataSequence.length > 0)
      );
    const rawSeriesValues: { [key: string]: number } = {};


    let sourceValues: Record<string, number> | undefined;

    if (hoveredValues) {
      sourceValues = hoveredValues;
    } else if (lockedValues) {
      sourceValues = lockedValues;
    }

    if (sourceValues) {
      timelineSeries.forEach(series => {
        if (sourceValues![series.id] !== undefined) {
          rawSeriesValues[series.id] = sourceValues![series.id];
        } else {
          rawSeriesValues[series.id] = 0;
        }
      });
    } else if (currentMode === "historical" && chartData.length > 0) {
      const lastPointInView = chartData[chartData.length - 1];
      if (lastPointInView) {
        timelineSeries.forEach((series) => {
          rawSeriesValues[series.id] = lastPointInView[series.id] || 0;
        });
      }
    } else if (effectiveUseDemoData && dpsAreConfigured) {
      const lastDemoPoint =
        dataBufferRef.current[dataBufferRef.current.length - 1];
      if (lastDemoPoint && lastDemoPoint.timestamp > Date.now() - 5000) {
        timelineSeries.forEach((series) => {
          rawSeriesValues[series.id] = lastDemoPoint[series.id] || 0;
        });
      } else {
        const demo = generateDemoValues();
        timelineSeries.forEach((series) => {
          rawSeriesValues[series.id] = demo[series.id] || 0;
        });
      }
    } else if (
      effectiveIsLive &&
      dpsAreConfigured &&
      //   nodeValues &&
      //  Object.keys(nodeValues).length > 0
      true // We don't have reactive nodeValues here anymore, so we rely on what was buffered or just 0
    ) {
      // Ideally we'd peak at the store, but for "currentData" used for header display, 
      // we should probably just use the last point in the buffer if available, or fetch fresh.
      // Since this is a memo, it won't re-run just because store changed unless we subscribe.
      // But we explicitly REMOVED the subscription.
      // So valid strategy: Use the last point from `chartData` or `dataBufferRef`.
      const lastPt = dataBufferRef.current[dataBufferRef.current.length - 1];
      if (lastPt) {
        timelineSeries.forEach((series) => {
          rawSeriesValues[series.id] = lastPt[series.id] || 0;
        });
      } else {
        // Fallback: calculate from current store state (non-reactive read)
        const state = useAppStore.getState().opcUaNodeValues;
        timelineSeries.forEach((series) => {
          rawSeriesValues[series.id] = calculateSeriesValue(series, undefined, state);
        });
      }
    } else if (chartData.length > 0) {
      const pointSource = chartData[chartData.length - 1];
      timelineSeries.forEach((series) => {
        rawSeriesValues[series.id] = pointSource[series.id] || 0;
      });
    }

    timelineSeries.forEach((series) => {
      if (rawSeriesValues[series.id] === undefined) {
        rawSeriesValues[series.id] = 0;
      }
    });

    const displaySeriesValues: { [key: string]: number } = {};
    timelineSeries.forEach((series) => {
      const rawValue = rawSeriesValues[series.id];
      const displayUnit = getResolvedUnit(series);

      let displayValue = rawValue;
      if (isPowerUnit(displayUnit)) {
        displayValue = convertFromWatts(rawValue, displayUnit);
      }
      displaySeriesValues[series.id] = displayValue;
    });

    const totalGeneration = timelineSeries
      .filter((s) => s.role === "generation")
      .reduce((sum, s) => sum + (rawSeriesValues[s.id] || 0), 0);
    const totalUsage = timelineSeries
      .filter((s) => s.role === "usage")
      .reduce((sum, s) => sum + (rawSeriesValues[s.id] || 0), 0);
    const netPower = totalGeneration - totalUsage;

    return {
      displayValues: displaySeriesValues,
      rawValues: rawSeriesValues,
      metadata: { netPower, isSelfSufficient: netPower >= 0 },
    };
  }, [
    chartData, // this will update periodically
    timelineSeries,
    calculateSeriesValue,
    generateDemoValues,
    effectiveIsLive,
    effectiveUseDemoData,
    currentMode,
    hoveredValues,
    lockedValues,
  ]);

  const dpsAreConfigured =
    timelineSeries.length > 0 &&
    timelineSeries.some(
      (s) =>
        (s.dpIds && s.dpIds.length > 0) ||
        (s.dataSequence && s.dataSequence.length > 0)
    );

  // Move definition above effects that use it
  const isBarChartTimeScale = useMemo(() => 
    (activeTab === "energy" && ["1d", "7d", "1mo", "1y", "custom"].includes(timeScale) && !customDomain),
  [activeTab, timeScale, customDomain]);

  // --- MAIN LIVE UPDATE LOOP ---
  useEffect(() => {
    const updateAndRenderGraph = () => {
      const now = Date.now();
      let viewEndTime: number;
      let viewStartTime: number;

      if (customDomain) {
        viewStartTime = customDomain[0];
        viewEndTime = customDomain[1];
      } else if (customRange) {
        viewStartTime = customRange.start.getTime();
        viewEndTime = customRange.end.getTime();
      } else {
        if (timeScale === "1d") {
          viewStartTime = getTime(startOfDay(selectedDate));
          viewEndTime = isSelectedDateToday
            ? now
            : getTime(endOfDay(selectedDate));
        } else if (timeScale === "7d") {
          const end = isSelectedDateToday ? now : getTime(endOfDay(selectedDate));
          viewEndTime = end;
          const d = new Date(end);
          d.setDate(d.getDate() - 6);
          d.setHours(0, 0, 0, 0);
          viewStartTime = d.getTime();
        } else if (timeScale === "30d") {
          const end = isSelectedDateToday ? now : getTime(endOfDay(selectedDate));
          viewEndTime = end;
          viewStartTime = end - (30 * 24 * 60 * 60 * 1000);
        } else if (timeScale === "1mo") {
          viewStartTime = getTime(startOfMonth(selectedDate));
          viewEndTime = getTime(endOfMonth(selectedDate));
        } else if (timeScale === "1y") {
          viewStartTime = getTime(startOfYear(selectedDate));
          viewEndTime = getTime(endOfYear(selectedDate));
        } else {
          const config = timeScaleConfig[timeScale as TimeScale] || timeScaleConfig["1d"];
          if (currentMode === "live") {
            viewEndTime = now;
            viewStartTime = viewEndTime - config.durationMs;
          } else {
            viewEndTime = historicalViewTime;
            viewStartTime = viewEndTime - config.durationMs;
          }
        }
      }

      // 1. Data Ingestion (Poll Store or Generate Demo)
      if (effectiveIsLive && dpsAreConfigured && !customDomain) {
        if (effectiveUseDemoData) {
          const demoValues = generateDemoValues();
          dataBufferRef.current.push(processDataPoint(now, demoValues));
        } else {
          const currentState = useAppStore.getState().opcUaNodeValues;
          if (currentState && Object.keys(currentState).length > 0) {
            const seriesValues: { [key: string]: number } = {};
            timelineSeries.forEach((series) => {
              seriesValues[series.id] = calculateSeriesValue(series, undefined, currentState);
            });
            const lastPoint = dataBufferRef.current[dataBufferRef.current.length - 1];
            if (!lastPoint || now > lastPoint.timestamp) {
              dataBufferRef.current.push(processDataPoint(now, seriesValues));
            }
          }
        }

        // Buffer Trimming
        if (dataBufferRef.current.length > 5000) {
          dataBufferRef.current = dataBufferRef.current.slice(dataBufferRef.current.length - 5000);
        }
      }

      // 2. Prepare View Data
      let pointsInWindow = dataBufferRef.current.filter(
        (d) => d.timestamp >= viewStartTime && d.timestamp <= viewEndTime
      );

      // 3. Bar chart data processing
      if (isBarChartTimeScale && ["1d", "7d", "1mo", "1y", "custom"].includes(timeScale) && !customDomain) {
        const seriesIds = timelineSeries.map((s) => s.id);

        if (timeScale === '1y') {
          // 1y only: aggregate monthly (sum all readings per month)
          pointsInWindow = aggregateData(
            pointsInWindow,
            '1y',
            seriesIds,
            customRange?.delay
          );
        } else {
          // All other bar scales: do NOT summarize data.
          // Just snap each raw point's timestamp to its bucket boundary so bars align with X-axis ticks.
          pointsInWindow = pointsInWindow.map(p => {
            const d = new Date(p.timestamp);
            if (timeScale === '1d') {
              d.setMinutes(0, 0, 0); // snap to hour start
            } else {
              d.setHours(0, 0, 0, 0); // snap to day start
            }
            return { ...p, timestamp: d.getTime() };
          });

          // De-duplicate: if multiple raw points land on the same bucket, keep the last one
          const bucketMap = new Map<number, ChartDataPoint>();
          pointsInWindow.forEach(p => bucketMap.set(p.timestamp, p));
          pointsInWindow = Array.from(bucketMap.values()).sort((a, b) => a.timestamp - b.timestamp);
        }

        // Zero-fill: ensure every expected date bucket has a bar (missing = 0, not a gap)
        pointsInWindow = fillMissingBuckets(
          pointsInWindow,
          timeScale,
          viewStartTime,
          viewEndTime,
          seriesIds,
          customRange?.delay
        );
      } else {
        // Line chart: just sort, no downsampling
        pointsInWindow.sort((a, b) => a.timestamp - b.timestamp);
      }


      // 4. Render
      setChartData(pointsInWindow);
      if (pointsInWindow.length > 0 || currentMode === "historical") {
        setLastUpdatedDisplayTime(new Date().toLocaleTimeString());
      }
      if (!isGraphReady && dpsAreConfigured && (effectiveUseDemoData || effectiveIsLive || pointsInWindow.length > 0 || currentMode === "historical")) {
        setIsGraphReady(true);
      }
    };

    if (graphUpdateTimer.current) {
      clearInterval(graphUpdateTimer.current);
      graphUpdateTimer.current = null;
    }

    // Initial render / Historical render
    updateAndRenderGraph();

    // Set up live interval
    if (effectiveIsLive && !customDomain) {
      const enableLiveUpdate =
        (currentMode === "live" && !historicalOnlyScales.includes(timeScale)) ||
        (timeScale === ("1d" as TimeScale) && isSelectedDateToday);

      if (enableLiveUpdate) {
        const pollRate = timeScaleConfig[timeScale]?.liveUpdateIntervalMs || 2000;
        graphUpdateTimer.current = setInterval(updateAndRenderGraph, pollRate);
      }
    }

    return () => {
      if (graphUpdateTimer.current) {
        clearInterval(graphUpdateTimer.current);
        graphUpdateTimer.current = null;
      }
    };

  }, [
    effectiveIsLive,
    effectiveUseDemoData,
    dpsAreConfigured,
    timeScale,
    selectedDate,
    isSelectedDateToday,
    customDomain,
    activeTab,
    calculateSeriesValue,
    timelineSeries,
    processDataPoint,
    generateDemoValues,
    currentMode,
    historicalOnlyScales,
    isGraphReady,
    customRange, // ADDED
    isBarChartTimeScale, // ADDED
    animationKey, // ADDED to trigger immediate render after history fetch
  ]);

  // Zoom / Pan Logic
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();

      const config = timeScaleConfig[timeScale] || timeScaleConfig["1d"];
      const currentDuration = customDomain
        ? customDomain[1] - customDomain[0]
        : config.durationMs;

      // Zoom towards mouse logic
      const chartWidth = chartRef.current?.getBoundingClientRect().width || 1;
      const mouseX = e.nativeEvent.offsetX;
      const mouseRatio = Math.max(0, Math.min(1, mouseX / chartWidth));

      // Zoom Factor
      const zoomFactor = 0.1;
      const delta = e.deltaY > 0 ? 1 + zoomFactor : 1 - zoomFactor;

      const newDuration = Math.max(1000 * 10, currentDuration * delta); // Min 10 seconds
      const currentStart = customDomain
        ? customDomain[0]
        : (currentMode === "live" ? Date.now() : historicalViewTime) -
        config.durationMs;
      const currentEnd = customDomain
        ? customDomain[1]
        : currentMode === "live"
          ? Date.now()
          : historicalViewTime;

      // The time point under the mouse
      const pivotTime = currentStart + (currentEnd - currentStart) * mouseRatio;

      // New start and end keeping pivotTime at mouseRatio
      const newStart = pivotTime - newDuration * mouseRatio;
      const newEnd = pivotTime + newDuration * (1 - mouseRatio);

      setCustomDomain([newStart, newEnd]);
    },
    [customDomain, timeScale, currentMode, historicalViewTime]
  );

  const handleMouseDown = (e: any) => {
    if (e && e.activeLabel) {
      setIsPanning(true);
      setLastPanX(Number(e.activeLabel));
    }
  };

  const handleMouseMove = (e: any) => {
    // Handle Hover state update for top cards
    if (e && e.activePayload && e.activePayload.length > 0) {
      const payload = e.activePayload[0].payload;
      if (payload) {
        const hoverData: Record<string, number> = {};
        timelineSeries.forEach((s) => {
          if (payload[s.id] !== undefined) {
            hoverData[s.id] = payload[s.id];
          }
        });
        setHoveredValues(hoverData);
      }
    } else {
      setHoveredValues(null);
    }

    // Handle Pan
    if (isPanning && lastPanX !== null && e && e.activeLabel) {
      const currentX = Number(e.activeLabel);
      const deltaX = lastPanX - currentX;

      if (deltaX !== 0) {
        const currentConfig = timeScaleConfig[timeScale];
        let start, end;

        if (customDomain) {
          start = customDomain[0];
          end = customDomain[1];
        } else {
          end = Date.now();
          start = end - currentConfig.durationMs;
        }

        // Constraints: Don't pan too far into future (e.g. 1 hour past now)
        const futureLimit = Date.now() + 1000 * 60 * 60;
        if (end + deltaX > futureLimit) {
          // Clamp
          return;
        }

        setCustomDomain([start + deltaX, end + deltaX]);
        setLastPanX(currentX); // Update ref point for smooth drag
      }
    }
  };

  const handleChartClick = (e: any) => {
    if (e && e.activePayload && e.activePayload.length > 0) {
      const payload = e.activePayload[0].payload;
      if (payload) {
        const newLocked: Record<string, number> = {};
        timelineSeries.forEach((s) => {
          if (payload[s.id] !== undefined) {
            newLocked[s.id] = payload[s.id];
          }
        });
        setLockedValues(newLocked);
      }
    } else {
      setLockedValues(null);
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setLastPanX(null);
  };

  const handleMouseLeave = () => {
    setIsPanning(false);
    setLastPanX(null);
    setHoveredValues(null); // Clear hover state
  };

  const formatXAxisTick = useCallback(
    (value: any, index: number): string => {
      const ts = Number(value);
      const date = new Date(ts);

      if (timeScale === "1y") {
        return format(date, "MMM");
      }
      if (timeScale === "1mo") {
        return format(date, "d");
      }
      if (timeScale === "7d") {
        return format(date, "MMM d");
      }

      const optionsBase: Intl.DateTimeFormatOptions = {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      };

      if (["1d"].includes(timeScale) && !customDomain) {
        return date.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
      }

      // Default or custom range: show MMM d, yyyy or just MMM d
      return format(date, "MMM d");
    },
    [timeScale, customDomain, customRange]
  );



  const xAxisTicks = useMemo(() => {
    let viewStartTime: number, viewEndTime: number;
    if (customDomain) {
      viewStartTime = customDomain[0];
      viewEndTime = customDomain[1];
    } else if (customRange) {
      viewStartTime = customRange.start.getTime();
      viewEndTime = customRange.end.getTime();
    } else {
      if (timeScale === "7d") {
        const now = Date.now();
        const end = isSelectedDateToday ? now : getTime(endOfDay(selectedDate));
        const ticks: number[] = [];
        const startDate = new Date(end);
        startDate.setDate(startDate.getDate() - 6);
        startDate.setHours(0, 0, 0, 0);

        for (let i = 0; i <= 6; i++) {
          const d = new Date(startDate);
          d.setDate(d.getDate() + i);
          ticks.push(d.getTime());
        }
        return ticks;
      }

      if (timeScale === "1mo") {
        viewStartTime = getTime(startOfMonth(selectedDate));
        viewEndTime = getTime(endOfMonth(selectedDate));

        const ticks: number[] = [];
        const start = new Date(viewStartTime);
        const currentMonth = start.getMonth();
        const currentYear = start.getFullYear();

        // Show ticks for specific days
        const targetDays = [1, 5, 10, 15, 20, 25, 30];

        targetDays.forEach(day => {
          const scaleDate = new Date(currentYear, currentMonth, day);
          scaleDate.setHours(0, 0, 0, 0); // Normalize

          // Provide tick only if date is valid for this month 
          // (e.g. exclude Feb 30)
          if (scaleDate.getMonth() === currentMonth) {
            ticks.push(scaleDate.getTime());
          }
        });
        return ticks;
      }

      if (timeScale === "1y") {
        viewStartTime = getTime(startOfYear(selectedDate));
        viewEndTime = getTime(endOfYear(selectedDate));

        const ticks: number[] = [];
        const start = new Date(viewStartTime);
        const currentYear = start.getFullYear();

        const targetMonths = [0, 2, 5, 8, 11]; // Jan, Mar, Jun, Sep, Dec

        targetMonths.forEach(month => {
          const scaleDate = new Date(currentYear, month, 1);
          ticks.push(scaleDate.getTime());
        });
        return ticks;
      }

      // Fallback to standard
      const config = timeScaleConfig[timeScale] || timeScaleConfig["1d"];
      if (timeScale === "1d") {
        viewStartTime = getTime(startOfDay(selectedDate));
        viewEndTime = getTime(endOfDay(selectedDate));

        const ticks: number[] = [];
        const start = new Date(viewStartTime);

        const targetHours = [0, 4, 8, 12, 16, 20, 24];

        targetHours.forEach(hour => {
          const tickDate = new Date(start);
          tickDate.setHours(hour, 0, 0, 0);
          ticks.push(tickDate.getTime());
        });
        return ticks;
      } else {
        viewEndTime = currentMode === "live" ? Date.now() : historicalViewTime;
        viewStartTime = viewEndTime - config.durationMs;
      }
    }

    const duration = viewEndTime - viewStartTime;
    const isCustomOrLarge = timeScale === "custom" || customRange || duration > 24 * 60 * 60 * 1000;

    if (isCustomOrLarge && duration > 24 * 60 * 60 * 1000) {
      // For multi-day ranges, try to show one tick per day at midnight
      const ticks: number[] = [];
      let current = startOfDay(new Date(viewStartTime));
      if (current.getTime() < viewStartTime) {
        current = new Date(current.getTime() + 24 * 60 * 60 * 1000);
      }

      while (current.getTime() <= viewEndTime) {
        ticks.push(current.getTime());
        current = new Date(current.getTime() + 24 * 60 * 60 * 1000);
      }

      // If too many ticks or too few, fallback to standard logic but this is "date oriented"
      if (ticks.length >= 2 && ticks.length <= 14) return ticks;
    }

    // Fallback to standard linear ticks
    const targetTicks = 6;
    const interval = duration / targetTicks;

    const ticks: number[] = [];
    if (interval > 0) { // SAFETY CHECK
      let t = viewStartTime;
      while (t <= viewEndTime) {
        ticks.push(t);
        t += interval;
      }
    } else {
      ticks.push(viewStartTime);
    }
    return ticks;
  }, [
    timeScale,
    currentMode,
    historicalViewTime,
    selectedDate,
    isSelectedDateToday,
    customDomain,
    lastUpdatedDisplayTime,
    isBarChartTimeScale,
    activeTab,
    customRange,
  ]);

  const xAxisDomain = useMemo((): [number, number | "dataMax"] | undefined => {
    if (customDomain) return customDomain;

    if (timeScale === "7d") {
      const end = isSelectedDateToday ? Date.now() : getTime(endOfDay(selectedDate));
      const d = new Date(end);
      d.setDate(d.getDate() - 6);
      d.setHours(0, 0, 0, 0);
      return [d.getTime(), end];
    }

    if (["1y"].includes(timeScale)) {

    }
    if (timeScale === "1mo") {
      const start = getTime(startOfMonth(selectedDate));
      const end = getTime(endOfMonth(selectedDate));
      return [start, end];
    }
    if (timeScale === "1y") {
      const start = getTime(startOfYear(selectedDate));
      const end = getTime(endOfYear(selectedDate));
      return [start, end];
    }
    if (timeScale === "1d") {
      const start = getTime(startOfDay(selectedDate));
      const end = getTime(endOfDay(selectedDate));
      return [start, end];
    }
    const currentConfig = timeScaleConfig[timeScale] || timeScaleConfig["1d"];
    const { durationMs } = currentConfig;
    const viewEndTime =
      currentMode === "live" ? Date.now() : historicalViewTime;

    if (customRange) {
      return [customRange.start.getTime(), customRange.end.getTime()];
    }

    return [viewEndTime - durationMs, viewEndTime];
  }, [
    timeScale,
    currentMode,
    historicalViewTime,
    selectedDate,
    isSelectedDateToday,
    customDomain,
    lastUpdatedDisplayTime,
  ]);

  const yAxisTickFormatter = useCallback(
    (value: number): string => {
      const uniqueUnits = Array.from(new Set(visibleSeries.map((s) => getResolvedUnit(s))));

      // If all visible series have the same unit, respect it
      if (uniqueUnits.length === 1) {
        const unit = uniqueUnits[0];
        if (unit === "W") return `${value.toFixed(0)}`;
      }

      const absValue = Math.abs(value);
      const isPowerGraph = timelineSeries.some((s) =>
        isPowerUnit(getResolvedUnit(s))
      );
      if (isPowerGraph) {
        if (absValue >= 1000000) return `${(value / 1000000).toFixed(1)} M`;
        if (absValue >= 1000) return `${(value / 1000).toFixed(1)} k`;
        return `${value.toFixed(0)}`;
      }
      return `${value.toFixed(0)}`;
    },
    [timelineSeries, visibleSeries, getResolvedUnit]
  );

  const isBarChart = ["7d", "1mo", "1y"].includes(timeScale) && !customDomain;

  if (!effectiveUseDemoData && !dpsAreConfigured) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground p-4 text-center">
        Please configure at least one data series.
      </div>
    );
  }

  if (isInitialLoad && isLoadingHistory) {
    // Just a small spinner overlay
  }

  const handleZoomIn = () => {
    // Manual zoom in button
    const currentConfig = timeScaleConfig[timeScale];
    let start, end;
    if (customDomain) {
      start = customDomain[0];
      end = customDomain[1];
    } else {
      end = Date.now();
      start = end - currentConfig.durationMs;
    }
    const duration = end - start;
    const newDuration = duration * 0.8;
    const mid = (start + end) / 2;
    setCustomDomain([mid - newDuration / 2, mid + newDuration / 2]);
  };

  const handleZoomOut = () => {
    const currentConfig = timeScaleConfig[timeScale];
    let start, end;
    if (customDomain) {
      start = customDomain[0];
      end = customDomain[1];
    } else {
      end = Date.now();
      start = end - currentConfig.durationMs;
    }
    const duration = end - start;
    const newDuration = duration * 1.25;
    const mid = (start + end) / 2;
    setCustomDomain([mid - newDuration / 2, mid + newDuration / 2]);
  };

  const isEnergySeries = useCallback((series: TimelineSeries): boolean => {
    const unit = getResolvedUnit(series);
    if (!unit) return false;
    const u = unit.trim().toLowerCase();
    // Energy units: ending in wh (kWh, MWh, Wh), ah (Ah, mAh), or varh (kVARh)
    // Also support series with "energy" in their unit string (manual config)
    return u.endsWith("wh") || u.endsWith("ah") || u.endsWith("varh") || u.includes("energy");
  }, [getResolvedUnit]);


  const barSeries = useMemo(
    () => {

      if (!isBarChartTimeScale) return [];


      if (activeTab === "energy") {
        return drawableSeries.filter((series) => isEnergySeries(series));
      }
      return [];
    },
    [drawableSeries, isEnergySeries, activeTab, isBarChartTimeScale]
  );

  const lineSeries = useMemo(
    () => {

      if (activeTab === "power") {
        return drawableSeries.filter((series) => !isEnergySeries(series));
      }


      return [];
    },
    [drawableSeries, isEnergySeries, activeTab]
  );


  // NOTE: Dynamic unit extraction is handled by fetchHistoricalData (line 757-763)
  // This useEffect was causing infinite loops because timelineSeries and allPossibleDataPoints
  // are recreated on every render, triggering this effect constantly
  // DO NOT UNCOMMENT - functionality is already covered by fetchHistoricalData
  /*
  useEffect(() => {
    // Dynamically extract units from live nodeValues to respect OPC UA server's unit
    const opcUaNodeValues = useAppStore.getState().opcUaNodeValues;
    if (!opcUaNodeValues || Object.keys(opcUaNodeValues).length === 0) return;

    setDynamicSeriesUnits(prev => {
      const newUnits: Record<string, string> = { ...prev };
      let hasChanges = false;

      timelineSeries.forEach(series => {
        // Find relevant data point configs
        const relevantDpIds: string[] = [];
        if (series.dataSequence) {
          series.dataSequence.forEach(s => relevantDpIds.push(s.id));
        } else if (series.dpIds) {
          series.dpIds.forEach(id => relevantDpIds.push(id));
        }

        // Check first relevant Data Point for unit in opcUaNodeValues
        const firstId = relevantDpIds[0];
        if (firstId) {
          const dp = allPossibleDataPoints.find(p => p.id === firstId);
          if (dp && opcUaNodeValues[dp.nodeId]) {
            const val = opcUaNodeValues[dp.nodeId];
            // Check if value is object with unit
            if (typeof val === 'object' && val !== null && 'unit' in val) {
              const typedVal = val as { unit?: string };
              if (typedVal.unit && typedVal.unit !== prev[series.id]) {
                newUnits[series.id] = typedVal.unit;
                hasChanges = true;
              }
            }
          }
        }
      });

      return hasChanges ? newUnits : prev;
    });
  }, [timelineSeries, allPossibleDataPoints]);
  */



  return (
    <TooltipProvider delayDuration={150}>
      <motion.div
        className={cn(
          "space-y-2 p-3 rounded-lg shadow-lg border-2 transition-colors duration-700 ease-in-out relative",
          currentData.metadata.isSelfSufficient
            ? "border-green-400/60 dark:border-green-500/70"
            : "border-red-400/60 dark:border-red-500/70",
          "bg-background/50",
          "h-full flex flex-col"
        )}
        transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
        onWheel={handleWheel}
        onDoubleClick={() => setCustomDomain(null)}
      >
        <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2 text-xs sm:text-sm mb-2 px-1 flex-shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 w-full">
            {timelineSeries.map((series) => {
              if (series.showCard === false) return null;

              // Filter by active tab
              const isEnergySeriesItem = isEnergySeries(series);
              if (activeTab === "power" && isEnergySeriesItem) return null;
              if (activeTab === "energy" && !isEnergySeriesItem) return null;

              // Use hovered value if available, else current/live value (handled by currentData logic)
              const value = currentData.displayValues[series.id] || 0;

              // Resolve unit using generalized helper
              const resolvedUnit = getResolvedUnit(series);

              const displayUnit = resolvedUnit || "W";
              const isPower = isPowerUnit(displayUnit);
              const precision =
                series.precision ??
                (isPower ? POWER_PRECISION[displayUnit as PowerUnit] : 2);
              const IconToUse = chartConfig[series.id]?.icon || Zap;
              const isVisible = seriesVisibility[series.id];

              return (
                <motion.button
                  key={series.id}
                  layout
                  onClick={() => handleVisibilityToggle(series.id)}
                  className={cn(
                    "relative flex items-center gap-2 p-1.5 rounded-md border text-left transition-all duration-200 overflow-hidden group",
                    isVisible
                      ? "bg-card/50 border-border/60 shadow-sm hover:bg-accent/40 hover:border-primary/20"
                      : "bg-muted/30 border-transparent opacity-60 grayscale hover:opacity-80"
                  )}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <div
                    className={cn(
                      "flex items-center justify-center h-7 w-7 rounded-full shrink-0 transition-colors",
                      isVisible
                        ? "bg-background shadow-sm ring-1 ring-inset ring-border/50"
                        : "bg-transparent"
                    )}
                  >
                    <IconToUse
                      className="h-4 w-4"
                      style={{ color: isVisible ? series.color : undefined }}
                    />
                  </div>

                  <div className="flex flex-col min-w-0">
                    <span className="text-[0.65rem] font-medium text-muted-foreground uppercase tracking-wider truncate">
                      {series.name}
                    </span>
                    <div className="flex items-baseline gap-0.5">
                      <span
                        className="font-bold text-sm tabular-nums tracking-tight"
                        style={{ color: isVisible ? series.color : undefined }}
                      >
                        <AnimatedNumber value={value} precision={precision} />
                      </span>
                      <span className="text-[0.65rem] text-muted-foreground font-medium">
                        {displayUnit}
                      </span>
                    </div>
                  </div>

                  {/* Subtle color strip at bottom for active state */}
                  {isVisible && (
                    <div
                      className="absolute bottom-0 left-0 right-0 h-[2px] opacity-40"
                      style={{ backgroundColor: series.color }}
                    />
                  )}
                </motion.button>
              );
            })}

            <motion.div
              layout
              key={
                currentData.metadata.isSelfSufficient
                  ? "green-status"
                  : "red-status"
              }
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className={cn(
                "flex items-center justify-center gap-2 p-1.5 rounded-md border shadow-sm text-xs font-semibold transition-colors",
                currentData.metadata.isSelfSufficient
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
                  : "bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-400"
              )}
            >
              {currentData.metadata.isSelfSufficient ? (
                <Leaf className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangleIcon className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">
                {currentData.metadata.isSelfSufficient
                  ? "Self-Sufficient"
                  : "Grid Dependent"}
              </span>
            </motion.div>
          </div>

          <div className="flex flex-wrap items-center space-x-1.5 text-xs text-muted-foreground mt-1 sm:mt-0">
            {isLoadingHistory && (
              <Loader2 className="h-4 w-4 animate-spin text-primary mr-2" />
            )}
            <div className="flex items-center space-x-1.5 ml-1">
              {((currentMode === "live" && dpsAreConfigured) ||
                (timeScale === "1d" && isSelectedDateToday)) && (
                  <div className="flex items-center px-1.5 py-0.5 rounded-full bg-green-100 dark:bg-green-800/70 text-green-700 dark:text-green-300 text-[0.65rem] font-medium tracking-tighter">
                    <div className="relative flex h-1.5 w-1.5 mr-1">
                      <div className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75" />
                      <div className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-600" />
                    </div>
                    LIVE
                  </div>
                )}
              {((currentMode === "historical" &&
                timeScale !== "1d" &&
                !isBarChart) ||
                (timeScale === "1d" && !isSelectedDateToday) ||
                (isBarChart && !isSelectedDateToday && timeScale === "7d")) && (
                  <div className="px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-800/70 text-amber-700 dark:text-amber-300 text-[0.65rem] font-medium tracking-tighter">
                    HISTORICAL
                  </div>
                )}
              {dpsAreConfigured && (
                <span className="text-[0.7rem]">
                  Last Data: {lastUpdatedDisplayTime}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-1 mb-2">
        </div>

        {/* Removed internal Tabs component */}


        <AnimatePresence mode="wait">
          <motion.div
            key={
              animationKey +
              "-" +
              timelineSeries.map((s) => s.id).join("-") +
              "-" +
              currentMode
            }
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="w-full flex-grow min-h-[300px] cursor-grab active:cursor-grabbing"

          >
            {isGraphReady && dpsAreConfigured ? (
              <ChartContainer
                config={chartConfig}
                className="w-full h-full"
                ref={chartRef as any}
              >
                {/* Always use ComposedChart to support mixed types */}
                <ComposedChart
                  accessibilityLayer
                  onClick={handleChartClick}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseLeave}
                  data={chartData}
                  margin={{ top: 10, right: 40, left: 20, bottom: 20 }}
                  barCategoryGap={timeScale === '7d' || timeScale === '1d' ? '15%' : '10%'}
                  barGap={2}
                >
                  <defs>
                    {lineSeries.map(
                      (series) =>
                        series.displayType === "area" && (
                          <linearGradient
                            key={`gradient - ${series.id} `}
                            id={`gradient - ${series.id} `}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor={series.color}
                              stopOpacity={0.8}
                            />
                            <stop
                              offset="95%"
                              stopColor={series.color}
                              stopOpacity={0}
                            />
                          </linearGradient>
                        )
                    )}
                  </defs>
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 3"
                    stroke="hsl(var(--border))"
                    opacity={resolvedTheme === "dark" ? 0.3 : 0.5}
                  />
                  <XAxis
                    dataKey="timestamp"
                    type="number"
                    domain={xAxisDomain as [number, number]}
                    scale="time"
                    padding={{ left: 20, right: 20 }}
                    tickFormatter={formatXAxisTick}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    ticks={xAxisTicks}
                    interval={0}
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <YAxis
                    tickFormatter={yAxisTickFormatter}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={5}
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <ChartTooltip
                    cursor={{
                      stroke: "hsl(var(--foreground)/0.3)",
                      strokeWidth: 1.5,
                      strokeDasharray: "3 3",
                    }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload || !payload.length) return null;

                      const date = new Date(label);
                      const dateStr = !isNaN(date.getTime())
                        ? (isBarChartTimeScale && ["7d", "30d", "1mo"].includes(timeScale)
                          ? date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
                          : timeScale === "1y"
                            ? date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
                            : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }))
                        : label;

                      // Calculate sums per unit type
                      const sums: Record<string, number> = {};
                      
                      return (
                        <div className="grid min-w-[14rem] items-start gap-1.5 rounded-lg border border-border/50 bg-background/95 p-3 text-xs shadow-xl backdrop-blur-sm z-50">
                          <div className="font-medium text-foreground mb-1 border-b pb-1 border-border/50">
                            {dateStr}
                          </div>
                          <div className="grid gap-2">
                            {payload.map((entry: any, index: number) => {
                              const series = timelineSeries.find(s => s.name === entry.name || s.id === entry.dataKey);
                              const unit = series?.unit || ''; 
                              
                              if (typeof entry.value === 'number') {
                                if (!sums[unit]) sums[unit] = 0;
                                sums[unit] += entry.value;
                              }

                              // Check for composite series (x + y ...)
                              const dataSequence = series?.dataSequence || [];
                              const isComposite = dataSequence.length > 1;

                              // Access the raw data payload from the chart entry
                              const rowData = entry.payload; 

                              // For bar chart: if value is exactly 0, it's a zero-filled "no data" bucket
                              const isNoData = isBarChartTimeScale && typeof entry.value === 'number' && entry.value === 0;

                              return (
                                <div key={index} className="flex flex-col w-full gap-0.5">
                                  {/* Main Series Line */}
                                  <div className="flex w-full items-center gap-2">
                                    <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
                                    <div className="flex flex-1 justify-between items-center gap-4">
                                      <span className="text-muted-foreground font-semibold">{entry.name}</span>
                                      {isNoData ? (
                                        <span className="font-mono font-bold text-muted-foreground italic">No Data</span>
                                      ) : (
                                        <span className="font-mono font-bold text-foreground">
                                          {typeof entry.value === 'number' ? entry.value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : entry.value}
                                          <span className="text-[10px] ml-0.5 text-muted-foreground">{unit}</span>
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Breakdown for Composite Series */}
                                  {isComposite && (
                                    <div className="pl-4 pr-1 mt-1 space-y-0.5 border-l-2 border-muted ml-1">
                                      {dataSequence.map((seq, i) => {
                                        const dp = allPossibleDataPoints.find(p => p.id === seq.id);
                                        const rawVal = rowData[`dp_${seq.id}`];
                                        const valToDisplay = typeof rawVal === 'number' ? (rawVal * (dp?.factor || 1)) : 0;
                                        // Note: convertToWatts logic might be needed if raw units differ, but assuming consistent for now or raw display
                                        
                                        // If operator is not +, label it? 
                                        const op = i > 0 ? seq.operator : '';
                                        
                                        return (
                                          <div key={i} className="flex justify-between text-[10px] text-muted-foreground">
                                             <span>{op} {dp?.name || seq.id}</span>
                                             <span className="font-mono">
                                                {valToDisplay.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                                                {dp?.unit && <span className="opacity-70 ml-0.5">{dp.unit}</span>}
                                             </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          {Object.keys(sums).length > 0 && payload.length > 1 && (
                            <div className="mt-2 pt-2 border-t border-border/50">
                              {Object.entries(sums).map(([unit, total]) => (
                                <div key={unit} className="flex justify-between items-center gap-4 font-semibold text-emerald-600 dark:text-emerald-400">
                                  <span>Total ({unit})</span>
                                  <span className="font-mono">
                                    {total.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                    <span className="text-[10px] ml-0.5">{unit}</span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    }}

                  />
                  <ReferenceLine
                    y={0}
                    stroke="hsl(var(--muted-foreground))"
                    strokeOpacity={0.5}
                  />

                  {/* Render Bar Series (Energy) */}
                  {barSeries.map((series) => (
                    <Bar
                      key={`bar - ${series.id} `}
                      dataKey={series.id}
                      name={series.name}
                      fill={series.color}
                      radius={[4, 4, 0, 0]}
                      barSize={timeScale === '7d' || timeScale === '1d' ? undefined : 20}
                      maxBarSize={45}
                      fillOpacity={0.8}
                    />
                  ))}

                  {/* Render Line/Area Series (Power) */}
                  {lineSeries.map((series) =>
                    series.displayType === "area" ? (
                      <Area
                        key={`area - ${series.id} `}
                        dataKey={series.id}
                        name={series.name}
                        type="monotone"
                        stroke={series.color}
                        fill={`url(#gradient - ${series.id})`}
                        fillOpacity={0.6}
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                        connectNulls={false}
                      />
                    ) : (
                      <Line
                        key={`line - ${series.id} `}
                        dataKey={series.id}
                        name={series.name}
                        type="monotone"
                        stroke={series.color}
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                        connectNulls={false}
                      />
                    )
                  )}

                  {/* Current Time Reference Line */}
                  {xAxisDomain &&
                    typeof xAxisDomain[1] === "number" &&
                    Date.now() >= xAxisDomain[0] &&
                    Date.now() <= xAxisDomain[1] && (
                      <ReferenceLine
                        x={Date.now()}
                        stroke="hsl(var(--primary))"
                        strokeDasharray="3 3"
                        label={{
                          position: "top",
                          value: "Now",
                          fill: "hsl(var(--primary))",
                          fontSize: 10,
                        }}
                      />
                    )}
                </ComposedChart>
              </ChartContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                {/* Placeholder */}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Interaction Overlay Controls */}
        <div className="absolute bottom-2 left-2 flex items-center gap-0.5 bg-background/40 hover:bg-background/90 p-1 rounded-md border shadow-sm backdrop-blur-sm transition-all duration-200 z-10">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded-sm"
                onClick={handleZoomIn}
              >
                <ZoomIn className="h-3.5 w-3.5" />
                <span className="sr-only">Zoom In</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left" className="text-xs">
              Zoom In
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded-sm"
                onClick={handleZoomOut}
              >
                <ZoomOut className="h-3.5 w-3.5" />
                <span className="sr-only">Zoom Out</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left" className="text-xs">
              Zoom Out
            </TooltipContent>
          </Tooltip>

          {customDomain && (
            <>
              <div className="w-px h-3 bg-border mx-0.5" />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 rounded-sm text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => setCustomDomain(null)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="sr-only">Reset</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left" className="text-xs">
                  Reset View
                </TooltipContent>
              </Tooltip>
            </>
          )}

          {/* Live Button */}
          {onLiveModeClick && (customDomain || customRange || currentMode === "historical" || timeScale !== "1d") && (
            <>
              <div className="w-px h-3 bg-border mx-0.5" />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 rounded-sm text-green-600 hover:text-green-700 hover:bg-green-100 dark:text-green-400 dark:hover:bg-green-900/30"
                    onClick={() => {
                      setCustomDomain(null);
                      onLiveModeClick();
                    }}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    <span className="sr-only">Go Live</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left" className="text-xs">
                  Go to Live 1D View
                </TooltipContent>
              </Tooltip>
            </>
          )}
        </div>
      </motion.div>
    </TooltipProvider>
  );
};

export default React.memo(PowerTimelineGraph);
