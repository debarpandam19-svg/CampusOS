"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface LoginFormProps {
  mode?: "signin" | "signup";
  initialError?: string | null;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginForm({
  mode = "signin",
  initialError = null,
}: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  const isSignUp = mode === "signup";

  async function handleEmailAuth(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const supabase = createBrowserSupabaseClient();

      if (!isSignUp) {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (signInError) {
          setError(signInError.message);
          return;
        }

        router.push("/");
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          router.push("/");
          router.refresh();
        } else {
          setNotice(
            "Account created! Check your email inbox for a confirmation link before signing in."
          );
        }
      }
    } catch {
      setError("Authentication request failed. Check your connection.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setOauthLoading(true);
    setError(null);
    setNotice(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (oauthError) {
        setError(oauthError.message);
        setOauthLoading(false);
      }
    } catch {
      setError("Could not start Google sign-in.");
      setOauthLoading(false);
    }
  }

  const busy = submitting || oauthLoading;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden py-10">
      {/* Subtle Pastel Ambient Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 size-80 rounded-full bg-pastel-pink/45 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-28 size-80 rounded-full bg-pastel-sky/55 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-[420px]">
        <Card className="rounded-3xl border-border/80 px-2 py-3 shadow-md">
          <CardHeader className="pb-4 text-center">
            <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-2xl bg-pastel-pink text-pastel-pink-fg">
              <GraduationCap className="size-5" />
            </div>
            <CardTitle className="text-2xl font-semibold tracking-tight">
              {isSignUp ? "Create your account" : "Sign in"}
            </CardTitle>
            <CardDescription className="text-sm">
              {isSignUp
                ? "to get started with CAMPUS OS"
                : "to continue to CAMPUS OS"}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-pastel-mint-border bg-pastel-mint px-3 py-2 text-xs font-medium text-pastel-mint-fg">
                {notice}
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              className="h-11 w-full rounded-xl bg-card font-medium"
              onClick={handleGoogleSignIn}
              disabled={busy}
            >
              {oauthLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <GoogleMark />
              )}
              {isSignUp ? "Sign up with Google" : "Continue with Google"}
            </Button>

            <div className="relative flex items-center py-1">
              <Separator className="flex-1" />
              <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                or
              </span>
              <Separator className="flex-1" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="auth-email">Email</Label>
                <Input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 rounded-xl"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="auth-password">Password</Label>
                <Input
                  id="auth-password"
                  type="password"
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  placeholder="At least 6 characters"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 rounded-xl"
                  required
                />
              </div>

              <Button
                type="submit"
                className="h-11 w-full rounded-xl bg-pastel-pink text-pastel-pink-fg hover:brightness-95 font-semibold"
                disabled={busy}
              >
                {submitting && <Loader2 className="size-4 animate-spin" />}
                {isSignUp ? "Create account" : "Sign in"}
              </Button>
            </form>

            <p className="pt-2 text-center text-xs text-muted-foreground">
              {isSignUp ? (
                <>
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-foreground underline underline-offset-4 hover:opacity-80"
                  >
                    Sign in
                  </Link>
                </>
              ) : (
                <>
                  Don&apos;t have an account?{" "}
                  <Link
                    href="/signup"
                    className="font-semibold text-foreground underline underline-offset-4 hover:opacity-80"
                  >
                    Create a new account
                  </Link>
                </>
              )}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
