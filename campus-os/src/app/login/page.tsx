import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { LoginForm } from "@/components/auth/login-form";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

async function LoginGate({ searchParams }: LoginPageProps) {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (auth) {
    redirect("/");
  }

  const params = await searchParams;
  return <LoginForm mode="signin" initialError={params.error ?? null} />;
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <Suspense
      fallback={<div className="py-16 text-center text-sm">Loading...</div>}
    >
      <LoginGate searchParams={props.searchParams} />
    </Suspense>
  );
}
