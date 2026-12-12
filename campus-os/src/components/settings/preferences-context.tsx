"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { sanitizeUpstreamErrorMessage } from "@/lib/utils";
import type { UpdatePreferencesInput } from "@/lib/validators/preferences";
import type { UserPreferences } from "@/types/database";

const FALLBACK_PREFERENCES: UserPreferences = {
  user_id: "",
  display_name: null,
  color_mode: "light",
  theme_id: "emerald",
  week_starts_on: "monday",
  time_format: "system",
  default_ai_mode: "explain",
  ai_include_overview: false,
  created_at: null,
  updated_at: null,
};

interface PreferencesContextValue {
  preferences: UserPreferences;
  schemaReady: boolean;
  loading: boolean;
  saving: boolean;
  error: string | null;
  refreshPreferences: () => Promise<void>;
  updatePreferences: (patch: UpdatePreferencesInput) => Promise<{
    ok: boolean;
    error?: string;
  }>;
  hydratePreferences: (
    prefs: UserPreferences,
    schemaReady?: boolean
  ) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({
  userEmail,
  children,
}: {
  userEmail: string | null;
  children: React.ReactNode;
}) {
  const [preferences, setPreferences] =
    useState<UserPreferences>(FALLBACK_PREFERENCES);
  const [schemaReady, setSchemaReady] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchedForEmailRef = useRef<string | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingCountRef = useRef(0);

  const hydratePreferences = useCallback(
    (prefs: UserPreferences, nextSchemaReady = true) => {
      setPreferences(prefs);
      setSchemaReady(nextSchemaReady);
    },
    []
  );

  const refreshPreferences = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/preferences", { cache: "no-store" });
      if (!response.ok) {
        if (response.status === 401) return;
        const data = await response.json().catch(() => null);
        const { message } = sanitizeUpstreamErrorMessage(
          data?.error,
          "Failed to load preferences."
        );
        setError(message);
        return;
      }
      const data = (await response.json()) as {
        preferences?: UserPreferences;
        schemaReady?: boolean;
      };
      // Skip overwriting optimistic state if a save is already queued
      if (data.preferences && pendingCountRef.current === 0) {
        hydratePreferences(data.preferences, data.schemaReady ?? true);
      }
    } catch {
      setError("Network error while loading preferences.");
    } finally {
      setLoading(false);
    }
  }, [hydratePreferences]);

  useEffect(() => {
    const key = userEmail ?? "__anon__";
    if (fetchedForEmailRef.current === key) return;
    fetchedForEmailRef.current = key;
    if (!userEmail) return;

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void refreshPreferences();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [userEmail, refreshPreferences]);

  const updatePreferences = useCallback(
    (
      patch: UpdatePreferencesInput
    ): Promise<{ ok: boolean; error?: string }> => {
      pendingCountRef.current += 1;
      setSaving(true);
      setError(null);

      setPreferences((prev) => ({
        ...prev,
        ...patch,
      }));

      // Serialize PATCH requests so rapid toggles never race or overwrite each other
      const runSave = async (): Promise<{ ok: boolean; error?: string }> => {
        try {
          const response = await fetch("/api/preferences", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          });
          const data = (await response.json().catch(() => null)) as {
            preferences?: UserPreferences;
            error?: string;
          } | null;

          if (!response.ok) {
            if (response.status === 503 && data?.error?.includes("004_user_preferences")) {
              setSchemaReady(false);
            }
            const { message } = sanitizeUpstreamErrorMessage(
              data?.error,
              "Failed to save preferences."
            );
            setError(message);
            return { ok: false, error: message };
          }

          // Only reconcile server snapshot once all queued writes finish
          if (data?.preferences && pendingCountRef.current <= 1) {
            hydratePreferences(data.preferences, true);
          }
          return { ok: true };
        } catch {
          const msg = "Network error while saving preferences.";
          setError(msg);
          return { ok: false, error: msg };
        } finally {
          pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);
          if (pendingCountRef.current === 0) {
            setSaving(false);
          }
        }
      };

      const queued = saveQueueRef.current.then(runSave, runSave);
      saveQueueRef.current = queued.then(
        () => undefined,
        () => undefined
      );
      return queued;
    },
    [hydratePreferences]
  );

  const value = useMemo<PreferencesContextValue>(
    () => ({
      preferences,
      schemaReady,
      loading,
      saving,
      error,
      refreshPreferences,
      updatePreferences,
      hydratePreferences,
    }),
    [
      preferences,
      schemaReady,
      loading,
      saving,
      error,
      refreshPreferences,
      updatePreferences,
      hydratePreferences,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within a PreferencesProvider.");
  }
  return ctx;
}

export function useOptionalPreferences(): PreferencesContextValue | null {
  return useContext(PreferencesContext);
}
