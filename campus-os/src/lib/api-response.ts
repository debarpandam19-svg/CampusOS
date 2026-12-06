import { NextResponse } from "next/server";
import type { ZodError } from "zod";

/**
 * Safely parses a JSON request body, returning a 400 response if malformed.
 */
export async function parseJsonBody(
  request: Request
): Promise<
  { ok: true; data: unknown } | { ok: false; response: NextResponse }
> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      ),
    };
  }
}

/**
 * Formats a Zod validation error into a standardized 400 JSON response.
 */
export function validationErrorResponse(error: ZodError): NextResponse {
  const firstIssue = error.issues[0]?.message ?? "Validation failed";
  return NextResponse.json(
    {
      error: firstIssue,
      details: error.flatten().fieldErrors,
    },
    { status: 400 }
  );
}

/**
 * Logs an unexpected server error and returns a standardized 500 JSON response.
 */
export function serverErrorResponse(
  err: unknown,
  fallbackMessage: string
): NextResponse {
  console.error(fallbackMessage, err);
  const message = err instanceof Error ? err.message : fallbackMessage;
  return NextResponse.json({ error: message }, { status: 500 });
}
