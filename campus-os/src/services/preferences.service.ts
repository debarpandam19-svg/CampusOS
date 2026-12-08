import type { SupabaseClient, User } from "@supabase/supabase-js";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  COLOR_MODES,
  THEME_IDS,
  type UpdatePreferencesInput,
} from "@/lib/validators/preferences";
import type { ColorMode, Task, ThemeId, UserPreferences } from "@/types/database";

import {
  listSubjectsWithTopics,
  type SubjectWithTopics,
} from "@/services/learning.service";
import {
  listProjectsWithMilestones,
  type ProjectWithMilestones,
} from "@/services/projects.service";
import { listTasks } from "@/services/tasks.service";

const DEFAULT_COLOR_MODE: ColorMode = "light";
const DEFAULT_THEME_ID: ThemeId = "emerald";

function isValidColorMode(value: unknown): value is ColorMode {
  return (
    typeof value === "string" &&
    (COLOR_MODES as readonly string[]).includes(value)
  );
}

function isValidThemeId(value: unknown): value is ThemeId {
  return (
    typeof value === "string" &&
    (THEME_IDS as readonly string[]).includes(value)
  );
}

export class PreferencesSchemaNotAppliedError extends Error {
  constructor(
    message = "Preferences table is not available yet. Run migration 004_user_preferences.sql in Supabase."
  ) {
    super(message);
    this.name = "PreferencesSchemaNotAppliedError";
  }
}

export interface PreferencesResult {
  preferences: UserPreferences;
  schemaReady: boolean;
}

export interface AccountSummary {
  id: string;
  email: string | null;
  providers: string[];
  hasPasswordProvider: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

export interface UserDataExport {
  exportedAt: string;
  user: {
    id: string;
    email: string | null;
  };
  preferences: UserPreferences;
  tasks: Task[];
  subjects: SubjectWithTopics[];
  projects: ProjectWithMilestones[];
}

function isMissingPreferencesTableError(error: {
  code?: string;
  message?: string;
}): boolean {
  if (error.code === "PGRST205" || error.code === "42P01") return true;
  return Boolean(
    error.message?.includes("user_preferences") &&
      error.message?.toLowerCase().includes("does not exist")
  );
}

function extractMetadataDisplayName(user: User): string | null {
  const meta = user.user_metadata;
  if (!meta || typeof meta !== "object") return null;
  const candidate =
    typeof meta.display_name === "string"
      ? meta.display_name
      : typeof meta.full_name === "string"
        ? meta.full_name
        : typeof meta.name === "string"
          ? meta.name
          : null;
  const trimmed = candidate?.trim();
  return trimmed ? trimmed.slice(0, 80) : null;
}

export function buildDefaultUserPreferences(user: User): UserPreferences {
  return {
    user_id: user.id,
    display_name: extractMetadataDisplayName(user),
    color_mode: DEFAULT_COLOR_MODE,
    theme_id: DEFAULT_THEME_ID,
    week_starts_on: "monday",
    time_format: "system",
    default_ai_mode: "explain",
    ai_include_overview: false,
    created_at: null,
    updated_at: null,
  };
}

function normalizePreferencesRow(
  row: Partial<UserPreferences>,
  user: User
): UserPreferences {
  const defaults = buildDefaultUserPreferences(user);
  return {
    user_id: row.user_id ?? user.id,
    display_name:
      row.display_name !== undefined ? row.display_name : defaults.display_name,
    color_mode: isValidColorMode(row.color_mode)
      ? row.color_mode
      : defaults.color_mode,
    theme_id: isValidThemeId(row.theme_id) ? row.theme_id : defaults.theme_id,
    week_starts_on:
      row.week_starts_on === "sunday" ? "sunday" : defaults.week_starts_on,
    time_format:
      row.time_format === "12h" || row.time_format === "24h"
        ? row.time_format
        : defaults.time_format,
    default_ai_mode:
      row.default_ai_mode === "summarize" ||
      row.default_ai_mode === "breakdown" ||
      row.default_ai_mode === "study_plan"
        ? row.default_ai_mode
        : defaults.default_ai_mode,
    ai_include_overview:
      typeof row.ai_include_overview === "boolean"
        ? row.ai_include_overview
        : defaults.ai_include_overview,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  };
}

/**
 * Reads the user's persisted preferences from Supabase, falling back gracefully
 * to safe defaults if no row exists yet (or if migration 004 is pending).
 */
export async function getUserPreferences(
  supabase: SupabaseClient,
  user: User
): Promise<PreferencesResult> {
  const { data, error } = await supabase
    .from("user_preferences")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    if (isMissingPreferencesTableError(error)) {
      return {
        preferences: buildDefaultUserPreferences(user),
        schemaReady: false,
      };
    }
    throw new Error(`Failed to load preferences: ${error.message}`);
  }

  if (!data) {
    return {
      preferences: buildDefaultUserPreferences(user),
      schemaReady: true,
    };
  }

  return {
    preferences: normalizePreferencesRow(data as Partial<UserPreferences>, user),
    schemaReady: true,
  };
}

/**
 * Creates or updates the signed-in user's preferences row via RLS.
 */
export async function upsertUserPreferences(
  supabase: SupabaseClient,
  user: User,
  input: UpdatePreferencesInput
): Promise<UserPreferences> {
  const current = await getUserPreferences(supabase, user);
  if (!current.schemaReady) {
    throw new PreferencesSchemaNotAppliedError();
  }

  const nextPayload = {
    user_id: user.id,
    display_name:
      input.display_name !== undefined
        ? input.display_name
        : current.preferences.display_name,
    color_mode: input.color_mode ?? current.preferences.color_mode,
    theme_id: input.theme_id ?? current.preferences.theme_id,
    week_starts_on:
      input.week_starts_on ?? current.preferences.week_starts_on,
    time_format: input.time_format ?? current.preferences.time_format,
    default_ai_mode:
      input.default_ai_mode ?? current.preferences.default_ai_mode,
    ai_include_overview:
      input.ai_include_overview ?? current.preferences.ai_include_overview,
  };

  const { data, error } = await supabase
    .from("user_preferences")
    .upsert(nextPayload, { onConflict: "user_id" })
    .select("*")
    .single();

  if (error) {
    if (isMissingPreferencesTableError(error)) {
      throw new PreferencesSchemaNotAppliedError();
    }
    throw new Error(`Failed to save preferences: ${error.message}`);
  }

  return normalizePreferencesRow(data as Partial<UserPreferences>, user);
}

/**
 * Summarizes the authenticated user's Supabase Auth identity & provider state.
 */
export function buildAccountSummary(user: User): AccountSummary {
  const providerSet = new Set<string>();

  if (Array.isArray(user.identities)) {
    for (const identity of user.identities) {
      if (identity.provider) {
        providerSet.add(identity.provider);
      }
    }
  }

  const metaProviders = user.app_metadata?.providers;
  if (Array.isArray(metaProviders)) {
    for (const provider of metaProviders) {
      if (typeof provider === "string" && provider.trim()) {
        providerSet.add(provider.trim());
      }
    }
  } else if (typeof user.app_metadata?.provider === "string") {
    providerSet.add(user.app_metadata.provider);
  }

  const providers = Array.from(providerSet);
  return {
    id: user.id,
    email: user.email ?? null,
    providers,
    hasPasswordProvider: providers.includes("email"),
    createdAt: user.created_at,
    lastSignInAt: user.last_sign_in_at ?? null,
  };
}

/**
 * Exports all workspace records belonging to the authenticated user as JSON.
 */
export async function buildUserDataExport(
  supabase: SupabaseClient,
  user: User
): Promise<UserDataExport> {
  const [prefResult, tasks, subjects, projects] = await Promise.all([
    getUserPreferences(supabase, user),
    listTasks(supabase),
    listSubjectsWithTopics(supabase),
    listProjectsWithMilestones(supabase),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    user: {
      id: user.id,
      email: user.email ?? null,
    },
    preferences: prefResult.preferences,
    tasks,
    subjects,
    projects,
  };
}

/**
 * Permanently deletes an authenticated user via Supabase Admin API.
 * All owned records cascade via foreign keys referencing auth.users(id).
 */
export async function deleteUserAccount(userId: string): Promise<void> {
  const adminClient = createServerSupabaseClient();
  const { error } = await adminClient.auth.admin.deleteUser(userId);
  if (error) {
    throw new Error(`Failed to delete account: ${error.message}`);
  }
}
