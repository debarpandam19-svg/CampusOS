import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Creates a server-only Supabase client using the secret/service-role key.
 * Never import this file from a Client Component ("use client").
 */
export function createServerSupabaseClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error(
      "createServerSupabaseClient() must only be called on the server."
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL in environment variables."
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(supabaseUrl);
  } catch {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL is not a valid URL (expected https://<project-ref>.supabase.co)."
    );
  }

  if (parsedUrl.pathname !== "/" && parsedUrl.pathname !== "") {
    throw new Error(
      `NEXT_PUBLIC_SUPABASE_URL must be your base Supabase Project URL (${parsedUrl.origin}), without a path like "${parsedUrl.pathname}".`
    );
  }

  if (!serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY in environment variables."
    );
  }

  return createClient(parsedUrl.origin, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
