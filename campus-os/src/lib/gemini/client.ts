import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

const DEFAULT_DAILY_CREDITS = 25;

export interface AiCreditStatus {
  dailyLimit: number;
  usedToday: number;
  remaining: number;
  exhausted: boolean;
  retryAfterSeconds: number | null;
  retryAt: string | null;
  resetsAt: string;
}

interface UserUsageRecord {
  dayKey: string;
  used: number;
  cooldownUntilMs: number | null;
}

const globalForCredits = globalThis as typeof globalThis & {
  __campusOsAiCredits?: Map<string, UserUsageRecord>;
};

const creditStore =
  globalForCredits.__campusOsAiCredits ?? new Map<string, UserUsageRecord>();
globalForCredits.__campusOsAiCredits = creditStore;

function getDailyCreditLimit(): number {
  const raw = Number(process.env.GEMINI_DAILY_CREDITS);
  if (Number.isFinite(raw) && raw > 0) {
    return Math.floor(raw);
  }
  return DEFAULT_DAILY_CREDITS;
}

function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function getNextUtcMidnightIso(now = new Date()): string {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  ).toISOString();
}

function getOrCreateUsageRecord(userId: string, now = new Date()): UserUsageRecord {
  const dayKey = getUtcDayKey(now);
  const existing = creditStore.get(userId);
  if (!existing || existing.dayKey !== dayKey) {
    const fresh: UserUsageRecord = {
      dayKey,
      used: 0,
      cooldownUntilMs: null,
    };
    creditStore.set(userId, fresh);
    return fresh;
  }
  if (existing.cooldownUntilMs && existing.cooldownUntilMs <= now.getTime()) {
    existing.cooldownUntilMs = null;
  }
  return existing;
}

/**
 * Formats a wait duration into plain student-friendly English (e.g. "about 2 minutes").
 */
export function formatRetryDuration(seconds: number): string {
  if (seconds < 60) {
    const clamped = Math.max(10, Math.ceil(seconds));
    return `about ${clamped} seconds`;
  }
  if (seconds < 3600) {
    const mins = Math.max(1, Math.ceil(seconds / 60));
    return mins === 1 ? "about 1 minute" : `about ${mins} minutes`;
  }
  const hours = Math.max(1, Math.ceil(seconds / 3600));
  return hours === 1 ? "about 1 hour" : `about ${hours} hours`;
}

export function buildCreditsExhaustedMessage(
  retryAfterSeconds: number
): string {
  const duration = formatRetryDuration(retryAfterSeconds);
  return `AI credits are exhausted right now. Please come back in ${duration} to keep chatting.`;
}

/**
 * Returns the current rolling AI credit allowance and any active cooldown for a user.
 */
export function getAiCreditStatus(userId: string): AiCreditStatus {
  const now = new Date();
  const dailyLimit = getDailyCreditLimit();
  const record = getOrCreateUsageRecord(userId, now);
  const remaining = Math.max(0, dailyLimit - record.used);
  const activeCooldownMs =
    record.cooldownUntilMs && record.cooldownUntilMs > now.getTime()
      ? record.cooldownUntilMs
      : null;

  const resetsAt = getNextUtcMidnightIso(now);
  const retryAfterSeconds = activeCooldownMs
    ? Math.max(1, Math.ceil((activeCooldownMs - now.getTime()) / 1000))
    : remaining === 0
      ? Math.max(60, Math.ceil((new Date(resetsAt).getTime() - now.getTime()) / 1000))
      : null;

  const retryAt = activeCooldownMs
    ? new Date(activeCooldownMs).toISOString()
    : remaining === 0
      ? resetsAt
      : null;

  return {
    dailyLimit,
    usedToday: record.used,
    remaining,
    exhausted: remaining === 0 || Boolean(activeCooldownMs),
    retryAfterSeconds,
    retryAt,
    resetsAt,
  };
}

/**
 * Records a completed AI turn against the user's daily meter.
 */
export function recordAiCreditUse(userId: string): AiCreditStatus {
  const now = new Date();
  const dailyLimit = getDailyCreditLimit();
  const record = getOrCreateUsageRecord(userId, now);
  record.used = Math.min(dailyLimit, record.used + 1);
  return getAiCreditStatus(userId);
}

/**
 * Applies a cooldown lockout when upstream Gemini quota/rate limits trigger.
 */
export function markAiCreditsExhausted(
  userId: string,
  retryAfterSeconds: number
): AiCreditStatus {
  const now = new Date();
  const record = getOrCreateUsageRecord(userId, now);
  const clampedSeconds = Math.max(15, Math.min(retryAfterSeconds, 86_400));
  record.cooldownUntilMs = now.getTime() + clampedSeconds * 1000;
  return getAiCreditStatus(userId);
}

export class GeminiApiError extends Error {
  statusCode: number;
  retryAfterSeconds?: number;
  retryAt?: string;

  constructor(
    message: string,
    statusCode = 502,
    options?: { retryAfterSeconds?: number; retryAt?: string }
  ) {
    super(message);
    this.name = "GeminiApiError";
    this.statusCode = statusCode;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.retryAt = options?.retryAt;
  }
}

function parseUpstreamRetrySeconds(message: string): number {
  const explicitMatch = message.match(
    /retry\s+(?:in|after)\s+(\d+(?:\.\d+)?)\s*(ms|s|sec|seconds|m|min|minutes|h|hr|hours)/i
  );
  if (explicitMatch) {
    const amount = Number(explicitMatch[1]);
    const unit = explicitMatch[2].toLowerCase();
    if (Number.isFinite(amount) && amount > 0) {
      if (unit.startsWith("ms")) return Math.max(15, Math.ceil(amount / 1000));
      if (unit.startsWith("m")) return Math.ceil(amount * 60);
      if (unit.startsWith("h")) return Math.ceil(amount * 3600);
      return Math.ceil(amount);
    }
  }

  const delayJsonMatch = message.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (delayJsonMatch) {
    const seconds = Number(delayJsonMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.ceil(seconds);
    }
  }

  const lower = message.toLowerCase();
  if (
    lower.includes("perday") ||
    lower.includes("per_day") ||
    lower.includes("daily") ||
    lower.includes("requestsperday")
  ) {
    const now = new Date();
    const nextMidnight = new Date(getNextUtcMidnightIso(now));
    return Math.max(3600, Math.ceil((nextMidnight.getTime() - now.getTime()) / 1000));
  }

  return 60;
}

/**
 * Creates a server-only Google GenAI client using GEMINI_API_KEY.
 * Never import this file from a Client Component ("use client").
 */
export function createGeminiClient(): GoogleGenAI {
  if (typeof window !== "undefined") {
    throw new Error("createGeminiClient() must only be called on the server.");
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiApiError(
      "Your AI mentor isn't set up on the server yet. Please ask your site owner to add GEMINI_API_KEY.",
      500
    );
  }

  return new GoogleGenAI({ apiKey });
}

export function normalizeGeminiError(
  err: unknown,
  userId?: string
): GeminiApiError {
  if (err instanceof GeminiApiError) return err;

  const message = err instanceof Error ? err.message : "Gemini request failed";
  const lower = message.toLowerCase();

  if (
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit")
  ) {
    const retryAfterSeconds = parseUpstreamRetrySeconds(message);
    const retryAt = new Date(
      Date.now() + retryAfterSeconds * 1000
    ).toISOString();
    if (userId) {
      markAiCreditsExhausted(userId, retryAfterSeconds);
    }
    return new GeminiApiError(
      buildCreditsExhaustedMessage(retryAfterSeconds),
      429,
      { retryAfterSeconds, retryAt }
    );
  }

  if (lower.includes("timeout") || lower.includes("aborted")) {
    return new GeminiApiError(
      "That took a little longer than expected. Try asking a shorter question or attaching fewer files.",
      504
    );
  }

  if (
    lower.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded")
  ) {
    const retryAt = new Date(Date.now() + 30_000).toISOString();
    return new GeminiApiError(
      "Campus Mentor is momentarily busy handling requests. Please come back in about 30 seconds and try again.",
      503,
      { retryAfterSeconds: 30, retryAt }
    );
  }

  if (lower.includes("api_key_invalid") || lower.includes("401")) {
    return new GeminiApiError(
      "The AI connection needs attention (invalid API key on the server). Please let the site owner know.",
      500
    );
  }

  return new GeminiApiError(
    "I ran into a hiccup generating that response. Please wait a moment and try again.",
    502
  );
}
