import { NextResponse } from "next/server";
import { serverErrorResponse } from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { getDashboardOverview } from "@/services/dashboard.service";

export async function GET(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);
    const dashboard = await getDashboardOverview(supabase);
    return NextResponse.json({ dashboard });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load dashboard overview");
  }
}
