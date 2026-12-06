"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AtSign,
  BookOpen,
  CalendarClock,
  Check,
  CheckSquare,
  FileText,
  FolderKanban,
  Globe,
  Image as ImageIcon,
  Lightbulb,
  ListChecks,
  Loader2,
  Paperclip,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  ALLOWED_INLINE_MIME_TYPES,
  MAX_ATTACHMENTS,
  MAX_INLINE_ATTACHMENT_BYTES,
  MAX_TEXT_ATTACHMENT_CHARS,
  type AiAttachmentInput,
  type AiMode,
  type BreakdownStep,
} from "@/lib/validators/ai";
import type { AiAssistantResult, AiContextSource } from "@/services/ai.service";
import { FormattedResponse } from "./formatted-response";

export interface AssistantContextOption {
  id: string;
  type: "subject" | "project" | "task";
  label: string;
  subtitle: string;
  color?: string;
}

interface AssistantPanelProps {
  contextOptions?: AssistantContextOption[];
  initialMode?: AiMode;
  initialTaskIds?: string[];
  initialSubjectIds?: string[];
  initialProjectIds?: string[];
}

interface ModeOption {
  value: AiMode;
  label: string;
  description: string;
  placeholder: string;
  icon: typeof Lightbulb;
  activeClass: string;
}

const MODES: ModeOption[] = [
  {
    value: "explain",
    label: "Explain Concept",
    description: "Clear explanations with examples and key takeaways.",
    placeholder:
      "Ask about any concept or type @ to reference a subject, project, or task...",
    icon: Lightbulb,
    activeClass: "bg-pastel-sky text-pastel-sky-fg border-pastel-sky-border",
  },
  {
    value: "summarize",
    label: "Summarize Notes",
    description: "Turn lecture notes or attached PDFs into bullets & review questions.",
    placeholder:
      "Paste notes, drop a study file, or @mention a subject to summarize...",
    icon: FileText,
    activeClass:
      "bg-pastel-amber text-pastel-amber-fg border-pastel-amber-border",
  },
  {
    value: "breakdown",
    label: "Break Down Assignment",
    description: "Split a prompt, PDF, or project into tasks you can save directly.",
    placeholder:
      "Describe the assignment, attach its PDF/screenshot, or @mention a project...",
    icon: ListChecks,
    activeClass: "bg-pastel-pink text-pastel-pink-fg border-pastel-pink-border",
  },
  {
    value: "study_plan",
    label: "Study Plan",
    description: "Plan your week around open tasks, topics, and milestones.",
    placeholder:
      "e.g., I have 2 hours each evening this week. Help me prioritize...",
    icon: CalendarClock,
    activeClass:
      "bg-pastel-lavender text-pastel-lavender-fg border-pastel-lavender-border",
  },
];

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "json",
  "ts",
  "tsx",
  "js",
  "jsx",
  "py",
  "java",
  "c",
  "cpp",
  "h",
  "html",
  "css",
  "sql",
  "yml",
  "yaml",
  "xml",
  "log",
]);

const INLINE_MIME_SET = new Set<string>(ALLOWED_INLINE_MIME_TYPES);
const NONE_OPTION = "__none__";

function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) {
        reject(new Error(`Could not encode "${file.name}".`));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

async function parseFileToAttachment(file: File): Promise<AiAttachmentInput> {
  const ext = getFileExtension(file.name);
  const isText = file.type.startsWith("text/") || TEXT_EXTENSIONS.has(ext);

  if (isText) {
    const raw = await file.text();
    const content = raw.trim();
    if (!content) {
      throw new Error(`"${file.name}" is empty.`);
    }
    if (content.length > MAX_TEXT_ATTACHMENT_CHARS) {
      throw new Error(
        `"${file.name}" has ${content.length.toLocaleString()} characters (max ${MAX_TEXT_ATTACHMENT_CHARS.toLocaleString()}).`
      );
    }
    return {
      kind: "text",
      name: file.name,
      mimeType: file.type || "text/plain",
      content,
    };
  }

  let resolvedMime = file.type;
  if (!resolvedMime && ext === "pdf") resolvedMime = "application/pdf";
  if (!resolvedMime && ext === "png") resolvedMime = "image/png";
  if (!resolvedMime && (ext === "jpg" || ext === "jpeg")) {
    resolvedMime = "image/jpeg";
  }
  if (!resolvedMime && ext === "webp") resolvedMime = "image/webp";

  if (!INLINE_MIME_SET.has(resolvedMime)) {
    throw new Error(
      `Unsupported file "${file.name}". Supported: PDF, PNG, JPG, WEBP, TXT, MD, CSV, JSON, and code files.`
    );
  }

  if (file.size > MAX_INLINE_ATTACHMENT_BYTES) {
    throw new Error(`"${file.name}" exceeds the 3 MB binary attachment limit.`);
  }

  const data = await readFileAsBase64(file);
  return {
    kind: "inline",
    name: file.name,
    mimeType: resolvedMime as (typeof ALLOWED_INLINE_MIME_TYPES)[number],
    data,
  };
}

function getSourceBadgeClass(type: AiContextSource["type"]): string {
  switch (type) {
    case "subject":
      return "bg-pastel-sky text-pastel-sky-fg border-pastel-sky-border";
    case "project":
      return "bg-pastel-lavender text-pastel-lavender-fg border-pastel-lavender-border";
    case "task":
      return "bg-pastel-amber text-pastel-amber-fg border-pastel-amber-border";
    case "file":
      return "bg-pastel-mint text-pastel-mint-fg border-pastel-mint-border";
    default:
      return "bg-muted text-foreground border-border";
  }
}

export function AssistantPanel({
  contextOptions = [],
  initialMode = "explain",
  initialTaskIds = [],
  initialSubjectIds = [],
  initialProjectIds = [],
}: AssistantPanelProps) {
  const optionByKey = useMemo(() => {
    const map = new Map<string, AssistantContextOption>();
    for (const opt of contextOptions) {
      map.set(`${opt.type}:${opt.id}`, opt);
    }
    return map;
  }, [contextOptions]);

  const [mode, setMode] = useState<AiMode>(initialMode);
  const [prompt, setPrompt] = useState("");
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>(() =>
    initialTaskIds.filter((id) => optionByKey.has(`task:${id}`))
  );
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(() =>
    initialSubjectIds.filter((id) => optionByKey.has(`subject:${id}`))
  );
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>(() =>
    initialProjectIds.filter((id) => optionByKey.has(`project:${id}`))
  );
  const [includeOverview, setIncludeOverview] = useState(
    initialMode === "study_plan"
  );
  const [attachments, setAttachments] = useState<AiAttachmentInput[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  // @mention autocomplete + context picker state
  const [mentionRange, setMentionRange] = useState<{
    start: number;
    end: number;
    query: string;
  } | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");

  // Request / response / task saving state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiAssistantResult | null>(null);
  const [selectedSteps, setSelectedSteps] = useState<Record<number, boolean>>(
    {}
  );
  const [saveSubjectId, setSaveSubjectId] = useState<string>(NONE_OPTION);
  const [saveProjectId, setSaveProjectId] = useState<string>(NONE_OPTION);
  const [savingTasks, setSavingTasks] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeMode = MODES.find((m) => m.value === mode) ?? MODES[0];

  const subjectOptions = useMemo(
    () => contextOptions.filter((o) => o.type === "subject"),
    [contextOptions]
  );
  const projectOptions = useMemo(
    () => contextOptions.filter((o) => o.type === "project"),
    [contextOptions]
  );

  const selectedItems = useMemo(() => {
    const items: AssistantContextOption[] = [];
    for (const id of selectedSubjectIds) {
      const opt = optionByKey.get(`subject:${id}`);
      if (opt) items.push(opt);
    }
    for (const id of selectedProjectIds) {
      const opt = optionByKey.get(`project:${id}`);
      if (opt) items.push(opt);
    }
    for (const id of selectedTaskIds) {
      const opt = optionByKey.get(`task:${id}`);
      if (opt) items.push(opt);
    }
    return items;
  }, [optionByKey, selectedSubjectIds, selectedProjectIds, selectedTaskIds]);

  const isSelected = (opt: AssistantContextOption) => {
    if (opt.type === "subject") return selectedSubjectIds.includes(opt.id);
    if (opt.type === "project") return selectedProjectIds.includes(opt.id);
    return selectedTaskIds.includes(opt.id);
  };

  function addContextOption(opt: AssistantContextOption) {
    if (opt.type === "subject") {
      setSelectedSubjectIds((prev) =>
        prev.includes(opt.id) || prev.length >= 6 ? prev : [...prev, opt.id]
      );
    } else if (opt.type === "project") {
      setSelectedProjectIds((prev) =>
        prev.includes(opt.id) || prev.length >= 6 ? prev : [...prev, opt.id]
      );
    } else {
      setSelectedTaskIds((prev) =>
        prev.includes(opt.id) || prev.length >= 8 ? prev : [...prev, opt.id]
      );
    }
  }

  function removeContextOption(opt: AssistantContextOption) {
    if (opt.type === "subject") {
      setSelectedSubjectIds((prev) => prev.filter((id) => id !== opt.id));
    } else if (opt.type === "project") {
      setSelectedProjectIds((prev) => prev.filter((id) => id !== opt.id));
    } else {
      setSelectedTaskIds((prev) => prev.filter((id) => id !== opt.id));
    }
  }

  function toggleContextOption(opt: AssistantContextOption) {
    if (isSelected(opt)) {
      removeContextOption(opt);
    } else {
      addContextOption(opt);
    }
  }

  const mentionMatches = useMemo(() => {
    if (!mentionRange) return [];
    const q = mentionRange.query.trim().toLowerCase();
    return contextOptions
      .filter((opt) => !isSelected(opt))
      .filter(
        (opt) =>
          !q ||
          opt.label.toLowerCase().includes(q) ||
          opt.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentionRange, contextOptions, selectedSubjectIds, selectedProjectIds, selectedTaskIds]);

  const pickerMatches = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return contextOptions;
    return contextOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.subtitle.toLowerCase().includes(q) ||
        opt.type.includes(q)
    );
  }, [contextOptions, pickerSearch]);

  function handlePromptChange(value: string, cursorPos: number | null) {
    setPrompt(value);
    if (cursorPos === null) {
      setMentionRange(null);
      return;
    }
    const beforeCursor = value.slice(0, cursorPos);
    const match = beforeCursor.match(/(?:^|\s)@([^\s@]*)$/);
    if (match) {
      const token = match[1] ?? "";
      const start = cursorPos - token.length - 1;
      setMentionRange({ start, end: cursorPos, query: token });
      setMentionIndex(0);
    } else {
      setMentionRange(null);
    }
  }

  function selectMention(opt: AssistantContextOption) {
    if (!mentionRange) return;
    addContextOption(opt);
    const replacement = `@${opt.label} `;
    const nextPrompt =
      prompt.slice(0, mentionRange.start) +
      replacement +
      prompt.slice(mentionRange.end);
    setPrompt(nextPrompt);
    setMentionRange(null);

    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        const nextCursor = mentionRange.start + replacement.length;
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  }

  async function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setError(null);

    const incoming = Array.from(fileList);
    if (attachments.length + incoming.length > MAX_ATTACHMENTS) {
      setError(`You can attach up to ${MAX_ATTACHMENTS} files per prompt.`);
      return;
    }

    try {
      const parsed: AiAttachmentInput[] = [];
      for (const file of incoming) {
        parsed.push(await parseFileToAttachment(file));
      }

      const combined = [...attachments, ...parsed];
      let totalInlineBytes = 0;
      for (const att of combined) {
        if (att.kind === "inline") {
          totalInlineBytes += Math.floor((att.data.length * 3) / 4);
        }
      }
      if (totalInlineBytes > MAX_INLINE_ATTACHMENT_BYTES) {
        setError("Total attached PDF/image size cannot exceed 3 MB.");
        return;
      }

      setAttachments(combined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not attach file.");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function submitPrompt() {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setError("Please enter a prompt first.");
      return;
    }

    setLoading(true);
    setError(null);
    setSavedCount(null);
    setMentionRange(null);

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          prompt: trimmed,
          context: {
            taskIds: selectedTaskIds,
            subjectIds: selectedSubjectIds,
            projectIds: selectedProjectIds,
            includeOverview,
          },
          attachments,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to get response from Gemini.");
        return;
      }

      const nextResult = data.result as AiAssistantResult;
      setResult(nextResult);

      if (nextResult.steps) {
        const initialSelection: Record<number, boolean> = {};
        nextResult.steps.forEach((_, idx) => {
          initialSelection[idx] = true;
        });
        setSelectedSteps(initialSelection);
        setSaveSubjectId(selectedSubjectIds[0] ?? NONE_OPTION);
        setSaveProjectId(selectedProjectIds[0] ?? NONE_OPTION);
      } else {
        setSelectedSteps({});
      }
    } catch {
      setError("Network error while contacting /api/ai.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await submitPrompt();
  }

  async function handleSaveStepsAsTasks(steps: BreakdownStep[]) {
    const chosen = steps.filter((_, idx) => selectedSteps[idx]);
    if (chosen.length === 0) {
      setError("Select at least one step to save as a task.");
      return;
    }

    setSavingTasks(true);
    setError(null);

    let created = 0;
    try {
      for (const step of chosen) {
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: step.title,
            description: step.description || null,
            priority: step.priority,
            category: "assignment",
            status: "pending",
            subject_id: saveSubjectId === NONE_OPTION ? null : saveSubjectId,
            project_id: saveProjectId === NONE_OPTION ? null : saveProjectId,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(
            data?.error ?? `Failed while saving "${step.title}".`
          );
        }
        created += 1;
      }
      setSavedCount(created);
    } catch (err) {
      if (created > 0) {
        setSavedCount(created);
      }
      const baseMsg =
        err instanceof Error ? err.message : "Failed to save tasks to Supabase.";
      setError(
        created > 0
          ? `Saved ${created} task(s), then stopped: ${baseMsg}`
          : baseMsg
      );
    } finally {
      setSavingTasks(false);
    }
  }

  const selectedSaveSubject = subjectOptions.find((s) => s.id === saveSubjectId);
  const selectedSaveProject = projectOptions.find((p) => p.id === saveProjectId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">AI Assistant</h2>
        <p className="text-sm text-muted-foreground">
          Attach files or <code className="rounded bg-muted px-1">@mention</code>{" "}
          any task, subject, or project so the AI knows your exact context.
        </p>
      </div>

      {/* Mode Selector */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map((option) => {
          const Icon = option.icon;
          const isActive = option.value === mode;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setMode(option.value);
                setError(null);
                if (option.value === "study_plan") {
                  setIncludeOverview(true);
                }
              }}
              className={cn(
                "flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all",
                isActive
                  ? `${option.activeClass} shadow-2xs`
                  : "bg-card hover:bg-muted/60"
              )}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span className="flex size-7 items-center justify-center rounded-full bg-white/85">
                  <Icon className="size-3.5" />
                </span>
                <span>{option.label}</span>
              </div>
              <p className="text-xs leading-relaxed opacity-80">
                {option.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Super-Input Prompt Composer */}
      <Card
        className={cn(
          "relative rounded-2xl shadow-xs transition-colors",
          isDragging && "border-pastel-sky-border ring-2 ring-pastel-sky"
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsDragging(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFilesSelected(e.dataTransfer.files);
        }}
      >
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl bg-pastel-sky/90 text-pastel-sky-fg backdrop-blur-xs">
            <Upload className="size-6" />
            <p className="text-sm font-semibold">
              Drop PDF, image, or notes to attach to AI context
            </p>
          </div>
        )}

        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold">
                {activeMode.label}
              </CardTitle>
              <CardDescription className="text-xs">
                {activeMode.description}
              </CardDescription>
            </div>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              Tip: Type <kbd className="font-mono font-semibold">@</kbd> or drop
              files
            </span>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Active Context & Attachment Chips */}
            {(selectedItems.length > 0 ||
              attachments.length > 0 ||
              includeOverview) && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/50 p-2">
                  {includeOverview && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs font-medium">
                      <Globe className="size-3 text-muted-foreground" />
                      <span>Workspace Overview</span>
                      <button
                        type="button"
                        onClick={() => setIncludeOverview(false)}
                        aria-label="Remove Workspace Overview context"
                        className="rounded-full p-0.5 hover:bg-muted"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  )}

                  {selectedItems.map((item) => (
                    <span
                      key={`${item.type}:${item.id}`}
                      title={item.subtitle}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                        getSourceBadgeClass(item.type)
                      )}
                    >
                      {item.type === "subject" && (
                        <BookOpen className="size-3 shrink-0" />
                      )}
                      {item.type === "project" && (
                        <FolderKanban className="size-3 shrink-0" />
                      )}
                      {item.type === "task" && (
                        <CheckSquare className="size-3 shrink-0" />
                      )}
                      <span className="max-w-48 truncate">{item.label}</span>
                      <button
                        type="button"
                        onClick={() => removeContextOption(item)}
                        aria-label={`Remove ${item.label}`}
                        className="rounded-full p-0.5 hover:bg-black/10"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}

                  {attachments.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-pastel-mint-border bg-pastel-mint px-2.5 py-1 text-xs font-medium text-pastel-mint-fg"
                    >
                      {file.mimeType.startsWith("image/") ? (
                        <ImageIcon className="size-3 shrink-0" />
                      ) : (
                        <FileText className="size-3 shrink-0" />
                      )}
                      <span className="max-w-44 truncate">{file.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label={`Remove attachment ${file.name}`}
                        className="rounded-full p-0.5 hover:bg-black/10"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

            {/* Textarea + Inline @Mention Popup */}
            <div className="relative">
              <Label htmlFor="ai-prompt" className="sr-only">
                Your Prompt
              </Label>
              <Textarea
                ref={textareaRef}
                id="ai-prompt"
                placeholder={activeMode.placeholder}
                value={prompt}
                onChange={(e) =>
                  handlePromptChange(
                    e.target.value,
                    e.target.selectionStart ?? e.target.value.length
                  )
                }
                onKeyDown={(e) => {
                  if (mentionRange && mentionMatches.length > 0) {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setMentionIndex(
                        (prev) => (prev + 1) % mentionMatches.length
                      );
                      return;
                    }
                    if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setMentionIndex(
                        (prev) =>
                          (prev - 1 + mentionMatches.length) %
                          mentionMatches.length
                      );
                      return;
                    }
                    if (e.key === "Enter" || e.key === "Tab") {
                      e.preventDefault();
                      selectMention(
                        mentionMatches[mentionIndex] ?? mentionMatches[0]
                      );
                      return;
                    }
                    if (e.key === "Escape") {
                      e.preventDefault();
                      setMentionRange(null);
                      return;
                    }
                  }

                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    void submitPrompt();
                  }
                }}
                rows={5}
                maxLength={6000}
                className="rounded-xl bg-background/50 text-sm"
              />

              {mentionRange && mentionMatches.length > 0 && (
                <div className="absolute left-0 right-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border bg-popover p-1.5 shadow-lg">
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Link to CAMPUS OS context
                  </p>
                  {mentionMatches.map((opt, idx) => (
                    <button
                      key={`${opt.type}:${opt.id}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectMention(opt);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs",
                        idx === mentionIndex
                          ? "bg-accent text-accent-foreground"
                          : "hover:bg-muted"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Badge
                          variant="outline"
                          className={cn(
                            "shrink-0 rounded-full capitalize text-[10px]",
                            getSourceBadgeClass(opt.type)
                          )}
                        >
                          {opt.type}
                        </Badge>
                        <span className="truncate font-medium">{opt.label}</span>
                      </div>
                      <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:inline">
                        {opt.subtitle}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Searchable Context Browser Popover */}
            {pickerOpen && (
              <div className="rounded-xl border bg-muted/30 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="Filter subjects, projects, or tasks..."
                      className="h-8 rounded-lg bg-card pl-8 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => setPickerOpen(false)}
                  >
                    Done
                  </Button>
                </div>

                {pickerMatches.length === 0 ? (
                  <p className="py-3 text-center text-xs text-muted-foreground">
                    {contextOptions.length === 0
                      ? "No tasks, subjects, or projects yet. Add some first or attach a file!"
                      : "No matching items."}
                  </p>
                ) : (
                  <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
                    {pickerMatches.map((opt) => {
                      const active = isSelected(opt);
                      return (
                        <button
                          key={`${opt.type}:${opt.id}`}
                          type="button"
                          onClick={() => toggleContextOption(opt)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors",
                            active
                              ? `${getSourceBadgeClass(opt.type)} font-medium`
                              : "bg-card hover:bg-muted/70"
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="capitalize opacity-70">
                              {opt.type}:
                            </span>
                            <span className="truncate font-medium">
                              {opt.label}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] opacity-75">
                            {active ? "Attached" : opt.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </div>
            )}

            {/* Composer Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.json,.ts,.tsx,.js,.jsx,.py,.java,.c,.cpp,.h,.html,.css,.sql"
                  className="hidden"
                  onChange={(e) => void handleFilesSelected(e.target.files)}
                />
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="rounded-full bg-card"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading || attachments.length >= MAX_ATTACHMENTS}
                >
                  <Paperclip className="size-3.5" />
                  Attach File
                </Button>

                <Button
                  type="button"
                  size="xs"
                  variant={pickerOpen ? "secondary" : "outline"}
                  className="rounded-full bg-card"
                  onClick={() => setPickerOpen((prev) => !prev)}
                  disabled={loading}
                >
                  <AtSign className="size-3.5" />
                  Add Context
                </Button>

                <Button
                  type="button"
                  size="xs"
                  variant={includeOverview ? "secondary" : "outline"}
                  className={cn(
                    "rounded-full",
                    includeOverview
                      ? "bg-pastel-sky text-pastel-sky-fg border-pastel-sky-border"
                      : "bg-card"
                  )}
                  onClick={() => setIncludeOverview((prev) => !prev)}
                  disabled={loading}
                >
                  <Globe className="size-3.5" />
                  Workspace
                </Button>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {prompt.length}/6000
                </span>
                <Button
                  type="submit"
                  className="rounded-xl bg-pastel-pink text-pastel-pink-fg hover:brightness-95 font-semibold"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Thinking...
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-4" />
                      Ask AI
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Grounded Response Panel */}
      {result && (
        <Card className="rounded-2xl shadow-2xs">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base font-bold">
                Assistant Response
              </CardTitle>
              <Badge variant="outline" className="rounded-full">
                {MODES.find((m) => m.value === result.mode)?.label}
              </Badge>
            </div>

            {result.sources.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Context used:
                </span>
                {result.sources.map((source, idx) => (
                  <Badge
                    key={`${source.type}-${source.id ?? source.label}-${idx}`}
                    variant="outline"
                    className={cn(
                      "rounded-full text-[11px] font-medium",
                      getSourceBadgeClass(source.type)
                    )}
                  >
                    {source.label}
                  </Badge>
                ))}
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-xl border bg-muted/25 p-4">
              <FormattedResponse text={result.text} />
            </div>

            {result.steps && result.steps.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-col gap-3 rounded-xl border bg-muted/25 p-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Link saved tasks to Subject
                      </Label>
                      <Select
                        value={saveSubjectId}
                        onValueChange={(val) => {
                          if (val) setSaveSubjectId(val);
                        }}
                      >
                        <SelectTrigger className="h-8 w-full bg-card text-xs">
                          <SelectValue>
                            {saveSubjectId === NONE_OPTION
                              ? "No subject"
                              : selectedSaveSubject?.label ?? "Selected subject"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE_OPTION}>No subject</SelectItem>
                          {subjectOptions.map((sub) => (
                            <SelectItem key={sub.id} value={sub.id}>
                              {sub.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Link saved tasks to Project
                      </Label>
                      <Select
                        value={saveProjectId}
                        onValueChange={(val) => {
                          if (val) setSaveProjectId(val);
                        }}
                      >
                        <SelectTrigger className="h-8 w-full bg-card text-xs">
                          <SelectValue>
                            {saveProjectId === NONE_OPTION
                              ? "No project"
                              : selectedSaveProject?.label ?? "Selected project"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE_OPTION}>No project</SelectItem>
                          {projectOptions.map((proj) => (
                            <SelectItem key={proj.id} value={proj.id}>
                              {proj.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    className="rounded-xl bg-pastel-pink text-pastel-pink-fg hover:brightness-95 font-semibold shrink-0"
                    onClick={() => handleSaveStepsAsTasks(result.steps ?? [])}
                    disabled={savingTasks}
                  >
                    {savingTasks ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ListChecks className="size-4" />
                    )}
                    Save Selected as Tasks ({result.steps.filter((_, i) => selectedSteps[i]).length})
                  </Button>
                </div>

                {savedCount !== null && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-pastel-mint-border bg-pastel-mint px-3 py-2 text-xs text-pastel-mint-fg">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Check className="size-3.5" />
                      Saved {savedCount} task{savedCount === 1 ? "" : "s"} to
                      Task Manager.
                    </span>
                    <Link
                      href="/tasks"
                      className="font-bold underline underline-offset-2"
                    >
                      Open Tasks
                    </Link>
                  </div>
                )}

                <div className="divide-y rounded-xl border bg-card">
                  {result.steps.map((step, idx) => (
                    <label
                      key={`${step.title}-${idx}`}
                      className="flex cursor-pointer items-start gap-3 p-3 hover:bg-muted/40"
                    >
                      <Checkbox
                        checked={Boolean(selectedSteps[idx])}
                        onCheckedChange={(checked) =>
                          setSelectedSteps((prev) => ({
                            ...prev,
                            [idx]: Boolean(checked),
                          }))
                        }
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-medium">
                            {step.title}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "rounded-full border-0 font-semibold capitalize",
                              step.priority === "high"
                                ? "bg-pastel-pink text-pastel-pink-fg"
                                : step.priority === "medium"
                                  ? "bg-pastel-amber text-pastel-amber-fg"
                                  : "bg-pastel-sky text-pastel-sky-fg"
                            )}
                          >
                            {step.priority}
                          </Badge>
                        </div>
                        {step.description && (
                          <p className="text-xs text-muted-foreground">
                            {step.description}
                          </p>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
