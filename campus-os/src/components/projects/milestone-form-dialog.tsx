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
import type { Milestone } from "@/types/database";

interface MilestoneFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string | null;
  projectTitle: string;
  defaultSortOrder: number;
  editingMilestone: Milestone | null;
  onSaved: (milestone: Milestone, isEdit: boolean) => void;
}

function MilestoneFormBody({
  projectId,
  defaultSortOrder,
  editingMilestone,
  onOpenChange,
  onSaved,
}: Omit<MilestoneFormDialogProps, "open" | "projectTitle">) {
  const isEdit = editingMilestone !== null;

  const [title, setTitle] = useState(editingMilestone?.title ?? "");
  const [sortOrder, setSortOrder] = useState(
    String(editingMilestone?.sort_order ?? defaultSortOrder)
  );
  const [isCompleted, setIsCompleted] = useState(
    editingMilestone?.is_completed ?? false
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Milestone title is required.");
      return;
    }

    if (!isEdit && !projectId) {
      setError("No project selected.");
      return;
    }

    const parsedOrder = Number.parseInt(sortOrder, 10);
    if (Number.isNaN(parsedOrder) || parsedOrder < 0) {
      setError("Order must be 0 or a positive whole number.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = isEdit
        ? `/api/milestones/${editingMilestone.id}`
        : "/api/milestones";
      const method = isEdit ? "PATCH" : "POST";

      const payload = isEdit
        ? {
            title: trimmedTitle,
            sort_order: parsedOrder,
            is_completed: isCompleted,
          }
        : {
            project_id: projectId,
            title: trimmedTitle,
            sort_order: parsedOrder,
            is_completed: isCompleted,
          };

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Could not save milestone.");
        return;
      }

      onSaved(data.milestone as Milestone, isEdit);
      onOpenChange(false);
    } catch {
      setError("Network error while saving milestone.");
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
        <Label htmlFor="milestone-title">Milestone Title</Label>
        <Input
          id="milestone-title"
          placeholder="e.g., Implement REST API endpoints"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="milestone-order">Sort Order</Label>
        <Input
          id="milestone-order"
          type="number"
          min={0}
          max={10000}
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
        />
      </div>

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <Checkbox
          checked={isCompleted}
          onCheckedChange={(checked) => setIsCompleted(Boolean(checked))}
        />
        <span>Mark milestone as completed</span>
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
          {isEdit ? "Save Changes" : "Add Milestone"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function MilestoneFormDialog({
  open,
  onOpenChange,
  projectId,
  projectTitle,
  defaultSortOrder,
  editingMilestone,
  onSaved,
}: MilestoneFormDialogProps) {
  const isEdit = editingMilestone !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Milestone" : "Add Milestone"}
          </DialogTitle>
          <DialogDescription>
            {projectTitle
              ? `Project: ${projectTitle}`
              : "Add a milestone to track progress."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <MilestoneFormBody
            key={editingMilestone?.id ?? `new-${projectId ?? "none"}`}
            projectId={projectId}
            defaultSortOrder={defaultSortOrder}
            editingMilestone={editingMilestone}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
