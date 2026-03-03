"use client";

import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from 'sonner';
import { MaintenanceItem } from '@/types/maintenance';
import { useAppStore } from '@/stores/appStore';
import { Combobox } from '@/components/ui/combobox';
import { Badge } from '@/components/ui/badge';
import { MaintenanceNote } from '@/types/maintenance-note';
import { convertImageToJpg } from '@/app/utils/imageConversion';

interface NoteDialogProps {
  item?: MaintenanceItem;
  itemNumber?: number;
  isScheduledCheck: boolean;
  onNoteSubmitted: (newNote: MaintenanceNote) => void;
  trigger?: React.ReactNode;
  date?: Date; // Optional date for backdating
}

export const NoteDialog: React.FC<NoteDialogProps> = ({ item, itemNumber, isScheduledCheck, onNoteSubmitted, trigger, date }) => {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const currentUser = useAppStore((state) => state.currentUser);

  useEffect(() => {
    const fetchTags = async () => {
      try {
        const response = await fetch('/api/maintenance/tags');
        if (response.ok) {
          const data = await response.json();
          setAvailableTags(data);
        }
      } catch (error) {
        toast.error("Failed to fetch tags.");
      }
    };
    fetchTags();
  }, []);

  const handleAddTag = async (tag: string) => {
    if (tag && !availableTags.includes(tag)) {
      try {
        const response = await fetch('/api/maintenance/tags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tag }),
        });
        if (response.ok) {
          setAvailableTags([...availableTags, tag]);
          setTags([...tags, tag]);
          toast.success(`Tag "${tag}" added.`);
        }
      } catch (error) {
        toast.error("Failed to add new tag.");
      }
    } else if (availableTags.includes(tag) && !tags.includes(tag)) {
      setTags([...tags, tag]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData();
    if (file) {
      try {
        const jpgFile = await convertImageToJpg(file);
        formData.append('file', jpgFile);
      } catch (e) {
        console.error("Image conversion failed", e);
        // Fallback to original file or error out? 
        // User said "always upload them after conveted to jpg".
        // If conversion fails, likely not a valid image.
        toast.error("Failed to process image. Please try a different image.");
        setIsSubmitting(false);
        return;
      }
    }
    formData.append('itemName', item?.name || 'Ad-hoc Note');
    formData.append('itemNumber', (itemNumber || 0).toString());
    formData.append('username', currentUser?.name || 'unknown');
    formData.append('deviceId', item?.id || 'adhoc');
    formData.append('tags', tags.join(','));
    formData.append('text', text);
    formData.append('isScheduledCheck', isScheduledCheck.toString());
    if (date) {
      formData.append('customTimestamp', date.toISOString());
    }

    try {
      const response = await fetch('/api/maintenance/notes', {
        method: 'POST',
        body: formData,
      });
      if (response.ok) {
        const newNote = await response.json();
        toast.success("Note submitted successfully.");
        onNoteSubmitted(newNote);
        setOpen(false);
      } else {
        toast.error("Failed to submit note.");
      }
    } catch (error) {
      toast.error("An error occurred while submitting the note.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || <Button>Add Maintenance Note</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold flex items-center gap-2">
            <span className="bg-primary/10 p-2 rounded-full text-primary">
              {/* Icon placeholder if needed */}
            </span>
            Add Maintenance Note
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Record an unscheduled observation or issue for {item ? item.name : 'general maintenance'}.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 pt-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Tags</Label>
            <Combobox
              options={availableTags.map(tag => ({ label: tag, value: tag }))}
              onChange={(value) => {
                if (value && !tags.includes(value)) {
                  setTags([...tags, value]);
                }
              }}
              placeholder="Select or create a tag..."
              emptyMessage="No tags found."
              canCreate
              onCreate={async (value) => {
                await handleAddTag(value);
              }}
              className="w-full"
            />
            <div className="flex flex-wrap gap-2 mt-2 min-h-[28px]">
              {tags.map(tag => (
                <Badge key={tag} variant="secondary" className="gap-1 pl-2 pr-1 py-1">
                  {tag}
                  <button
                    type="button"
                    onClick={() => setTags(tags.filter(t => t !== tag))}
                    className="ml-1 hover:bg-muted rounded-full p-0.5"
                  >
                    &times;
                  </button>
                </Badge>
              ))}
              {tags.length === 0 && <span className="text-xs text-muted-foreground italic">No tags selected</span>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="note" className="text-sm font-medium">Description</Label>
            <Textarea
              id="note"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Describe the issue or observation..."
              className="min-h-[100px] resize-none"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="file" className="text-sm font-medium">Attachment (Optional)</Label>
            <div className="flex items-center gap-4">
              <Input
                id="file"
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="cursor-pointer file:text-primary file:font-semibold"
              />
            </div>
          </div>

          {file && (
            <div className="relative rounded-lg overflow-hidden border bg-muted/30 p-2 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={URL.createObjectURL(file)} alt="Preview" className="max-h-48 rounded shadow-sm object-contain" />
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2 bg-background/50 backdrop-blur-sm hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setFile(null)}
                type="button"
              >
                &times;
              </Button>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto min-w-[120px]">
              {isSubmitting ? 'Saving...' : 'Save Note'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
