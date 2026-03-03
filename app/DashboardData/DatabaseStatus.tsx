"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Database, Server, ServerOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface DatabaseStatusProps {
  status: "online" | "offline" | "disconnected";
}

const DatabaseStatus: React.FC<DatabaseStatusProps> = React.memo(
  ({ status }) => {
    const handleReconnect = async () => {
      if (status !== "disconnected") return;

      toast.info("Attempting to reconnect to Database...", {
        id: "db-reconnect",
      });
      // Reconnection logic can be added here when needed
    };

    const getStatusInfo = () => {
      switch (status) {
        case "online":
          return {
            text: "DB: Online",
            Icon: Database,
            className:
              "bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-300",
            title: "Database connected and operational",
            pulsate: false,
          };
        case "offline":
          return {
            text: "DB: Offline",
            Icon: Server,
            className:
              "bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-300",
            title: "Database is offline",
            pulsate: false,
          };
        case "disconnected":
        default:
          return {
            text: "DB: Off",
            Icon: ServerOff,
            className:
              "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/50 dark:text-fuchsia-300 cursor-pointer hover:bg-fuchsia-200 dark:hover:bg-fuchsia-800",
            title: "Database Disconnected. Click to attempt reconnection.",
            pulsate: false,
          };
      }
    };

    const { text, Icon, className, title, pulsate } = getStatusInfo();

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
      >
        <Popover>
          <PopoverTrigger asChild>
            <div
              onClick={handleReconnect}
              className={cn(
                "flex items-center gap-2 pl-2 pr-3 py-1 rounded-full text-xs sm:text-sm font-medium transition-colors cursor-pointer",
                className
              )}
            >
              <motion.div
                animate={
                  pulsate
                    ? {
                      scale: [1, 1.1, 1],
                      transition: { duration: 2, repeat: Infinity },
                    }
                    : {}
                }
              >
                <Icon className="h-4 w-4" />
              </motion.div>
              <span>{text}</span>
            </div>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-0">
            <div className="p-3 border-b bg-muted/50">
              <h4 className="font-medium text-sm">Database Status</h4>
              <p className="text-xs text-muted-foreground">{title}</p>
            </div>
            <div className="p-3 text-xs">
              <div className="flex justify-between items-center mb-2">
                <span className="text-muted-foreground">Detailed State:</span>
                <span className={cn("font-medium", status === 'online' ? "text-teal-600" : "text-stone-500")}>{status.toUpperCase()}</span>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </motion.div>
    );
  }
);

DatabaseStatus.displayName = "DatabaseStatus";

export default DatabaseStatus;
