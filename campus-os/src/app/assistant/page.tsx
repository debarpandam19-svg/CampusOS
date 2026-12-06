import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { AssistantPanel } from "@/components/assistant/assistant-panel";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";

async function AssistantGate() {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  return <AssistantPanel />;
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading AI assistant...
          </CardContent>
        </Card>
      }
    >
      <AssistantGate />
    </Suspense>
  );
}
