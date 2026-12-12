import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import { sanitizeUpstreamErrorMessage } from "@/lib/utils";
import {
  getDashboardOverview,
  type DashboardOverview,
} from "@/services/dashboard.service";
import { getUserPreferences } from "@/services/preferences.service";
import type { WeekStartsOn } from "@/types/database";

const EMPTY_OVERVIEW: DashboardOverview = {
  tasks: {
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    overdue: 0,
    dueSoon: 0,
    upcoming: [],
  },
  learning: {
    totalSubjects: 0,
    totalTopics: 0,
    completedTopics: 0,
    overallProgressPercent: 0,
    subjects: [],
  },
  projects: {
    total: 0,
    active: 0,
    completed: 0,
    featured: [],
  },
  generatedAt: new Date(0).toISOString(),
};

async function DashboardLoader() {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  let overview: DashboardOverview = {
    ...EMPTY_OVERVIEW,
    generatedAt: new Date().toISOString(),
  };
  let error: string | null = null;
  let displayName: string | null = null;
  let weekStartsOn: WeekStartsOn = "monday";

  try {
    const [loadedOverview, prefResult] = await Promise.all([
      getDashboardOverview(auth.supabase),
      getUserPreferences(auth.supabase, auth.user),
    ]);
    overview = loadedOverview;
    displayName = prefResult.preferences.display_name;
    weekStartsOn = prefResult.preferences.week_starts_on;
  } catch (err) {
    error = sanitizeUpstreamErrorMessage(
      err instanceof Error ? err.message : null,
      "Failed to load dashboard overview."
    ).message;
  }

  return (
    <DashboardView
      overview={overview}
      error={error}
      displayName={displayName}
      weekStartsOn={weekStartsOn}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading dashboard...
          </CardContent>
        </Card>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
