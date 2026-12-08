import { NextResponse } from "next/server";

import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { updatePreferencesSchema } from "@/lib/validators/preferences";
import {
  getUserPreferences,
  PreferencesSchemaNotAppliedError,
  upsertUserPreferences,
} from "@/services/preferences.service";

export async function GET(request: Request) {
  try {
    const { supabase, user } = await requireAuthenticatedUser(request);
    const result = await getUserPreferences(supabase, user);
    return NextResponse.json(result);
  } catch (err) {
    return serverErrorResponse(err, "Failed to load preferences");
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, user } = await requireAuthenticatedUser(request);

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = updatePreferencesSchema.safeParse(body.data);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const preferences = await upsertUserPreferences(
      supabase,
      user,
      parsed.data
    );
    return NextResponse.json({ preferences });
  } catch (err) {
    if (err instanceof PreferencesSchemaNotAppliedError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return serverErrorResponse(err, "Failed to save preferences");
  }
}
