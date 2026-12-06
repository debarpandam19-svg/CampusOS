import { NextResponse } from "next/server";
import { serverErrorResponse } from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { getAssistantWorkspaceContext } from "@/services/assistant-context.service";

export async function GET(request: Request) {
  try {
    const { supabase, user } = await requireAuthenticatedUser(request);
    const data = await getAssistantWorkspaceContext(supabase, user.id);
    return NextResponse.json(data);
  } catch (err) {
    return serverErrorResponse(err, "Failed to load assistant context");
  }
}
