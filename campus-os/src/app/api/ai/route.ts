import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { GeminiApiError, getAiCreditStatus } from "@/lib/gemini/client";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { aiRequestSchema } from "@/lib/validators/ai";
import { runAiAssistant } from "@/services/ai.service";

export async function POST(request: Request) {
  let activeUserId: string | null = null;
  try {
    const { supabase, user } = await requireAuthenticatedUser(request);
    activeUserId = user.id;

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = aiRequestSchema.safeParse(body.data);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const result = await runAiAssistant(supabase, user.id, parsed.data);
    return NextResponse.json({
      result,
      credits: result.credits,
    });
  } catch (err) {
    if (err instanceof GeminiApiError) {
      return NextResponse.json(
        {
          error: err.message,
          retryAfterSeconds: err.retryAfterSeconds ?? null,
          retryAt: err.retryAt ?? null,
          credits: activeUserId ? getAiCreditStatus(activeUserId) : null,
        },
        { status: err.statusCode }
      );
    }
    return serverErrorResponse(err, "Failed to generate AI response");
  }
}
