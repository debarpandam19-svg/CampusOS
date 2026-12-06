"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DeadlineFields } from "@/components/shared/deadline-fields";
import {
  combineLocalDeadlineToIso,
  splitDeadlineForInputs,
} from "@/lib/utils";
import type { Project, ProjectStatus } from "@/types/database";

const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: "Planning",
  in_progress: "In Progress",
  completed: "Completed",
  on_hold: "On Hold",
};

interface ProjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingProject: Project | null;
  onSaved: (project: Project, isEdit: boolean) => void;
}

function ProjectFormBody({
  editingProject,
  onOpenChange,
  onSaved,
}: Omit<ProjectFormDialogProps, "open">) {
  const isEdit = editingProject !== null;

  const [title, setTitle] = useState(editingProject?.title ?? "");
  const [description, setDescription] = useState(
    editingProject?.description ?? ""
  );
  const [status, setStatus] = useState<ProjectStatus>(
    editingProject?.status ?? "planning"
  );
  const initialTarget = splitDeadlineForInputs(editingProject?.target_date);
  const [targetDate, setTargetDate] = useState(initialTarget.date);
  const [targetTime, setTargetTime] = useState(initialTarget.time);
  const [linksText, setLinksText] = useState(
    editingProject?.links?.join("\n") ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Project title is required.");
      return;
    }

    const parsedLinks = linksText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = isEdit
        ? `/api/projects/${editingProject.id}`
        : "/api/projects";
      const method = isEdit ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description: description.trim() || null,
          status,
          target_date: combineLocalDeadlineToIso(targetDate, targetTime),
          links: parsedLinks,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Could not save project.");
        return;
      }

      onSaved(data.project as Project, isEdit);
      onOpenChange(false);
    } catch {
      setError("Network error while saving project.");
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
        <Label htmlFor="project-title">Project Title</Label>
        <Input
          id="project-title"
          placeholder="e.g., Campus OS Web & Mobile App"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="project-description">Description / Notes (optional)</Label>
        <Textarea
          id="project-description"
          placeholder="Goals, tech stack, or key deliverables..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={2000}
        />
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>Status</Label>
          <Select
            value={status}
            onValueChange={(val) => {
              if (val) setStatus(val as ProjectStatus);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue>{PROJECT_STATUS_LABELS[status]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="planning">Planning</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="on_hold">On Hold</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <DeadlineFields
          idPrefix="project-target"
          label="Target deadline (optional)"
          date={targetDate}
          time={targetTime}
          onDateChange={setTargetDate}
          onTimeChange={setTargetTime}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="project-links">
          Useful Links (optional, one URL per line)
        </Label>
        <Textarea
          id="project-links"
          placeholder={"https://github.com/username/repo\nhttps://figma.com/..."}
          value={linksText}
          onChange={(e) => setLinksText(e.target.value)}
          rows={3}
        />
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
          {isEdit ? "Save Changes" : "Create Project"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  editingProject,
  onSaved,
}: ProjectFormDialogProps) {
  const isEdit = editingProject !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Project" : "New Project"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update project details, status, target date, or links."
              : "Track an academic or personal project with milestones."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <ProjectFormBody
            key={editingProject?.id ?? "new"}
            editingProject={editingProject}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
