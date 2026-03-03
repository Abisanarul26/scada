'use client';

import React, { useState, useEffect, useCallback, ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud, Loader2, CheckCircle, AlertTriangle, XCircle, Info, ListChecks, RotateCw,
  Settings, Brush, Network, Database,
  FileText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAppStore, useCurrentUser } from '@/stores/appStore';
import { UserRole } from '@/types/auth';
import { toast } from 'sonner';
import { useWebSocket } from '@/hooks/useWebSocketListener';
import { BackupFileContent, restoreFromBackupContent, RestoreSelection } from '@/lib/restore';

const EXPECTED_BACKUP_SCHEMA_VERSION = "2.1.0";

type ImportStage = 'idle' | 'fileSelected' | 'validating' | 'confirmation' | 'importing' | 'completed' | 'error';
type ValidationStatus = 'pending' | 'valid' | 'invalid' | 'warning';

interface ImportBackupDialogContentProps {
  onDialogClose?: () => void;
}

export function ImportBackupDialogContent({ onDialogClose }: ImportBackupDialogContentProps) {
  const currentUser = useCurrentUser();
  const { sendJsonMessage, lastJsonMessage, isConnected, connect: connectWebSocket } = useWebSocket();
  const logoutUser = useAppStore((state) => state.logout);

  // Internal auth check for displaying content - dialog should only be opened for admins
  const [isAllowedForContent, setIsAllowedForContent] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  const [importStage, setImportStage] = useState<ImportStage>('idle');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedBackupData, setParsedBackupData] = useState<BackupFileContent | null>(null);
  const [validationStatus, setValidationStatus] = useState<ValidationStatus>('pending');
  const [validationIssues, setValidationIssues] = useState<string[]>([]);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [importProgressMessage, setImportProgressMessage] = useState('');
  const [restoreSelection, setRestoreSelection] = useState<RestoreSelection>({
    ui: true,
    appSettings: true,
    sldLayouts: true,
    configurations: true,
    maintenanceConfig: true,
    maintenanceData: true,
  });

  useEffect(() => {
    setIsLoadingAuth(true);
    if (currentUser) {
      setIsAllowedForContent(currentUser.role === UserRole.ADMIN);
      if (currentUser.role !== UserRole.ADMIN) {
        toast.error("Access Denied", { description: "Only administrators can import data." });
        onDialogClose?.(); // If opened mistakenly
      }
    } else if (currentUser === null) { // Explicitly checked, not just falsy
      setIsAllowedForContent(false);
      toast.error("Authentication Required to import.");
      onDialogClose?.();
    }
    setIsLoadingAuth(false);
  }, [currentUser, onDialogClose]);

  const [serverBackups, setServerBackups] = useState<{ name: string, date: string }[]>([]);
  const [selectedServerBackup, setSelectedServerBackup] = useState<string>('');
  const [isFetchingBackups, setIsFetchingBackups] = useState(false);
  const [importSource, setImportSource] = useState<'upload' | 'server'>('upload');



  // Fetch backups effect
  useEffect(() => {
    if (isAllowedForContent && importSource === 'server') {
      const fetchBackups = async () => {
        setIsFetchingBackups(true);
        try {
          const res = await fetch('/api/backups/list');
          if (res.ok) {
            const data = await res.json();
            setServerBackups(data.backups || []);
          }
        } catch (e) {
          console.error("Failed to fetch backups", e);
        } finally {
          setIsFetchingBackups(false);
        }
      };
      fetchBackups();
    }
  }, [isAllowedForContent, importSource]);

  const resetState = useCallback(() => {
    setImportStage('idle');
    setUploadedFile(null);
    setParsedBackupData(null);
    setValidationStatus('pending');
    setValidationIssues([]);
    setShowConfirmDialog(false);
    setImportProgressMessage('');
    const fileInput = document.getElementById('backup-file-input-modal') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  }, []);

  // Refactored Validation Logic (accepts Object)
  const validateBackupContent = useCallback((data: any, sourceName: string) => {
    setImportStage('validating');
    setValidationIssues([]);
    setValidationStatus('pending');
    setUploadedFile({ name: sourceName } as File); // Mocking File object for UI display consistency

    try {
      if (!data) throw new Error("No data received");

      setParsedBackupData(data as BackupFileContent);
      let currentValidationStatus: ValidationStatus = 'valid';
      const issues: string[] = [];

      if (!data.backupSchemaVersion) {
        issues.push("Backup schema version missing. Incompatible file.");
        currentValidationStatus = 'invalid';
      } else if (data.backupSchemaVersion !== EXPECTED_BACKUP_SCHEMA_VERSION) {
        issues.push(`Schema mismatch (File: ${data.backupSchemaVersion}, Expected: ${EXPECTED_BACKUP_SCHEMA_VERSION}).`);
        if (currentValidationStatus === 'valid') currentValidationStatus = 'warning';
      }
      if (!data.application?.name) issues.push("Application metadata missing.");
      if (!data.browserStorage?.localStorage) {
        issues.push("LocalStorage data missing. Critical.");
        currentValidationStatus = 'invalid';
      }
      // ... other checks ...

      setValidationIssues(issues);
      setValidationStatus(currentValidationStatus);
      if (currentValidationStatus !== 'invalid') {
        setImportStage('confirmation');
      } else {
        setImportStage('error');
        toast.error("Backup Invalid", { description: "Critical issues found." });
      }
    } catch (error) {
      setValidationIssues(["Invalid Data Structure"]);
      setValidationStatus('invalid'); setParsedBackupData(null); setImportStage('error');
    }
  }, []);

  const handleFileChangeInternal = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type !== 'application/json') {
        toast.error("Invalid File Type", { description: "Please upload a .json file." });
        return;
      }
      setImportStage('validating');
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        validateBackupContent(json, file.name);
      } catch (e) {
        toast.error("JSON Parse Error");
        setImportStage('error');
      }
    }
  };

  const handleServerBackupSelect = async (filename: string) => {
    setSelectedServerBackup(filename);
    if (!filename) return;

    setImportStage('validating');
    try {
      const res = await fetch('/api/backups/get', {
        method: 'POST',
        body: JSON.stringify({ filename }),
        headers: { 'Content-Type': 'application/json' }
      });
      const result = await res.json();
      if (result.success) {
        validateBackupContent(result.data, filename);
      } else {
        toast.error(result.message || "Failed to fetch backup");
        setImportStage('idle');
      }
    } catch (e) {
      toast.error("Error fetching backup");
      setImportStage('idle');
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const handleFileChange = useCallback(handleFileChangeInternal, [validateBackupContent]);


  const validateFileInternalFunction = async (file: File) => {
    setImportStage('validating');
    setValidationIssues([]);
    setValidationStatus('pending');
    try {
      const fileContent = await file.text();
      const data = JSON.parse(fileContent) as BackupFileContent;
      setParsedBackupData(data);
      let currentValidationStatus: ValidationStatus = 'valid';
      const issues: string[] = [];

      if (!data.backupSchemaVersion) {
        issues.push("Backup schema version missing. Incompatible file.");
        currentValidationStatus = 'invalid';
      } else if (data.backupSchemaVersion !== EXPECTED_BACKUP_SCHEMA_VERSION) {
        issues.push(`Schema mismatch (File: ${data.backupSchemaVersion}, Expected: ${EXPECTED_BACKUP_SCHEMA_VERSION}). May cause issues.`);
        // Set to warning if it's currently valid
        if (currentValidationStatus === 'valid') {
          currentValidationStatus = 'warning';
        }
      }
      if (!data.application?.name) issues.push("Application metadata missing.");
      if (!data.browserStorage?.localStorage) {
        issues.push("LocalStorage data missing in backup. Critical.");
        currentValidationStatus = 'invalid';
      }
      if (data.browserStorage && data.browserStorage.indexedDB && (typeof data.browserStorage.indexedDB.onboardingData !== 'object' || data.browserStorage.indexedDB.onboardingData === null)) {
        issues.push("IndexedDB onboarding data format incorrect or missing.");
        currentValidationStatus = currentValidationStatus !== 'invalid' ? 'warning' : 'invalid';
      }

      setValidationIssues(issues);
      setValidationStatus(currentValidationStatus);
      if (currentValidationStatus !== 'invalid') {
        setImportStage('confirmation');
      } else {
        setImportStage('error');
        toast.error("Backup File Invalid", { description: "Critical issues found. Cannot proceed." });
      }
    } catch (error) {
      setValidationIssues(["Failed to read/parse JSON. Ensure valid backup."]);
      setValidationStatus('invalid'); setParsedBackupData(null); setImportStage('error');
      toast.error("File Processing Error", { description: String(error) });
    }
  };
  // Memoize validateFile because it's used in handleFileChange which is also memoized
  const validateFile = useCallback(validateFileInternalFunction, []);
  // Now we can add validateFile to handleFileChange's dependencies
  useEffect(() => {
    // This effect ensures that handleFileChangeInternal uses the latest validateFile
  }, [validateFile]);



  const handleImportData = async () => {
    if (!parsedBackupData || validationStatus === 'invalid') {
      toast.error("Cannot Import: Backup data missing or invalid."); return;
    }
    setImportStage('importing'); setShowConfirmDialog(false);

    try {
      await restoreFromBackupContent(
        parsedBackupData,
        { isConnected, connect: connectWebSocket, sendJsonMessage },
        logoutUser,
        setImportProgressMessage,
        restoreSelection
      );
      setImportStage('completed');
    } catch (error) {
      setImportStage('error');
      setValidationIssues(prev => [...prev, `Runtime import error: ${(error as Error).message}`]);
    }
  };

  const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } };
  const itemVariants = { hidden: { opacity: 0, y: 8 }, visible: { opacity: 1, y: 0 } };

  const BackupSummaryDisplay = () => {
    if (!parsedBackupData) return null;

    const availableComponents = {
      ui: parsedBackupData.browserStorage?.localStorage && Object.keys(parsedBackupData.browserStorage.localStorage).length > 0,
      appSettings: !!parsedBackupData.browserStorage?.indexedDB?.onboardingData,
      sldLayouts: parsedBackupData.sldLayouts && Object.keys(parsedBackupData.sldLayouts).length > 0,
      configurations: !!parsedBackupData.configurations && Object.keys(parsedBackupData.configurations).length > 0,
      maintenanceConfig: !!parsedBackupData.maintenanceConfig,
      maintenanceData: !!parsedBackupData.maintenanceData,
    };

    const restoreItems = [
      { id: 'ui', label: 'User Interface & Preferences', icon: Brush, available: availableComponents.ui },
      { id: 'appSettings', label: 'Application Settings (IndexedDB)', icon: Database, available: availableComponents.appSettings },
      { id: 'sldLayouts', label: 'SLD Network Diagram Layouts', icon: Network, available: availableComponents.sldLayouts },
      { id: 'configurations', label: 'All Plant Configurations', icon: Settings, available: availableComponents.configurations },
      { id: 'maintenanceConfig', label: 'Maintenance Configuration', icon: ListChecks, available: availableComponents.maintenanceConfig },
      { id: 'maintenanceData', label: 'Maintenance Logs & Images', icon: FileText, available: availableComponents.maintenanceData },
    ];

    return (
      <Card className="bg-muted/30">
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Backup Contents</CardTitle>
          <CardDescription className="text-xs">
            Created at {new Date(parsedBackupData.createdAt).toLocaleString()}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm font-medium">Select components to restore:</p>
          {restoreItems.map(item => (
            <div
              key={item.id}
              className={`flex items-center space-x-3 p-2.5 rounded-md transition-all ${!item.available ? 'opacity-50' : ''}`}
            >
              <Checkbox
                id={`restore-${item.id}`}
                checked={item.available && restoreSelection[item.id as keyof RestoreSelection]}
                onCheckedChange={(checked) =>
                  setRestoreSelection(prev => ({ ...prev, [item.id]: !!checked }))
                }
                disabled={!item.available}
              />
              <label
                htmlFor={`restore-${item.id}`}
                className={`flex items-center text-sm font-medium leading-none ${!item.available ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <item.icon className="w-4 h-4 mr-2" />
                {item.label}
              </label>
            </div>
          ))}
          {validationStatus === 'warning' && validationIssues.find(iss => iss.includes("Schema version mismatch")) && (
            <p className="text-yellow-700 dark:text-yellow-400 text-[11px] mt-1.5 p-1.5 bg-yellow-500/10 rounded-md border border-yellow-500/30">
              <AlertTriangle className="inline h-3 w-3 mr-1" /> Schema version mismatch. Use with caution.
            </p>
          )}
        </CardContent>
      </Card>
    );
  };

  if (isLoadingAuth) {
    return (<div className="flex items-center justify-center min-h-[250px] py-8"> <Loader2 className="h-8 w-8 animate-spin text-primary" /></div>);
  }
  if (!isAllowedForContent) {
    return (<div className="flex flex-col items-center justify-center min-h-[250px] py-8 text-center">
      <XCircle className="h-10 w-10 text-destructive mb-2" />
      <p className="text-md font-semibold text-destructive">Access Denied</p>
      <p className="text-xs text-muted-foreground">Administrator privileges required.</p>
    </div>);
  }

  return (
    // This is the content that goes INSIDE DialogContent
    // Max height and overflow are managed by DialogContent, this just fills it.
    // Adjusted paddings for modal context
    <motion.div
      variants={containerVariants} initial="hidden" animate="visible"
      className="px-2 py-2 space-y-4" // Main padding for content within dialog
    >
      <AnimatePresence mode="wait">
        {(importStage === 'idle' || importStage === 'fileSelected' || (importStage === 'error' && !parsedBackupData)) && (
          <motion.div key="selection-mode" variants={itemVariants} exit={{ opacity: 0, y: -10 }}>

            <Tabs defaultValue="upload" className="w-full" onValueChange={(v) => setImportSource(v as any)}>
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="upload">Upload File</TabsTrigger>
                <TabsTrigger value="server">Server Backup</TabsTrigger>
              </TabsList>

              <TabsContent value="upload" className="mt-0">
                <div className="p-4 border border-dashed border-primary/40 rounded-lg bg-primary/5 hover:bg-primary/10 transition-colors text-center">
                  <label htmlFor="backup-file-input-modal" className="cursor-pointer block py-3">
                    <UploadCloud className="mx-auto h-10 w-10 text-primary mb-1.5" />
                    <h3 className="text-md font-semibold text-primary">
                      {uploadedFile ? `Selected: ${uploadedFile.name}` : "Upload Backup (.json)"}
                    </h3>
                    {uploadedFile && uploadedFile.size && <p className="text-xs text-muted-foreground">({(uploadedFile.size / 1024).toFixed(2)} KB)</p>}
                    <input id="backup-file-input-modal" type="file" accept=".json" onChange={handleFileChange} className="sr-only" />
                  </label>
                </div>
              </TabsContent>

              <TabsContent value="server" className="mt-0 space-y-3">
                <div className="p-4 border rounded-lg bg-card space-y-3">
                  <div className="space-y-1">
                    <label className="text-sm font-medium">Select Server Backup</label>
                    <Select onValueChange={handleServerBackupSelect} disabled={isFetchingBackups || serverBackups.length === 0}>
                      <SelectTrigger>
                        <SelectValue placeholder={isFetchingBackups ? "Loading..." : "Select a backup file"} />
                      </SelectTrigger>
                      <SelectContent>
                        {serverBackups.length === 0 && !isFetchingBackups && <SelectItem value="none" disabled>No backups found</SelectItem>}
                        {serverBackups.map(backup => (
                          <SelectItem key={backup.name} value={backup.name}>
                            {backup.name} <span className="text-xs text-muted-foreground ml-2">({new Date(backup.date).toLocaleDateString()})</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {serverBackups.length === 0 && !isFetchingBackups && (
                    <p className="text-xs text-destructive">No backup files found in server storage.</p>
                  )}
                </div>
              </TabsContent>
            </Tabs>

            {importStage === 'error' && !parsedBackupData && validationIssues.length > 0 && (
              <div className="mt-2 text-left text-xs px-1">
                {validationIssues.map((issue, idx) => (
                  <p key={idx} className="text-destructive flex items-start"><XCircle className="h-3 w-3 mr-1 mt-px shrink-0" />{issue}</p>
                ))}
                <Button variant="link" onClick={resetState} className="mt-1 text-xs h-auto p-0 text-primary">Try again</Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {importStage === 'validating' && (
          <motion.div key="validating" variants={itemVariants} exit={{ opacity: 0 }} className="text-center p-4 space-y-1.5">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium text-muted-foreground">Validating file...</p>
            {uploadedFile && <p className="text-xs text-muted-foreground">{uploadedFile.name}</p>}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {(importStage === 'confirmation' || (importStage === 'error' && parsedBackupData)) && parsedBackupData && (
          <motion.div key="confirm" variants={itemVariants} exit={{ opacity: 0 }} className="p-2.5 border rounded-lg bg-card space-y-3">
            <div className="flex items-center">
              {validationStatus === 'valid' && <CheckCircle className="h-5 w-5 mr-2 text-green-500 shrink-0" />}
              {validationStatus === 'warning' && <AlertTriangle className="h-5 w-5 mr-2 text-yellow-500 shrink-0" />}
              {validationStatus === 'invalid' && <XCircle className="h-5 w-5 mr-2 text-destructive shrink-0" />}
              <h3 className="text-md font-semibold">
                {validationStatus === 'valid' && "File Validated"}
                {validationStatus === 'warning' && "Validated (Warnings)"}
                {validationStatus === 'invalid' && "File Invalid"}
              </h3>
            </div>
            {validationIssues.length > 0 && (
              <div className={`p-2 rounded-md text-xs border ${validationStatus === 'invalid' ? 'bg-destructive/10 border-destructive text-destructive-foreground' :
                'bg-yellow-500/10 border-yellow-600 text-yellow-700 dark:text-yellow-300 dark:bg-yellow-700/20 dark:border-yellow-500'}`}>
                <ListChecks className="inline h-3.5 w-3.5 mr-1 mb-px" /><strong>Findings:</strong>
                <ul className="list-disc list-inside pl-3.5 mt-0.5 space-y-px">
                  {validationIssues.map((issue, idx) => <li key={idx}>{issue}</li>)}
                </ul>
              </div>
            )}
            {validationStatus !== 'invalid' && <BackupSummaryDisplay />}
            <div className="mt-3 flex flex-col sm:flex-row justify-end gap-2 pt-2 border-t border-border/60">
              <Button variant="outline" size="sm" onClick={resetState} className="text-xs px-3 py-1 h-auto">Cancel/New</Button>
              <Button size="sm" onClick={() => setShowConfirmDialog(true)} disabled={validationStatus === 'invalid'}
                className={`text-xs px-3 py-1 h-auto ${validationStatus === 'warning' ? 'bg-yellow-500 hover:bg-yellow-600 text-black' : 'bg-primary hover:bg-primary/90'}`}>
                <RotateCw className="mr-1 h-3 w-3" />Proceed</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {importStage === 'importing' && (
          <motion.div key="importing" variants={itemVariants} exit={{ opacity: 0 }} className="text-center p-5 space-y-2">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
            <h3 className="text-lg font-semibold text-primary">Importing Data...</h3>
            <p className="text-xs text-muted-foreground min-h-[1.2em]">{importProgressMessage}</p>
            <p className="text-[11px] text-muted-foreground">Please do not close this dialog.</p>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {importStage === 'completed' && (
          <motion.div key="completed" variants={itemVariants} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
            className="text-center p-5 space-y-2">
            <CheckCircle className="mx-auto h-12 w-12 text-green-500" />
            <h3 className="text-lg font-semibold text-green-600">Import Successful!</h3>
            <p className="text-xs text-muted-foreground">Page will now reload to apply all changes.</p>
          </motion.div>
        )}
      </AnimatePresence>
      {(importStage !== 'idle' && importStage !== 'importing' && importStage !== 'completed' && importStage !== 'validating') && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3">
          <p className="text-[11px] text-muted-foreground flex items-start p-1.5 bg-muted/40 rounded-md">
            <Info className="h-3 w-3 mr-1 shrink-0 mt-px" />
            Importing will overwrite current settings, log you out, and reload the application.
          </p>
        </motion.div>
      )}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent className="w-[90vw] max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center text-lg"><AlertTriangle className="w-5 h-5 mr-2 text-destructive" />Confirm Import</AlertDialogTitle>
            <AlertDialogDescription className="text-xs space-y-1">
              Overwrite local data with
              <code className="bg-muted px-1 py-0.5 rounded text-[10px] mx-1 break-all">{uploadedFile?.name || "backup file"}</code>? This is irreversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {parsedBackupData && validationStatus !== 'invalid' && (
            <div className="text-xs max-h-[150px] overflow-y-auto my-1 custom-scrollbar-thin pr-1"> {/* pr for scrollbar space */}
              <BackupSummaryDisplay />
            </div>
          )}
          <AlertDialogFooter className="mt-1">
            <AlertDialogCancel onClick={() => setShowConfirmDialog(false)} disabled={importStage === 'importing'} className="px-2.5 py-1 h-auto text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleImportData} disabled={importStage === 'importing'}
              className={`px-2.5 py-1 h-auto text-xs ${validationStatus === 'warning' ? 'bg-yellow-500 hover:bg-yellow-600 text-black' : 'bg-destructive hover:bg-destructive/80 text-destructive-foreground'}`}>
              {importStage === 'importing' ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}Yes, Import & Overwrite</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}