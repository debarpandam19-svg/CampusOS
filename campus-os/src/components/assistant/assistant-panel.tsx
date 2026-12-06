"use client";

import { useEffect, useRef } from "react";
import type { AiCreditStatus } from "@/lib/gemini/client";
import type { AiMode } from "@/lib/validators/ai";
import type { AssistantContextOption } from "@/services/assistant-context.service";
import { useAssistant } from "@/components/assistant/assistant-context";
import { AssistantWorkspace } from "@/components/assistant/assistant-workspace";

interface AssistantPanelProps {
  contextOptions?: AssistantContextOption[];
  initialCredits?: AiCreditStatus | null;
  initialMode?: AiMode;
  initialTaskIds?: string[];
  initialSubjectIds?: string[];
  initialProjectIds?: string[];
}

export function AssistantPanel({
  contextOptions = [],
  initialCredits = null,
  initialMode,
  initialTaskIds = [],
  initialSubjectIds = [],
  initialProjectIds = [],
}: AssistantPanelProps) {
  const { hydrateExternalContext, openAssistant } = useAssistant();
  const initializedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      hydrateExternalContext(contextOptions, initialCredits);
      if (!initializedRef.current) {
        initializedRef.current = true;
        if (
          initialMode ||
          initialTaskIds[0] ||
          initialSubjectIds[0] ||
          initialProjectIds[0]
        ) {
          openAssistant({
            mode: initialMode,
            taskId: initialTaskIds[0],
            subjectId: initialSubjectIds[0],
            projectId: initialProjectIds[0],
            openFloating: false,
          });
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    contextOptions,
    initialCredits,
    initialMode,
    initialTaskIds,
    initialSubjectIds,
    initialProjectIds,
    hydrateExternalContext,
    openAssistant,
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Campus Mentor</h2>
        <p className="text-sm text-muted-foreground">
          Each of the 4 modes keeps its own separate conversation thread. Use{" "}
          <code className="rounded bg-muted px-1">@</code> or attach files so
          your mentor sees your exact context.
        </p>
      </div>

      <AssistantWorkspace variant="page" />
    </div>
  );
}

