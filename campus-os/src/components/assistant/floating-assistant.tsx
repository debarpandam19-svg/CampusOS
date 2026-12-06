"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, GraduationCap, Loader2, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  ALL_AI_MODES,
  useAssistant,
} from "@/components/assistant/assistant-context";
import { AssistantWorkspace } from "@/components/assistant/assistant-workspace";

/**
 * Persistent floating Campus Mentor toggle & expandable side chat panel
 * modeled after Amazon's customer support / Rufus widget.
 */
export function FloatingAssistant() {
  const pathname = usePathname();
  const [isExpanded, setIsExpanded] = useState(false);
  const {
    isOpen,
    threads,
    unreadModes,
    credits,
    toggleAssistant,
    minimizeAssistant,
    closeAssistant,
  } = useAssistant();

  // Hide floating overlay on auth screens or the dedicated full-page /assistant route
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/assistant")
  ) {
    return null;
  }

  const anyLoading = ALL_AI_MODES.some((m) => threads[m].loading);
  const anyUnread = ALL_AI_MODES.some((m) => unreadModes[m]);
  const isExhausted = Boolean(credits?.exhausted);

  return (
    <>
      {/* Expandable Floating Side Panel */}
      {isOpen && (
        <aside
          aria-label="Campus Mentor chat panel"
          className={cn(
            "fixed right-3 bottom-20 z-40 transition-all duration-200 sm:right-5 sm:bottom-20",
            isExpanded
              ? "h-[min(86vh,760px)] w-[calc(100vw-1.5rem)] sm:w-[min(92vw,720px)]"
              : "h-[min(78vh,650px)] w-[calc(100vw-1.5rem)] sm:w-[420px]"
          )}
        >
          <AssistantWorkspace
            variant="floating"
            isExpanded={isExpanded}
            onToggleExpand={() => setIsExpanded((prev) => !prev)}
            onMinimize={minimizeAssistant}
            onClose={closeAssistant}
          />
        </aside>
      )}

      {/* Persistent Floating Side Toggle */}
      <button
        type="button"
        onClick={toggleAssistant}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Minimize Campus Mentor" : "Open Campus Mentor"}
        className={cn(
          "fixed right-4 bottom-4 z-40 flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold shadow-lg transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] sm:right-5 sm:bottom-5",
          isOpen
            ? "bg-emerald-900 text-white ring-2 ring-emerald-400/50"
            : "bg-emerald-950 text-white hover:bg-emerald-900"
        )}
      >
        <span className="relative flex size-7 items-center justify-center rounded-full bg-emerald-800">
          {anyLoading ? (
            <Loader2 className="size-4 animate-spin text-emerald-200" />
          ) : (
            <GraduationCap className="size-4 text-emerald-100" />
          )}
          <span
            className={cn(
              "absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-emerald-950",
              anyUnread
                ? "bg-amber-300 animate-pulse"
                : isExhausted
                  ? "bg-amber-400"
                  : "bg-emerald-400"
            )}
          />
        </span>

        <span className="hidden sm:inline">
          {isOpen ? "Minimize Mentor" : "Campus Mentor"}
        </span>

        {isOpen ? (
          <ChevronDown className="size-4 opacity-85" />
        ) : (
          <Sparkles className="size-3.5 text-emerald-300" />
        )}
      </button>
    </>
  );
}
