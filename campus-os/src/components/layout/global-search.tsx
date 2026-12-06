"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CheckSquare,
  FolderKanban,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOptionalAssistant } from "@/components/assistant/assistant-context";
import type {
  GlobalSearchResult,
  GlobalSearchResultType,
} from "@/services/search.service";

function getTypeIcon(type: GlobalSearchResultType) {
  switch (type) {
    case "task":
      return CheckSquare;
    case "subject":
    case "topic":
      return BookOpen;
    case "project":
    case "milestone":
      return FolderKanban;
  }
}

function getBadgeStyle(type: GlobalSearchResultType): string {
  switch (type) {
    case "task":
      return "bg-pastel-amber text-pastel-amber-fg border-pastel-amber-border";
    case "subject":
    case "topic":
      return "bg-pastel-sky text-pastel-sky-fg border-pastel-sky-border";
    case "project":
    case "milestone":
      return "bg-pastel-lavender text-pastel-lavender-fg border-pastel-lavender-border";
  }
}

export function GlobalSearch() {
  const router = useRouter();
  const assistant = useOptionalAssistant();

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [fetchedQuery, setFetchedQuery] = useState("");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const cacheRef = useRef<Map<string, GlobalSearchResult[]>>(new Map());

  const trimmedQuery = query.trim();

  // Global keyboard shortcut: Cmd/Ctrl + K to focus search
  useEffect(() => {
    function handleGlobalKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth < 640) {
          setMobileModalOpen(true);
          requestAnimationFrame(() => mobileInputRef.current?.focus());
        } else {
          desktopInputRef.current?.focus();
          setOpen(true);
        }
      }
    }
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  // Close desktop dropdown when clicking outside
  useEffect(() => {
    function handlePointerDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  // Debounced search fetch with AbortController cancellation and session cache
  useEffect(() => {
    if (!trimmedQuery) return;

    const cached = cacheRef.current.get(trimmedQuery.toLowerCase());
    if (cached) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (cancelled) return;
        setResults(cached);
        setFetchedQuery(trimmedQuery);
        setSearchError(null);
        setLoading(false);
        setActiveIndex(0);
      });
      return () => {
        cancelled = true;
      };
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setSearchError(null);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmedQuery)}`,
          { signal: controller.signal, cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setSearchError(data?.error ?? "Search failed.");
          setResults([]);
          setFetchedQuery(trimmedQuery);
          return;
        }
        const items = (data.results ?? []) as GlobalSearchResult[];
        cacheRef.current.set(trimmedQuery.toLowerCase(), items);
        if (cacheRef.current.size > 30) {
          const oldestKey = cacheRef.current.keys().next().value;
          if (oldestKey) cacheRef.current.delete(oldestKey);
        }
        setResults(items);
        setFetchedQuery(trimmedQuery);
        setActiveIndex(0);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setSearchError("Could not search workspace right now.");
        setResults([]);
        setFetchedQuery(trimmedQuery);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [trimmedQuery]);

  function clearSearch() {
    setQuery("");
    setResults([]);
    setFetchedQuery("");
    setSearchError(null);
    setActiveIndex(0);
  }

  function navigateToResult(item: GlobalSearchResult) {
    setOpen(false);
    setMobileModalOpen(false);
    setQuery("");
    setResults([]);
    setFetchedQuery("");
    router.push(item.href);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setMobileModalOpen(false);
      return;
    }

    if (results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[activeIndex] ?? results[0];
      if (target) navigateToResult(target);
    }
  }

  function renderDropdownBody() {
    if (!trimmedQuery) {
      return (
        <div className="px-3 py-4 text-center text-xs text-muted-foreground">
          Type to search across tasks, subjects, topics, projects, and
          milestones.
        </div>
      );
    }

    if (loading || fetchedQuery.toLowerCase() !== trimmedQuery.toLowerCase()) {
      return (
        <div className="flex items-center justify-center gap-2 px-3 py-5 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          Searching workspace...
        </div>
      );
    }

    if (searchError) {
      return (
        <div className="px-3 py-4 text-center text-xs text-destructive">
          {searchError}
        </div>
      );
    }

    if (results.length === 0) {
      return (
        <div className="space-y-2.5 px-3 py-5 text-center">
          <p className="text-xs font-semibold text-foreground">
            No results found for &ldquo;{trimmedQuery}&rdquo;
          </p>
          <p className="text-[11px] text-muted-foreground">
            Try another keyword across tasks, subjects, or projects.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={clearSearch}
            >
              Clear search
            </Button>
            {assistant && (
              <Button
                type="button"
                size="xs"
                className="bg-emerald-800 text-white hover:bg-emerald-900"
                onClick={() => {
                  const promptText = trimmedQuery;
                  clearSearch();
                  setOpen(false);
                  setMobileModalOpen(false);
                  assistant.openAssistant({
                    mode: "explain",
                    prompt: promptText,
                  });
                }}
              >
                <Sparkles className="size-3" />
                Ask Campus Mentor
              </Button>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
        {results.map((item, idx) => {
          const Icon = getTypeIcon(item.type);
          return (
            <button
              key={item.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                navigateToResult(item);
              }}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors",
                idx === activeIndex
                  ? "bg-accent text-accent-foreground"
                  : "hover:bg-muted/70"
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Icon className="size-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{item.title}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {item.subtitle}
                  </p>
                </div>
              </div>
              <Badge
                variant="outline"
                className={cn(
                  "shrink-0 rounded-full text-[10px]",
                  getBadgeStyle(item.type)
                )}
              >
                {item.badge}
              </Badge>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <>
      {/* Desktop Global Search Input + Live Results Popover */}
      <div ref={containerRef} className="relative hidden sm:block sm:w-72 lg:w-80">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={desktopInputRef}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            setOpen(true);
            if (!next.trim()) {
              setResults([]);
              setFetchedQuery("");
              setSearchError(null);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search tasks, subjects, projects..."
          aria-label="Global workspace search"
          className="h-9 rounded-full border-border/80 bg-card pr-16 pl-9 text-xs shadow-2xs"
        />
        <div className="absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center gap-1">
          {query ? (
            <button
              type="button"
              onClick={() => {
                clearSearch();
                desktopInputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          ) : (
            <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              Ctrl K
            </kbd>
          )}
        </div>

        {open && trimmedQuery.length > 0 && (
          <div className="absolute right-0 left-0 z-40 mt-2 overflow-hidden rounded-2xl border bg-popover shadow-xl">
            {renderDropdownBody()}
          </div>
        )}
      </div>

      {/* Mobile Search Trigger Button */}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => {
          setMobileModalOpen(true);
          requestAnimationFrame(() => mobileInputRef.current?.focus());
        }}
        aria-label="Search workspace"
        className="size-9 rounded-full border border-border/80 bg-card text-muted-foreground sm:hidden"
      >
        <Search className="size-4" />
      </Button>

      {/* Mobile Search Overlay */}
      {mobileModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search workspace"
          className="fixed inset-0 z-50 flex flex-col bg-black/25 p-3 pt-16 backdrop-blur-xs sm:hidden"
          onClick={() => setMobileModalOpen(false)}
        >
          <div
            className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border bg-popover shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b px-3 py-2.5">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <Input
                ref={mobileInputRef}
                value={query}
                onChange={(e) => {
                  const next = e.target.value;
                  setQuery(next);
                  if (!next.trim()) {
                    setResults([]);
                    setFetchedQuery("");
                    setSearchError(null);
                  }
                }}
                onKeyDown={handleKeyDown}
                placeholder="Search tasks, subjects, projects..."
                className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
              />
              {query && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="size-4" />
                </button>
              )}
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => setMobileModalOpen(false)}
              >
                Close
              </Button>
            </div>
            {renderDropdownBody()}
          </div>
        </div>
      )}
    </>
  );
}
