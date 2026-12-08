"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { GraduationCap, Loader2, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  ALL_AI_MODES,
  useAssistant,
} from "@/components/assistant/assistant-context";
import { AssistantWorkspace } from "@/components/assistant/assistant-workspace";

/**
 * Persistent Campus Mentor trigger & full-height docked right-side slide-over pane.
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
      {/* Full-Height Docked Right Slide-Over Pane */}
      {isOpen && (
        <aside
          aria-label="Campus Mentor panel"
          className={cn(
            "fixed inset-y-0 right-0 z-50 flex flex-col border-l border-emerald-950/15 bg-card shadow-2xl transition-[width] duration-200 ease-out",
            isExpanded
              ? "w-full sm:w-[min(92vw,680px)]"
              : "w-full sm:w-[440px]"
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

      {/* Minimal Floating Trigger (hidden while docked pane is open) */}
      {!isOpen && (
        <button
          type="button"
          onClick={toggleAssistant}
          aria-expanded={false}
          aria-label="Open Campus Mentor"
          className="fixed right-4 bottom-4 z-40 flex items-center gap-2.5 rounded-full bg-emerald-950 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-all duration-200 hover:scale-[1.02] hover:bg-emerald-900 active:scale-[0.98] sm:right-5 sm:bottom-5"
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
              aria-hidden="true"
            />
          </span>

          <span className="hidden sm:inline">Campus Mentor</span>

          <Sparkles className="size-3.5 text-emerald-300" />
        </button>
      )}
    </>
  );
}
