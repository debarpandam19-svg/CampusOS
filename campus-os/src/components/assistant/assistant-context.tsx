"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { AiCreditStatus } from "@/lib/gemini/client";
import type {
  AiAttachmentInput,
  AiMode,
  BreakdownStep,
} from "@/lib/validators/ai";
import type {
  AiAssistantResult,
  AiContextSource,
} from "@/services/ai.service";
import type { AssistantContextOption } from "@/services/assistant-context.service";
import { useOptionalPreferences } from "@/components/settings/preferences-context";

export const NONE_OPTION = "__none__";
export const ALL_AI_MODES: AiMode[] = [
  "explain",
  "summarize",
  "breakdown",
  "study_plan",
];

export interface AssistantChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  sources?: AiContextSource[];
  steps?: BreakdownStep[];
  selectedSteps?: Record<number, boolean>;
  saveSubjectId?: string;
  saveProjectId?: string;
  savedCount?: number | null;
  attachments?: { name: string; mimeType: string }[];
}

export interface ModeThreadState {
  messages: AssistantChatMessage[];
  draftPrompt: string;
  selectedTaskIds: string[];
  selectedSubjectIds: string[];
  selectedProjectIds: string[];
  includeOverview: boolean;
  attachments: AiAttachmentInput[];
  loading: boolean;
  error: string | null;
  savingMessageId: string | null;
}

export interface OpenAssistantOptions {
  mode?: AiMode;
  taskId?: string;
  subjectId?: string;
  projectId?: string;
  prompt?: string;
  openFloating?: boolean;
}

interface AssistantContextValue {
  isOpen: boolean;
  activeMode: AiMode;
  threads: Record<AiMode, ModeThreadState>;
  unreadModes: Record<AiMode, boolean>;
  contextOptions: AssistantContextOption[];
  contextLoading: boolean;
  credits: AiCreditStatus | null;
  cooldownSecondsRemaining: number | null;
  openAssistant: (options?: OpenAssistantOptions) => void;
  closeAssistant: () => void;
  minimizeAssistant: () => void;
  toggleAssistant: () => void;
  setActiveMode: (mode: AiMode) => void;
  setDraftPrompt: (mode: AiMode, value: string) => void;
  setThreadError: (mode: AiMode, error: string | null) => void;
  addContextOption: (mode: AiMode, opt: AssistantContextOption) => void;
  removeContextOption: (mode: AiMode, opt: AssistantContextOption) => void;
  toggleContextOption: (mode: AiMode, opt: AssistantContextOption) => void;
  toggleOverview: (mode: AiMode) => void;
  setAttachments: (
    mode: AiMode,
    updater: (prev: AiAttachmentInput[]) => AiAttachmentInput[]
  ) => void;
  clearModeThread: (mode: AiMode) => void;
  clearAllThreads: () => void;
  refreshWorkspaceContext: () => Promise<void>;
  hydrateExternalContext: (
    options: AssistantContextOption[],
    initialCredits?: AiCreditStatus | null
  ) => void;
  sendMessage: (mode: AiMode, promptOverride?: string) => Promise<void>;
  toggleStepSelection: (
    mode: AiMode,
    messageId: string,
    stepIdx: number,
    checked: boolean
  ) => void;
  setMessageSaveTarget: (
    mode: AiMode,
    messageId: string,
    field: "subject" | "project",
    value: string
  ) => void;
  saveBreakdownSteps: (mode: AiMode, messageId: string) => Promise<void>;
}

function createEmptyThread(
  mode: AiMode,
  defaultIncludeOverview = false
): ModeThreadState {
  return {
    messages: [],
    draftPrompt: "",
    selectedTaskIds: [],
    selectedSubjectIds: [],
    selectedProjectIds: [],
    includeOverview: mode === "study_plan" || defaultIncludeOverview,
    attachments: [],
    loading: false,
    error: null,
    savingMessageId: null,
  };
}

function createInitialThreads(
  defaultIncludeOverview = false
): Record<AiMode, ModeThreadState> {
  return {
    explain: createEmptyThread("explain", defaultIncludeOverview),
    summarize: createEmptyThread("summarize", defaultIncludeOverview),
    breakdown: createEmptyThread("breakdown", defaultIncludeOverview),
    study_plan: createEmptyThread("study_plan", defaultIncludeOverview),
  };
}

function createEmptyUnread(): Record<AiMode, boolean> {
  return {
    explain: false,
    summarize: false,
    breakdown: false,
    study_plan: false,
  };
}

const AssistantContext = createContext<AssistantContextValue | null>(null);

interface PersistedThreadsPayload {
  activeMode: AiMode;
  threads: Record<
    AiMode,
    Pick<
      ModeThreadState,
      | "messages"
      | "draftPrompt"
      | "selectedTaskIds"
      | "selectedSubjectIds"
      | "selectedProjectIds"
      | "includeOverview"
    >
  >;
}

function getStorageKey(userEmail: string | null): string {
  return `campus-os-mentor-v1:${userEmail ?? "signed-in"}`;
}

export function AssistantProvider({
  userEmail,
  children,
}: {
  userEmail: string | null;
  children: React.ReactNode;
}) {
  const preferencesCtx = useOptionalPreferences();
  const preferredMode = preferencesCtx?.preferences.default_ai_mode ?? "explain";
  const preferredOverview =
    preferencesCtx?.preferences.ai_include_overview ?? false;

  const [isOpen, setIsOpen] = useState(false);
  const [activeMode, setActiveModeState] = useState<AiMode>(preferredMode);
  const [threads, setThreads] = useState<Record<AiMode, ModeThreadState>>(() =>
    createInitialThreads(preferredOverview)
  );
  const [unreadModes, setUnreadModes] =
    useState<Record<AiMode, boolean>>(createEmptyUnread);
  const [contextOptions, setContextOptions] = useState<AssistantContextOption[]>(
    []
  );
  const [contextLoading, setContextLoading] = useState(false);
  const [credits, setCredits] = useState<AiCreditStatus | null>(null);
  const [nowTickMs, setNowTickMs] = useState<number | null>(null);

  const threadsRef = useRef(threads);
  const isOpenRef = useRef(isOpen);
  const activeModeRef = useRef(activeMode);
  const loadedStorageKeyRef = useRef<string | null>(null);
  const hasSessionHistoryRef = useRef(false);
  const preferredOverviewRef = useRef(preferredOverview);

  useEffect(() => {
    preferredOverviewRef.current = preferredOverview;
  }, [preferredOverview]);

  useEffect(() => {
    threadsRef.current = threads;
  }, [threads]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    activeModeRef.current = activeMode;
  }, [activeMode]);

  const storageKey = getStorageKey(userEmail);

  // Restore saved 4-mode session threads when user identity stabilizes
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (loadedStorageKeyRef.current === storageKey) return;
    loadedStorageKeyRef.current = storageKey;

    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<PersistedThreadsPayload>;
        hasSessionHistoryRef.current = true;
        if (parsed.activeMode && ALL_AI_MODES.includes(parsed.activeMode)) {
          setActiveModeState(parsed.activeMode);
        }
        if (parsed.threads) {
          setThreads(() => {
            const next = createInitialThreads();
            for (const m of ALL_AI_MODES) {
              const saved = parsed.threads?.[m];
              if (!saved) continue;
              next[m] = {
                ...next[m],
                messages: Array.isArray(saved.messages)
                  ? saved.messages.slice(-24)
                  : [],
                draftPrompt:
                  typeof saved.draftPrompt === "string"
                    ? saved.draftPrompt
                    : "",
                selectedTaskIds: Array.isArray(saved.selectedTaskIds)
                  ? saved.selectedTaskIds
                  : [],
                selectedSubjectIds: Array.isArray(saved.selectedSubjectIds)
                  ? saved.selectedSubjectIds
                  : [],
                selectedProjectIds: Array.isArray(saved.selectedProjectIds)
                  ? saved.selectedProjectIds
                  : [],
                includeOverview:
                  typeof saved.includeOverview === "boolean"
                    ? saved.includeOverview
                    : m === "study_plan",
              };
            }
            return next;
          });
        }
      } catch {
        // Ignore malformed session storage
      }
    });

    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  // Sync default AI mode & overview preference for untouched sessions
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const anyActiveContent = ALL_AI_MODES.some(
        (m) =>
          threadsRef.current[m].messages.length > 0 ||
          threadsRef.current[m].draftPrompt.trim().length > 0
      );
      if (!anyActiveContent && !hasSessionHistoryRef.current) {
        setActiveModeState(preferredMode);
        setThreads(createInitialThreads(preferredOverview));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [preferredMode, preferredOverview]);

  // Persist 4-mode threads to sessionStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const payload: PersistedThreadsPayload = {
        activeMode,
        threads: {
          explain: {
            messages: threads.explain.messages.slice(-24),
            draftPrompt: threads.explain.draftPrompt,
            selectedTaskIds: threads.explain.selectedTaskIds,
            selectedSubjectIds: threads.explain.selectedSubjectIds,
            selectedProjectIds: threads.explain.selectedProjectIds,
            includeOverview: threads.explain.includeOverview,
          },
          summarize: {
            messages: threads.summarize.messages.slice(-24),
            draftPrompt: threads.summarize.draftPrompt,
            selectedTaskIds: threads.summarize.selectedTaskIds,
            selectedSubjectIds: threads.summarize.selectedSubjectIds,
            selectedProjectIds: threads.summarize.selectedProjectIds,
            includeOverview: threads.summarize.includeOverview,
          },
          breakdown: {
            messages: threads.breakdown.messages.slice(-24),
            draftPrompt: threads.breakdown.draftPrompt,
            selectedTaskIds: threads.breakdown.selectedTaskIds,
            selectedSubjectIds: threads.breakdown.selectedSubjectIds,
            selectedProjectIds: threads.breakdown.selectedProjectIds,
            includeOverview: threads.breakdown.includeOverview,
          },
          study_plan: {
            messages: threads.study_plan.messages.slice(-24),
            draftPrompt: threads.study_plan.draftPrompt,
            selectedTaskIds: threads.study_plan.selectedTaskIds,
            selectedSubjectIds: threads.study_plan.selectedSubjectIds,
            selectedProjectIds: threads.study_plan.selectedProjectIds,
            includeOverview: threads.study_plan.includeOverview,
          },
        },
      };
      window.sessionStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [activeMode, threads, storageKey]);

  const refreshWorkspaceContext = useCallback(async () => {
    setContextLoading(true);
    try {
      const response = await fetch("/api/assistant/context", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data.contextOptions)) {
        setContextOptions(data.contextOptions as AssistantContextOption[]);
      }
      if (data.credits) {
        setCredits(data.credits as AiCreditStatus);
      }
    } catch {
      // Fail silently on background context refresh
    } finally {
      setContextLoading(false);
    }
  }, []);

  // Load workspace context & credit status on mount
  useEffect(() => {
    let active = true;
    fetch("/api/assistant/context", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.contextOptions)) {
          setContextOptions(data.contextOptions as AssistantContextOption[]);
        }
        if (data.credits) {
          setCredits(data.credits as AiCreditStatus);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Live 1-second cooldown ticker while credits are exhausted
  useEffect(() => {
    if (!credits?.exhausted || !credits.retryAt) return;
    const retryTarget = new Date(credits.retryAt).getTime();
    if (Number.isNaN(retryTarget)) return;

    const interval = window.setInterval(() => {
      const now = Date.now();
      setNowTickMs(now);
      if (now >= retryTarget) {
        window.clearInterval(interval);
        void refreshWorkspaceContext();
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [credits?.exhausted, credits?.retryAt, refreshWorkspaceContext]);

  const cooldownSecondsRemaining = useMemo(() => {
    if (!credits?.exhausted || !credits.retryAt) return null;
    if (nowTickMs === null) return credits.retryAfterSeconds;
    const targetMs = new Date(credits.retryAt).getTime();
    if (Number.isNaN(targetMs)) return credits.retryAfterSeconds;
    const remaining = Math.ceil((targetMs - nowTickMs) / 1000);
    return remaining > 0 ? remaining : 0;
  }, [credits, nowTickMs]);

  const hydrateExternalContext = useCallback(
    (options: AssistantContextOption[], initialCredits?: AiCreditStatus | null) => {
      setContextOptions(options);
      if (initialCredits) {
        setCredits(initialCredits);
      }
    },
    []
  );

  const setActiveMode = useCallback((mode: AiMode) => {
    setActiveModeState(mode);
    setUnreadModes((prev) => (prev[mode] ? { ...prev, [mode]: false } : prev));
  }, []);

  const openAssistant = useCallback(
    (options?: OpenAssistantOptions) => {
      const targetMode = options?.mode ?? activeModeRef.current;
      setActiveModeState(targetMode);
      setUnreadModes((prev) =>
        prev[targetMode] ? { ...prev, [targetMode]: false } : prev
      );

      if (
        options?.taskId ||
        options?.subjectId ||
        options?.projectId ||
        options?.prompt !== undefined
      ) {
        setThreads((prev) => {
          const current = prev[targetMode];
          const nextTaskIds =
            options.taskId && !current.selectedTaskIds.includes(options.taskId)
              ? [...current.selectedTaskIds, options.taskId].slice(0, 8)
              : current.selectedTaskIds;
          const nextSubjectIds =
            options.subjectId &&
            !current.selectedSubjectIds.includes(options.subjectId)
              ? [...current.selectedSubjectIds, options.subjectId].slice(0, 6)
              : current.selectedSubjectIds;
          const nextProjectIds =
            options.projectId &&
            !current.selectedProjectIds.includes(options.projectId)
              ? [...current.selectedProjectIds, options.projectId].slice(0, 6)
              : current.selectedProjectIds;

          return {
            ...prev,
            [targetMode]: {
              ...current,
              selectedTaskIds: nextTaskIds,
              selectedSubjectIds: nextSubjectIds,
              selectedProjectIds: nextProjectIds,
              draftPrompt:
                options.prompt !== undefined
                  ? options.prompt
                  : current.draftPrompt,
              error: null,
            },
          };
        });
      }

      if (options?.openFloating !== false) {
        setIsOpen(true);
      }
      void refreshWorkspaceContext();
    },
    [refreshWorkspaceContext]
  );

  const closeAssistant = useCallback(() => {
    setIsOpen(false);
  }, []);

  const minimizeAssistant = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleAssistant = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        const currentMode = activeModeRef.current;
        setUnreadModes((u) =>
          u[currentMode] ? { ...u, [currentMode]: false } : u
        );
        void refreshWorkspaceContext();
      }
      return next;
    });
  }, [refreshWorkspaceContext]);

  const setDraftPrompt = useCallback((mode: AiMode, value: string) => {
    setThreads((prev) => ({
      ...prev,
      [mode]: { ...prev[mode], draftPrompt: value },
    }));
  }, []);

  const setThreadError = useCallback((mode: AiMode, error: string | null) => {
    setThreads((prev) => ({
      ...prev,
      [mode]: { ...prev[mode], error },
    }));
  }, []);

  const addContextOption = useCallback(
    (mode: AiMode, opt: AssistantContextOption) => {
      setThreads((prev) => {
        const current = prev[mode];
        if (opt.type === "subject") {
          if (
            current.selectedSubjectIds.includes(opt.id) ||
            current.selectedSubjectIds.length >= 6
          ) {
            return prev;
          }
          return {
            ...prev,
            [mode]: {
              ...current,
              selectedSubjectIds: [...current.selectedSubjectIds, opt.id],
            },
          };
        }
        if (opt.type === "project") {
          if (
            current.selectedProjectIds.includes(opt.id) ||
            current.selectedProjectIds.length >= 6
          ) {
            return prev;
          }
          return {
            ...prev,
            [mode]: {
              ...current,
              selectedProjectIds: [...current.selectedProjectIds, opt.id],
            },
          };
        }
        if (
          current.selectedTaskIds.includes(opt.id) ||
          current.selectedTaskIds.length >= 8
        ) {
          return prev;
        }
        return {
          ...prev,
          [mode]: {
            ...current,
            selectedTaskIds: [...current.selectedTaskIds, opt.id],
          },
        };
      });
    },
    []
  );

  const removeContextOption = useCallback(
    (mode: AiMode, opt: AssistantContextOption) => {
      setThreads((prev) => {
        const current = prev[mode];
        if (opt.type === "subject") {
          return {
            ...prev,
            [mode]: {
              ...current,
              selectedSubjectIds: current.selectedSubjectIds.filter(
                (id) => id !== opt.id
              ),
            },
          };
        }
        if (opt.type === "project") {
          return {
            ...prev,
            [mode]: {
              ...current,
              selectedProjectIds: current.selectedProjectIds.filter(
                (id) => id !== opt.id
              ),
            },
          };
        }
        return {
          ...prev,
          [mode]: {
            ...current,
            selectedTaskIds: current.selectedTaskIds.filter(
              (id) => id !== opt.id
            ),
          },
        };
      });
    },
    []
  );

  const toggleContextOption = useCallback(
    (mode: AiMode, opt: AssistantContextOption) => {
      const current = threadsRef.current[mode];
      const active =
        opt.type === "subject"
          ? current.selectedSubjectIds.includes(opt.id)
          : opt.type === "project"
            ? current.selectedProjectIds.includes(opt.id)
            : current.selectedTaskIds.includes(opt.id);
      if (active) {
        removeContextOption(mode, opt);
      } else {
        addContextOption(mode, opt);
      }
    },
    [addContextOption, removeContextOption]
  );

  const toggleOverview = useCallback((mode: AiMode) => {
    setThreads((prev) => ({
      ...prev,
      [mode]: { ...prev[mode], includeOverview: !prev[mode].includeOverview },
    }));
  }, []);

  const setAttachments = useCallback(
    (
      mode: AiMode,
      updater: (prev: AiAttachmentInput[]) => AiAttachmentInput[]
    ) => {
      setThreads((prev) => ({
        ...prev,
        [mode]: {
          ...prev[mode],
          attachments: updater(prev[mode].attachments),
        },
      }));
    },
    []
  );

  const clearModeThread = useCallback((mode: AiMode) => {
    setThreads((prev) => ({
      ...prev,
      [mode]: createEmptyThread(mode, preferredOverviewRef.current),
    }));
    setUnreadModes((prev) => ({ ...prev, [mode]: false }));
  }, []);

  const clearAllThreads = useCallback(() => {
    hasSessionHistoryRef.current = false;
    setThreads(createInitialThreads(preferredOverviewRef.current));
    setUnreadModes(createEmptyUnread());
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(storageKey);
      } catch {
        // Ignore storage errors
      }
    }
  }, [storageKey]);

  const sendMessage = useCallback(
    async (mode: AiMode, promptOverride?: string) => {
      const snapshot = threadsRef.current[mode];
      if (snapshot.loading) return;

      const trimmed = (promptOverride ?? snapshot.draftPrompt).trim();
      if (!trimmed) {
        setThreadError(mode, "Please enter a question or prompt first.");
        return;
      }

      const userMessage: AssistantChatMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "user",
        text: trimmed,
        createdAt: new Date().toISOString(),
        attachments: snapshot.attachments.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
        })),
      };

      const historyPayload = snapshot.messages.slice(-10).map((m) => ({
        role: m.role,
        text: m.text.slice(0, 5800),
      }));

      setThreads((prev) => ({
        ...prev,
        [mode]: {
          ...prev[mode],
          messages: [...prev[mode].messages, userMessage],
          draftPrompt: promptOverride !== undefined ? prev[mode].draftPrompt : "",
          attachments: [],
          loading: true,
          error: null,
        },
      }));

      try {
        const response = await fetch("/api/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            prompt: trimmed,
            history: historyPayload,
            context: {
              taskIds: snapshot.selectedTaskIds,
              subjectIds: snapshot.selectedSubjectIds,
              projectIds: snapshot.selectedProjectIds,
              includeOverview: snapshot.includeOverview,
            },
            attachments: snapshot.attachments,
          }),
        });

        const data = await response.json();
        if (data?.credits) {
          setCredits(data.credits as AiCreditStatus);
        }

        if (!response.ok) {
          setThreads((prev) => ({
            ...prev,
            [mode]: {
              ...prev[mode],
              loading: false,
              error:
                data?.error ??
                "I couldn't complete that right now. Please try again shortly.",
            },
          }));
          return;
        }

        const result = data.result as AiAssistantResult;
        if (result.credits) {
          setCredits(result.credits);
        }

        const initialSelection: Record<number, boolean> = {};
        if (result.steps) {
          result.steps.forEach((_, idx) => {
            initialSelection[idx] = true;
          });
        }

        const assistantMessage: AssistantChatMessage = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          text: result.text,
          createdAt: new Date().toISOString(),
          sources: result.sources,
          steps: result.steps,
          selectedSteps: result.steps ? initialSelection : undefined,
          saveSubjectId: snapshot.selectedSubjectIds[0] ?? NONE_OPTION,
          saveProjectId: snapshot.selectedProjectIds[0] ?? NONE_OPTION,
          savedCount: null,
        };

        setThreads((prev) => ({
          ...prev,
          [mode]: {
            ...prev[mode],
            messages: [...prev[mode].messages, assistantMessage],
            loading: false,
            error: null,
          },
        }));

        if (!isOpenRef.current || activeModeRef.current !== mode) {
          setUnreadModes((prev) => ({ ...prev, [mode]: true }));
        }
      } catch {
        setThreads((prev) => ({
          ...prev,
          [mode]: {
            ...prev[mode],
            loading: false,
            error:
              "Network trouble reaching Campus Mentor. Check your connection and try again.",
          },
        }));
      }
    },
    [setThreadError]
  );

  const toggleStepSelection = useCallback(
    (mode: AiMode, messageId: string, stepIdx: number, checked: boolean) => {
      setThreads((prev) => ({
        ...prev,
        [mode]: {
          ...prev[mode],
          messages: prev[mode].messages.map((msg) => {
            if (msg.id !== messageId) return msg;
            return {
              ...msg,
              selectedSteps: {
                ...(msg.selectedSteps ?? {}),
                [stepIdx]: checked,
              },
            };
          }),
        },
      }));
    },
    []
  );

  const setMessageSaveTarget = useCallback(
    (
      mode: AiMode,
      messageId: string,
      field: "subject" | "project",
      value: string
    ) => {
      setThreads((prev) => ({
        ...prev,
        [mode]: {
          ...prev[mode],
          messages: prev[mode].messages.map((msg) => {
            if (msg.id !== messageId) return msg;
            return field === "subject"
              ? { ...msg, saveSubjectId: value }
              : { ...msg, saveProjectId: value };
          }),
        },
      }));
    },
    []
  );

  const saveBreakdownSteps = useCallback(
    async (mode: AiMode, messageId: string) => {
      const thread = threadsRef.current[mode];
      const msg = thread.messages.find((m) => m.id === messageId);
      if (!msg?.steps || msg.steps.length === 0) return;

      const selectedMap = msg.selectedSteps ?? {};
      const chosen = msg.steps.filter((_, idx) => selectedMap[idx]);
      if (chosen.length === 0) {
        setThreadError(mode, "Select at least one step to save as a task.");
        return;
      }

      setThreads((prev) => ({
        ...prev,
        [mode]: { ...prev[mode], savingMessageId: messageId, error: null },
      }));

      let created = 0;
      const subjectId =
        msg.saveSubjectId && msg.saveSubjectId !== NONE_OPTION
          ? msg.saveSubjectId
          : null;
      const projectId =
        msg.saveProjectId && msg.saveProjectId !== NONE_OPTION
          ? msg.saveProjectId
          : null;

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
              subject_id: subjectId,
              project_id: projectId,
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

        setThreads((prev) => ({
          ...prev,
          [mode]: {
            ...prev[mode],
            savingMessageId: null,
            messages: prev[mode].messages.map((m) =>
              m.id === messageId ? { ...m, savedCount: created } : m
            ),
          },
        }));
      } catch (err) {
        const baseMsg =
          err instanceof Error
            ? err.message
            : "Failed to save tasks to Task Manager.";
        setThreads((prev) => ({
          ...prev,
          [mode]: {
            ...prev[mode],
            savingMessageId: null,
            error:
              created > 0
                ? `Saved ${created} task(s), then stopped: ${baseMsg}`
                : baseMsg,
            messages:
              created > 0
                ? prev[mode].messages.map((m) =>
                    m.id === messageId ? { ...m, savedCount: created } : m
                  )
                : prev[mode].messages,
          },
        }));
      }
    },
    [setThreadError]
  );

  const value = useMemo<AssistantContextValue>(
    () => ({
      isOpen,
      activeMode,
      threads,
      unreadModes,
      contextOptions,
      contextLoading,
      credits,
      cooldownSecondsRemaining,
      openAssistant,
      closeAssistant,
      minimizeAssistant,
      toggleAssistant,
      setActiveMode,
      setDraftPrompt,
      setThreadError,
      addContextOption,
      removeContextOption,
      toggleContextOption,
      toggleOverview,
      setAttachments,
      clearModeThread,
      clearAllThreads,
      refreshWorkspaceContext,
      hydrateExternalContext,
      sendMessage,
      toggleStepSelection,
      setMessageSaveTarget,
      saveBreakdownSteps,
    }),
    [
      isOpen,
      activeMode,
      threads,
      unreadModes,
      contextOptions,
      contextLoading,
      credits,
      cooldownSecondsRemaining,
      openAssistant,
      closeAssistant,
      minimizeAssistant,
      toggleAssistant,
      setActiveMode,
      setDraftPrompt,
      setThreadError,
      addContextOption,
      removeContextOption,
      toggleContextOption,
      toggleOverview,
      setAttachments,
      clearModeThread,
      clearAllThreads,
      refreshWorkspaceContext,
      hydrateExternalContext,
      sendMessage,
      toggleStepSelection,
      setMessageSaveTarget,
      saveBreakdownSteps,
    ]
  );

  return (
    <AssistantContext.Provider value={value}>
      {children}
    </AssistantContext.Provider>
  );
}

export function useAssistant(): AssistantContextValue {
  const ctx = useContext(AssistantContext);
  if (!ctx) {
    throw new Error("useAssistant must be used inside AssistantProvider");
  }
  return ctx;
}

export function useOptionalAssistant(): AssistantContextValue | null {
  return useContext(AssistantContext);
}
