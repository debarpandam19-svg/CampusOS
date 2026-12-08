"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  AtSign,
  BookOpen,
  CalendarClock,
  Check,
  CheckSquare,
  FileText,
  FolderKanban,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Lightbulb,
  ListChecks,
  Loader2,
  Maximize2,
  Minimize2,
  Paperclip,
  RotateCcw,
  Search,
  SendHorizontal,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

import { matchesSearchQuery } from "@/lib/search-match";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { LocalDeadline } from "@/components/shared/local-deadline";
import {
  ALLOWED_INLINE_MIME_TYPES,
  MAX_ATTACHMENTS,
  MAX_INLINE_ATTACHMENT_BYTES,
  MAX_TEXT_ATTACHMENT_CHARS,
  type AiAttachmentInput,
  type AiMode,
} from "@/lib/validators/ai";
import type { AiContextSource } from "@/services/ai.service";
import type { AssistantContextOption } from "@/services/assistant-context.service";
import {
  NONE_OPTION,
  useAssistant,
} from "@/components/assistant/assistant-context";
import { FormattedResponse } from "./formatted-response";

interface ModeMeta {
  value: AiMode;
  shortLabel: string;
  label: string;
  hint: string;
  welcome: string;
  placeholder: string;
  quickPrompts: string[];
  icon: typeof Lightbulb;
}

const MODE_CONFIG: ModeMeta[] = [
  {
    value: "explain",
    shortLabel: "Explain",
    label: "Explain concept",
    hint: "Intuition, examples, exam traps",
    welcome:
      "Ask about any concept or link a course. Get the core intuition first, a worked example, and common pitfalls.",
    placeholder: "Ask a question, or type @ to link a subject...",
    quickPrompts: [
      "Explain a tough concept with a clear example",
      "Walk me through common exam traps on this topic",
      "Quiz me on my attached notes",
    ],
    icon: Lightbulb,
  },
  {
    value: "summarize",
    shortLabel: "Summarize",
    label: "Summarize notes",
    hint: "Key takeaways & self-check",
    welcome:
      "Paste lecture notes or drop a PDF to distill definitions, key takeaways, and quick review questions.",
    placeholder: "Paste notes, drop a file, or @mention a subject...",
    quickPrompts: [
      "Turn my notes into exam-ready takeaways",
      "Pull out key definitions and pitfalls",
      "Summarize my attached file into a 3-minute review",
    ],
    icon: FileText,
  },
  {
    value: "breakdown",
    shortLabel: "Break down",
    label: "Break down assignment",
    hint: "Turn rubrics into tasks",
    welcome:
      "Share a rubric, assignment prompt, or project to generate concrete steps you can save directly to Tasks.",
    placeholder: "Describe the assignment, attach a rubric, or @mention a task...",
    quickPrompts: [
      "Break this assignment into ordered tasks",
      "What should I tackle first on this project?",
      "Split my rubric into prioritized steps",
    ],
    icon: ListChecks,
  },
  {
    value: "study_plan",
    shortLabel: "Study plan",
    label: "Study plan",
    hint: "Prioritize around deadlines",
    welcome:
      "Share your available hours and get a realistic study plan grounded in your open tasks and upcoming deadlines.",
    placeholder: "e.g., I have 2 hours tonight and 5 hours this weekend...",
    quickPrompts: [
      "What is most urgent right now based on deadlines?",
      "Build a realistic study plan for this week",
      "I have 90 minutes tonight — prioritize for me",
    ],
    icon: CalendarClock,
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

function formatCountdownClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function formatMsgTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

interface AssistantWorkspaceProps {
  variant: "floating" | "page";
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onMinimize?: () => void;
  onClose?: () => void;
}

export function AssistantWorkspace({
  variant,
  isExpanded = false,
  onToggleExpand,
  onMinimize,
  onClose,
}: AssistantWorkspaceProps) {
  const {
    activeMode,
    threads,
    unreadModes,
    contextOptions,
    credits,
    cooldownSecondsRemaining,
    setActiveMode,
    setDraftPrompt,
    setThreadError,
    addContextOption,
    removeContextOption,
    toggleContextOption,
    toggleOverview,
    setAttachments,
    clearModeThread,
    sendMessage,
    toggleStepSelection,
    setMessageSaveTarget,
    saveBreakdownSteps,
  } = useAssistant();

  const thread = threads[activeMode];
  const activeModeMeta =
    MODE_CONFIG.find((m) => m.value === activeMode) ?? MODE_CONFIG[0];

  const [isDragging, setIsDragging] = useState(false);
  const [mentionRange, setMentionRange] = useState<{
    start: number;
    end: number;
    query: string;
  } | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const optionByKey = useMemo(() => {
    const map = new Map<string, AssistantContextOption>();
    for (const opt of contextOptions) {
      map.set(`${opt.type}:${opt.id}`, opt);
    }
    return map;
  }, [contextOptions]);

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
    for (const id of thread.selectedSubjectIds) {
      const opt = optionByKey.get(`subject:${id}`);
      if (opt) items.push(opt);
    }
    for (const id of thread.selectedProjectIds) {
      const opt = optionByKey.get(`project:${id}`);
      if (opt) items.push(opt);
    }
    for (const id of thread.selectedTaskIds) {
      const opt = optionByKey.get(`task:${id}`);
      if (opt) items.push(opt);
    }
    return items;
  }, [
    optionByKey,
    thread.selectedSubjectIds,
    thread.selectedProjectIds,
    thread.selectedTaskIds,
  ]);

  const isSelected = (opt: AssistantContextOption) => {
    if (opt.type === "subject") {
      return thread.selectedSubjectIds.includes(opt.id);
    }
    if (opt.type === "project") {
      return thread.selectedProjectIds.includes(opt.id);
    }
    return thread.selectedTaskIds.includes(opt.id);
  };

  const mentionMatches = useMemo(() => {
    if (!mentionRange) return [];
    const q = mentionRange.query.trim();
    return contextOptions
      .filter((opt) => {
        if (opt.type === "subject") {
          return !thread.selectedSubjectIds.includes(opt.id);
        }
        if (opt.type === "project") {
          return !thread.selectedProjectIds.includes(opt.id);
        }
        return !thread.selectedTaskIds.includes(opt.id);
      })
      .filter((opt) => !q || matchesSearchQuery(q, [opt.label]))
      .slice(0, 6);
  }, [
    mentionRange,
    contextOptions,
    thread.selectedSubjectIds,
    thread.selectedProjectIds,
    thread.selectedTaskIds,
  ]);

  const pickerMatches = useMemo(() => {
    const q = pickerSearch.trim();
    if (!q) return contextOptions;
    return contextOptions.filter((opt) =>
      matchesSearchQuery(q, [opt.label])
    );
  }, [contextOptions, pickerSearch]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread.messages.length, thread.loading, activeMode]);

  function handlePromptChange(value: string, cursorPos: number | null) {
    setDraftPrompt(activeMode, value);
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
    addContextOption(activeMode, opt);
    const replacement = `@${opt.label} `;
    const nextPrompt =
      thread.draftPrompt.slice(0, mentionRange.start) +
      replacement +
      thread.draftPrompt.slice(mentionRange.end);
    setDraftPrompt(activeMode, nextPrompt);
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
    setThreadError(activeMode, null);

    const incoming = Array.from(fileList);
    if (thread.attachments.length + incoming.length > MAX_ATTACHMENTS) {
      setThreadError(
        activeMode,
        `You can attach up to ${MAX_ATTACHMENTS} files per message.`
      );
      return;
    }

    try {
      const parsed: AiAttachmentInput[] = [];
      for (const file of incoming) {
        parsed.push(await parseFileToAttachment(file));
      }

      const combined = [...thread.attachments, ...parsed];
      let totalInlineBytes = 0;
      for (const att of combined) {
        if (att.kind === "inline") {
          totalInlineBytes += Math.floor((att.data.length * 3) / 4);
        }
      }
      if (totalInlineBytes > MAX_INLINE_ATTACHMENT_BYTES) {
        setThreadError(
          activeMode,
          "Total attached PDF/image size cannot exceed 3 MB."
        );
        return;
      }

      setAttachments(activeMode, () => combined);
    } catch (err) {
      setThreadError(
        activeMode,
        err instanceof Error ? err.message : "Could not attach file."
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  const isExhausted = Boolean(
    credits?.exhausted &&
    (cooldownSecondsRemaining === null || cooldownSecondsRemaining > 0)
  );
  const creditPercent = credits
    ? Math.max(
        0,
        Math.min(100, Math.round((credits.remaining / credits.dailyLimit) * 100))
      )
    : 100;

  const isPage = variant === "page";

  return (
    <div
      className={cn(
        "relative flex overflow-hidden bg-card text-foreground",
        isPage
          ? "h-[calc(100vh-10.5rem)] min-h-[560px] flex-col rounded-2xl border shadow-sm lg:flex-row"
          : "h-full flex-col"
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
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-emerald-50/95 text-emerald-950 backdrop-blur-xs">
          <Upload className="size-7 text-emerald-700" />
          <p className="text-sm font-semibold">
            Drop PDF, image, or study notes here
          </p>
        </div>
      )}

      {/* ====================================================================
       * PAGE VARIANT: Left Studio Rail (Modes + Live Context + Credits)
       * ==================================================================== */}
      {isPage && (
        <aside className="hidden w-72 shrink-0 flex-col border-r border-border bg-muted/25 lg:flex">
          {/* Modes */}
          <div className="space-y-1 border-b border-border p-3">
            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Mode
            </p>
            {MODE_CONFIG.map((item) => {
              const Icon = item.icon;
              const isActive = item.value === activeMode;
              const modeThread = threads[item.value];
              const hasHistory = modeThread.messages.length > 0;
              const hasUnread = unreadModes[item.value];

              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setActiveMode(item.value);
                    setMentionRange(null);
                  }}
                  className={cn(
                    "relative flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-all",
                    isActive
                      ? "bg-card text-emerald-950 shadow-2xs ring-1 ring-border"
                      : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
                  )}
                >
                  {modeThread.loading ? (
                    <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-emerald-700" />
                  ) : (
                    <Icon
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        isActive && "text-emerald-700"
                      )}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold">
                        {item.shortLabel}
                      </span>
                      {(hasUnread || (hasHistory && !isActive)) && (
                        <span
                          className={cn(
                            "size-1.5 shrink-0 rounded-full",
                            hasUnread ? "bg-emerald-600" : "bg-muted-foreground/45"
                          )}
                        />
                      )}
                    </div>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {item.hint}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Direct Context Checklist */}
          <div className="flex min-h-0 flex-1 flex-col space-y-2.5 p-3">
            <div className="flex items-center justify-between px-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Workspace Context
              </p>
              <button
                type="button"
                onClick={() => toggleOverview(activeMode)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors",
                  thread.includeOverview
                    ? "border-pastel-mint-border bg-pastel-mint text-pastel-mint-fg"
                    : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Globe className="size-3" />
                {thread.includeOverview ? "All on" : "Include all"}
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Filter courses, projects, tasks..."
                className="h-8 rounded-xl bg-card pl-8 text-xs"
              />
            </div>

            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
              {pickerMatches.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  {contextOptions.length === 0
                    ? "No tasks, subjects, or projects yet."
                    : `No results for "${pickerSearch.trim()}".`}
                </p>
              ) : (
                pickerMatches.map((opt) => {
                  const active = isSelected(opt);
                  return (
                    <button
                      key={`${opt.type}:${opt.id}`}
                      type="button"
                      onClick={() => toggleContextOption(activeMode, opt)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition-colors",
                        active
                          ? `${getSourceBadgeClass(opt.type)} font-medium`
                          : "border-transparent bg-card/75 text-foreground hover:border-border hover:bg-card"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {opt.type === "subject" && (
                          <BookOpen className="size-3.5 shrink-0 opacity-75" />
                        )}
                        {opt.type === "project" && (
                          <FolderKanban className="size-3.5 shrink-0 opacity-75" />
                        )}
                        {opt.type === "task" && (
                          <CheckSquare className="size-3.5 shrink-0 opacity-75" />
                        )}
                        <span className="truncate">{opt.label}</span>
                      </div>
                      {active && <Check className="size-3.5 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Credits Footer */}
          {credits && (
            <div className="space-y-1.5 border-t border-border p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-muted-foreground">
                  Daily allowance
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {isExhausted && cooldownSecondsRemaining !== null
                    ? formatCountdownClock(cooldownSecondsRemaining)
                    : `${credits.remaining}/${credits.dailyLimit}`}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    isExhausted
                      ? "bg-amber-500"
                      : creditPercent <= 20
                        ? "bg-amber-500"
                        : "bg-emerald-600"
                  )}
                  style={{ width: `${isExhausted ? 100 : creditPercent}%` }}
                />
              </div>
            </div>
          )}
        </aside>
      )}

      {/* ====================================================================
       * MAIN WORKSPACE COLUMN (Shared by Floating Pane & Page Right Pane)
       * ==================================================================== */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* High-Contrast Emerald Header matching original Mentor UI */}
        <div className="shrink-0 bg-emerald-950 px-4 py-3 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {!isPage ? (
                <>
                  <div className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-800 ring-2 ring-emerald-400/40">
                    <GraduationCap className="size-4 text-emerald-100" />
                    <span
                      className={cn(
                        "absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-emerald-950",
                        isExhausted ? "bg-amber-400" : "bg-emerald-400"
                      )}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="truncate text-sm font-bold tracking-tight">
                        Campus Mentor
                      </h2>
                      <span className="rounded-full bg-emerald-800/90 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                        Guide
                      </span>
                    </div>
                    {credits && (
                      <p className="truncate text-[11px] text-emerald-200/85">
                        {isExhausted && cooldownSecondsRemaining !== null
                          ? `Resets in ${formatCountdownClock(cooldownSecondsRemaining)}`
                          : `${credits.remaining}/${credits.dailyLimit} daily credits left`}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-800 ring-2 ring-emerald-400/40">
                    <Sparkles className="size-4 text-emerald-100" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold tracking-tight">
                      {activeModeMeta.label}
                    </h2>
                    <p className="hidden truncate text-[11px] text-emerald-200/85 sm:block">
                      {activeModeMeta.hint}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {!isPage && (
                <Link
                  href="/assistant"
                  onClick={onMinimize}
                  title="Open full workspace"
                  aria-label="Open full Campus Mentor workspace"
                  className="inline-flex size-7 items-center justify-center rounded-lg text-emerald-100 transition-colors hover:bg-emerald-800/80 hover:text-white"
                >
                  <ArrowUpRight className="size-3.5" />
                </Link>
              )}

              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                onClick={() => clearModeThread(activeMode)}
                disabled={thread.messages.length === 0 && !thread.error}
                title={`Clear ${activeModeMeta.shortLabel} chat`}
                aria-label={`Clear ${activeModeMeta.shortLabel} chat`}
                className="text-emerald-100 hover:bg-emerald-800/80 hover:text-white disabled:opacity-40"
              >
                <RotateCcw className="size-3.5" />
              </Button>

              {!isPage && onToggleExpand && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  onClick={onToggleExpand}
                  title={isExpanded ? "Compact size" : "Expand size"}
                  aria-label={
                    isExpanded
                      ? "Narrow Campus Mentor pane"
                      : "Widen Campus Mentor pane"
                  }
                  className="hidden text-emerald-100 hover:bg-emerald-800/80 hover:text-white sm:inline-flex"
                >
                  {isExpanded ? (
                    <Minimize2 className="size-3.5" />
                  ) : (
                    <Maximize2 className="size-3.5" />
                  )}
                </Button>
              )}

              {!isPage && onClose && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  onClick={onClose}
                  title="Close"
                  aria-label="Close Campus Mentor"
                  className="text-emerald-100 hover:bg-emerald-800/80 hover:text-white"
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Mode Tabs (shown on floating pane and mobile/tablet page views) */}
        <div
          className={cn(
            "grid shrink-0 grid-cols-4 gap-1 border-b bg-muted/40 p-1.5",
            isPage && "lg:hidden"
          )}
        >
          {MODE_CONFIG.map((item) => {
            const Icon = item.icon;
            const isActive = item.value === activeMode;
            const modeThread = threads[item.value];
            const hasHistory = modeThread.messages.length > 0;
            const hasUnread = unreadModes[item.value];

            return (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setActiveMode(item.value);
                  setMentionRange(null);
                }}
                className={cn(
                  "relative flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-all",
                  isActive
                    ? "bg-card text-emerald-950 shadow-2xs ring-1 ring-border"
                    : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
                )}
              >
                {modeThread.loading ? (
                  <Loader2 className="size-3.5 shrink-0 animate-spin text-emerald-700" />
                ) : (
                  <Icon className="size-3.5 shrink-0" />
                )}
                <span className="truncate">{item.shortLabel}</span>
                {(hasUnread || (hasHistory && !isActive)) && (
                  <span
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      hasUnread ? "bg-emerald-600" : "bg-muted-foreground/45"
                    )}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Conversation Canvas */}
        <div className="flex-1 overflow-y-auto bg-slate-50/75 px-3.5 py-4">
          <div className={cn("mx-auto w-full space-y-3.5", isPage && "max-w-2xl")}>
            {/* Welcome Bubble + Quick Reply Chips */}
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200">
                <GraduationCap className="size-3.5" />
              </div>
              <div className="max-w-[88%] space-y-2.5 rounded-2xl rounded-tl-xs border border-border/80 bg-white px-3.5 py-2.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-950">
                    {activeModeMeta.label}
                  </span>
                  <span className="text-[10px] font-medium text-muted-foreground">
                    Mentor
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-foreground/90">
                  {activeModeMeta.welcome}
                </p>
                {thread.messages.length === 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {activeModeMeta.quickPrompts.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        disabled={thread.loading || isExhausted}
                        onClick={() => void sendMessage(activeMode, chip)}
                        className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-left text-[11px] font-medium text-emerald-900 transition-colors hover:bg-emerald-100 disabled:opacity-50"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {thread.messages.length > 0 && (
              <div className="space-y-3.5">
                {thread.messages.map((msg) => {
                  if (msg.role === "user") {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[85%] space-y-1.5 rounded-2xl rounded-br-xs bg-emerald-800 px-3.5 py-2.5 text-white shadow-2xs">
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {msg.attachments.map((att, idx) => (
                                <span
                                  key={`${att.name}-${idx}`}
                                  className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium"
                                >
                                  <Paperclip className="size-2.5" />
                                  {att.name}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed">
                            {msg.text}
                          </p>
                          <p className="text-right text-[10px] text-emerald-100/75">
                            {formatMsgTime(msg.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  const selectedCount = msg.steps
                    ? msg.steps.filter((_, i) => msg.selectedSteps?.[i]).length
                    : 0;
                  const isSavingThisMsg = thread.savingMessageId === msg.id;

                  return (
                    <div key={msg.id} className="flex items-start gap-2.5">
                      <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200">
                        <GraduationCap className="size-3.5" />
                      </div>
                      <div className="min-w-0 max-w-[90%] flex-1 space-y-3 rounded-2xl rounded-tl-xs border border-border/80 bg-white px-3.5 py-3 shadow-2xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-emerald-950">
                              Campus Mentor
                            </span>
                            {msg.sources &&
                              msg.sources.map((source, idx) => (
                                <Badge
                                  key={`${source.type}-${source.id ?? source.label}-${idx}`}
                                  variant="outline"
                                  className={cn(
                                    "rounded-full px-2 py-0 text-[10px] font-medium",
                                    getSourceBadgeClass(source.type)
                                  )}
                                >
                                  {source.label}
                                </Badge>
                              ))}
                          </div>
                          <span className="text-[10px] tabular-nums text-muted-foreground">
                            {formatMsgTime(msg.createdAt)}
                          </span>
                        </div>

                        <FormattedResponse text={msg.text} />

                        {msg.steps && msg.steps.length > 0 && (
                          <div className="space-y-2.5 pt-1">
                            <div className="space-y-1.5">
                              {msg.steps.map((step, idx) => (
                                <label
                                  key={`${step.title}-${idx}`}
                                  className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border/80 bg-muted/20 p-2.5 transition-colors hover:bg-muted/45"
                                >
                                  <Checkbox
                                    checked={Boolean(msg.selectedSteps?.[idx])}
                                    onCheckedChange={(checked) =>
                                      toggleStepSelection(
                                        activeMode,
                                        msg.id,
                                        idx,
                                        Boolean(checked)
                                      )
                                    }
                                    className="mt-0.5"
                                  />
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      <span className="text-xs font-semibold text-foreground">
                                        {step.title}
                                      </span>
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "rounded-full px-2 py-0 text-[10px] font-medium capitalize",
                                          step.priority === "high"
                                            ? "bg-pastel-pink text-pastel-pink-fg border-pastel-pink-border"
                                            : step.priority === "medium"
                                              ? "bg-pastel-amber text-pastel-amber-fg border-pastel-amber-border"
                                              : "bg-pastel-sky text-pastel-sky-fg border-pastel-sky-border"
                                        )}
                                      >
                                        {step.priority}
                                      </Badge>
                                    </div>
                                    {step.description && (
                                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                                        {step.description}
                                      </p>
                                    )}
                                  </div>
                                </label>
                              ))}
                            </div>

                            <div className="space-y-2 rounded-xl border border-border/80 bg-muted/25 p-2.5">
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <div className="space-y-1">
                                  <Label className="text-[11px]">
                                    Link subject
                                  </Label>
                                  <Select
                                    value={msg.saveSubjectId ?? NONE_OPTION}
                                    onValueChange={(val) => {
                                      if (val) {
                                        setMessageSaveTarget(
                                          activeMode,
                                          msg.id,
                                          "subject",
                                          val
                                        );
                                      }
                                    }}
                                  >
                                    <SelectTrigger className="h-7 w-full rounded-lg bg-card text-[11px]">
                                      <SelectValue>
                                        {!msg.saveSubjectId ||
                                        msg.saveSubjectId === NONE_OPTION
                                          ? "No subject"
                                          : subjectOptions.find(
                                              (s) => s.id === msg.saveSubjectId
                                            )?.label ?? "Selected subject"}
                                      </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value={NONE_OPTION}>
                                        No subject
                                      </SelectItem>
                                      {subjectOptions.map((sub) => (
                                        <SelectItem key={sub.id} value={sub.id}>
                                          {sub.label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>

                                <div className="space-y-1">
                                  <Label className="text-[11px]">
                                    Link project
                                  </Label>
                                  <Select
                                    value={msg.saveProjectId ?? NONE_OPTION}
                                    onValueChange={(val) => {
                                      if (val) {
                                        setMessageSaveTarget(
                                          activeMode,
                                          msg.id,
                                          "project",
                                          val
                                        );
                                      }
                                    }}
                                  >
                                    <SelectTrigger className="h-7 w-full rounded-lg bg-card text-[11px]">
                                      <SelectValue>
                                        {!msg.saveProjectId ||
                                        msg.saveProjectId === NONE_OPTION
                                          ? "No project"
                                          : projectOptions.find(
                                              (p) => p.id === msg.saveProjectId
                                            )?.label ?? "Selected project"}
                                      </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value={NONE_OPTION}>
                                        No project
                                      </SelectItem>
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
                                type="button"
                                size="xs"
                                className="w-full rounded-xl bg-emerald-800 font-semibold text-white hover:bg-emerald-900"
                                onClick={() =>
                                  void saveBreakdownSteps(activeMode, msg.id)
                                }
                                disabled={isSavingThisMsg || selectedCount === 0}
                              >
                                {isSavingThisMsg ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : (
                                  <ListChecks className="size-3.5" />
                                )}
                                Save selected as tasks ({selectedCount})
                              </Button>

                              {msg.savedCount !== null &&
                                msg.savedCount !== undefined && (
                                  <div className="flex items-center justify-between gap-2 rounded-xl border border-pastel-mint-border bg-pastel-mint px-2.5 py-1.5 text-[11px] text-pastel-mint-fg">
                                    <span className="inline-flex items-center gap-1 font-semibold">
                                      <Check className="size-3" />
                                      Saved {msg.savedCount} task
                                      {msg.savedCount === 1 ? "" : "s"}
                                    </span>
                                    <Link
                                      href="/tasks"
                                      onClick={onMinimize}
                                      className="font-semibold underline underline-offset-2"
                                    >
                                      Open tasks
                                    </Link>
                                  </div>
                                )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Thinking Indicator */}
            {thread.loading && (
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200">
                  <GraduationCap className="size-3.5" />
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-xs border border-border/80 bg-white px-3.5 py-2.5 text-xs text-muted-foreground shadow-2xs">
                  <Loader2 className="size-3.5 animate-spin text-emerald-700" />
                  <span>Thinking through your request...</span>
                </div>
              </div>
            )}

            {/* Credits Exhausted / Error Notice */}
            {(isExhausted || thread.error) && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
                <div className="space-y-1">
                  <p className="font-medium leading-relaxed">
                    {thread.error ??
                      (cooldownSecondsRemaining !== null
                        ? `AI credits are exhausted right now. Come back in ${formatCountdownClock(cooldownSecondsRemaining)} to continue.`
                        : "AI credits are exhausted right now. Please come back later when your daily allowance resets.")}
                  </p>
                  {isExhausted && cooldownSecondsRemaining !== null && (
                    <p className="font-mono text-[11px] font-medium opacity-90 tabular-nums">
                      {credits?.retryAt
                        ? `Resets around ${formatMsgTime(credits.retryAt)} (`
                        : "Reset countdown: "}
                      {formatCountdownClock(cooldownSecondsRemaining)}
                      {credits?.retryAt ? ")" : ""}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Bottom Composer */}
        <div className="shrink-0 border-t bg-card px-3.5 py-3">
          <div className={cn("mx-auto w-full space-y-2", isPage && "max-w-2xl")}>
            {/* Inline Context Picker (floating & mobile page view) */}
            {pickerOpen && (
              <div className="space-y-2 rounded-2xl border bg-muted/35 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="Filter subjects, projects, or tasks..."
                      className="h-7 rounded-xl bg-card pl-8 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    className="rounded-lg"
                    onClick={() => setPickerOpen(false)}
                  >
                    Done
                  </Button>
                </div>

                {pickerMatches.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    {contextOptions.length === 0
                      ? "No tasks, subjects, or projects yet."
                      : `No results for "${pickerSearch.trim()}".`}
                  </p>
                ) : (
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                    {pickerMatches.map((opt) => {
                      const active = isSelected(opt);
                      return (
                        <button
                          key={`${opt.type}:${opt.id}`}
                          type="button"
                          onClick={() => toggleContextOption(activeMode, opt)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1 text-left text-[11px] transition-colors",
                            active
                              ? `${getSourceBadgeClass(opt.type)} font-medium`
                              : "border-border bg-card hover:bg-muted/70"
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="capitalize opacity-70">
                              {opt.type}:
                            </span>
                            <span className="truncate font-medium">
                              {opt.label}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] opacity-75">
                            {active ? (
                              "Attached"
                            ) : opt.dueAt ? (
                              <LocalDeadline
                                value={opt.dueAt}
                                includeYear={false}
                                prefix="due "
                              />
                            ) : (
                              opt.subtitle
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isExhausted) {
                  void sendMessage(activeMode);
                }
              }}
              className="relative"
            >
              {mentionRange && mentionMatches.length > 0 && (
                <div className="absolute right-0 bottom-full left-0 z-30 mb-1.5 max-h-48 overflow-y-auto rounded-2xl border bg-popover p-1 shadow-lg">
                  <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Link workspace context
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
                        "flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-xs",
                        idx === mentionIndex
                          ? "bg-accent text-accent-foreground"
                          : "hover:bg-muted"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Badge
                          variant="outline"
                          className={cn(
                            "shrink-0 rounded-full px-1.5 py-0 capitalize text-[10px]",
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

              <div className="rounded-2xl border border-border/90 bg-card shadow-2xs transition-colors focus-within:ring-2 focus-within:ring-emerald-600/20">
                {(selectedItems.length > 0 ||
                  thread.attachments.length > 0 ||
                  thread.includeOverview) && (
                  <div className="flex flex-wrap items-center gap-1 border-b border-border/70 px-2.5 py-2">
                    {thread.includeOverview && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-pastel-mint-border bg-pastel-mint px-2 py-0.5 text-[11px] font-medium text-pastel-mint-fg">
                        <Globe className="size-3" />
                        <span>Workspace</span>
                        <button
                          type="button"
                          onClick={() => toggleOverview(activeMode)}
                          aria-label="Remove Workspace context"
                          className="rounded-full p-0.5 hover:bg-foreground/10"
                        >
                          <X className="size-2.5" />
                        </button>
                      </span>
                    )}

                    {selectedItems.map((item) => (
                      <span
                        key={`${item.type}:${item.id}`}
                        title={item.subtitle}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                          getSourceBadgeClass(item.type)
                        )}
                      >
                        {item.type === "subject" && (
                          <BookOpen className="size-2.5 shrink-0" />
                        )}
                        {item.type === "project" && (
                          <FolderKanban className="size-2.5 shrink-0" />
                        )}
                        {item.type === "task" && (
                          <CheckSquare className="size-2.5 shrink-0" />
                        )}
                        <span className="max-w-36 truncate">{item.label}</span>
                        <button
                          type="button"
                          onClick={() => removeContextOption(activeMode, item)}
                          aria-label={`Remove ${item.label}`}
                          className="rounded-full p-0.5 hover:bg-foreground/10"
                        >
                          <X className="size-2.5" />
                        </button>
                      </span>
                    ))}

                    {thread.attachments.map((file, idx) => (
                      <span
                        key={`${file.name}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-full border border-pastel-mint-border bg-pastel-mint px-2 py-0.5 text-[11px] font-medium text-pastel-mint-fg"
                      >
                        {file.mimeType.startsWith("image/") ? (
                          <ImageIcon className="size-2.5 shrink-0" />
                        ) : (
                          <FileText className="size-2.5 shrink-0" />
                        )}
                        <span className="max-w-32 truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments(activeMode, (prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label={`Remove attachment ${file.name}`}
                          className="rounded-full p-0.5 hover:bg-foreground/10"
                        >
                          <X className="size-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <Label htmlFor={`mentor-input-${variant}`} className="sr-only">
                  Message Campus Mentor
                </Label>
                <Textarea
                  ref={textareaRef}
                  id={`mentor-input-${variant}`}
                  placeholder={activeModeMeta.placeholder}
                  value={thread.draftPrompt}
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

                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (!isExhausted && thread.draftPrompt.trim()) {
                        void sendMessage(activeMode);
                      }
                    }
                  }}
                  rows={variant === "floating" ? 2 : 3}
                  maxLength={6000}
                  className="min-h-[52px] resize-none border-0 bg-transparent px-3 pt-2.5 pb-1 text-xs shadow-none focus-visible:ring-0 sm:text-sm"
                />

                <div className="flex items-center justify-between gap-2 px-2.5 pb-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1">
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
                      variant="ghost"
                      className="h-7 rounded-xl px-2 text-[11px] text-muted-foreground hover:text-foreground"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={
                        thread.loading ||
                        thread.attachments.length >= MAX_ATTACHMENTS
                      }
                    >
                      <Paperclip className="size-3" />
                      Attach
                    </Button>

                    <Button
                      type="button"
                      size="xs"
                      variant={pickerOpen ? "secondary" : "ghost"}
                      className={cn(
                        "h-7 rounded-xl px-2 text-[11px] text-muted-foreground hover:text-foreground",
                        isPage && "lg:hidden"
                      )}
                      onClick={() => setPickerOpen((prev) => !prev)}
                      disabled={thread.loading}
                    >
                      <AtSign className="size-3" />
                      Context
                    </Button>

                    <Button
                      type="button"
                      size="xs"
                      variant={thread.includeOverview ? "secondary" : "ghost"}
                      className={cn(
                        "h-7 rounded-xl px-2 text-[11px]",
                        isPage && "lg:hidden",
                        thread.includeOverview
                          ? "bg-pastel-mint text-pastel-mint-fg"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => toggleOverview(activeMode)}
                      disabled={thread.loading}
                    >
                      <Globe className="size-3" />
                      Workspace
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="hidden font-mono text-[10px] text-muted-foreground tabular-nums sm:inline">
                      {thread.draftPrompt.length}/6000
                    </span>
                    <Button
                      type="submit"
                      size="sm"
                      className="h-7 rounded-xl bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-45"
                      disabled={
                        thread.loading ||
                        isExhausted ||
                        !thread.draftPrompt.trim()
                      }
                      aria-label="Send message to Campus Mentor"
                    >
                      {thread.loading ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <SendHorizontal className="size-3.5" />
                      )}
                      <span>Send</span>
                    </Button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
