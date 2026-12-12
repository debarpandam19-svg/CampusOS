export { cn } from "cn";

/**
 * Formats a Date into local YYYY-MM-DD (avoiding UTC midnight date drift).
 */
export function getLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formats a Date into local HH:mm (24-hour).
 */
export function getLocalTimeValue(date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/**
 * Checks whether a stored deadline value represents a date-only string ("YYYY-MM-DD").
 */
export function isDateOnlyValue(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

/**
 * Extracts local date ("YYYY-MM-DD") and time ("HH:mm") parts for form inputs.
 */
export function splitDeadlineForInputs(value: string | null | undefined): {
  date: string;
  time: string;
} {
  if (!value) return { date: "", time: "" };
  const trimmed = value.trim();
  if (isDateOnlyValue(trimmed)) {
    return { date: trimmed, time: "23:59" };
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return { date: trimmed.slice(0, 10), time: "23:59" };
  }
  return {
    date: getLocalDateIso(parsed),
    time: getLocalTimeValue(parsed),
  };
}

/**
 * Combines local date ("YYYY-MM-DD") and optional time ("HH:mm", defaulting to 23:59)
 * into a UTC ISO-8601 timestamp string for API persistence.
 */
export function combineLocalDeadlineToIso(
  datePart: string,
  timePart?: string
): string | null {
  const cleanDate = datePart.trim();
  if (!cleanDate) return null;
  const cleanTime = (timePart ?? "").trim() || "23:59";
  const [year, month, day] = cleanDate.split("-").map(Number);
  const [hours, minutes] = cleanTime.split(":").map(Number);
  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    Number.isNaN(hours) ||
    Number.isNaN(minutes)
  ) {
    return null;
  }
  return new Date(year, month - 1, day, hours, minutes, 0, 0).toISOString();
}

/**
 * Returns local calendar date ("YYYY-MM-DD") for grouping calendar items.
 */
export function getDeadlineLocalDateKey(
  value: string | null | undefined
): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (isDateOnlyValue(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed.slice(0, 10);
  return getLocalDateIso(parsed);
}

/**
 * Evaluates whether a deadline timestamp/date is overdue relative to `now`.
 */
export function isDeadlineOverdue(
  value: string | null | undefined,
  now = new Date()
): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (isDateOnlyValue(trimmed)) {
    return trimmed < getLocalDateIso(now);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < now.getTime();
}

/**
 * Formats a deadline timestamp/date into human-readable local date + time (or date if date-only).
 */
export function formatDeadlineDisplay(
  value: string | null | undefined,
  options: {
    includeYear?: boolean;
    timeFormat?: "system" | "12h" | "24h";
  } = {}
): string {
  if (!value) return "";
  const trimmed = value.trim();
  const { includeYear = true, timeFormat = "system" } = options;

  if (isDateOnlyValue(trimmed)) {
    const [year, month, day] = trimmed.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(
      undefined,
      {
        month: "short",
        day: "numeric",
        ...(includeYear ? { year: "numeric" } : {}),
        timeZone: "UTC",
      }
    );
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;

  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
    hour: "numeric",
    minute: "2-digit",
    ...(timeFormat === "12h"
      ? { hour12: true }
      : timeFormat === "24h"
        ? { hour12: false }
        : {}),
  });
}

const UPSTREAM_HTML_PATTERN =
  /<!doctype\s+html|<html[\s>]|cloudflare|hibernation-pool|526:\s*invalid ssl certificate/i;

/**
 * Replaces raw HTML / Cloudflare gateway error pages (such as Supabase
 * hibernation 526 responses) with a concise, user-safe message.
 */
export function sanitizeUpstreamErrorMessage(
  rawMessage: string | null | undefined,
  fallback = "Unexpected server error."
): { message: string; isUpstreamGatewayError: boolean } {
  const trimmed = rawMessage?.trim() ?? "";
  if (!trimmed) {
    return { message: fallback, isUpstreamGatewayError: false };
  }

  if (UPSTREAM_HTML_PATTERN.test(trimmed)) {
    return {
      message:
        "Database is temporarily waking up or unreachable. Please wait a few seconds and retry.",
      isUpstreamGatewayError: true,
    };
  }

  return { message: trimmed, isUpstreamGatewayError: false };
}
