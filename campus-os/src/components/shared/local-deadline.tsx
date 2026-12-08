"use client";

import { useSyncExternalStore } from "react";
import { useOptionalPreferences } from "@/components/settings/preferences-context";
import { formatDeadlineDisplay, isDateOnlyValue } from "@/lib/utils";

const emptySubscribe = () => () => {};

interface LocalDeadlineProps {
  value: string | null | undefined;
  includeYear?: boolean;
  prefix?: string;
}

/**
 * Formats a deadline timestamp in the user's local timezone after hydration
 * to avoid SSR/client timezone mismatches.
 */
export function LocalDeadline({
  value,
  includeYear = true,
  prefix = "",
}: LocalDeadlineProps) {
  const prefsCtx = useOptionalPreferences();
  const timeFormat = prefsCtx?.preferences.time_format ?? "system";

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!value) return null;

  if (!mounted && !isDateOnlyValue(value)) {
    const fallbackDate = value.slice(0, 10);
    return (
      <span>
        {prefix}
        {fallbackDate}
      </span>
    );
  }

  return (
    <span>
      {prefix}
      {formatDeadlineDisplay(value, { includeYear, timeFormat })}
    </span>
  );
}
