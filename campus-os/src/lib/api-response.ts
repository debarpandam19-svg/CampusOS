import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { UnauthorizedError } from "@/lib/supabase/server";
import { sanitizeUpstreamErrorMessage } from "@/lib/utils";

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
 * Logs an unexpected server error (or returns 401 if UnauthorizedError)
 * and returns a standardized JSON response.
 */
export function serverErrorResponse(
  err: unknown,
  fallbackMessage: string
): NextResponse {
  if (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    (err as { digest?: unknown }).digest === "NEXT_PRERENDER_INTERRUPTED"
  ) {
    throw err;
  }
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
  console.error(fallbackMessage, err);
  const raw = err instanceof Error ? err.message : fallbackMessage;
  const { message, isUpstreamGatewayError } = sanitizeUpstreamErrorMessage(
    raw,
    fallbackMessage
  );
  return NextResponse.json(
    { error: message },
    { status: isUpstreamGatewayError ? 503 : 500 }
  );
}
