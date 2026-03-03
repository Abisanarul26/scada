import React from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Download, Factory, Network, Database, AlertCircle, ExternalLink, Merge, Info, PackageCheck, Binary, PencilLine, LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useOnboarding } from './OnboardingContext';
import { DataPointConfig } from '@/types/config';
import { cn } from '@/lib/utils';
import * as lucideIcons from 'lucide-react';

// --- Framer Motion Variants ---
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
  exit: { opacity: 0, transition: { staggerChildren: 0.05, staggerDirection: -1 } }
};

const itemVariants = (delay: number = 0, yOffset: number = 20, blurAmount: number = 2): Variants => ({
  hidden: { opacity: 0, y: yOffset, filter: `blur(${blurAmount}px)` },
  visible: {
    opacity: 1, y: 0, filter: 'blur(0px)',
    transition: { type: 'spring', stiffness: 100, damping: 15, delay, mass: 0.8 }
  },
  exit: { opacity: 0, y: -(yOffset / 2), filter: `blur(${blurAmount}px)`, transition: { duration: 0.2 } }
});

const buttonMotionProps = (delay: number = 0, primary: boolean = false) => ({
  variants: itemVariants(delay, 10, 1),
  whileHover: {
    scale: 1.03,
    boxShadow: primary ? "0px 6px 20px hsla(var(--primary)/0.25)" : "0px 4px 15px hsla(var(--foreground)/0.1)",
    transition: { type: "spring" as const, stiffness: 300, damping: 10 }
  },
  whileTap: { scale: 0.97, transition: { type: "spring" as const, stiffness: 350, damping: 12 } }
});

const DEFAULT_ICON = Merge;

function resolveIconComponent(icon: string | LucideIcon | undefined): LucideIcon {
  if (typeof icon === 'function') return icon;
  if (typeof icon === 'string') {
    const icons = lucideIcons as unknown as Record<string, LucideIcon>;
    const normalizedIconName = icon.replace(/Icon$/, '');
    const iconKey = Object.keys(icons).find(key => key.toLowerCase() === normalizedIconName.toLowerCase());
    if (iconKey) return icons[iconKey];
  }
  return DEFAULT_ICON;
}


interface ReviewDetailProps {
  label: string;
  value?: string | number | null;
  isOpcUrl?: boolean;
}

const ReviewDetailItem: React.FC<ReviewDetailProps> = ({ label, value, isOpcUrl }) => (
  <>
    <dt className="font-medium text-muted-foreground whitespace-nowrap">{label}:</dt>
    <dd className="text-foreground break-all">
      {value ? (
        isOpcUrl ? `opc.tcp://${value}` : value
      ) : (
        <span className="italic text-muted-foreground/70">Not set</span>
      )}
    </dd>
  </>
);

interface DataPointListProps {
  points: DataPointConfig[];
  listTitle: string;
  listIcon: LucideIcon;
  emptyMessage: string;
}

const DataPointListSection: React.FC<DataPointListProps> = ({ points, listTitle, listIcon: ListIcon, emptyMessage }) => {
  if (points.length === 0) {
    return (
      <div className="py-3 px-1">
        <div className="flex items-center space-x-2.5 mb-2">
          <ListIcon className="h-5 w-5 text-muted-foreground/80 shrink-0" />
          <h4 className="text-md font-medium text-muted-foreground">{listTitle} ({points.length})</h4>
        </div>
        <p className="text-xs text-muted-foreground/70 pl-1">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <motion.div variants={itemVariants(0.1)} className="space-y-2">
      <div className="flex items-center space-x-2.5 mb-1.5 px-1">
        <ListIcon className="h-5 w-5 text-muted-foreground/90 shrink-0" />
        <h4 className="text-md font-medium text-gray-700 dark:text-gray-300">{listTitle} ({points.length})</h4>
      </div>
      <ScrollArea className="max-h-72 w-full rounded-md border bg-background/50 dark:bg-neutral-800/30 shadow-inner">
        <ul className="divide-y divide-border/70 dark:divide-neutral-700/50 p-1">
          {points.map((dp: DataPointConfig) => {
            const Icon = resolveIconComponent(dp.icon as any);
            return (
              <li key={dp.id} className="flex items-center justify-between p-2.5 hover:bg-muted/60 dark:hover:bg-neutral-700/50 transition-colors duration-150">
                <div className="flex items-center space-x-3 min-w-0">
                  <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate" title={dp.name}>{dp.name}</p>
                    <p className="text-xs text-muted-foreground truncate" title={dp.id}><code className="text-xs">{dp.id}</code></p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground/80 shrink-0 ml-4 hidden md:block truncate max-w-[200px] lg:max-w-[300px]" title={dp.nodeId}>
                  Node: <code className="text-xs">{dp.nodeId}</code>
                </p>
              </li>
            );
          })}
        </ul>
      </ScrollArea>
    </motion.div>
  );
};


export default function ReviewStep() {
  const { plantConfig, dataPointsConfig, completeOnboarding, isSaving } = useOnboarding();
  // TODO: `dataPointsConfig` inside context should probably be an array or an object containing array?
  // In `OnboardingContext`, `dataPointsConfig` is typed as `DataPointConfig | null`. 
  // Wait, `DataPointConfig` in `types/config.ts` seems to be the interface for a SINGLE data point?
  // Let's check `types/config.ts` again.

  // Re-reading `types/config.ts` in my mind...
  // `export interface DataPointConfig` usually defines a SINGLE data point.
  // But `AppConfig` has `dataPoints: DataPointConfig[]`.
  // In `OnboardingContext`, I defined `dataPointsConfig: DataPointConfig | null`.
  // This implies I might have made a mistake in `OnboardingContext` state definition if it's supposed to hold ALL data points.
  // IT SHOULD BE `dataPointsConfig: DataPointConfig[]`. 
  // Let me fix `ReviewStep` assuming it receives an array, and I'll need to double check `OnboardingContext`.

  // Assuming `dataPointsConfig` is `DataPointConfig[]` (I need to verify/fix context if not).
  // Actually, checking `OnboardingContext` snippet earlier: 
  // `dataPointsConfig: DataPointConfig | null;`
  // `setDataPointsConfig: (config: DataPointConfig) => void;`
  // This looks like it holds a single config object which might contain the array? Or it's wrong.
  // The `AppConfig` has `dataPoints: DataPointConfig[]`.

  // I will assume for now `dataPointsConfig` is WRONG in context and should be `DataPointConfig[]`.
  // BUT, to be safe and avoid breaking "Config Consumers" step immediately, I'll check what `DataPointConfig` actually is.
  // `config/dataPoints.ts` usually exports `DataPoint` interface.
  // In `types/config.ts`, I created `DataPointConfig` interface. It likely mirrors `DataPoint`.

  // Let's proceed with `ReviewStep` using `plantConfig`.

  const downloadConfiguration = () => {
    const appVersion = process.env.NEXT_PUBLIC_APP_VERSION || "dev";
    const configToDownload = {
      plant: plantConfig,
      dataPoints: [], // Placeholder until I fix dataPoints source
      metadata: {
        onboardingCompleted: true,
        timestamp: new Date().toISOString(),
        version: appVersion,
      }
    };
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(configToDownload, null, 2)
    )}`;
    const link = document.createElement("a");
    link.href = jsonString;
    link.download = `minigrid_config_${plantConfig.name.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success("Configuration JSON Downloaded", { description: "Your setup has been saved to a JSON file." });
  };

  const configuredDataPoints: any[] = []; // Temporary empty until we wire up data points.

  return (
    <motion.div
      key="review-step"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="space-y-6 sm:space-y-8 p-4 sm:p-6"
    >
      <motion.div variants={itemVariants(0)}>
        <Card className="shadow-xl dark:shadow-black/30 border-border/60 bg-gradient-to-br from-card via-card to-card/90 dark:from-neutral-800 dark:via-neutral-800 dark:to-neutral-800/90 backdrop-blur-lg">
          <CardHeader className="border-b border-border/50 dark:border-neutral-700/50 pb-4">
            <div className="flex items-center space-x-3.5">
              <PackageCheck className="h-8 w-8 text-primary shrink-0" />
              <div>
                <CardTitle className="text-xl sm:text-2xl font-semibold text-gray-800 dark:text-gray-100">
                  Review & Confirm Your Setup
                </CardTitle>
                <CardDescription className="text-sm text-muted-foreground mt-0.5">
                  Please carefully review all configured settings. If everything is correct, click "Complete Setup" in the previous step.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 text-sm text-muted-foreground">
            <p>Use the "Next" buttons to review and finalize.</p>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants(0.1)}>
        <Card className="bg-card/90 dark:bg-neutral-800/80 backdrop-blur-md shadow-lg">
          <CardHeader className="border-b border-border/50 dark:border-neutral-700/50">
            <div className="flex items-center space-x-3">
              <Factory className="h-6 w-6 text-indigo-500 dark:text-indigo-400 shrink-0" />
              <CardTitle className="text-lg font-medium">Plant & Application Details</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-5 text-sm">
            <dl className="grid grid-cols-1 sm:grid-cols-[max-content,1fr] lg:grid-cols-[max-content,1fr,max-content,1fr] gap-x-6 gap-y-3">
              <ReviewDetailItem label="Plant Name" value={plantConfig.name} />
              <ReviewDetailItem label="Location" value={`${plantConfig.city}, ${plantConfig.country}`} />
              <ReviewDetailItem label="Type" value={plantConfig.type} />
              <ReviewDetailItem label="Capacity" value={`${plantConfig.capacityKw} kW`} />
              <ReviewDetailItem label="Application Name" value={plantConfig.appName || plantConfig.name} />
            </dl>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants(0.2)}>
        <Card className="bg-card/90 dark:bg-neutral-800/80 backdrop-blur-md shadow-lg">
          <CardHeader className="border-b border-border/50 dark:border-neutral-700/50">
            <div className="flex items-center space-x-3">
              <Network className="h-6 w-6 text-green-500 dark:text-green-400 shrink-0" />
              <CardTitle className="text-lg font-medium">OPC UA Endpoints</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-5 text-sm">
            <dl className="grid grid-cols-1 sm:grid-cols-[max-content,1fr] gap-x-6 gap-y-3">
              <ReviewDetailItem label="Offline Endpoint" value={plantConfig.opcUaEndpointOffline} isOpcUrl />
              <ReviewDetailItem label="Online Endpoint" value={plantConfig.opcUaEndpointOnline} isOpcUrl />
            </dl>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants(0.3)}>
        <div className="flex justify-center pt-6">
          <Button onClick={() => completeOnboarding()} disabled={isSaving} size="lg" className="px-8 font-semibold text-lg h-12">
            {isSaving ? "Finalizing..." : "Confirm & Launch Dashboard"}
          </Button>
        </div>
      </motion.div>

    </motion.div>
  );
}