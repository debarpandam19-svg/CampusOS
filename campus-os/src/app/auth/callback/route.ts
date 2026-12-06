import { NextResponse } from "next/server";
import { createCookieSupabaseClient } from "@/lib/supabase/server";

function sanitizeRedirectPath(nextParam: string | null): string {
  if (!nextParam) return "/";
  if (!nextParam.startsWith("/") || nextParam.startsWith("//")) return "/";
  return nextParam;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));

  if (!code) {
    const errorDescription =
      searchParams.get("error_description") ?? "Missing authentication code.";
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(errorDescription)}`
    );
  }

  try {
    const supabase = await createCookieSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(error.message)}`
      );
    }

    return NextResponse.redirect(`${origin}${nextPath}`);
  } catch {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Authentication callback failed.")}`
    );
  }
}
