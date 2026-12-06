import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

export class GeminiApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = "GeminiApiError";
    this.statusCode = statusCode;
  }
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
      "Missing GEMINI_API_KEY in server environment variables.",
      500
    );
  }

  return new GoogleGenAI({ apiKey });
}

export function normalizeGeminiError(err: unknown): GeminiApiError {
  if (err instanceof GeminiApiError) return err;

  const message = err instanceof Error ? err.message : "Gemini request failed";
  const lower = message.toLowerCase();

  if (
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted")
  ) {
    return new GeminiApiError(
      "Gemini free-tier rate limit or quota reached. Please wait a moment and try again.",
      429
    );
  }

  if (lower.includes("timeout") || lower.includes("aborted")) {
    return new GeminiApiError(
      "Gemini took too long to respond. Please try a shorter prompt.",
      504
    );
  }

  if (lower.includes("api_key_invalid") || lower.includes("401")) {
    return new GeminiApiError(
      "Invalid GEMINI_API_KEY configured on the server.",
      500
    );
  }

  return new GeminiApiError(
    "Unable to generate AI response right now. Check server logs for details.",
    502
  );
}
