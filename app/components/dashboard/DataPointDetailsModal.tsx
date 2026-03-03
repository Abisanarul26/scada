import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { DataPoint } from '@/config/dataPoints';
import PowerTimelineGraph from '@/app/control/PowerTimelineGraph';
import { NodeData } from '@/app/DashboardData/dashboardInterfaces';
import { PowerTimelineGraphConfig } from '@/app/control/PowerTimelineGraphConfigurator';
import { formatValueWithPrefix } from '@/lib/formatUtils';
import { cn } from '@/lib/utils';
import { Calendar as CalendarIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';

interface DataPointDetailsModalProps {
    isOpen: boolean;
    onClose: () => void;
    dataPoint: DataPoint;
    currentValue: any;

    allPossibleDataPoints: DataPoint[];
}

export const DataPointDetailsModal: React.FC<DataPointDetailsModalProps> = ({
    isOpen,
    onClose,
    dataPoint,
    currentValue,
    allPossibleDataPoints
}) => {

    // State for time range
    const [timeRange, setTimeRange] = React.useState<any>('1d'); // Default 1 day as requested
    const [selectedDate, setSelectedDate] = React.useState<Date>(new Date());
    const [isCalendarOpen, setIsCalendarOpen] = React.useState(false);

    // Construct a temporary graph config for this single point
    const graphConfig: PowerTimelineGraphConfig = React.useMemo(() => ({
        id: `detail-view-${dataPoint.id}`,
        name: `${dataPoint.name} History`,
        exportMode: 'auto',
        series: [{
            id: dataPoint.id,
            name: dataPoint.name,
            icon: 'Activity',
            unit: dataPoint.unit,
            color: 'hsl(var(--primary))',
            dataSequence: [{ id: dataPoint.id, operator: '+' }],
            dpIds: [dataPoint.id],
            displayType: 'line',
            drawOnGraph: true,
            visible: true,
            showCard: false,
            role: 'other'
        }]
    }), [dataPoint]);

    // Format current value with SI prefix
    // dataPoint.unit might be undefined, handle that
    // If unit is '%', formatValueWithPrefix handles it correctly.
    const displayValue = formatValueWithPrefix(currentValue, dataPoint.unit, dataPoint.precision || 2);

    // Extract value and unit from formatted string for styling
    // Expected format: "25.5 kW" or "25.5"
    const [valPart, unitPart] = displayValue.split(' ');

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        {dataPoint.name}
                    </DialogTitle>
                    <DialogDescription>
                        {dataPoint.description || "Detailed historical view"}
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-6 py-4">
                    {/* Current Value Large Display */}
                    <div className="flex flex-col items-center justify-center p-6 bg-muted/30 rounded-xl border relative overflow-hidden">
                        <span className="text-xs text-muted-foreground uppercase tracking-widest font-semibold z-10">Current Value</span>
                        <div className="flex items-baseline gap-1 mt-2 z-10">
                            <span className="text-5xl font-bold tabular-nums tracking-tight">{valPart}</span>
                            {unitPart && <span className="text-2xl text-muted-foreground font-medium">{unitPart}</span>}
                        </div>
                        {dataPoint.notes && <p className="mt-4 text-sm text-muted-foreground italic max-w-lg text-center z-10">{dataPoint.notes}</p>}

                        {/* Background Decoration */}
                        <div className="absolute inset-0 bg-gradient-to-b from-background/50 to-transparent pointer-events-none" />
                    </div>

                    {/* Graph Section */}
                    <div className="h-[450px] w-full bg-card rounded-xl border p-4 flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-muted-foreground">History</h3>
                            {/* Time Scale Controls */}
                            <div className="flex items-center bg-muted/50 p-1 rounded-lg">
                                {(['1h', '6h', '1d', '1w'] as const).map((range) => (
                                    <button
                                        key={range}
                                        onClick={() => setTimeRange(range)}
                                        className={cn(
                                            "px-3 py-1 text-xs font-medium rounded-md transition-all",
                                            timeRange === range
                                                ? "bg-background shadow-sm text-foreground"
                                                : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                                        )}
                                    >
                                        {range.toUpperCase()}
                                    </button>
                                ))}
                            </div>

                            {/* Date Picker (visible when range is compatible or generally available) */}
                            <div className="flex items-center gap-2">
                                <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
                                    <PopoverTrigger asChild>
                                        <Button
                                            variant={"outline"}
                                            size="sm"
                                            className={cn(
                                                "h-8 justify-start text-left font-normal w-[140px]",
                                                !selectedDate && "text-muted-foreground"
                                            )}
                                        >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="end">
                                        <Calendar
                                            mode="single"
                                            selected={selectedDate}
                                            onSelect={(date) => {
                                                if (date) {
                                                    setSelectedDate(date);
                                                    setIsCalendarOpen(false);
                                                    // Force to 1d if checking history
                                                    if (timeRange !== '1d' && timeRange !== '7d') {
                                                        setTimeRange('1d');
                                                    }
                                                }
                                            }}
                                            initialFocus
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>
                        </div>

                        <div className="flex-1 min-h-0">
                            <PowerTimelineGraph
                                config={graphConfig}
                                allPossibleDataPoints={allPossibleDataPoints}
                                timeScale={timeRange}
                                isLiveSourceAvailable={true}
                                useDemoDataSource={false}
                                selectedDate={selectedDate}
                                activeTab={['kWh', 'Wh', 'Ah', 'kVARh', 'MWh', 'GWh'].some(u => dataPoint.unit?.toLowerCase().includes(u.toLowerCase())) ? "energy" : "power"}
                            />
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};
