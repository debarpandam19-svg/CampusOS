import { NextResponse } from "next/server";
import { serverErrorResponse } from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { searchWorkspace } from "@/services/search.service";

export async function GET(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") ?? "").trim().slice(0, 100);

    if (!query) {
      return NextResponse.json({ query: "", results: [], total: 0 });
    }

    const results = await searchWorkspace(supabase, query);
    return NextResponse.json({
      query,
      results,
      total: results.length,
    });
  } catch (err) {
    return serverErrorResponse(err, "Failed to search workspace");
  }
}
