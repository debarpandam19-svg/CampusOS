"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import { matchesSearchQuery } from "@/lib/search-match";
import { cn } from "@/lib/utils";
import { useOptionalAssistant } from "@/components/assistant/assistant-context";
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
import { Progress } from "@/components/ui/progress";
import type { SubjectWithTopics } from "@/services/learning.service";
import type { Subject, Topic } from "@/types/database";
import { SubjectFormDialog } from "./subject-form-dialog";
import { TopicFormDialog } from "./topic-form-dialog";

interface LearningTrackerProps {
  initialSubjects: SubjectWithTopics[];
  initialSearchQuery?: string;
  initialError?: string | null;
}

function recomputeSubject(
  subject: Subject,
  topics: Topic[]
): SubjectWithTopics {
  const totalTopics = topics.length;
  const completedTopics = topics.filter((t) => t.is_completed).length;
  const progressPercent =
    totalTopics === 0 ? 0 : Math.round((completedTopics / totalTopics) * 100);

  return {
    ...subject,
    topics,
    totalTopics,
    completedTopics,
    progressPercent,
  };
}

export function LearningTracker({
  initialSubjects,
  initialSearchQuery = "",
  initialError = null,
}: LearningTrackerProps) {
  const router = useRouter();
  const assistant = useOptionalAssistant();
  const [subjects, setSubjects] =
    useState<SubjectWithTopics[]>(initialSubjects);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialSearchQuery);
  if (prevInitialQuery !== initialSearchQuery) {
    setPrevInitialQuery(initialSearchQuery);
    setSearchQuery(initialSearchQuery);
  }
  const deferredSearch = useDeferredValue(searchQuery);
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [subjectDialogOpen, setSubjectDialogOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [topicDialogOpen, setTopicDialogOpen] = useState(false);
  const [topicSubject, setTopicSubject] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);
  const [confirmDeleteSubjectId, setConfirmDeleteSubjectId] = useState<
    string | null
  >(null);
  const [confirmDeleteTopicId, setConfirmDeleteTopicId] = useState<
    string | null
  >(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const summary = useMemo(() => {
    const totalSubjects = subjects.length;
    const totalTopics = subjects.reduce((sum, s) => sum + s.totalTopics, 0);
    const completedTopics = subjects.reduce(
      (sum, s) => sum + s.completedTopics,
      0
    );
    const overallPercent =
      totalTopics === 0 ? 0 : Math.round((completedTopics / totalTopics) * 100);
    return { totalSubjects, totalTopics, completedTopics, overallPercent };
  }, [subjects]);

  const filteredSubjects = useMemo(() => {
    const q = deferredSearch.trim();
    if (!q) return subjects;

    const results: SubjectWithTopics[] = [];
    for (const subject of subjects) {
      const subjectMatched = matchesSearchQuery(q, [
        subject.name,
        subject.code,
      ]);
      const matchingTopics = subject.topics.filter((topic) =>
        matchesSearchQuery(q, [topic.title, topic.notes])
      );

      if (subjectMatched) {
        results.push(
          matchingTopics.length > 0
            ? { ...subject, topics: matchingTopics }
            : subject
        );
      } else if (matchingTopics.length > 0) {
        results.push({ ...subject, topics: matchingTopics });
      }
    }
    return results;
  }, [subjects, deferredSearch]);

  async function refreshFromApi() {
    setRefreshing(true);
    setError(null);
    try {
      const response = await fetch("/api/subjects", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to refresh subjects.");
        return;
      }
      setSubjects(data.subjects as SubjectWithTopics[]);
      router.refresh();
    } catch {
      setError("Network error while loading subjects.");
    } finally {
      setRefreshing(false);
    }
  }

  function handleSubjectSaved(saved: Subject, isEdit: boolean) {
    setSubjects((prev) => {
      if (isEdit) {
        return prev.map((s) =>
          s.id === saved.id ? recomputeSubject(saved, s.topics) : s
        );
      }
      return [...prev, recomputeSubject(saved, [])];
    });
    void assistant?.refreshWorkspaceContext();
    router.refresh();
  }

  async function handleDeleteSubject(subjectId: string) {
    setBusyKey(`subject:${subjectId}`);
    setError(null);
    try {
      const response = await fetch(`/api/subjects/${subjectId}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to delete subject.");
        return;
      }
      setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
      setConfirmDeleteSubjectId(null);
      void assistant?.refreshWorkspaceContext();
      router.refresh();
    } catch {
      setError("Network error while deleting subject.");
    } finally {
      setBusyKey(null);
    }
  }

  function handleTopicSaved(saved: Topic, isEdit: boolean) {
    setSubjects((prev) =>
      prev.map((s) => {
        if (s.id !== saved.subject_id) return s;
        const nextTopics = isEdit
          ? s.topics.map((t) => (t.id === saved.id ? saved : t))
          : [...s.topics, saved];
        return recomputeSubject(s, nextTopics);
      })
    );
    router.refresh();
  }

  async function handleToggleTopic(topic: Topic, checked: boolean) {
    setBusyKey(`topic:${topic.id}`);
    setError(null);
    try {
      const response = await fetch(`/api/topics/${topic.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_completed: checked }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to update topic.");
        return;
      }
      const updated = data.topic as Topic;
      setSubjects((prev) =>
        prev.map((s) => {
          if (s.id !== updated.subject_id) return s;
          const nextTopics = s.topics.map((t) =>
            t.id === updated.id ? updated : t
          );
          return recomputeSubject(s, nextTopics);
        })
      );
      router.refresh();
    } catch {
      setError("Network error while updating topic.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteTopic(topic: Topic) {
    setBusyKey(`topic:${topic.id}`);
    setError(null);
    try {
      const response = await fetch(`/api/topics/${topic.id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to delete topic.");
        return;
      }
      setSubjects((prev) =>
        prev.map((s) => {
          if (s.id !== topic.subject_id) return s;
          const nextTopics = s.topics.filter((t) => t.id !== topic.id);
          return recomputeSubject(s, nextTopics);
        })
      );
      setConfirmDeleteTopicId(null);
      router.refresh();
    } catch {
      setError("Network error while deleting topic.");
    } finally {
      setBusyKey(null);
    }
  }

  function toggleCollapsed(subjectId: string) {
    setCollapsedIds((prev) => ({ ...prev, [subjectId]: !prev[subjectId] }));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Learning Tracker
          </h2>
          <p className="text-sm text-muted-foreground">
            Organise subjects into topics, keep study notes, and monitor
            progress.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl bg-card"
            onClick={refreshFromApi}
            disabled={refreshing}
          >
            <RefreshCw
              className={cn("size-4", refreshing && "animate-spin")}
            />
            Refresh
          </Button>
          <Button
            size="sm"
            className="rounded-xl bg-pastel-pink text-pastel-pink-fg hover:brightness-95 font-semibold"
            onClick={() => {
              setEditingSubject(null);
              setSubjectDialogOpen(true);
            }}
          >
            <Plus className="size-4" />
            New Subject
          </Button>
        </div>
      </div>

      {/* Pastel Overall Progress Hero */}
      <div className="rounded-2xl bg-pastel-sky p-5 text-pastel-sky-fg">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider opacity-75">
              Overall Syllabus Progress
            </p>
            <p className="mt-0.5 text-sm font-medium">
              {summary.totalSubjects} subject
              {summary.totalSubjects === 1 ? "" : "s"} &middot;{" "}
              {summary.completedTopics} of {summary.totalTopics} topics
              completed
            </p>
          </div>
          <span className="inline-flex w-fit items-center rounded-full bg-white/85 px-4 py-1 text-xl font-bold tabular-nums">
            {summary.overallPercent}%
          </span>
        </div>
        <div className="mt-4 rounded-full bg-white/60 p-1">
          <Progress value={summary.overallPercent} />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Search Bar */}
      {subjects.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search subjects, topics, or notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-full bg-card pr-8 pl-9"
              aria-label="Search learning subjects and topics"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear learning search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          {searchQuery.trim() && (
            <span className="text-xs text-muted-foreground">
              {filteredSubjects.length} of {subjects.length} subject
              {subjects.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
      )}

      {/* Subject List */}
      {filteredSubjects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <BookOpen className="mb-3 size-8 text-muted-foreground" />
            <p className="text-sm font-medium">
              {subjects.length === 0
                ? "No subjects yet"
                : `No results found for "${searchQuery.trim()}"`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {subjects.length === 0
                ? "Add your courses or study areas, then break each down into topics."
                : "Try searching by subject name, course code, or topic title."}
            </p>
            {subjects.length === 0 ? (
              <Button
                size="sm"
                className="mt-4"
                onClick={() => {
                  setEditingSubject(null);
                  setSubjectDialogOpen(true);
                }}
              >
                <Plus className="size-4" />
                Add Your First Subject
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="mt-4 rounded-full"
                onClick={() => setSearchQuery("")}
              >
                Clear search
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredSubjects.map((subject) => {
            const isCollapsed = Boolean(collapsedIds[subject.id]);
            const isSubjectBusy = busyKey === `subject:${subject.id}`;

            return (
              <Card
                key={subject.id}
                className={cn(
                  "overflow-hidden rounded-2xl shadow-2xs",
                  isSubjectBusy && "pointer-events-none opacity-60"
                )}
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: subject.color }}
                />
                <CardHeader className="pb-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleCollapsed(subject.id)}
                        className="mt-0.5 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={
                          isCollapsed
                            ? `Expand ${subject.name}`
                            : `Collapse ${subject.name}`
                        }
                      >
                        {isCollapsed ? (
                          <ChevronRight className="size-4" />
                        ) : (
                          <ChevronDown className="size-4" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="size-3 shrink-0 rounded-full"
                            style={{ backgroundColor: subject.color }}
                          />
                          <CardTitle className="text-base break-words">
                            {subject.name}
                          </CardTitle>
                          {subject.code && (
                            <Badge variant="outline">{subject.code}</Badge>
                          )}
                        </div>
                        <CardDescription>
                          {subject.completedTopics} / {subject.totalTopics}{" "}
                          topics completed ({subject.progressPercent}%)
                        </CardDescription>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {assistant ? (
                        <button
                          type="button"
                          onClick={() =>
                            assistant.openAssistant({
                              mode: "explain",
                              subjectId: subject.id,
                            })
                          }
                          className="inline-flex h-6 items-center gap-1 rounded-lg border bg-pastel-sky px-2.5 text-xs font-medium text-pastel-sky-fg transition-opacity hover:opacity-85"
                        >
                          <Sparkles className="size-3" />
                          Ask AI
                        </button>
                      ) : (
                        <Link
                          href={`/assistant?subjectId=${subject.id}&mode=explain`}
                          className="inline-flex h-6 items-center gap-1 rounded-lg border bg-pastel-sky px-2.5 text-xs font-medium text-pastel-sky-fg transition-opacity hover:opacity-85"
                        >
                          <Sparkles className="size-3" />
                          Ask AI
                        </Link>
                      )}

                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setTopicSubject({
                            id: subject.id,
                            name: subject.name,
                          });
                          setEditingTopic(null);
                          setTopicDialogOpen(true);
                        }}
                      >
                        <Plus className="size-3.5" />
                        Add Topic
                      </Button>

                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingSubject(subject);
                          setSubjectDialogOpen(true);
                        }}
                        aria-label={`Edit "${subject.name}"`}
                      >
                        <Pencil className="size-4" />
                      </Button>

                      {confirmDeleteSubjectId === subject.id ? (
                        <div className="flex items-center gap-1">
                          <Button
                            size="xs"
                            variant="destructive"
                            onClick={() => handleDeleteSubject(subject.id)}
                          >
                            Confirm
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => setConfirmDeleteSubjectId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteSubjectId(subject.id)}
                          aria-label={`Delete "${subject.name}"`}
                        >
                          <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <Progress
                    value={subject.progressPercent}
                    className="pt-2"
                  />
                </CardHeader>

                {!isCollapsed && (
                  <CardContent className="pt-0">
                    {subject.topics.length === 0 ? (
                      <p className="rounded-lg border border-dashed py-4 text-center text-xs text-muted-foreground">
                        No topics yet. Click &ldquo;Add Topic&rdquo; to break
                        this subject down.
                      </p>
                    ) : (
                      <div className="divide-y rounded-lg border">
                        {subject.topics.map((topic) => {
                          const isTopicBusy = busyKey === `topic:${topic.id}`;

                          return (
                            <div
                              key={topic.id}
                              className={cn(
                                "flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:justify-between",
                                isTopicBusy && "pointer-events-none opacity-60"
                              )}
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <Checkbox
                                  checked={topic.is_completed}
                                  onCheckedChange={(checked) =>
                                    handleToggleTopic(topic, Boolean(checked))
                                  }
                                  aria-label={`Mark "${topic.title}" as completed`}
                                  className="mt-0.5"
                                />
                                <div className="min-w-0 space-y-1">
                                  <p
                                    className={cn(
                                      "text-sm font-medium break-words",
                                      topic.is_completed &&
                                        "line-through text-muted-foreground"
                                    )}
                                  >
                                    {topic.title}
                                  </p>
                                  {topic.notes && (
                                    <p className="text-xs text-muted-foreground whitespace-pre-line break-words">
                                      {topic.notes}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-1 shrink-0">
                                <Button
                                  size="icon-xs"
                                  variant="ghost"
                                  onClick={() => {
                                    setTopicSubject({
                                      id: subject.id,
                                      name: subject.name,
                                    });
                                    setEditingTopic(topic);
                                    setTopicDialogOpen(true);
                                  }}
                                  aria-label={`Edit "${topic.title}"`}
                                >
                                  <Pencil className="size-3.5" />
                                </Button>

                                {confirmDeleteTopicId === topic.id ? (
                                  <div className="flex items-center gap-1">
                                    <Button
                                      size="xs"
                                      variant="destructive"
                                      onClick={() => handleDeleteTopic(topic)}
                                    >
                                      Confirm
                                    </Button>
                                    <Button
                                      size="xs"
                                      variant="ghost"
                                      onClick={() =>
                                        setConfirmDeleteTopicId(null)
                                      }
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    size="icon-xs"
                                    variant="ghost"
                                    onClick={() =>
                                      setConfirmDeleteTopicId(topic.id)
                                    }
                                    aria-label={`Delete "${topic.title}"`}
                                  >
                                    <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <SubjectFormDialog
        open={subjectDialogOpen}
        onOpenChange={setSubjectDialogOpen}
        editingSubject={editingSubject}
        onSaved={handleSubjectSaved}
      />

      <TopicFormDialog
        open={topicDialogOpen}
        onOpenChange={setTopicDialogOpen}
        subjectId={topicSubject?.id ?? null}
        subjectName={topicSubject?.name ?? ""}
        editingTopic={editingTopic}
        onSaved={handleTopicSaved}
      />
    </div>
  );
}
