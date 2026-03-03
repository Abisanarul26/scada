import { DataPoint } from '@/types/sld';

export function calculateDataPointValue(
    rawValue: any,
    config: Pick<DataPoint, 'equation' | 'factor' | 'highByteDataPointId' | 'lowByteDataPointId' | 'nodeId'>,
    allNodeValues: Record<string, any>,
    allDataPoints?: Record<string, DataPoint>
): number | string | boolean | null | undefined {
    let processedValue = rawValue;

    // 1. Handle High/Low Byte Combination
    if (config.highByteDataPointId && config.lowByteDataPointId && allNodeValues && allDataPoints) {
        const highDp = allDataPoints[config.highByteDataPointId];
        const lowDp = allDataPoints[config.lowByteDataPointId];

        if (highDp && lowDp) {
            const highVal = allNodeValues[highDp.nodeId];
            const lowVal = allNodeValues[lowDp.nodeId];

            if (typeof highVal === 'number' && typeof lowVal === 'number') {
                processedValue = (4 * highVal) + lowVal;
            }
        }
    }

    if (processedValue === null || processedValue === undefined) return processedValue;

    // Ensure we are working with a number for math operations
    let numericValue = typeof processedValue === 'number' ? processedValue : parseFloat(processedValue);

    if (isNaN(numericValue)) return processedValue; // Return original if not a number

    // 2. Apply Custom Equation
    if (config.equation && config.equation.trim() !== '') {
        try {
            const equation = config.equation.toLowerCase().replace(/x/g, String(numericValue));
            // eslint-disable-next-line no-new-func
            const result = new Function(`return ${equation}`)();
            if (typeof result === 'number' && !isNaN(result)) {
                numericValue = result;
            }
        } catch (error) {
            // console.warn(`Failed to evaluate equation`, error);
        }
    }
    // 3. Apply Factor
    else if (config.factor !== undefined && config.factor !== 1) {
        numericValue = numericValue * config.factor;
    }

    return numericValue;
}
