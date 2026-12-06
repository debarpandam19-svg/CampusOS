import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const timestamp = new Date().toISOString();

  try {
    const supabase = createServerSupabaseClient();
    const { error } = await supabase.from("subjects").select("id").limit(1);

    if (error) {
      const isMissingTable =
        error.code === "PGRST205" ||
        error.code === "42P01" ||
        error.message.includes("schema cache");

      return NextResponse.json(
        {
          status: "degraded",
          service: "campus-os",
          database: isMissingTable ? "schema_not_applied" : "error",
          error: error.message,
          hint: isMissingTable
            ? "Run supabase/migrations/001_initial_schema.sql in your Supabase SQL Editor."
            : "Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.",
          timestamp,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      status: "ok",
      service: "campus-os",
      database: "connected",
      timestamp,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown database connection error";

    return NextResponse.json(
      {
        status: "error",
        service: "campus-os",
        database: "disconnected",
        error: message,
        timestamp,
      },
      { status: 500 }
    );
  }
}
