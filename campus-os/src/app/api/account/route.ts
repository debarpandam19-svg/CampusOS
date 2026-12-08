import { NextResponse } from "next/server";

import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { deleteAccountSchema } from "@/lib/validators/preferences";
import {
  buildAccountSummary,
  deleteUserAccount,
} from "@/services/preferences.service";

export async function GET(request: Request) {
  try {
    const { user } = await requireAuthenticatedUser(request);
    return NextResponse.json({ account: buildAccountSummary(user) });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load account details");
  }
}

export async function DELETE(request: Request) {
  try {
    const { supabase, user } = await requireAuthenticatedUser(request);

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = deleteAccountSchema.safeParse(body.data);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    await deleteUserAccount(user.id);

    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Session cleanup failure after deletion is non-fatal
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return serverErrorResponse(err, "Failed to delete account");
  }
}
