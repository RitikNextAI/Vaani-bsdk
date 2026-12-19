import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Mail,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "../lib/supabase";
import type { PageId, UserProfile } from "../types/vaani";
import { VaaniLogo } from "./VaaniLogo";

type AuthScreenMode = "login" | "creator-account" | "forgot" | "reset";

interface AuthPageProps {
  initialMode: "login" | "creator-account";
  recoveryMode?: boolean;
  supabaseConfigured: boolean;
  profile: UserProfile | null;
  onNavigate: (page: PageId) => void;
  onAuthSuccess: () => void;
  onLogout: () => void;
  onRecoveryComplete: () => void;
}

export function AuthPage({
  initialMode,
  recoveryMode = false,
  supabaseConfigured,
  profile,
  onNavigate,
  onAuthSuccess,
  onLogout,
  onRecoveryComplete,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthScreenMode>(
    recoveryMode ? "reset" : initialMode
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);

  useEffect(() => {
    setMode(recoveryMode ? "reset" : initialMode);
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowResend(false);
  }, [initialMode, recoveryMode]);

  const validateEmail = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mode !== "reset" && !validateEmail(email)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    if (mode === "creator-account" && fullName.trim().length < 2) {
      setErrorMsg("Please enter your full name (at least 2 characters).");
      return;
    }

    if (
      (mode === "login" || mode === "creator-account" || mode === "reset") &&
      password.length < 6
    ) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    if (
      (mode === "creator-account" || mode === "reset") &&
      password !== confirmPassword
    ) {
      setErrorMsg("Passwords do not match. Please re-enter them.");
      return;
    }

    const supabase = await getSupabaseClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase Authentication is not configured yet. Connect SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in your environment secrets."
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          if (error.message.toLowerCase().includes("confirm")) {
            setShowResend(true);
          }
          throw error;
        }
        if (data.session) {
          setSuccessMsg("Signed in successfully. Opening your dashboard...");
          onAuthSuccess();
          onNavigate("dashboard");
        }
      } else if (mode === "creator-account") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/login`,
          },
        });
        if (error) throw error;
        if (data.session) {
          setSuccessMsg("Creator account created! Redirecting to your dashboard...");
          onAuthSuccess();
          onNavigate("dashboard");
        } else {
          setShowResend(true);
          setSuccessMsg(
            "Creator account created. We sent a verification link to your email—verify it, then sign in."
          );
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: `${window.location.origin}/login` }
        );
        if (error) throw error;
        setSuccessMsg(
          "Password reset link sent. Open the link in your email to set a new password."
        );
      } else if (mode === "reset") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setSuccessMsg("Your password has been updated successfully.");
        onRecoveryComplete();
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Authentication failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    const targetEmail = email.trim() || profile?.email || "";
    if (!validateEmail(targetEmail)) {
      setErrorMsg("Enter your email address first to resend verification.");
      return;
    }
    const supabase = await getSupabaseClient();
    if (!supabase) {
      setErrorMsg("Supabase Authentication is not configured yet.");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: targetEmail,
      });
      if (error) throw error;
      setSuccessMsg(`Verification email resent to ${targetEmail}.`);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to resend verification email."
      );
    } finally {
      setLoading(false);
    }
  };

  if (profile && mode !== "reset") {
    return (
      <main className="min-h-screen bg-gradient-to-b from-white via-[#F6F3FF] to-[#EDE8FB] px-4 py-12 flex items-center justify-center">
        <div className="vaani-enter w-full max-w-md rounded-2xl border border-violet-200/80 bg-white p-6 sm:p-8 shadow-sm shadow-violet-100">
          <VaaniLogo size="md" showText />
          <h1 className="mt-6 font-display text-2xl font-bold text-slate-900">
            Signed in as {profile.full_name || "Creator"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{profile.email}</p>

          <div className="mt-5 rounded-xl border border-violet-100 bg-violet-50/60 p-4 text-xs">
            <p className="text-slate-700">
              Email status:{" "}
              <span
                className={
                  profile.email_verified
                    ? "font-semibold text-emerald-700"
                    : "font-semibold text-amber-700"
                }
              >
                {profile.email_verified ? "Verified" : "Verification pending"}
              </span>
            </p>
            {!profile.email_verified && (
              <button
                type="button"
                disabled={loading}
                onClick={handleResendVerification}
                className="mt-2.5 inline-flex items-center gap-1.5 font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Resend Verification Email</span>
              </button>
            )}
          </div>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className="w-full min-h-[46px] rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 transition-colors cursor-pointer"
            >
              Go to Dashboard
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-violet-50 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-white via-[#F6F3FF] to-[#EDE8FB] px-4 py-8 sm:px-6 flex flex-col justify-center">
      <div className="mx-auto w-full max-w-md vaani-enter">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate("landing")}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-violet-700 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("landing")}
            className="cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
          >
            <VaaniLogo size="sm" showText />
          </button>
        </div>

        <div className="rounded-2xl border border-violet-200/80 bg-white p-6 sm:p-8 shadow-sm shadow-violet-100">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {mode === "login"
                ? "Login to Vaani AI"
                : mode === "creator-account"
                  ? "Create your Creator Account"
                  : mode === "forgot"
                    ? "Reset your password"
                    : "Set a new password"}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === "login"
                ? "Enter your email and password to open your dashboard."
                : mode === "creator-account"
                  ? "Set up your account to generate, save, and organize AI voices."
                  : mode === "forgot"
                    ? "We will send a password reset link to your email address."
                    : "Choose a new password with at least 6 characters."}
            </p>
          </div>

          {!supabaseConfigured && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 leading-relaxed">
              Supabase Authentication is not connected yet. Add{" "}
              <span className="font-mono font-medium">SUPABASE_URL</span>,{" "}
              <span className="font-mono font-medium">SUPABASE_ANON_KEY</span>, and{" "}
              <span className="font-mono font-medium">SUPABASE_SERVICE_ROLE_KEY</span>{" "}
              in your environment configuration to enable live signup and login.
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {mode === "creator-account" && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="auth-full-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ritik Chandel"
                  className="w-full min-h-[46px] rounded-xl border border-violet-200/90 bg-[#FAF9FD] px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-600/15"
                />
              </div>
            )}

            {mode !== "reset" && (
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[46px] rounded-xl border border-violet-200/90 bg-[#FAF9FD] px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-600/15"
                />
              </div>
            )}

            {mode !== "forgot" && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-password"
                    className="text-xs font-semibold text-slate-700"
                  >
                    {mode === "reset" ? "New Password" : "Password"}
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className="text-xs font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[46px] rounded-xl border border-violet-200/90 bg-[#FAF9FD] pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-600/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-violet-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {(mode === "creator-account" || mode === "reset") && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    id="auth-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full min-h-[46px] rounded-xl border border-violet-200/90 bg-[#FAF9FD] pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-600/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-violet-700 cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {showResend && (
              <button
                type="button"
                disabled={loading}
                onClick={handleResendVerification}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Resend Verification Email</span>
              </button>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {mode === "login"
                  ? "Login"
                  : mode === "creator-account"
                    ? "Create Creator Account"
                    : mode === "forgot"
                      ? "Send Reset Link"
                      : "Update Password"}
              </span>
            </button>
          </form>

          <div className="mt-6 border-t border-violet-100 pt-5 text-center text-xs text-slate-600">
            {mode === "login" ? (
              <span>
                New to Vaani AI?{" "}
                <button
                  type="button"
                  onClick={() => onNavigate("creator-account")}
                  className="font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
                >
                  Create a Creator Account
                </button>
              </span>
            ) : mode === "creator-account" ? (
              <span>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => onNavigate("login")}
                  className="font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
                >
                  Login
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate("login")}
                className="font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
              >
                Return to Login
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
