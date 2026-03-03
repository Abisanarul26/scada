
import { SLDLayout } from '@/types/sld';

/**
 * Type guard to check if an object roughly looks like an SLDLayout.
 * We look for 'layoutId', 'nodes', and 'edges'.
 */
function isSLDLayout(obj: any): obj is SLDLayout {
    return (
        typeof obj === 'object' &&
        obj !== null &&
        typeof obj.layoutId === 'string' &&
        Array.isArray(obj.nodes) &&
        Array.isArray(obj.edges)
    );
}

/**
 * Recursively searches a JSON object (or array) for valid SLDLayout objects.
 * This allows users to drop a full backup file, a specialized SLD export, or a messy config file,
 * and we will extract all valid SLD layouts found within it.
 * 
 * @param obj The parsed JSON object or array to search.
 * @returns An array of found SLDLayout objects.
 */
export function findSLDLayoutsInObject(obj: any): SLDLayout[] {
    const foundLayouts: SLDLayout[] = [];
    const seenIds = new Set<string>();

    function traverse(current: any) {
        if (!current || typeof current !== 'object') return;

        // Check if current node is itself a layout
        if (isSLDLayout(current)) {
            // Avoid duplicates based on layoutId (or object reference if needed, but ID is safer for UX)
            // If we encounter ID collision, we might want to keep the "deeper" or "first" one? 
            // Let's just collect all unique by ID for now, or maybe allow duplicates if they are actually different versions?
            // For safety, let's allow duplicates in the list, and let the UI handle selection/dedup.
            // Actually, let's dedup by exact logic later, but for search, if we find one, we generally don't need to search INSIDE it 
            // (unless layouts are nested, which shouldn't happen).
            foundLayouts.push(current);
            return; // Stop recursing into this object since it IS a layout
        }

        if (Array.isArray(current)) {
            for (const item of current) {
                traverse(item);
            }
        } else {
            for (const key in current) {
                if (Object.prototype.hasOwnProperty.call(current, key)) {
                    traverse(current[key]);
                }
            }
        }
    }

    traverse(obj);
    return foundLayouts;
}

/**
 * Helper to parse a JSON string safe-ish-ly and find layouts.
 */
export function parseAndFindLayouts(jsonString: string): SLDLayout[] {
    try {
        const parsed = JSON.parse(jsonString);
        return findSLDLayoutsInObject(parsed);
    } catch (e) {
        console.error("Failed to parse JSON for SLD search", e);
        return [];
    }
}
