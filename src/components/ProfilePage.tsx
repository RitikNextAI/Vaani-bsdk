import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Save,
  User,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "../lib/supabase";
import type { UserProfile } from "../types/vaani";

interface ProfilePageProps {
  accessToken: string | null;
  profile: UserProfile | null;
  onRequireAuth: () => void;
  onProfileUpdated: () => void;
  onSignedOut: () => void;
}

export function ProfilePage({
  accessToken,
  profile,
  onRequireAuth,
  onProfileUpdated,
  onSignedOut,
}: ProfilePageProps) {
  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile?.full_name || "");
  }, [profile?.full_name]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSavingProfile(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ fullName: fullName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update profile.");
      setStatusMsg("Profile details saved.");
      onProfileUpdated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setUpdatingPassword(true);
    try {
      const supabase = await getSupabaseClient();
      if (!supabase) throw new Error("Supabase Authentication is not configured.");
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      setStatusMsg("Your password has been updated.");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update password.");
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleResendVerification = async () => {
    if (!profile?.email) return;
    setResendingEmail(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const supabase = await getSupabaseClient();
      if (!supabase) throw new Error("Supabase Authentication is not configured.");
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: profile.email,
      });
      if (error) throw error;
      setStatusMsg("Verification email sent. Check your inbox.");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to resend email.");
    } finally {
      setResendingEmail(false);
    }
  };

  const handleLogout = async () => {
    const supabase = await getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    onSignedOut();
  };

  if (!profile) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 vaani-enter">
        <div className="rounded-2xl border border-violet-100 bg-white p-8 text-center">
          <User className="mx-auto h-10 w-10 text-violet-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Profile
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Login or create a Creator Account to manage your Vaani AI profile and session.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-6 min-h-[44px] rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 cursor-pointer"
          >
            Login
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10 vaani-enter space-y-6">
      <div className="flex flex-col gap-4 border-b border-violet-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Profile
          </h1>
          <p className="mt-1 text-sm text-slate-600">{profile.email}</p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-violet-50 hover:text-violet-700 cursor-pointer shrink-0"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>

      {!profile.email_verified && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-amber-900">
              Email verification pending
            </p>
            <p className="mt-1 text-xs text-amber-800">
              Verify your email address to enable saved voice generation and personal voice profiles.
            </p>
          </div>
          <button
            type="button"
            disabled={resendingEmail}
            onClick={handleResendVerification}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer shrink-0"
          >
            {resendingEmail ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Mail className="h-3.5 w-3.5" />
            )}
            <span>Resend Verification</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-violet-100 bg-white p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900">
            Account Details
          </h2>

          <div>
            <label
              htmlFor="profile-full-name"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Full Name
            </label>
            <input
              id="profile-full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-violet-200/80 bg-[#FAF9FD] px-3.5 text-sm text-slate-900 focus:border-violet-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="text-xs text-slate-600 space-y-1">
            <p>
              Email:{" "}
              <span className="font-medium text-slate-900">{profile.email}</span>
            </p>
            <p>
              Verification:{" "}
              <span
                className={
                  profile.email_verified
                    ? "font-semibold text-emerald-700"
                    : "font-semibold text-amber-700"
                }
              >
                {profile.email_verified ? "Verified" : "Pending"}
              </span>
            </p>
            <p>
              Member since:{" "}
              <span className="font-mono tabular-nums text-slate-800">
                {new Date(profile.created_at).toLocaleDateString("en-IN")}
              </span>
            </p>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
          >
            {savingProfile ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Changes</span>
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-violet-100 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-violet-600" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Change Password
            </h2>
          </div>

          <div>
            <label
              htmlFor="profile-new-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              New Password
            </label>
            <div className="relative">
              <input
                id="profile-new-password"
                type={showPassword ? "text" : "password"}
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[44px] rounded-xl border border-violet-200/80 bg-[#FAF9FD] pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-500 hover:text-violet-700 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-confirm-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Confirm New Password
            </label>
            <input
              id="profile-confirm-password"
              type={showPassword ? "text" : "password"}
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full min-h-[44px] rounded-xl border border-violet-200/80 bg-[#FAF9FD] px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={updatingPassword || newPassword.length < 6}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
          >
            {updatingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Update Password</span>
          </button>
        </form>
      </div>
    </main>
  );
}
