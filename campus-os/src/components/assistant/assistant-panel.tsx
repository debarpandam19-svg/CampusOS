"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpenCheck,
  CalendarClock,
  Check,
  FileText,
  Lightbulb,
  ListChecks,
  Loader2,
  Sparkles,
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AiMode, BreakdownStep } from "@/lib/validators/ai";
import type { AiAssistantResult } from "@/services/ai.service";

interface ModeOption {
  value: AiMode;
  label: string;
  description: string;
  placeholder: string;
  icon: typeof Lightbulb;
}

const MODES: ModeOption[] = [
  {
    value: "explain",
    label: "Explain Concept",
    description: "Clear explanations with examples and key takeaways.",
    placeholder: "e.g., Explain virtual memory and page faults simply.",
    icon: Lightbulb,
  },
  {
    value: "summarize",
    label: "Summarize Notes",
    description: "Turn messy lecture notes into key bullets & review questions.",
    placeholder: "Paste your lecture notes or reading summary here...",
    icon: FileText,
  },
  {
    value: "breakdown",
    label: "Break Down Assignment",
    description: "Split a prompt into concrete steps you can save as Tasks.",
    placeholder:
      "Paste your assignment instructions or project prompt here...",
    icon: ListChecks,
  },
  {
    value: "study_plan",
    label: "Study Plan",
    description: "Plan your week around your open tasks and pending topics.",
    placeholder:
      "e.g., I have 2 hours each evening this week. Help me prioritize.",
    icon: CalendarClock,
  },
];

export function AssistantPanel() {
  const [mode, setMode] = useState<AiMode>("explain");
  const [prompt, setPrompt] = useState("");
  const [includeContext, setIncludeContext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiAssistantResult | null>(null);
  const [selectedSteps, setSelectedSteps] = useState<Record<number, boolean>>(
    {}
  );
  const [savingTasks, setSavingTasks] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  const activeMode = MODES.find((m) => m.value === mode) ?? MODES[0];

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) {
      setError("Please enter a prompt first.");
      return;
    }

    setLoading(true);
    setError(null);
    setSavedCount(null);

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          prompt: trimmed,
          includeContext: mode === "study_plan" ? includeContext : false,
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
      } else {
        setSelectedSteps({});
      }
    } catch {
      setError("Network error while contacting /api/ai.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveStepsAsTasks(steps: BreakdownStep[]) {
    const chosen = steps.filter((_, idx) => selectedSteps[idx]);
    if (chosen.length === 0) {
      setError("Select at least one step to save as a task.");
      return;
    }

    setSavingTasks(true);
    setError(null);

    try {
      let created = 0;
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
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data?.error ?? "Failed while saving tasks.");
        }
        created += 1;
      }
      setSavedCount(created);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save tasks to Supabase."
      );
    } finally {
      setSavingTasks(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">AI Assistant</h2>
        <p className="text-sm text-muted-foreground">
          Powered by Gemini strictly on the server — explain concepts, summarise
          notes, break down assignments, and plan your study time.
        </p>
      </div>

      {/* Mode Selector */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
              }}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors",
                isActive
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "hover:bg-muted/60"
              )}
            >
              <div className="flex items-center gap-2 font-medium text-sm">
                <Icon className="size-4 text-primary" />
                <span>{option.label}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {option.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Prompt Form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{activeMode.label}</CardTitle>
          <CardDescription>{activeMode.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ai-prompt">Your Prompt</Label>
              <Textarea
                id="ai-prompt"
                placeholder={activeMode.placeholder}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={5}
                maxLength={6000}
              />
            </div>

            {mode === "study_plan" && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <Checkbox
                  checked={includeContext}
                  onCheckedChange={(checked) =>
                    setIncludeContext(Boolean(checked))
                  }
                />
                <span>
                  Include my current open tasks and subjects from CAMPUS OS as
                  planning context
                </span>
              </label>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                {prompt.length}/6000 characters
              </span>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Thinking...
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    Ask Gemini
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Response Panel */}
      {result && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Assistant Response</CardTitle>
              <div className="flex items-center gap-2">
                {result.usedContext && (
                  <Badge variant="secondary">
                    <BookOpenCheck className="mr-1 size-3" />
                    Used Campus OS Context
                  </Badge>
                )}
                <Badge variant="outline">
                  {MODES.find((m) => m.value === result.mode)?.label}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-wrap break-words">
              {result.text}
            </div>

            {result.steps && result.steps.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-sm font-semibold">
                    Generated Action Steps ({result.steps.length})
                  </h3>
                  <Button
                    size="sm"
                    onClick={() => handleSaveStepsAsTasks(result.steps ?? [])}
                    disabled={savingTasks}
                  >
                    {savingTasks ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ListChecks className="size-4" />
                    )}
                    Save Selected as Tasks
                  </Button>
                </div>

                {savedCount !== null && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Check className="size-3.5" />
                      Saved {savedCount} task{savedCount === 1 ? "" : "s"} to
                      Task Manager.
                    </span>
                    <Link
                      href="/tasks"
                      className="font-semibold underline underline-offset-2"
                    >
                      Open Tasks
                    </Link>
                  </div>
                )}

                <div className="divide-y rounded-lg border">
                  {result.steps.map((step, idx) => (
                    <label
                      key={`${step.title}-${idx}`}
                      className="flex items-start gap-3 p-3 cursor-pointer hover:bg-muted/40"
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
                            variant={
                              step.priority === "high"
                                ? "destructive"
                                : step.priority === "medium"
                                  ? "secondary"
                                  : "outline"
                            }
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
