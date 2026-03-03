// src/components/dashboard/DashboardItemConfigurator.tsx
import React, { useState, useMemo, useEffect, useCallback, memo, useRef } from 'react';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataPoint } from '@/config/dataPoints';
import { X, Search, RotateCcw, PackagePlus, Info, CheckCheck, PlusCircle, ListFilter } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { VariableSizeGrid, GridChildComponentProps } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer';
import { getDeterministicColor, getDeterministicBackground } from '@/lib/colorUtils';
import { cn } from '@/lib/utils';

// --- Types ---
export interface ConfiguratorThreePhaseGroup {
    name: string;
    representativeName: string;
    ids: string[];
    category: string;
}

type DataItem =
    | { itemType: 'groupItem'; data: ConfiguratorThreePhaseGroup }
    | { itemType: 'individualItem'; data: DataPoint };

// Grid configuration
const ROW_HEIGHTS = { GRID_ITEM: 80 };
const MIN_COLUMN_WIDTH = 170;
// const DEFAULT_COLUMN_COUNT = 3; // No longer used as columnCount is dynamic via AutoSizer

// --- New DataPoint Form Data ---
export interface NewDataPointFormData {
    name: string;
    category: string;
    unit?: string;
    description?: string;
}

// --- Component Props ---
interface DashboardItemConfiguratorProps {
    isOpen: boolean;
    onClose: () => void;
    availableIndividualPoints: DataPoint[];
    availableThreePhaseGroups: ConfiguratorThreePhaseGroup[];
    currentDisplayedIds: string[];
    onAddMultipleDataPoints: (selectedIds: string[]) => void;
    onSaveNewDataPoint: (data: NewDataPointFormData) => Promise<{ success: boolean; error?: string; newPoint?: DataPoint }>;
    itemTypeName?: string; // For "Add {itemTypeName} Items" e.g., "Widgets", "Gauges"
}

// --- Main Component ---
const DashboardItemConfigurator: React.FC<DashboardItemConfiguratorProps> = ({
    isOpen, onClose, availableIndividualPoints, availableThreePhaseGroups,
    currentDisplayedIds, onAddMultipleDataPoints, onSaveNewDataPoint,
    itemTypeName = "Dashboard", // Default item type name
}) => {
    // --- State ---
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [selectedIndividualIds, setSelectedIndividualIds] = useState<Set<string>>(new Set());
    const [selectedGroupNames, setSelectedGroupNames] = useState<Set<string>>(new Set());
    const [columnCount, setColumnCount] = useState(3); // Initial arbitrary, will be updated
    const [isAddNewModalOpen, setIsAddNewModalOpen] = useState(false);
    const [isSavingNewPoint, setIsSavingNewPoint] = useState(false);

    // --- Mobile View Logic State ---
    const [isMobileCategoryView, setIsMobileCategoryView] = useState(true);

    const gridRef = useRef<VariableSizeGrid>(null);

    const capitalizedItemTypeName = useMemo(() => {
        if (!itemTypeName) return "Items";
        return itemTypeName.charAt(0).toUpperCase() + itemTypeName.slice(1).toLowerCase();
    }, [itemTypeName]);

    // --- Effects ---
    useEffect(() => {
        if (isOpen) {
            setSelectedIndividualIds(new Set());
            setSelectedGroupNames(new Set());
            setSearchTerm('');
            setSelectedCategory(null);
            gridRef.current?.scrollTo({ scrollTop: 0, scrollLeft: 0 });
        }
    }, [isOpen]);

    // --- Memoized Derived Data ---
    const allCategories = useMemo(() => {
        const categories = new Set<string>();
        availableIndividualPoints.forEach(p => { if (p.category) categories.add(p.category); });
        availableThreePhaseGroups.forEach(g => categories.add(g.category));
        return Array.from(categories).sort();
    }, [availableIndividualPoints, availableThreePhaseGroups]);

    const filteredDataItems = useMemo((): DataItem[] => {
        const lowerSearchTerm = searchTerm.toLowerCase();

        const individualFilter = (dp: DataPoint) => {
            if (currentDisplayedIds.includes(dp.id)) return false;
            if (selectedCategory && dp.category !== selectedCategory) return false;
            if (!searchTerm) return true;
            return dp.name.toLowerCase().includes(lowerSearchTerm) ||
                (dp.category && dp.category.toLowerCase().includes(lowerSearchTerm)) ||
                dp.id.toLowerCase().includes(lowerSearchTerm);
        };

        const groupFilter = (g: ConfiguratorThreePhaseGroup) => {
            if (g.ids.every(id => currentDisplayedIds.includes(id))) return false;
            if (selectedCategory && g.category !== selectedCategory) return false;
            if (!searchTerm) return true;
            return g.representativeName.toLowerCase().includes(lowerSearchTerm) ||
                g.category.toLowerCase().includes(lowerSearchTerm) ||
                g.name.toLowerCase().includes(lowerSearchTerm);
        };

        const individuals: DataItem[] = availableIndividualPoints
            .filter(individualFilter)
            .map(dp => ({ itemType: 'individualItem', data: dp }));

        const groups: DataItem[] = availableThreePhaseGroups
            .filter(groupFilter)
            .map(g => ({ itemType: 'groupItem', data: g }));

        return [...groups, ...individuals];
    }, [availableIndividualPoints, availableThreePhaseGroups, currentDisplayedIds, searchTerm, selectedCategory]);

    const itemCountsPerCategory = useMemo(() => {
        const counts: Record<string, number> = {};
        allCategories.forEach(cat => { counts[cat] = 0; });

        const countItem = (itemCategory: string) => {
            if (counts[itemCategory] !== undefined) {
                counts[itemCategory]++;
            }
        };
        availableIndividualPoints.forEach(p => {
            if (!currentDisplayedIds.includes(p.id) && p.category) countItem(p.category)
        });
        availableThreePhaseGroups.forEach(g => {
            if (!g.ids.every(id => currentDisplayedIds.includes(id))) countItem(g.category);
        });
        return counts;
    }, [availableIndividualPoints, availableThreePhaseGroups, allCategories, currentDisplayedIds]);

    useEffect(() => {
        gridRef.current?.resetAfterIndices?.({ columnIndex: 0, rowIndex: 0, shouldForceUpdate: true });
        gridRef.current?.scrollTo?.({ scrollTop: 0, scrollLeft: 0 });
    }, [searchTerm, selectedCategory, columnCount, filteredDataItems]);

    const gridRowCount = useMemo(() => Math.ceil(filteredDataItems.length / columnCount), [filteredDataItems, columnCount]);

    // --- Callbacks ---
    const getRowHeight = useCallback(() => ROW_HEIGHTS.GRID_ITEM, []);
    const getColumnWidth = useCallback((totalWidth: number) => Math.max(MIN_COLUMN_WIDTH, totalWidth / columnCount), [columnCount]);

    const handleToggleIndividual = useCallback((id: string) => {
        setSelectedIndividualIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
    }, []);
    const handleToggleGroup = useCallback((name: string) => {
        setSelectedGroupNames(prev => { const n = new Set(prev); n.has(name) ? n.delete(name) : n.add(name); return n; });
    }, []);

    const getEffectiveIdsFromSelectedGroups = useCallback((): string[] => {
        let ids: string[] = [];
        selectedGroupNames.forEach(name => {
            const group = availableThreePhaseGroups.find(g => g.name === name);
            if (group) ids.push(...group.ids.filter(id => !currentDisplayedIds.includes(id)));
        });
        return ids;
    }, [selectedGroupNames, availableThreePhaseGroups, currentDisplayedIds]);

    const effectiveDataPointsToAdd = useMemo(() => Array.from(new Set([...Array.from(selectedIndividualIds), ...getEffectiveIdsFromSelectedGroups()])), [selectedIndividualIds, getEffectiveIdsFromSelectedGroups]);
    const totalSelectionsCount = selectedIndividualIds.size + selectedGroupNames.size;

    const handleAddSelected = () => { if (effectiveDataPointsToAdd.length > 0) { onAddMultipleDataPoints(effectiveDataPointsToAdd); onClose(); } };
    const handleClearAllSelections = () => { setSelectedIndividualIds(new Set()); setSelectedGroupNames(new Set()); };

    const getGroupItemCounts = useCallback((g: ConfiguratorThreePhaseGroup) => ({
        totalInGroup: g.ids.length, displayableNow: g.ids.filter(id => !currentDisplayedIds.includes(id)).length
    }), [currentDisplayedIds]);

    const handleSaveNewPoint = async (data: NewDataPointFormData) => {
        setIsSavingNewPoint(true);
        try {
            const result = await onSaveNewDataPoint(data);
            if (result.success) {
                if (result.newPoint) {
                    const newPointId = result.newPoint.id;
                    const categoryMatch = !selectedCategory || result.newPoint.category === selectedCategory;
                    const searchMatch = !searchTerm ||
                        result.newPoint.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (result.newPoint.category && result.newPoint.category.toLowerCase().includes(searchTerm.toLowerCase()));
                    if (categoryMatch && searchMatch && !currentDisplayedIds.includes(newPointId)) {
                        handleToggleIndividual(newPointId);
                    }
                }
                setIsAddNewModalOpen(false);
            } else {
                alert(`Error saving: ${result.error || 'Unknown error'}`);
            }
        } catch (error) {
            console.error("Failed to save new data point:", error);
            alert("An unexpected error occurred while saving.");
        } finally {
            setIsSavingNewPoint(false);
        }
    };

    const itemDataForGrid = useMemo(() => ({
        items: filteredDataItems, columnCount, selectedIndividualIds, selectedGroupNames, currentDisplayedIds,
        handleToggleIndividual, handleToggleGroup, getGroupItemCounts,
    }), [filteredDataItems, columnCount, selectedIndividualIds, selectedGroupNames, currentDisplayedIds, handleToggleIndividual, handleToggleGroup, getGroupItemCounts]);

    const canSelectAnyVisible = useMemo(() => filteredDataItems.some(item => {
        if (item.itemType === 'individualItem') return !selectedIndividualIds.has(item.data.id);
        if (item.itemType === 'groupItem') return !selectedGroupNames.has(item.data.name) && !item.data.ids.every(id => currentDisplayedIds.includes(id));
        return false;
    }), [filteredDataItems, selectedIndividualIds, selectedGroupNames, currentDisplayedIds]);
    const canDeselectAnyVisible = useMemo(() => filteredDataItems.some(item => {
        if (item.itemType === 'individualItem') return selectedIndividualIds.has(item.data.id);
        if (item.itemType === 'groupItem') return selectedGroupNames.has(item.data.name);
        return false;
    }), [filteredDataItems, selectedIndividualIds, selectedGroupNames]);

    const handleSelectAllVisible = () => {
        const newIndIds = new Set(selectedIndividualIds);
        const newGrpNames = new Set(selectedGroupNames);
        filteredDataItems.forEach(item => {
            if (item.itemType === 'individualItem' && !currentDisplayedIds.includes(item.data.id)) newIndIds.add(item.data.id);
            else if (item.itemType === 'groupItem' && !item.data.ids.every(id => currentDisplayedIds.includes(id))) newGrpNames.add(item.data.name);
        });
        setSelectedIndividualIds(newIndIds); setSelectedGroupNames(newGrpNames);
    };
    const handleDeselectAllVisible = () => {
        const visIndIds = new Set(filteredDataItems.filter(i => i.itemType === 'individualItem').map(i => (i.data as DataPoint).id));
        const visGrpNames = new Set(filteredDataItems.filter(i => i.itemType === 'groupItem').map(i => (i.data as ConfiguratorThreePhaseGroup).name));
        setSelectedIndividualIds(prev => new Set(Array.from(prev).filter(id => !visIndIds.has(id))));
        setSelectedGroupNames(prev => new Set(Array.from(prev).filter(name => !visGrpNames.has(name))));
    };

    // --- Mobile View Logic Handlers ---
    const handleMobileCategorySelect = (category: string | null) => {
        setSelectedCategory(category);
        setIsMobileCategoryView(false); // Switch to items view
    };

    const handleMobileBackToCategories = () => {
        setIsMobileCategoryView(true);
        setSelectedCategory(null);
    };

    // Reset mobile view when dialog opens
    useEffect(() => {
        if (isOpen) {
            setIsMobileCategoryView(true);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <>
            <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
                <DialogContent className="w-full max-w-full md:max-w-6xl 2xl:max-w-7xl h-[100dvh] md:h-[90vh] flex flex-col p-0 overflow-hidden md:rounded-2xl border-none shadow-2xl bg-background/95 backdrop-blur-xl">

                    {/* Modern Header area */}
                    <div className="relative z-10 p-4 sm:p-6 pb-2 sm:pb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b bg-background/50 backdrop-blur-sm shrink-0">
                        <div className="flex items-center gap-2">
                            {/* Mobile Back Button */}
                            {!isMobileCategoryView && (
                                <Button variant="ghost" size="icon" onClick={handleMobileBackToCategories} className="md:hidden -ml-2 h-8 w-8">
                                    <RotateCcw className="h-4 w-4 rotate-90" /> {/* Or a distinct Back icon */}
                                </Button>
                            )}
                            <div>
                                <DialogTitle className="text-xl sm:text-2xl font-bold tracking-tight">
                                    {isMobileCategoryView ? `Add ${capitalizedItemTypeName}` : (selectedCategory || `All ${capitalizedItemTypeName}`)}
                                </DialogTitle>
                                <DialogDescription className="text-muted-foreground mt-0.5 text-xs sm:text-sm">
                                    {isMobileCategoryView ? "Select a category to browse items." : "Select items to add to your dashboard."}
                                </DialogDescription>
                            </div>
                        </div>

                        {/* Search & Actions - Hidden on mobile category view to keep it clean, or shown if needed */}
                        <div className={cn("relative w-full sm:max-w-md hidden md:block", !isMobileCategoryView && "block")}>
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Search className="h-4 w-4 text-muted-foreground" />
                            </div>
                            <Input
                                type="search"
                                placeholder="Search..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-10 pr-10 h-10 w-full bg-muted/50 border-transparent focus:bg-background focus:border-primary transition-all rounded-full"
                            />
                        </div>

                        <Button onClick={() => setIsAddNewModalOpen(true)} className="hidden sm:flex rounded-full px-6 shadow-md bg-gradient-to-r from-primary to-primary/80 hover:brightness-110 border-0 shrink-0">
                            <PlusCircle className="mr-2 h-4 w-4" /> Create New
                        </Button>
                    </div>

                    <div className="flex flex-1 min-h-0 relative">
                        {/* Sidebar - Visible on Desktop always, Visible on Mobile only in Category View */}
                        <div className={cn(
                            "w-full md:w-72 flex-shrink-0 bg-muted/10 border-r flex flex-col overflow-hidden transition-all duration-300 absolute md:relative z-20 inset-0 md:inset-auto bg-background md:bg-transparent",
                            isMobileCategoryView ? "translate-x-0" : "-translate-x-full md:translate-x-0"
                        )}>
                            <CategorySidebar
                                categories={allCategories}
                                selectedCategory={selectedCategory}
                                onSelectCategory={(cat) => {
                                    if (window.innerWidth < 768) {
                                        handleMobileCategorySelect(cat);
                                    } else {
                                        setSelectedCategory(cat);
                                    }
                                }}
                                itemCounts={itemCountsPerCategory}
                                onAddNew={() => setIsAddNewModalOpen(true)}
                                isMobileData={isMobileCategoryView}
                            />
                        </div>

                        {/* Main Grid Area - Hidden on Mobile Category View */}
                        <div className={cn(
                            "flex-1 flex flex-col min-h-0 bg-muted/5 relative transition-all duration-300 w-full",
                            // On mobile: if category view is active, push this off-screen or hide
                            isMobileCategoryView ? "hidden md:flex" : "flex"
                        )}>
                            {/* Toolbar (Mobile Search moved here or kept in header?) */}
                            <div className="px-3 sm:px-4 py-2 flex items-center justify-between border-b bg-background/50 shrink-0 gap-2">
                                <div className="md:hidden flex-1 relative">
                                    {/* Mobile Search in Toolbar */}
                                    {/* We can re-use the search state */}
                                    <Search className="h-3.5 w-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        className="h-8 pl-8 text-xs bg-muted/50"
                                        placeholder="Search items..."
                                        value={searchTerm}
                                        onChange={e => setSearchTerm(e.target.value)}
                                    />
                                </div>

                                <BulkSelectionActions
                                    onSelectAll={handleSelectAllVisible}
                                    onDeselectAll={handleDeselectAllVisible}
                                    canSelectAll={canSelectAnyVisible}
                                    canDeselectAll={canDeselectAnyVisible}
                                    selectionCount={effectiveDataPointsToAdd.length}
                                />
                                <Button size="sm" variant="ghost" className="sm:hidden text-xs shrink-0" onClick={() => setIsAddNewModalOpen(true)}>
                                    <PlusCircle className="mr-1 h-3.5 w-3.5" /> New
                                </Button>
                            </div>

                            <div className="flex-1 p-2 sm:p-4 relative">
                                {gridRowCount === 0 ? (
                                    <EmptyStateMessage searchTerm={searchTerm} selectedCategory={selectedCategory} />
                                ) : (
                                    <AutoSizer>
                                        {({ height, width }) => {
                                            if (width > 0 && height > 0) {
                                                // Dynamic column count based on available width
                                                // Adjust MIN_COLUMN_WIDTH if needed for smaller screens
                                                const effectiveMinWidth = width < 500 ? 160 : MIN_COLUMN_WIDTH;
                                                const newColCount = Math.max(1, Math.floor(width / effectiveMinWidth));

                                                if (newColCount !== columnCount) {
                                                    setTimeout(() => setColumnCount(newColCount), 0);
                                                }
                                            }
                                            if (height < 50 || width < 50) return null;

                                            return (
                                                <VariableSizeGrid
                                                    key={`grid-${columnCount}-${selectedCategory || 'all'}-${filteredDataItems.length}`}
                                                    ref={gridRef}
                                                    height={height}
                                                    width={width}
                                                    rowCount={gridRowCount}
                                                    columnCount={columnCount}
                                                    rowHeight={() => 100} // Increased height for better visibility
                                                    columnWidth={() => width / columnCount}
                                                    itemData={itemDataForGrid}
                                                    className="custom-scrollbar"
                                                    style={{ overflowX: 'hidden' }}
                                                >
                                                    {GridViewCell}
                                                </VariableSizeGrid>
                                            );
                                        }}
                                    </AutoSizer>
                                )}
                            </div>
                        </div>
                    </div>

                    <DialogFooter className="p-3 sm:p-4 bg-background border-t z-10 flex flex-row items-center justify-between shrink-0">
                        <div className="text-xs sm:text-sm text-muted-foreground">
                            {totalSelectionsCount > 0 ? (
                                <span className="font-medium text-foreground">{totalSelectionsCount} selected</span>
                            ) : (
                                <span className="hidden sm:inline">Select items to add</span>
                            )}
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3">
                            {/* Only show Clear on Desktop or if items selected */}
                            <Button variant="ghost" onClick={handleClearAllSelections} disabled={totalSelectionsCount === 0} size="sm" className="hidden sm:flex h-8">
                                Clear
                            </Button>
                            <DialogClose asChild><Button variant="outline" size="sm" className="h-8">Cancel</Button></DialogClose>
                            <Button
                                onClick={handleAddSelected}
                                disabled={effectiveDataPointsToAdd.length === 0}
                                className="px-4 sm:px-8 bg-primary text-primary-foreground shadow-lg hover:shadow-primary/25 transition-all text-xs sm:text-sm h-8 sm:h-9"
                            >
                                Add ({effectiveDataPointsToAdd.length})
                            </Button>
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <AddNewDataPointModal
                isOpen={isAddNewModalOpen}
                onClose={() => setIsAddNewModalOpen(false)}
                onSave={handleSaveNewPoint}
                existingCategories={allCategories}
                isSaving={isSavingNewPoint}
            />
        </>
    );
};

interface CategorySidebarProps {
    categories: string[];
    selectedCategory: string | null;
    onSelectCategory: (category: string | null) => void;
    itemCounts: Record<string, number>;
    onAddNew: () => void;
    isMobileData?: boolean; // Prop to indicate mobile state if needed for styling
}
const CategorySidebar: React.FC<CategorySidebarProps> = ({ categories, selectedCategory, onSelectCategory, itemCounts, isMobileData }) => {
    const totalAvailableItems = useMemo(() => Object.values(itemCounts).reduce((sum, count) => sum + count, 0), [itemCounts]);

    return (
        <div className="w-full h-full flex flex-col">
            <div className="p-4 border-b shrink-0 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest pl-2">Categories</h3>
                {/* Mobile helper text */}
                <span className="md:hidden text-[10px] text-muted-foreground">Tap to view items</span>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-1">
                <Button
                    variant={selectedCategory === null ? "secondary" : "ghost"}
                    size="lg" // Larger touch target on mobile
                    className={cn(
                        "w-full justify-start text-sm sm:text-sm h-12 sm:h-10 rounded-lg mb-2 relative overflow-hidden",
                        selectedCategory === null && "bg-primary/10 text-primary font-medium hover:bg-primary/15"
                    )}
                    onClick={() => onSelectCategory(null)}
                >
                    <ListFilter className="mr-3 h-5 w-5 sm:h-4 sm:w-4" />
                    All Items
                    <Badge variant="secondary" className="ml-auto bg-background/50 border-0">{totalAvailableItems}</Badge>
                    {selectedCategory === null && <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />}
                </Button>

                {categories.map(category => (
                    <Button
                        key={category}
                        variant={selectedCategory === category ? "secondary" : "ghost"}
                        size="lg"
                        className={cn(
                            "w-full justify-start text-sm sm:text-sm h-12 sm:h-9 rounded-lg relative overflow-hidden",
                            selectedCategory === category && "bg-accent shadow-sm font-medium"
                        )}
                        onClick={() => onSelectCategory(category)}
                    >
                        <span className="truncate flex-1 text-left">{category}</span>
                        <span className="text-xs text-muted-foreground ml-2 tabular-nums py-0.5 px-2 bg-muted/50 rounded-full">{itemCounts[category] || 0}</span>
                        {/* Chevron for mobile to indicate navigation */}
                        <div className="md:hidden ml-2 opacity-50"><RotateCcw className="h-3 w-3 rotate-180" /></div>
                        {selectedCategory === category && <div className="absolute left-0 top-1/4 bottom-1/4 w-1 bg-primary rounded-r-full" />}
                    </Button>
                ))}
            </div>
            {/* Sidebar decoration */}
            <div className="p-4 mt-auto shrink-0 hidden md:block">
                <div className="rounded-xl bg-gradient-to-br from-primary/5 to-transparent p-4 border border-primary/10">
                    <p className="text-xs text-muted-foreground">Tip: You can select multiple items across categories before adding.</p>
                </div>
            </div>
        </div>
    );
};

const GridViewCell = memo(({ columnIndex, rowIndex, style, data }: GridChildComponentProps) => {
    const { items, columnCount, ...restOfData } = data;
    const itemIndex = rowIndex * columnCount + columnIndex;
    const item = items[itemIndex] as DataItem | undefined;

    if (!item) return <div style={style} />;

    return (
        <motion.div
            style={style as any}
            className="flex items-center justify-center p-1.5 sm:p-2"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2, ease: "easeOut", delay: (rowIndex * columnCount + columnIndex) * 0.01 }}
        >
            <EnhancedSingleItemCard item={item} {...restOfData} />
        </motion.div>
    );
});
GridViewCell.displayName = 'GridViewCell';

interface EnhancedSingleItemCardProps {
    item: DataItem;
    selectedIndividualIds: Set<string>;
    selectedGroupNames: Set<string>;
    currentDisplayedIds: string[];
    handleToggleIndividual: (id: string) => void;
    handleToggleGroup: (name: string) => void;
    getGroupItemCounts: (group: ConfiguratorThreePhaseGroup) => { totalInGroup: number, displayableNow: number };
}
const EnhancedSingleItemCard: React.FC<EnhancedSingleItemCardProps> = memo(({
    item, selectedIndividualIds, selectedGroupNames, currentDisplayedIds,
    handleToggleIndividual, handleToggleGroup, getGroupItemCounts
}) => {
    const isGroup = item.itemType === 'groupItem';
    const dataPayload = item.data;

    const idOrName = isGroup ? (dataPayload as ConfiguratorThreePhaseGroup).name : (dataPayload as DataPoint).id;
    const displayName = isGroup ? (dataPayload as ConfiguratorThreePhaseGroup).representativeName : (dataPayload as DataPoint).name;
    const category = dataPayload.category;

    // Icon & Color
    const iconColor = getDeterministicColor(idOrName);
    const iconBg = getDeterministicBackground(idOrName);
    const InitialIcon = isGroup ? PackagePlus : ((dataPayload as DataPoint).icon || Info); // Use specific icon if available

    let isSelected: boolean;
    let isFullyAddedToDashboard: boolean = false;
    let badgeContent: string | React.ReactNode = null;
    let tooltipText: string = '';

    if (isGroup) {
        const groupData = dataPayload as ConfiguratorThreePhaseGroup;
        const { displayableNow, totalInGroup } = getGroupItemCounts(groupData);
        isFullyAddedToDashboard = displayableNow === 0 && groupData.ids.every(id => currentDisplayedIds.includes(id));
        isSelected = selectedGroupNames.has(groupData.name) && !isFullyAddedToDashboard;

        tooltipText = `${groupData.representativeName} (Group)`;
        if (isFullyAddedToDashboard) badgeContent = "Added";
        else if (displayableNow < totalInGroup && displayableNow > 0) badgeContent = `+${displayableNow}`;
        else if (displayableNow === totalInGroup) badgeContent = "Group";
    } else {
        const dpData = dataPayload as DataPoint;
        isFullyAddedToDashboard = currentDisplayedIds.includes(dpData.id);
        isSelected = selectedIndividualIds.has(dpData.id) && !isFullyAddedToDashboard;
        tooltipText = `${dpData.name}`;
        if (isFullyAddedToDashboard) badgeContent = "Added";
    }

    const handleToggle = () => {
        if (isFullyAddedToDashboard) return;
        if (isGroup) handleToggleGroup(idOrName);
        else handleToggleIndividual(idOrName);
    };

    return (
        <TooltipProvider delayDuration={400}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <motion.div
                        whileHover={!isFullyAddedToDashboard ? { y: -2, scale: 1.01 } : {}}
                        whileTap={!isFullyAddedToDashboard ? { scale: 0.98 } : {}}
                        onClick={handleToggle}
                        className={cn(
                            "group relative w-full h-full flex flex-col justify-between p-3 rounded-xl border transition-all duration-200 cursor-pointer overflow-hidden select-none",
                            isFullyAddedToDashboard
                                ? "bg-muted/30 border-dashed border-muted opacity-60 cursor-default"
                                : "bg-card hover:bg-card/80 border-border/50 hover:border-primary/50 hover:shadow-md backdrop-blur-sm shadow-sm",
                            isSelected && "ring-2 ring-primary border-primary bg-primary/5"
                        )}
                        style={isSelected ? { borderColor: iconColor } : {}}
                    >
                        {/* Header: Icon & Title */}
                        <div className="flex items-start gap-3 w-full">
                            <div
                                className={cn("shrink-0 p-2 rounded-lg flex items-center justify-center transition-colors h-9 w-9")}
                                style={{ backgroundColor: isFullyAddedToDashboard ? undefined : iconBg, color: isFullyAddedToDashboard ? undefined : iconColor }}
                            >
                                <InitialIcon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <h4 className="font-medium text-xs sm:text-sm leading-tight line-clamp-2 md:truncate mb-0.5" title={displayName}>{displayName}</h4>
                                <p className="text-[10px] text-muted-foreground uppercase tracking-wider truncate">{category || 'General'}</p>
                            </div>
                        </div>

                        {/* Footer info & Selection */}
                        <div className="mt-auto pt-2 flex items-center justify-between">
                            {/* ID or Status */}
                            <span className="text-[9px] font-mono text-muted-foreground/50 truncate max-w-[65%]">
                                {isGroup ? 'Group' : (dataPayload as DataPoint).nodeId}
                            </span>

                            {/* Selection Checkbox/Indicator */}
                            {!isFullyAddedToDashboard && (
                                <div className={cn(
                                    "w-4 h-4 rounded-full border flex items-center justify-center transition-all ml-auto shrink-0",
                                    isSelected ? "bg-primary border-primary text-primary-foreground" : "border-muted-foreground/30 group-hover:border-primary/50"
                                )}>
                                    {isSelected && <CheckCheck className="w-2.5 h-2.5" />}
                                </div>
                            )}
                            {isFullyAddedToDashboard && <Badge variant="outline" className="text-[9px] px-1 h-4 opacity-70">Added</Badge>}
                        </div>

                        {/* Gradient interactive background on selection */}
                        {isSelected && !isFullyAddedToDashboard && (
                            <div
                                className="absolute inset-0 opacity-10 pointer-events-none"
                                style={{ backgroundColor: iconColor }}
                            />
                        )}
                    </motion.div>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                    {tooltipText}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
});
EnhancedSingleItemCard.displayName = 'EnhancedSingleItemCard';

const BulkSelectionActions: React.FC<{
    onSelectAll: () => void; onDeselectAll: () => void; canSelectAll: boolean; canDeselectAll: boolean; selectionCount: number;
}> = ({ onSelectAll, onDeselectAll, canSelectAll, canDeselectAll, selectionCount }) => (
    <div className="flex items-center gap-2 text-sm">
        <span className={cn("text-muted-foreground mr-2", selectionCount > 0 && "text-primary font-medium")}>
            {selectionCount > 0 ? `${selectionCount} new items marked` : "Quick Actions:"}
        </span>
        <TooltipProvider delayDuration={150}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={onSelectAll} disabled={!canSelectAll} className="h-7 text-xs px-2.5">
                        <CheckCheck className="mr-1.5 h-3.5 w-3.5 text-green-500" /> Select All Visible
                    </Button>
                </TooltipTrigger>
                <TooltipContent><p>{canSelectAll ? "Select all visible & available items" : "All visible items already selected or none to select"}</p></TooltipContent>
            </Tooltip>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={onDeselectAll} disabled={!canDeselectAll} className="h-7 text-xs px-2.5">
                        <X className="mr-1.5 h-3.5 w-3.5 text-red-500" /> Deselect Visible
                    </Button>
                </TooltipTrigger>
                <TooltipContent><p>{canDeselectAll ? "Deselect all visible selected items" : "No visible items are selected"}</p></TooltipContent>
            </Tooltip>
        </TooltipProvider>
    </div>
);
BulkSelectionActions.displayName = 'BulkSelectionActions';

const EmptyStateMessage: React.FC<{ searchTerm: string, selectedCategory: string | null }> = ({ searchTerm, selectedCategory }) => {
    let title = "No Available Items";
    let message = "All items might already be on your dashboard, or there are no items matching the current filters.";
    if (searchTerm && selectedCategory) {
        title = "No items found";
        message = `Your search for "${searchTerm}" in category "${selectedCategory}" did not match any available items.`;
    } else if (searchTerm) {
        title = "No items found";
        message = `Your search for "${searchTerm}" did not match any available items. Try a different term.`;
    } else if (selectedCategory) {
        title = "Category Empty";
        message = `There are no available items in the "${selectedCategory}" category to add.`;
    }
    return (
        <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 space-y-4 animate-in fade-in zoom-in duration-300">
            <div className="p-4 rounded-full bg-muted/40 ring-1 ring-border/50">
                <Info className="h-10 w-10 text-muted-foreground" />
            </div>
            <div>
                <p className="text-lg font-semibold text-foreground">{title}</p>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto mt-1">{message}</p>
            </div>
            {/* Optional Action Button based on state logic could go here */}
        </div>
    )
};
EmptyStateMessage.displayName = 'EmptyStateMessage';

interface AddNewDataPointModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: NewDataPointFormData) => Promise<void>; // Assuming onSave will close modal internally upon success if needed
    existingCategories: string[];
    isSaving: boolean;
}

const AddNewDataPointModal: React.FC<AddNewDataPointModalProps> = ({ isOpen, onClose, onSave, existingCategories, isSaving }) => {
    const [name, setName] = useState('');
    const [category, setCategory] = useState('');
    const [unit, setUnit] = useState('');
    const [description, setDescription] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setName(''); setCategory(''); setUnit(''); setDescription(''); setFormError(null);
        }
    }, [isOpen]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !category.trim()) {
            setFormError("Name and Category are required.");
            return;
        }
        setFormError(null);
        await onSave({ name: name.trim(), category: category.trim(), unit: unit.trim(), description: description.trim() });
    };

    if (!isOpen) return null;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !isSaving) onClose(); }}>
            <DialogContent className="w-[90vw] max-w-md sm:max-w-lg" onPointerDownOutside={(e) => isSaving && e.preventDefault()}>
                <DialogHeader>
                    <DialogTitle className="text-lg sm:text-xl">Add New Data Point</DialogTitle>
                    <DialogDescription className="text-xs sm:text-sm">Enter details for the new data point. It will then be available.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4 py-2">
                    <div>
                        <label htmlFor="dp-name" className="block text-xs sm:text-sm font-medium text-muted-foreground mb-1">Name <span className="text-destructive">*</span></label>
                        <Input id="dp-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Main Power Consumption" disabled={isSaving} className="h-9 text-xs sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="dp-category" className="block text-xs sm:text-sm font-medium text-muted-foreground mb-1">Category <span className="text-destructive">*</span></label>
                        <Input id="dp-category" list="dp-categories" value={category} onChange={e => setCategory(e.target.value)} placeholder="e.g., Power, Temperature" disabled={isSaving} className="h-9 text-xs sm:text-sm" />
                        <datalist id="dp-categories">
                            {existingCategories.map(cat => <option key={cat} value={cat} />)}
                        </datalist>
                    </div>
                    <div>
                        <label htmlFor="dp-unit" className="block text-xs sm:text-sm font-medium text-muted-foreground mb-1">Unit (Optional)</label>
                        <Input id="dp-unit" value={unit} onChange={e => setUnit(e.target.value)} placeholder="e.g., kWh, °C" disabled={isSaving} className="h-9 text-xs sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="dp-description" className="block text-xs sm:text-sm font-medium text-muted-foreground mb-1">Description (Optional)</label>
                        <textarea id="dp-description" value={description} onChange={e => setDescription(e.target.value)} rows={3}
                            className="w-full p-2 border rounded-md text-xs sm:text-sm focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
                            placeholder="Additional details..." disabled={isSaving} />
                    </div>
                    {formError && <p className="text-xs sm:text-sm text-destructive">{formError}</p>}

                    <DialogFooter className="pt-2 flex-col-reverse sm:flex-row">
                        <Button type="button" variant="outline" onClick={onClose} disabled={isSaving} className="w-full sm:w-auto" size="sm">Cancel</Button>
                        <Button type="submit" disabled={isSaving || !name.trim() || !category.trim()} className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground" size="sm">
                            {isSaving ? "Saving..." : "Save Data Point"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
AddNewDataPointModal.displayName = "AddNewDataPointModal";

export default DashboardItemConfigurator;