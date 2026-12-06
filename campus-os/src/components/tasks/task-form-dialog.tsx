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
import type {
  Project,
  Subject,
  Task,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from "@/types/database";

export type TaskSubjectOption = Pick<Subject, "id" | "name" | "code" | "color">;
export type TaskProjectOption = Pick<Project, "id" | "title">;

const NONE_OPTION = "__none__";

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTask: Task | null;
  subjects?: TaskSubjectOption[];
  projects?: TaskProjectOption[];
  onSaved: (task: Task, isEdit: boolean) => void;
}

const CATEGORY_LABELS: Record<TaskCategory, string> = {
  assignment: "Assignment",
  reminder: "Reminder",
  general: "General",
};

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
};

function TaskFormBody({
  editingTask,
  subjects = [],
  projects = [],
  onOpenChange,
  onSaved,
}: Omit<TaskFormDialogProps, "open">) {
  const isEdit = editingTask !== null;

  const [title, setTitle] = useState(editingTask?.title ?? "");
  const [description, setDescription] = useState(
    editingTask?.description ?? ""
  );
  const [priority, setPriority] = useState<TaskPriority>(
    editingTask?.priority ?? "medium"
  );
  const [status, setStatus] = useState<TaskStatus>(
    editingTask?.status ?? "pending"
  );
  const [category, setCategory] = useState<TaskCategory>(
    editingTask?.category ?? "general"
  );
  const initialDeadline = splitDeadlineForInputs(editingTask?.due_date);
  const [dueDate, setDueDate] = useState(initialDeadline.date);
  const [dueTime, setDueTime] = useState(initialDeadline.time);
  const [subjectId, setSubjectId] = useState<string>(
    editingTask?.subject_id ?? NONE_OPTION
  );
  const [projectId, setProjectId] = useState<string>(
    editingTask?.project_id ?? NONE_OPTION
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSubject = subjects.find((s) => s.id === subjectId);
  const selectedProject = projects.find((p) => p.id === projectId);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Title is required.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const payload = {
      title: trimmedTitle,
      description: description.trim() || null,
      priority,
      status,
      category,
      due_date: combineLocalDeadlineToIso(dueDate, dueTime),
      subject_id: subjectId === NONE_OPTION ? null : subjectId,
      project_id: projectId === NONE_OPTION ? null : projectId,
    };

    try {
      const endpoint = isEdit
        ? `/api/tasks/${editingTask.id}`
        : "/api/tasks";
      const method = isEdit ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data?.error ?? "Could not save task.");
        return;
      }

      onSaved(data.task as Task, isEdit);
      onOpenChange(false);
    } catch {
      setError(
        "Network error while saving task. Check that the server is running."
      );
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
        <Label htmlFor="task-title">Title</Label>
        <Input
          id="task-title"
          placeholder="e.g., Submit OS Lab 4 report"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="task-description">Description (optional)</Label>
        <Textarea
          id="task-description"
          placeholder="Notes, links, or checklist details..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={2000}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Select
            value={category}
            onValueChange={(val) => {
              if (val) setCategory(val as TaskCategory);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue>{CATEGORY_LABELS[category]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="assignment">Assignment</SelectItem>
              <SelectItem value="reminder">Reminder</SelectItem>
              <SelectItem value="general">General</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Priority</Label>
          <Select
            value={priority}
            onValueChange={(val) => {
              if (val) setPriority(val as TaskPriority);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue>{PRIORITY_LABELS[priority]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Status</Label>
          <Select
            value={status}
            onValueChange={(val) => {
              if (val) setStatus(val as TaskStatus);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue>{STATUS_LABELS[status]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <DeadlineFields
        idPrefix="task-due"
        label="Due deadline (optional)"
        date={dueDate}
        time={dueTime}
        onDateChange={setDueDate}
        onTimeChange={setDueTime}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Subject (optional)</Label>
          <Select
            value={subjectId}
            onValueChange={(val) => {
              if (val) setSubjectId(val);
            }}
          >
            <SelectTrigger className="w-full" aria-label="Subject">
              <SelectValue>
                {subjectId === NONE_OPTION
                  ? "No subject"
                  : selectedSubject
                    ? `${selectedSubject.name}${
                        selectedSubject.code ? ` (${selectedSubject.code})` : ""
                      }`
                    : "Selected subject"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE_OPTION}>No subject</SelectItem>
              {subjects.map((subject) => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.name}
                  {subject.code ? ` (${subject.code})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Project (optional)</Label>
          <Select
            value={projectId}
            onValueChange={(val) => {
              if (val) setProjectId(val);
            }}
          >
            <SelectTrigger className="w-full" aria-label="Project">
              <SelectValue>
                {projectId === NONE_OPTION
                  ? "No project"
                  : selectedProject?.title ?? "Selected project"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE_OPTION}>No project</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
          {isEdit ? "Save Changes" : "Create Task"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TaskFormDialog({
  open,
  onOpenChange,
  editingTask,
  subjects = [],
  projects = [],
  onSaved,
}: TaskFormDialogProps) {
  const isEdit = editingTask !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Task" : "New Task"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the task details and save your changes."
              : "Add an assignment, reminder, or general task."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <TaskFormBody
            key={editingTask?.id ?? "new"}
            editingTask={editingTask}
            subjects={subjects}
            projects={projects}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
