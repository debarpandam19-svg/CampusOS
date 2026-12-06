"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2, Sparkles } from "lucide-react";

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
  initialError?: string | null;
}

export function LoginForm({ initialError = null }: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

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

      if (mode === "signin") {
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
        className="pointer-events-none absolute -top-28 -left-24 size-80 rounded-full bg-pastel-pink/55 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-28 size-80 rounded-full bg-pastel-sky/65 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 right-1/4 size-60 rounded-full bg-pastel-amber/35 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        <div className="flex justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pastel-sky-border bg-pastel-sky px-3.5 py-1 text-xs font-semibold text-pastel-sky-fg">
            <Sparkles className="size-3.5" />
            Personal Student Command Centre
          </span>
        </div>

        <Card className="rounded-3xl border-border/80 shadow-lg">
          <CardHeader className="pb-4 text-center">
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-pastel-pink text-pastel-pink-fg shadow-xs">
              <GraduationCap className="size-6" />
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight">
              CAMPUS OS
            </CardTitle>
            <CardDescription className="text-sm">
              {mode === "signin"
                ? "Sign in to access your tasks, learning tracker, projects, and AI assistant."
                : "Create an account to keep your personal workspace synced across web and mobile."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-muted p-1">
              <Button
                type="button"
                size="sm"
                variant={mode === "signin" ? "default" : "ghost"}
                className="rounded-xl"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setNotice(null);
                }}
                disabled={busy}
              >
                Sign In
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mode === "signup" ? "default" : "ghost"}
                className="rounded-xl"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setNotice(null);
                }}
                disabled={busy}
              >
                Create Account
              </Button>
            </div>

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
              className="h-10 w-full rounded-xl font-medium"
              onClick={handleGoogleSignIn}
              disabled={busy}
            >
              {oauthLoading && <Loader2 className="size-4 animate-spin" />}
              Continue with Google
            </Button>

            <div className="relative flex items-center py-1">
              <Separator className="flex-1" />
              <span className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                or with email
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
                  className="h-10 rounded-xl"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="auth-password">Password</Label>
                <Input
                  id="auth-password"
                  type="password"
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  placeholder="At least 6 characters"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 rounded-xl"
                  required
                />
              </div>

              <Button
                type="submit"
                className="h-10 w-full rounded-xl bg-pastel-pink text-pastel-pink-fg hover:brightness-95 font-semibold"
                disabled={busy}
              >
                {submitting && <Loader2 className="size-4 animate-spin" />}
                {mode === "signin" ? "Sign In" : "Create Account"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
