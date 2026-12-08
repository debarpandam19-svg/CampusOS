import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { getLocalDateIso } from "@/lib/utils";
import { buildUserDataExport } from "@/services/preferences.service";

export async function GET(request: Request) {
  try {
    const { supabase, user } = await requireAuthenticatedUser(request);
    const payload = await buildUserDataExport(supabase, user);
    const dateSlug = getLocalDateIso();

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="campus-os-export-${dateSlug}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return serverErrorResponse(err, "Failed to export workspace data");
  }
}
