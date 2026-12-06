"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { useOptionalAssistant } from "@/components/assistant/assistant-context";

export function DashboardAskAiButton() {
  const assistant = useOptionalAssistant();

  if (!assistant) {
    return (
      <Link
        href="/assistant"
        className="flex h-11 items-center justify-between rounded-2xl bg-pastel-sky px-4 text-sm font-semibold text-pastel-sky-fg transition-transform hover:-translate-y-0.5"
      >
        <span>Ask Mentor</span>
        <Sparkles className="size-4" />
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => assistant.openAssistant()}
      className="flex h-11 w-full items-center justify-between rounded-2xl bg-pastel-sky px-4 text-sm font-semibold text-pastel-sky-fg transition-transform hover:-translate-y-0.5"
    >
      <span>Ask Mentor</span>
      <Sparkles className="size-4" />
    </button>
  );
}
