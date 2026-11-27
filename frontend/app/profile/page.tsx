"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, Shield, User as UserIcon } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/hooks/useAuth";
import { formatDateTime } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import { authService } from "@/services/auth.service";
import { PRODUCT_CATEGORIES, User } from "@/types";

function ProfileForm({
  user,
  onUserUpdated,
}: {
  user: User;
  onUserUpdated: (updated: User) => void;
}) {
  const [name, setName] = React.useState(user.name);
  const [currency, setCurrency] = React.useState<"INR" | "USD">(
    user.preferences?.currency === "USD" ? "USD" : "INR"
  );
  const [emailAlerts, setEmailAlerts] = React.useState(
    Boolean(user.preferences?.emailAlerts)
  );
  const [selectedCategories, setSelectedCategories] = React.useState<string[]>(
    user.preferences?.categories || []
  );
  const [profileMsg, setProfileMsg] = React.useState<string | null>(null);
  const [profileErr, setProfileErr] = React.useState<string | null>(null);
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [pwMsg, setPwMsg] = React.useState<string | null>(null);
  const [pwErr, setPwErr] = React.useState<string | null>(null);
  const [savingPw, setSavingPw] = React.useState(false);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile({
        name: name.trim(),
        preferences: {
          currency,
          categories: selectedCategories,
          emailAlerts,
        },
      });
      onUserUpdated(updated);
      setProfileMsg("Profile preferences saved.");
    } catch (err) {
      setProfileErr(err instanceof ApiClientError ? err.message : "Failed to save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    setSavingPw(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setPwMsg("Password updated successfully.");
    } catch (err) {
      setPwErr(err instanceof ApiClientError ? err.message : "Failed to update password.");
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Account Profile & Preferences
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Member since {formatDateTime(user.createdAt)}
          </p>
        </div>
        <Badge variant={user.role === "admin" ? "teal" : "blue"}>
          <Shield className="h-3.5 w-3.5" />
          Role: {user.role.toUpperCase()}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Personal Preferences</CardTitle>
            <CardDescription>
              Customize recommendation categories and alert delivery preferences.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-5">
              {profileErr && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                  {profileErr}
                </div>
              )}
              {profileMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                  {profileMsg}
                </div>
              )}

              <Input
                label="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                leftIcon={<UserIcon className="h-4 w-4" />}
                required
              />

              <Input label="Email address" value={user.email} disabled />

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Preferred Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value === "USD" ? "USD" : "INR")}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Interested Categories
                </span>
                <div className="flex flex-wrap gap-2">
                  {PRODUCT_CATEGORIES.map((cat) => {
                    const active = selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-300"
                            : "border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailAlerts}
                  onChange={(e) => setEmailAlerts(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                />
                Enable email notifications for triggered price alerts
              </label>

              <Button type="submit" variant="secondary" isLoading={savingProfile}>
                Save Preferences
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Security & Password</CardTitle>
            <CardDescription>Update your account password periodically.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              {pwErr && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                  {pwErr}
                </div>
              )}
              {pwMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                  {pwMsg}
                </div>
              )}

              <Input
                label="Current password"
                type="password"
                required
                leftIcon={<Lock className="h-4 w-4" />}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />

              <Input
                label="New password"
                type="password"
                required
                minLength={8}
                hint="Minimum 8 characters with letters and numbers."
                leftIcon={<Lock className="h-4 w-4" />}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />

              <Button type="submit" variant="primary" isLoading={savingPw}>
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading, setUser } = useAuth();

  React.useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login?next=/profile");
    }
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return <ProfileForm key={user.id} user={user} onUserUpdated={setUser} />;
}
