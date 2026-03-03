
/**
 * Formats a number with SI prefixes (k, M, G, T, P) and retains the unit.
 * Example: 25000 W -> 25 kW
 * 
 * @param value The numeric value to format
 * @param unit The base unit (e.g., "W", "A", "V")
 * @param decimals Number of decimal places to show (default 1 or 2)
 * @returns Formatted string with value, prefix, and unit
 */
export const formatValueWithPrefix = (value: number | string, unit: string = '', decimals: number = 2): string => {
    const num = typeof value === 'string' ? parseFloat(value) : value;

    if (isNaN(num)) return `${value} ${unit}`;
    if (num === 0) return `0 ${unit}`;

    // Define prefixes
    const prefixes = [
        { value: 1e12, symbol: 'T' },
        { value: 1e9, symbol: 'G' },
        { value: 1e6, symbol: 'M' },
        { value: 1e3, symbol: 'k' },
        { value: 1, symbol: '' },
        { value: 1e-3, symbol: 'm' },
        { value: 1e-6, symbol: 'µ' },
        { value: 1e-9, symbol: 'n' }
    ];

    // Find the appropriate prefix
    // We only want to scale up for power/energy usually, but let's be generic 
    // unless the unit specifically shouldn't be scaled (like %).
    if (unit === '%') {
        return `${Number(num).toFixed(1)}%`;
    }

    // Special handling for Hz, V, A if we only want k/M/G but not m/u/n?
    // Actually, generic is usually fine. User specifically mentioned "10th power before unit", likely meaning scaling.

    const item = prefixes.find(item => Math.abs(num) >= item.value);

    // If number is very small (less than nano) or just small 0 < x < 1e-9, just return as is or 0
    if (!item) {
        // If it's smaller than the smallest prefix we handle, just show scientific or raw?
        // For dashboard, raw with decimals is often better if not handled by prefix.
        return `${Number(num).toFixed(decimals)} ${unit}`;
    }

    // prevent "m" (milli) if the value is basically 0 or user doesn't want milli for things like Volts usually 
    // (though mV is valid). Let's stick to standard SI.

    // If the found item is 1 (no prefix), check if we should show decimals
    if (item.value === 1) {
        // Avoid 240.00 V, just 240 V is cleaner if integer? 
        // But user asked for precision maybe. Default to decimals.
        return `${(num / item.value).toFixed(decimals)} ${unit}`;
    }

    return `${(num / item.value).toFixed(decimals)} ${item.symbol}${unit}`;
};

/**
 * Helper to determine if a unit is power-related to enforce strict W -> kW -> MW conversion logic if needed.
 */
export const isPowerUnit = (unit: string) => {
    return ['W', 'Wh', 'VA', 'VAR'].includes(unit);
};
