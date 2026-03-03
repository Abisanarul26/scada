import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DataPoint } from '@/config/dataPoints';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { X, PlusCircle, Search, Zap, ArrowUp, ArrowDown, Save, ArrowLeft, Settings2, Server, RotateCcw, Database } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import IconPicker from './IconPicker';
import { icons } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export type ArithmeticOperator = '+' | '-' | '*' | '/';

export interface DataSequenceItem {
  id: string;
  operator: ArithmeticOperator;
}

export interface TimelineSeries {
  id: string;
  name: string;
  dpIds?: string[]; // Deprecated but kept for compatibility during migration
  dataSequence: DataSequenceItem[];
  color: string;
  displayType: 'line' | 'area';
  role: 'generation' | 'usage' | 'gridFeed' | 'other';
  icon: keyof typeof icons;
  visible: boolean;
  drawOnGraph: boolean;
  showCard: boolean;
  unit?: string;
  multiplier?: number;
  precision?: number;
  invert?: boolean;
}

export interface PowerTimelineGraphConfig {
  series: TimelineSeries[];
  exportMode: 'auto' | 'manual';
}

interface PowerTimelineGraphConfiguratorProps {
  isOpen: boolean;
  onClose: () => void;
  allPossibleDataPoints: DataPoint[];
  currentConfig: PowerTimelineGraphConfig;
  onSaveConfiguration: (newConfig: PowerTimelineGraphConfig) => void;
}

interface CategoryDataPointManagerProps {
  categoryTitle: string;
  allPossibleDataPoints: DataPoint[];
  currentSequence: DataSequenceItem[];
  onSequenceUpdate: (newSequence: DataSequenceItem[]) => void;
  dataPointsMap: Map<string, DataPoint>;
  icon?: React.ReactNode;
  instanceId: string;
}

const CategoryDataPointManager: React.FC<CategoryDataPointManagerProps> = ({
  categoryTitle,
  allPossibleDataPoints,
  currentSequence,
  onSequenceUpdate,
  dataPointsMap,
  icon,
  instanceId,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const availableDataPointsToSelect = useMemo(() => {
    return allPossibleDataPoints.filter(dp =>
      dp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      dp.id.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [allPossibleDataPoints, searchTerm]);

  const pillAnimationVariants = {
    initial: { opacity: 0, y: -10, scale: 0.8 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, x: -20, scale: 0.8, transition: { duration: 0.2 } },
  };

  const listItemAnimationVariants = {
    initial: { opacity: 0, x: -10 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 10, transition: { duration: 0.15 } },
  };

  const handleRemove = (index: number) => {
    const newSeq = [...currentSequence];
    newSeq.splice(index, 1);
    onSequenceUpdate(newSeq);
  };

  const handleOperatorChange = (index: number, op: ArithmeticOperator) => {
    const newSeq = [...currentSequence];
    if (newSeq[index]) {
      newSeq[index].operator = op;
      onSequenceUpdate(newSeq);
    }
  };

  const handleAdd = (id: string) => {
    // Default operator is +
    onSequenceUpdate([...currentSequence, { id, operator: '+' }]);
  };

  return (
    <div className="space-y-3 p-4 border rounded-lg shadow-sm bg-card h-full flex flex-col">
      <div className="flex items-center space-x-3">
        {icon && <span className="text-primary">{icon}</span>}
        <h3 className="text-lg font-semibold text-foreground">{categoryTitle}</h3>
        <Badge variant="secondary" className="ml-auto px-2.5 py-0.5 text-sm">
          {currentSequence.length} selected
        </Badge>
      </div>

      {currentSequence.length > 0 && (
        <div className="space-y-1">
          <Label className="text-xs font-medium text-muted-foreground">Calculation Sequence:</Label>
          <ScrollArea className="max-h-[150px] rounded-md p-1 -m-1">
            <div className="flex flex-wrap gap-2 items-center">
              <AnimatePresence>
                {currentSequence.map((item, index) => {
                  const dp = dataPointsMap.get(item.id);
                  if (!dp) return null;
                  return (
                    <motion.div
                      key={`${instanceId}-selected-${item.id}-${index}`}
                      layout
                      variants={pillAnimationVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className="flex items-center gap-1"
                    >
                      {index > 0 && (
                        <Select
                          value={item.operator}
                          onValueChange={(val: ArithmeticOperator) => handleOperatorChange(index, val)}
                        >
                          <SelectTrigger className="h-6 w-[50px] px-1 text-xs bg-muted border-none">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="+">+</SelectItem>
                            <SelectItem value="-">-</SelectItem>
                            <SelectItem value="*">×</SelectItem>
                            <SelectItem value="/">÷</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      <Badge variant="outline" className="text-sm py-1 pl-2.5 pr-1.5 border-primary/50 bg-primary/10 flex items-center">
                        <span className="mr-1 max-w-[150px] truncate">{dp.name}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-4 w-4 rounded-full hover:bg-destructive/20 hover:text-destructive ml-1"
                          onClick={() => handleRemove(index)}
                          aria-label={`Remove ${dp.name}`}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </Badge>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </ScrollArea>
        </div>
      )}

      <div className="flex-grow flex flex-col min-h-0">
        <Label className="text-xs font-medium text-muted-foreground mb-1 block">Available to add:</Label>
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search & add data points..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 pr-10"
            aria-label="Search available data points"
          />
          {searchTerm && (
            <Button
              variant="ghost"
              size="sm"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        <ScrollArea className="flex-grow rounded-md border">
          <AnimatePresence mode="sync">
            {availableDataPointsToSelect.length > 0 ? (
              availableDataPointsToSelect.map((dp) => (
                <motion.div
                  key={`${instanceId}-available-${dp.id}`}
                  layout
                  variants={listItemAnimationVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={{ type: 'spring', stiffness: 500, damping: 25, duration: 0.2 }}
                  className="flex items-center justify-between p-2.5 hover:bg-muted/50 rounded-md"
                >
                  <Label htmlFor={`add-${instanceId}-${dp.id}`} className="text-sm font-normal cursor-pointer flex-grow select-none">
                    {dp.name} <span className="text-xs text-muted-foreground">({dp.id})</span>
                  </Label>
                  <Button
                    id={`add-${instanceId}-${dp.id}`}
                    variant="ghost"
                    size="sm"
                    onClick={() => handleAdd(dp.id)}
                    className="text-primary hover:text-primary shrink-0"
                    aria-label={`Add ${dp.name}`}
                  >
                    <PlusCircle className="h-4 w-4 mr-1.5" /> Add
                  </Button>
                </motion.div>
              ))
            ) : (
              searchTerm ?
                <p className="text-sm text-muted-foreground text-center py-4 px-2">No matches for &quot;{searchTerm}&quot;.</p> :
                <p className="text-sm text-muted-foreground text-center py-4 px-2">No data points available.</p>
            )}
          </AnimatePresence>
        </ScrollArea>
      </div>
    </div>
  );
};

const BackendSettingsTab = () => {
  const [hostInput, setHostInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<"checking" | "online" | "offline" | "error">("checking");

  useEffect(() => {
    // Load current config
    fetch('/api/backend-config')
      .then(res => res.json())
      .then(data => {
        if (data.host) setHostInput(data.host);
        else setHostInput(""); // Automatic
      })
      .catch(err => console.error("Failed to load backend config", err));

    checkStatus();
  }, []);

  const checkStatus = async () => {
    setStatus("checking");
    try {
      const res = await fetch('/api/db-status');
      const data = await res.json();
      if (data.status === 'online') setStatus("online");
      else setStatus("offline");
    } catch (e) {
      setStatus("error");
    }
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/backend-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ host: hostInput.trim() === "" ? null : hostInput.trim() })
      });
      if (res.ok) {
        toast.success("Backend configuration saved");
        checkStatus();
      } else {
        toast.error("Failed to save configuration");
      }
    } catch (e) {
      toast.error("Error saving configuration");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = async () => {
    setHostInput("");
    // Also trigger save with null
    setIsLoading(true);
    try {
      const res = await fetch('/api/backend-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ host: null })
      });
      if (res.ok) {
        toast.success("Configuration reset to Automatic");
        checkStatus();
      } else {
        toast.error("Failed to reset configuration");
      }
    } catch (e) {
      toast.error("Error resetting configuration");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 p-4">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between p-4 border rounded-lg bg-card">
          <div className="space-y-1">
            <Label className="text-base font-semibold flex items-center gap-2">
              <Database className="h-4 w-4" />
              History Database Status
            </Label>
            <p className="text-sm text-muted-foreground">
              Status of the connection to the data history service.
            </p>
          </div>
          <Badge variant={status === 'online' ? 'default' : 'destructive'} className={cn("px-3 py-1", status === 'online' && "bg-green-600 hover:bg-green-700")}>
            {status === 'checking' && "Checking..."}
            {status === 'online' && "Online"}
            {status === 'offline' && "Offline"}
            {status === 'error' && "Error"}
          </Badge>
        </div>

        <div className="space-y-2">
          <Label htmlFor="backend-ip">Backend Host / IP Address</Label>
          <div className="flex gap-2">
            <Input
              id="backend-ip"
              placeholder="Automatic (uses page host)"
              value={hostInput}
              onChange={(e) => setHostInput(e.target.value)}
            />
            <Button variant="outline" size="icon" onClick={handleReset} title="Reset to Automatic">
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Leave empty to automatically use the same host as the dashboard. Port is always 8003.
          </p>
        </div>

        <div className="flex justify-end pt-4">
          <Button onClick={handleSave} disabled={isLoading}>
            {isLoading ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </div>
    </div>
  );
};

const PowerTimelineGraphConfigurator: React.FC<PowerTimelineGraphConfiguratorProps> = ({
  isOpen,
  onClose,
  allPossibleDataPoints,
  currentConfig,
  onSaveConfiguration,
}) => {
  const [config, setConfig] = useState<PowerTimelineGraphConfig>(currentConfig);
  const [activeTab, setActiveTab] = useState("series");

  const dataPointsMap = useMemo(() => {
    const map = new Map<string, DataPoint>();
    allPossibleDataPoints.forEach(dp => map.set(dp.id, dp));
    return map;
  }, [allPossibleDataPoints]);

  useEffect(() => {
    if (isOpen) {
      // Deep copy to prevent modifying the original object directly
      const deepCopy = JSON.parse(JSON.stringify(currentConfig));

      // Migrate old configs
      if (deepCopy.series) {
        deepCopy.series.forEach((s: any) => {
          if (!s.dataSequence && s.dpIds) {
            s.dataSequence = s.dpIds.map((id: string) => ({ id, operator: '+' }));
          }
          if (s.dataSequence && s.dataSequence.length > 0) {
            // Ensure valid operators
            s.dataSequence.forEach((ds: any) => {
              if (!ds.operator) ds.operator = '+';
            });
          } else if (!s.dataSequence) {
            s.dataSequence = [];
          }
          if (s.showCard === undefined) {
            s.showCard = true;
          }
        });
      }
      setConfig(deepCopy);
    }
  }, [isOpen, currentConfig]);

  const handleSave = () => {
    onSaveConfiguration(config);
    onClose();
  };

  const handleReorder = (seriesId: string, direction: 'up' | 'down') => {
    const index = config.series.findIndex(s => s.id === seriesId);
    if (index === -1) return;

    const newSeries = [...config.series];
    const [item] = newSeries.splice(index, 1);

    if (direction === 'up' && index > 0) {
      newSeries.splice(index - 1, 0, item);
    } else if (direction === 'down' && index < newSeries.length) {
      newSeries.splice(index + 1, 0, item);
    } else {
      newSeries.splice(index, 0, item);
    }

    setConfig({ ...config, series: newSeries });
  };

  const [editingSeries, setEditingSeries] = useState<TimelineSeries | null>(null);

  if (!isOpen) {
    return null;
  }

  const renderSeriesList = () => (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Configured Series</h3>
        <Button onClick={() => setEditingSeries({
          id: `new_${Date.now()}`,
          name: 'New Series',
          dataSequence: [],
          color: '#4d4dff',
          displayType: 'line',
          role: 'other',
          icon: 'Zap',
          visible: true,
          drawOnGraph: true,
          showCard: true,
          unit: 'kW',
          multiplier: 1,
          precision: 2,
          invert: false
        })}>
          <PlusCircle className="h-4 w-4 mr-2" />
          Add New Series
        </Button>
      </div>
      <ScrollArea className="h-[calc(100vh-450px)]">
        <div className="space-y-1 pr-4">
          {config.series.map((series, index) => (
            <motion.div
              key={series.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="p-3 border rounded-lg flex items-center gap-4 hover:bg-muted/50"
            >
              <div className="w-6 h-6 rounded-sm shrink-0" style={{ backgroundColor: series.color }} />
              <div className="flex-grow">
                <p className="font-semibold">{series.name}</p>
                <p className="text-xs text-muted-foreground">{series.dataSequence?.length || 0} data point(s) - Unit: {series.unit || 'auto'}</p>
              </div>
              <div className="flex items-center gap-1">
                <div className="flex flex-col gap-1">
                  <Button variant="ghost" size="icon" className="h-5 w-5" disabled={index === 0} onClick={() => handleReorder(series.id, 'up')}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-5 w-5" disabled={index === config.series.length - 1} onClick={() => handleReorder(series.id, 'down')}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </div>
                <Button variant="outline" size="sm" onClick={() => setEditingSeries(series)}>
                  Edit
                </Button>
                <Button variant="destructive" size="sm" onClick={() => {
                  const newSeries = config.series.filter(s => s.id !== series.id);
                  setConfig({ ...config, series: newSeries });
                }}>
                  Remove
                </Button>
              </div>
            </motion.div>
          ))}
          {config.series.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <p>No data series configured.</p>
              <p className="text-sm">Click &quot;Add New Series&quot; to get started.</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );

  const renderEditView = () => {
    if (!editingSeries) return null;

    const handleSeriesUpdate = (updatedSeries: TimelineSeries) => {
      const index = config.series.findIndex(s => s.id === updatedSeries.id);
      let newSeriesList: TimelineSeries[];
      if (index > -1) {
        newSeriesList = [...config.series];
        newSeriesList[index] = updatedSeries;
      } else {
        newSeriesList = [...config.series, updatedSeries];
      }
      setConfig({ ...config, series: newSeriesList });
      setEditingSeries(null);
    };

    return (
      <div className="space-y-1 h-full flex flex-col">
        <Button variant="ghost" onClick={() => setEditingSeries(null)} className="self-start">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Series List
        </Button>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-1 ml-10">
          <div className="md:col-span-2">
            <Label htmlFor="series-name" className="mb-2">Series Name</Label>
            <Input
              id="series-name"
              value={editingSeries.name}
              onChange={(e) => setEditingSeries({ ...editingSeries, name: e.target.value })}
              placeholder="e.g., Solar Production"
            />
          </div>
          <div>
            <Label htmlFor="series-color" className="mb-2">Color</Label>
            <Input
              id="series-color"
              type="color"
              value={editingSeries.color}
              onChange={(e) => setEditingSeries({ ...editingSeries, color: e.target.value })}
              className="h-10"
            />
          </div>
          <div className="md:col-span-3 grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="series-role" className="mb-2">Series Role</Label>
              <Select
                value={editingSeries.role}
                onValueChange={(value: 'generation' | 'usage' | 'gridFeed' | 'other') => setEditingSeries({ ...editingSeries, role: value })}
              >
                <SelectTrigger id="series-role">
                  <SelectValue placeholder="Select a role..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="generation">Generation</SelectItem>
                  <SelectItem value="usage">Usage</SelectItem>
                  <SelectItem value="gridFeed">Grid Feed</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">Used for Net Power calculation.</p>
            </div>
            <div>
              <Label htmlFor="display-type" className="mb-2">Display Type</Label>
              <Select
                value={editingSeries.displayType}
                onValueChange={(value: 'line' | 'area') => setEditingSeries({ ...editingSeries, displayType: value })}
              >
                <SelectTrigger id="display-type">
                  <SelectValue placeholder="Select a type..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="line">Line</SelectItem>
                  <SelectItem value="area">Area</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">Visual style on the graph.</p>
            </div>
          </div>
          <div className="md:col-span-3">
            <IconPicker
              selectedIcon={editingSeries.icon}
              onIconSelect={(iconName) => setEditingSeries({ ...editingSeries, icon: iconName as keyof typeof icons })}
            />
          </div>
          <div>
            <Label htmlFor="series-unit" className="m-2">Unit</Label>
            <Input
              id="series-unit"
              value={editingSeries.unit}
              onChange={(e) => setEditingSeries({ ...editingSeries, unit: e.target.value })}
              placeholder="e.g., kW"
            />
          </div>
          <div>
            <Label htmlFor="series-multiplier" className="m-2">Multiplier</Label>
            <Input
              id="series-multiplier"
              type="number"
              value={editingSeries.multiplier}
              onChange={(e) => setEditingSeries({ ...editingSeries, multiplier: parseFloat(e.target.value) })}
              placeholder="e.g., 1"
            />
          </div>
          <div>
            <Label htmlFor="series-precision" className="m-2">Precision</Label>
            <Input
              id="series-precision"
              type="number"
              value={editingSeries.precision}
              onChange={(e) => setEditingSeries({ ...editingSeries, precision: parseInt(e.target.value) })}
              placeholder="e.g., 2"
              min="0"
              max="10"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-2 ml-10">
          <div className="flex items-center space-x-2 rounded-lg border p-3">
            <Switch
              id="draw-on-graph"
              checked={editingSeries.drawOnGraph}
              onCheckedChange={(checked) => setEditingSeries({ ...editingSeries, drawOnGraph: checked })}
            />
            <Label htmlFor="draw-on-graph" className="cursor-pointer text-sm">
              Draw on Graph
            </Label>
          </div>
          <div className="flex items-center space-x-2 rounded-lg border p-3">
            <Switch
              id="show-card"
              checked={editingSeries.showCard !== false}
              onCheckedChange={(checked) => setEditingSeries({ ...editingSeries, showCard: checked })}
            />
            <Label htmlFor="show-card" className="cursor-pointer text-sm">
              Show Card
            </Label>
          </div>
          <div className="flex items-center space-x-2 rounded-lg border p-3">
            <Switch
              id="invert-series"
              checked={!!editingSeries.invert}
              onCheckedChange={(checked) => setEditingSeries({ ...editingSeries, invert: checked })}
            />
            <Label htmlFor="invert-series" className="cursor-pointer text-sm">
              Invert Values (+/-)
            </Label>
          </div>
        </div>
        <div className="flex-grow min-h-100 pt-1 ml-10">
          <CategoryDataPointManager
            instanceId={`series-editor-${editingSeries.id}`}
            categoryTitle="Calculation Sequence"
            allPossibleDataPoints={allPossibleDataPoints}
            currentSequence={editingSeries.dataSequence || []}
            onSequenceUpdate={(newSeq) => setEditingSeries(prev => prev ? { ...prev, dataSequence: newSeq } : null)}
            dataPointsMap={dataPointsMap}
          />
        </div>
        <div className="flex justify-end pt-4">
          <Button onClick={() => handleSeriesUpdate(editingSeries)}>
            <Save className="h-4 w-4 mr-2" />
            Save Series
          </Button>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) { onClose(); } }}>
      <DialogContent className="sm:max-w-[800px] md:max-w-[850px] p-0 flex flex-col overflow-hidden h-[98vh]">
        <DialogHeader className="p-6 border-b shrink-0">
          <DialogTitle className="text-xl flex items-center">
            <Settings2 className="h-5 w-5 mr-2 text-primary" />
            Configure Power Timeline Graph
          </DialogTitle>
          <DialogDescription>
            Add, remove, and edit the data series displayed on the timeline graph.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="series" className="flex-grow flex flex-col overflow-hidden" value={activeTab} onValueChange={setActiveTab}>
          <div className="px-6 pt-2 shrink-0">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="series">Data Series</TabsTrigger>
              <TabsTrigger value="backend">Backend Connection</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="series" className="flex-grow overflow-y-auto px-6 mt-2">
            {editingSeries ? renderEditView() : renderSeriesList()}
          </TabsContent>

          <TabsContent value="backend" className="flex-grow overflow-y-auto px-6 mt-2">
            <BackendSettingsTab />
          </TabsContent>
        </Tabs>

        {activeTab === 'series' && !editingSeries && (
          <DialogFooter className="px-6 py-4 border-t shrink-0 flex justify-end">
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button onClick={handleSave}>
                <Save className="h-4 w-4 mr-2" />
                Save Configuration
              </Button>
            </div>
          </DialogFooter>
        )}
        {activeTab === 'backend' && (
          <DialogFooter className="px-6 py-4 border-t shrink-0 flex justify-end">
            <Button variant="ghost" onClick={onClose}>Close</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PowerTimelineGraphConfigurator;
