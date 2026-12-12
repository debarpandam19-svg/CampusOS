import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { SettingsView } from "@/components/settings/settings-view";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import { sanitizeUpstreamErrorMessage } from "@/lib/utils";
import {
  buildAccountSummary,
  buildDefaultUserPreferences,
  getUserPreferences,
} from "@/services/preferences.service";

async function SettingsLoader() {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  let initialPreferences = buildDefaultUserPreferences(auth.user);
  let initialSchemaReady = true;
  let initialError: string | null = null;

  try {
    const prefResult = await getUserPreferences(auth.supabase, auth.user);
    initialPreferences = prefResult.preferences;
    initialSchemaReady = prefResult.schemaReady;
  } catch (err) {
    initialError = sanitizeUpstreamErrorMessage(
      err instanceof Error ? err.message : null,
      "Failed to load preferences."
    ).message;
  }

  const account = buildAccountSummary(auth.user);

  return (
    <SettingsView
      initialPreferences={initialPreferences}
      initialSchemaReady={initialSchemaReady}
      initialError={initialError}
      account={account}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <Card className="mx-auto max-w-4xl rounded-2xl">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading settings...
          </CardContent>
        </Card>
      }
    >
      <SettingsLoader />
    </Suspense>
  );
}
