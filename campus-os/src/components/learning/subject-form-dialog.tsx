"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
import type { Subject } from "@/types/database";

const SUBJECT_COLORS = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
];

interface SubjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingSubject: Subject | null;
  onSaved: (subject: Subject, isEdit: boolean) => void;
}

function SubjectFormBody({
  editingSubject,
  onOpenChange,
  onSaved,
}: Omit<SubjectFormDialogProps, "open">) {
  const isEdit = editingSubject !== null;

  const [name, setName] = useState(editingSubject?.name ?? "");
  const [code, setCode] = useState(editingSubject?.code ?? "");
  const [color, setColor] = useState(
    editingSubject?.color ?? SUBJECT_COLORS[0]
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Subject name is required.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = isEdit
        ? `/api/subjects/${editingSubject.id}`
        : "/api/subjects";
      const method = isEdit ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          code: code.trim() || null,
          color,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Could not save subject.");
        return;
      }

      onSaved(data.subject as Subject, isEdit);
      onOpenChange(false);
    } catch {
      setError("Network error while saving subject.");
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
        <Label htmlFor="subject-name">Subject Name</Label>
        <Input
          id="subject-name"
          placeholder="e.g., Operating Systems"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="subject-code">Course Code (optional)</Label>
        <Input
          id="subject-code"
          placeholder="e.g., CS301"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          maxLength={32}
        />
      </div>

      <div className="space-y-2">
        <Label>Accent Color</Label>
        <div className="flex flex-wrap gap-2">
          {SUBJECT_COLORS.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => setColor(swatch)}
              aria-label={`Select color ${swatch}`}
              className={cn(
                "size-7 rounded-full border-2 transition-transform",
                color === swatch
                  ? "scale-110 border-foreground ring-2 ring-ring"
                  : "border-transparent opacity-80 hover:opacity-100"
              )}
              style={{ backgroundColor: swatch }}
            />
          ))}
        </div>
      </div>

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
          {isEdit ? "Save Changes" : "Add Subject"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SubjectFormDialog({
  open,
  onOpenChange,
  editingSubject,
  onSaved,
}: SubjectFormDialogProps) {
  const isEdit = editingSubject !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Subject" : "New Subject"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the subject name, course code, or color."
              : "Create a subject to organise topics and track your progress."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <SubjectFormBody
            key={editingSubject?.id ?? "new"}
            editingSubject={editingSubject}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
