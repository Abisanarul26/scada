'use client'; // app/DashboardData/CircularGauge.tsx
import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from 'next-themes';
import { formatValueWithPrefix } from '@/lib/formatUtils';
import { cn } from '@/lib/utils';
import { DataPoint } from '@/config/dataPoints';
import { useDataPointColor } from '@/hooks/useDataPointColor';


interface ValueStatusDisplayProps {
    value: number | string | boolean | null | undefined;
    config: DataPoint;
    width?: number | string;
    height?: number | string;
    label?: string;
    onClick?: () => void;
}

const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
    const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
    return {
        x: centerX + (radius * Math.cos(angleInRadians)),
        y: centerY + (radius * Math.sin(angleInRadians))
    };
};

const describeArc = (x: number, y: number, radius: number, startAngle: number, endAngle: number) => {
    const start = polarToCartesian(x, y, radius, endAngle);
    const end = polarToCartesian(x, y, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
    const d = [
        "M", start.x, start.y,
        "A", radius, radius, 0, largeArcFlag, 0, end.x, end.y
    ].join(" ");
    return d;
};

const CircularGauge: React.FC<ValueStatusDisplayProps> = React.memo(({ value, config, width = 140, height = 140, label, onClick }) => {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    // Pure Display Component: Expects value to be already processed (factor/equation applied)
    // We do NOT use useDataPointValue here to avoid double application if parent already did it.

    // Fallback if not number
    const validNumericValue = typeof value === 'number' ? value : (value ? parseFloat(String(value)) : 0);
    const displayValue = isNaN(validNumericValue) ? 0 : validNumericValue;

    // Config
    const min = config.min ?? 0;
    const max = config.max ?? 100;
    const range = max - min;
    const valueRatio = range === 0 ? 0 : Math.min(1, Math.max(0, (displayValue - min) / range));

    // Dimensions
    const size = typeof width === 'number' ? width : 140; // Assume square
    const cx = size / 2;
    const cy = size / 2;
    const radius = size * 0.4;
    const strokeWidth = 14;

    // Angles for the semi-circle (slightly more than 180 for aesthetic)
    const startAngle = -110;
    const endAngle = 110;
    const totalSweep = endAngle - startAngle;

    // Dynamic Color Logic using centralized hook
    const { color: statusColor } = useDataPointColor(validNumericValue, config); // Use validated number

    const colorMap: Record<string, string> = {
        green: "#22c55e",
        yellow: "#eab308",
        orange: "#f97316",
        red: "#ef4444",
        unknown: "#94a3b8"
    };

    const accentColor = colorMap[statusColor] || colorMap.green;

    // Ticks
    const ticks = useMemo(() => {
        const t = [];
        const tickCount = 6; // Less ticks like image
        for (let i = 0; i < tickCount; i++) {
            const ratio = i / (tickCount - 1);
            const angle = startAngle + (ratio * totalSweep);
            // Internal labels
            const labelR = radius - 25;
            const pos = polarToCartesian(cx, cy, labelR, angle);
            const val = Math.round(min + (range * ratio));

            t.push(
                <text
                    key={i}
                    x={pos.x} y={pos.y}
                    textAnchor="middle" alignmentBaseline="middle"
                    className="text-[9px] fill-muted-foreground font-bold opacity-80"
                >
                    {val}
                </text>
            );
        }
        return t;
    }, [cx, cy, radius, startAngle, totalSweep, min, range]);

    // Format for display (use displayValue)
    const formattedValue = formatValueWithPrefix(displayValue, '', config.precision ?? 1).trim();

    return (
        <div
            className="group relative flex flex-col items-center justify-between py-2 select-none cursor-pointer"
            style={{ width: size, height: size }}
            onClick={onClick}
        >
            {/* Title / Label Top */}
            <div className="text-[10px] font-semibold text-foreground/80 uppercase tracking-tight text-center w-full px-2 truncate mb-1">
                {label || config.name}
            </div>

            {/* Gauge SVG */}
            <svg width={size} height={size * 0.7} viewBox={`0 0 ${size} ${size * 0.7}`} className="overflow-visible filter drop-shadow-sm">
                {/* Progress Arc */}
                <motion.path
                    d={describeArc(cx, cy, radius, startAngle, startAngle + (valueRatio * totalSweep))}
                    fill="none"
                    stroke={accentColor}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{
                        pathLength: 1,
                        d: describeArc(cx, cy, radius, startAngle, startAngle + (Math.max(0.01, Math.min(1, valueRatio)) * totalSweep))
                    }}
                    transition={{ type: "spring", stiffness: 60, damping: 15 }}
                />

                {/* Ticks (Internal Numbers) */}
                {ticks}

                {/* Needle Group - Rotated and Translated */}
                <motion.g
                    initial={{ rotate: startAngle }}
                    animate={{ rotate: startAngle + (valueRatio * totalSweep) }}
                    transition={{ type: "spring", stiffness: 50, damping: 10 }}
                    style={{
                        x: cx,
                        y: cy,
                        originX: "0px",
                        originY: "0px",
                    }}
                >
                    {/* Pivot Circle at (0,0) of the group */}
                    <circle cx={0} cy={0} r={6} fill={accentColor} stroke={isDark ? "#1f2937" : "#fff"} strokeWidth={2} />

                    {/* Pointer */}
                    <path
                        d={`M -2 0 L 2 0 L 0 -${radius - 10} Z`}
                        fill={accentColor}
                    />
                </motion.g>

            </svg>

            {/* Value Display Bottom */}
            <div className="flex flex-col items-center -mt-1 z-10">
                <motion.div
                    key={formattedValue}
                    initial={{ opacity: 0.8, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={cn(
                        "text-xl sm:text-2xl font-bold tabular-nums tracking-tight text-foreground"
                    )}>
                    {formattedValue.split(' ')[0]}
                    {config.unit && <span className="text-xs text-muted-foreground ml-0.5 font-medium">{config.unit}</span>}
                </motion.div>
            </div>
        </div>
    );

});

CircularGauge.displayName = 'CircularGauge';
export default CircularGauge;