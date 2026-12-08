"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";

import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { AccountSummary } from "@/services/preferences.service";
import { Badge } from "@/components/ui/badge";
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
import { usePreferences } from "@/components/settings/preferences-context";

interface AccountSectionProps {
  account: AccountSummary;
  initialDisplayName: string;
}

function formatDateLabel(iso: string | null): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AccountSection({
  account,
  initialDisplayName,
}: AccountSectionProps) {
  const router = useRouter();
  const { updatePreferences, schemaReady } = usePreferences();

  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [signingOut, setSigningOut] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleSaveDisplayName(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice(null);
    setProfileError(null);

    const res = await updatePreferences({
      display_name: displayName.trim() || null,
    });
    setSavingProfile(false);

    if (!res.ok) {
      setProfileError(
        res.error ??
          (schemaReady
            ? "Could not save display name."
            : "Run migration 004_user_preferences.sql in Supabase first.")
      );
      return;
    }

    setProfileNotice("Display name updated.");
    router.refresh();
  }

  async function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordNotice(null);
    setPasswordError(null);

    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordError(error.message);
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setPasswordOpen(false);
      setPasswordNotice("Password updated successfully.");
    } catch {
      setPasswordError("Network error while updating password.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDeleteError(null);

    if (deleteConfirmText.trim() !== "DELETE") {
      setDeleteError('Type "DELETE" in all caps to confirm.');
      return;
    }

    setDeleting(true);
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setDeleteError(data?.error ?? "Failed to delete account.");
        return;
      }

      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut().catch(() => null);
      router.push("/login");
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting account.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Profile & Identity */}
      <Card className="rounded-2xl shadow-2xs">
        <CardHeader>
          <CardTitle className="text-base font-bold">
            Profile &amp; Session
          </CardTitle>
          <CardDescription className="text-xs">
            Signed in since {formatDateLabel(account.createdAt)}.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-border/70 pt-0">
          {/* Display Name */}
          <form
            onSubmit={handleSaveDisplayName}
            className="flex flex-col gap-3 py-3.5 first:pt-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <Label
                htmlFor="settings-display-name"
                className="text-sm font-medium text-foreground"
              >
                Display name
              </Label>
              <p className="text-xs text-muted-foreground">
                Shown in your Dashboard greeting and sidebar account footer.
              </p>
              {profileError && (
                <p role="alert" className="mt-1 text-xs font-medium text-destructive">
                  {profileError}
                </p>
              )}
              {profileNotice && (
                <p className="mt-1 text-xs font-medium text-emerald-700">
                  {profileNotice}
                </p>
              )}
            </div>

            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <Input
                id="settings-display-name"
                placeholder="e.g., Alex Rivera"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-9 w-full rounded-xl text-xs sm:w-52"
              />
              <Button
                type="submit"
                size="sm"
                className="h-9 w-full rounded-xl bg-pastel-pink px-4 text-xs font-semibold text-pastel-pink-fg hover:brightness-95 sm:w-auto"
                disabled={savingProfile}
              >
                {savingProfile && (
                  <Loader2 className="size-3.5 animate-spin" />
                )}
                Save
              </Button>
            </div>
          </form>

          {/* Email & Auth Providers */}
          <div className="flex flex-col gap-3 py-3.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-medium text-foreground">
                  {account.email ?? "Signed in"}
                </p>
                {account.providers.length > 0 ? (
                  account.providers.map((provider) => (
                    <Badge
                      key={provider}
                      variant="secondary"
                      className="rounded-full bg-pastel-sky px-2.5 py-0.5 text-[11px] font-semibold capitalize text-pastel-sky-fg"
                    >
                      {provider === "email" ? "Email & password" : provider}
                    </Badge>
                  ))
                ) : (
                  <Badge
                    variant="secondary"
                    className="rounded-full bg-pastel-sky px-2.5 py-0.5 text-[11px] font-semibold text-pastel-sky-fg"
                  >
                    Authenticated
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Sign out of your current browser session.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full shrink-0 rounded-xl bg-card text-xs sm:w-fit"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              {signingOut && <Loader2 className="size-3.5 animate-spin" />}
              Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Security */}
      <Card className="rounded-2xl shadow-2xs">
        <CardHeader>
          <CardTitle className="text-base font-bold">Security</CardTitle>
          <CardDescription className="text-xs">
            Manage credentials associated with your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">Password</p>
                <p className="text-xs text-muted-foreground">
                  {account.hasPasswordProvider
                    ? "Update the password used for email sign-in."
                    : "Managed through your external OAuth provider (e.g., Google)."}
                </p>
                {passwordNotice && (
                  <p className="mt-1 text-xs font-medium text-emerald-700">
                    {passwordNotice}
                  </p>
                )}
              </div>

              {account.hasPasswordProvider && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full shrink-0 rounded-xl bg-card text-xs sm:w-fit"
                  onClick={() => {
                    setPasswordOpen((prev) => !prev);
                    setPasswordError(null);
                  }}
                >
                  {passwordOpen ? "Close" : "Change"}
                </Button>
              )}
            </div>

            {account.hasPasswordProvider && passwordOpen && (
              <form
                onSubmit={handleChangePassword}
                className="grid grid-cols-1 gap-3 border-t border-border/70 pt-3 sm:grid-cols-2"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="settings-new-password" className="text-xs">
                    New password
                  </Label>
                  <Input
                    id="settings-new-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-9 rounded-xl text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="settings-confirm-password"
                    className="text-xs"
                  >
                    Confirm password
                  </Label>
                  <Input
                    id="settings-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Repeat new password"
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-9 rounded-xl text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                  <Button
                    type="submit"
                    size="sm"
                    className="h-9 rounded-xl bg-pastel-pink px-4 text-xs font-semibold text-pastel-pink-fg hover:brightness-95"
                    disabled={savingPassword || !newPassword}
                  >
                    {savingPassword && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    Update Password
                  </Button>
                  {passwordError && (
                    <span
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {passwordError}
                    </span>
                  )}
                </div>
              </form>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="rounded-2xl border-destructive/35 shadow-2xs">
        <CardHeader>
          <CardTitle className="text-base font-bold text-destructive">
            Danger Zone
          </CardTitle>
          <CardDescription className="text-xs">
            Permanent actions that cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  Delete account
                </p>
                <p className="text-xs text-muted-foreground">
                  Permanently remove your account and all tasks, subjects, projects, and preferences.
                </p>
              </div>

              {!deleteOpen && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="w-full shrink-0 rounded-xl text-xs sm:w-fit"
                  onClick={() => setDeleteOpen(true)}
                >
                  Delete
                </Button>
              )}
            </div>

            {deleteOpen && (
              <form
                onSubmit={handleDeleteAccount}
                className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3.5"
              >
                <div className="flex items-start gap-2 text-xs text-destructive">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <p>
                    This action cannot be undone. Type <strong>DELETE</strong>{" "}
                    below to confirm permanent deletion.
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder='Type "DELETE" to confirm'
                    className="h-9 rounded-xl bg-card font-mono text-xs sm:max-w-xs"
                    aria-label="Confirm permanent account deletion"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="submit"
                      variant="destructive"
                      size="sm"
                      className="h-9 rounded-xl text-xs"
                      disabled={
                        deleting || deleteConfirmText.trim() !== "DELETE"
                      }
                    >
                      {deleting && (
                        <Loader2 className="size-3.5 animate-spin" />
                      )}
                      Confirm Delete
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 rounded-xl text-xs"
                      onClick={() => {
                        setDeleteOpen(false);
                        setDeleteConfirmText("");
                        setDeleteError(null);
                      }}
                      disabled={deleting}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
                {deleteError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-destructive"
                  >
                    {deleteError}
                  </p>
                )}
              </form>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
