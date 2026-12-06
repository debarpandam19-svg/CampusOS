import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { GeminiApiError } from "@/lib/gemini/client";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { aiRequestSchema } from "@/lib/validators/ai";
import { runAiAssistant } from "@/services/ai.service";

export async function POST(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = aiRequestSchema.safeParse(body.data);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const result = await runAiAssistant(supabase, parsed.data);
    return NextResponse.json({ result });
  } catch (err) {
    if (err instanceof GeminiApiError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.statusCode }
      );
    }
    return serverErrorResponse(err, "Failed to generate AI response");
  }
}
