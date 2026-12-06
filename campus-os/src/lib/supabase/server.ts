import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import {
  createClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";

export class UnauthorizedError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

function getValidatedSupabaseUrl(): string {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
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

  return parsedUrl.origin;
}

function getAnonKey(): string {
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_ANON_KEY in environment variables."
    );
  }
  return anonKey;
}

/**
 * Creates a server-only Supabase client using the secret/service-role key.
 * Used only for system health checks—never bypass RLS for user queries.
 */
export function createServerSupabaseClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error(
      "createServerSupabaseClient() must only be called on the server."
    );
  }

  const supabaseUrl = getValidatedSupabaseUrl();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY in environment variables."
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Creates an SSR cookie-aware Supabase client for Server Components and Route Handlers.
 */
export async function createCookieSupabaseClient(): Promise<SupabaseClient> {
  if (typeof window !== "undefined") {
    throw new Error(
      "createCookieSupabaseClient() must only be called on the server."
    );
  }

  const cookieStore = await cookies();
  const supabaseUrl = getValidatedSupabaseUrl();
  const anonKey = getAnonKey();

  return createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot set cookies during render; safe to ignore here.
        }
      },
    },
  });
}

function extractBearerToken(request?: Request): string | null {
  if (!request) return null;
  const authHeader = request.headers.get("authorization");
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

/**
 * Returns the authenticated Supabase client + user from either an Authorization
 * Bearer token (mobile/API clients) or SSR cookies (browser), or null if unauthenticated.
 */
export async function getOptionalAuthenticatedUser(
  request?: Request
): Promise<{ supabase: SupabaseClient; user: User } | null> {
  const bearerToken = extractBearerToken(request);

  if (bearerToken) {
    const supabaseUrl = getValidatedSupabaseUrl();
    const anonKey = getAnonKey();
    const supabase = createClient(supabaseUrl, anonKey, {
      global: {
        headers: { Authorization: `Bearer ${bearerToken}` },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await supabase.auth.getUser(bearerToken);
    if (error || !data.user) {
      return null;
    }
    return { supabase, user: data.user };
  }

  const supabase = await createCookieSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return null;
  }

  return { supabase, user: data.user };
}

/**
 * Ensures the request is authenticated, throwing UnauthorizedError otherwise.
 */
export async function requireAuthenticatedUser(
  request?: Request
): Promise<{ supabase: SupabaseClient; user: User }> {
  const auth = await getOptionalAuthenticatedUser(request);
  if (!auth) {
    throw new UnauthorizedError("Please sign in to continue.");
  }
  return auth;
}
