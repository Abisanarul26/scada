'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { NotificationSettings } from './NotificationSettings';

interface SmtpSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SmtpSettingsModal: React.FC<SmtpSettingsModalProps> = ({ isOpen, onClose }) => {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-3xl overflow-y-auto max-h-[90vh]">
        <NotificationSettings />
      </DialogContent>
    </Dialog>
  );
};
