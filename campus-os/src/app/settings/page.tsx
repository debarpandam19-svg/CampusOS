import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { SettingsView } from "@/components/settings/settings-view";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import {
  buildAccountSummary,
  getUserPreferences,
} from "@/services/preferences.service";

async function SettingsLoader() {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  const prefResult = await getUserPreferences(auth.supabase, auth.user);
  const account = buildAccountSummary(auth.user);

  return (
    <SettingsView
      initialPreferences={prefResult.preferences}
      initialSchemaReady={prefResult.schemaReady}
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
