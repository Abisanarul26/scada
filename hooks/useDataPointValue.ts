import { useMemo } from 'react';
import { DataPoint } from '@/types/sld';
import { useAppStore } from '@/stores/appStore';
import { calculateDataPointValue } from '@/lib/dataPointCalculation';

/**
 * Calculates the final value for a data point, handling:
 * 1. High/Low Byte Combination: (4 * High) + Low
 * 2. Equation Application: "x * 10 + 5"
 * 3. Factor Application: value * factor
 * 
 * Precedence: High/Low -> Equation -> Factor
 */
// We pick only what we need to avoid type conflicts (e.g. icon type mismatch) between config/dataPoints and types/sld
export const useDataPointValue = (rawValue: any, config: Pick<DataPoint, 'equation' | 'factor' | 'highByteDataPointId' | 'lowByteDataPointId' | 'nodeId'>) => {
    // Access the full store to get other data points if needed (for High/Low)
    const opcUaNodeValues = useAppStore(state => state.opcUaNodeValues);
    const allDataPoints = useAppStore(state => state.dataPoints);

    return useMemo(() => {
        return calculateDataPointValue(rawValue, config, opcUaNodeValues, allDataPoints);
    }, [rawValue, config, opcUaNodeValues, allDataPoints]);
};
