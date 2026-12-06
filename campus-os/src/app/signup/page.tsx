import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { LoginForm } from "@/components/auth/login-form";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";

interface SignupPageProps {
  searchParams: Promise<{ error?: string }>;
}

async function SignupGate({ searchParams }: SignupPageProps) {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (auth) {
    redirect("/");
  }

  const params = await searchParams;
  return <LoginForm mode="signup" initialError={params.error ?? null} />;
}

export default function SignupPage(props: SignupPageProps) {
  return (
    <Suspense
      fallback={<div className="py-16 text-center text-sm">Loading...</div>}
    >
      <SignupGate searchParams={props.searchParams} />
    </Suspense>
  );
}
