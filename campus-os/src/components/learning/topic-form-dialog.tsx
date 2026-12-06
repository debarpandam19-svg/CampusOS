"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Topic } from "@/types/database";

interface TopicFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjectId: string | null;
  subjectName: string;
  editingTopic: Topic | null;
  onSaved: (topic: Topic, isEdit: boolean) => void;
}

function TopicFormBody({
  subjectId,
  editingTopic,
  onOpenChange,
  onSaved,
}: Omit<TopicFormDialogProps, "open" | "subjectName">) {
  const isEdit = editingTopic !== null;

  const [title, setTitle] = useState(editingTopic?.title ?? "");
  const [notes, setNotes] = useState(editingTopic?.notes ?? "");
  const [isCompleted, setIsCompleted] = useState(
    editingTopic?.is_completed ?? false
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Topic title is required.");
      return;
    }

    if (!isEdit && !subjectId) {
      setError("No subject selected.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = isEdit
        ? `/api/topics/${editingTopic.id}`
        : "/api/topics";
      const method = isEdit ? "PATCH" : "POST";

      const payload = isEdit
        ? {
            title: trimmedTitle,
            notes: notes.trim() || null,
            is_completed: isCompleted,
          }
        : {
            subject_id: subjectId,
            title: trimmedTitle,
            notes: notes.trim() || null,
            is_completed: isCompleted,
          };

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Could not save topic.");
        return;
      }

      onSaved(data.topic as Topic, isEdit);
      onOpenChange(false);
    } catch {
      setError("Network error while saving topic.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="topic-title">Topic Title</Label>
        <Input
          id="topic-title"
          placeholder="e.g., CPU Scheduling Algorithms"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="topic-notes">Notes / Resources (optional)</Label>
        <Textarea
          id="topic-notes"
          placeholder="Key takeaways, textbook chapters, or useful links..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          maxLength={4000}
        />
      </div>

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <Checkbox
          checked={isCompleted}
          onCheckedChange={(checked) => setIsCompleted(Boolean(checked))}
        />
        <span>Mark topic as completed</span>
      </label>

      <DialogFooter className="gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="size-4 animate-spin" />}
          {isEdit ? "Save Changes" : "Add Topic"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TopicFormDialog({
  open,
  onOpenChange,
  subjectId,
  subjectName,
  editingTopic,
  onSaved,
}: TopicFormDialogProps) {
  const isEdit = editingTopic !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Topic" : "Add Topic"}</DialogTitle>
          <DialogDescription>
            {subjectName
              ? `Subject: ${subjectName}`
              : "Add a topic and optional study notes."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <TopicFormBody
            key={editingTopic?.id ?? `new-${subjectId ?? "none"}`}
            subjectId={subjectId}
            editingTopic={editingTopic}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
