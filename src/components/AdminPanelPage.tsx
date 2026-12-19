import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type {
  AdminOverview,
  ManagedVoiceSetting,
  UserProfile,
} from "../types/vaani";

interface AdminPanelPageProps {
  accessToken: string | null;
  profile: UserProfile | null;
  onRequireAuth: () => void;
}

export function AdminPanelPage({
  accessToken,
  profile,
  onRequireAuth,
}: AdminPanelPageProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [voices, setVoices] = useState<ManagedVoiceSetting[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [adjustUserId, setAdjustUserId] = useState("");
  const [adjustAmount, setAdjustAmount] = useState("1000");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!accessToken || profile?.role !== "admin") return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers = { Authorization: `Bearer ${accessToken}` };
      const [ovRes, usersRes, voicesRes] = await Promise.all([
        fetch("/api/admin/overview", { headers }),
        fetch("/api/admin/users", { headers }),
        fetch("/api/admin/voices", { headers }),
      ]);

      if (!ovRes.ok) {
        const err = await ovRes.json();
        throw new Error(err.error || "Unable to load admin overview.");
      }

      const [ovData, usersData, voicesData] = await Promise.all([
        ovRes.json(),
        usersRes.json(),
        voicesRes.json(),
      ]);

      setOverview(ovData.overview);
      setUsers(usersData.users ?? []);
      setVoices(voicesData.voices ?? []);
      if (usersData.users?.length && !adjustUserId) {
        setAdjustUserId(usersData.users[0].id);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load admin console.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, profile?.role, adjustUserId]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAdjustCredits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !adjustUserId) return;
    setAdjusting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/credits/adjust", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          userId: adjustUserId,
          amount: Number(adjustAmount),
          reason: adjustReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Adjustment failed.");
      setStatusMsg(
        `Credit adjustment applied. New user balance: ${Number(
          data.newBalance
        ).toLocaleString("en-IN")} credits.`
      );
      setAdjustReason("");
      loadAdminData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Adjustment failed.");
    } finally {
      setAdjusting(false);
    }
  };

  const handleToggleVoice = async (voice: ManagedVoiceSetting) => {
    if (!accessToken) return;
    const res = await fetch(`/api/admin/voices/${voice.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ enabled: !voice.enabled }),
    });
    if (res.ok) {
      loadAdminData();
    }
  };

  if (!profile) {
    return (
      <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-12 pb-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <ShieldAlert className="mx-auto h-10 w-10 text-indigo-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with an authorized administrator account to inspect users, revenue, and system status.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-6 min-h-[44px] rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </main>
    );
  }

  if (profile.role !== "admin") {
    return (
      <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-12 pb-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Access Restricted
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account ({profile.email}) has standard user permissions. Only server-verified administrators can access this console.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-8 pb-28 sm:px-6 lg:px-8 lg:py-12">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-col gap-2 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600">
              <ShieldCheck className="h-4 w-4" />
              <span>Authorized Administrator Console</span>
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Admin Panel
            </h1>
          </div>

          <button
            type="button"
            onClick={loadAdminData}
            disabled={loading}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {loading ? "Refreshing..." : "Refresh Metrics"}
          </button>
        </div>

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

        {overview && (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Total Users", value: overview.totalUsers.toLocaleString("en-IN") },
              {
                label: "Active Subscriptions",
                value: overview.activeSubscriptions.toLocaleString("en-IN"),
              },
              {
                label: "Total Generations",
                value: overview.totalGenerations.toLocaleString("en-IN"),
              },
              {
                label: "Revenue Overview",
                value: `₹${overview.totalRevenueInr.toLocaleString("en-IN")}`,
              },
              {
                label: "Credits Issued",
                value: overview.totalCreditsIssued.toLocaleString("en-IN"),
              },
              {
                label: "API Credits Consumed",
                value: overview.totalCreditsConsumed.toLocaleString("en-IN"),
              },
              {
                label: "Rewarded Ad Claims",
                value: `${overview.adRewardsCount.toLocaleString("en-IN")} (${overview.adRewardCredits.toLocaleString("en-IN")} cr)`,
              },
              {
                label: "Server Uptime",
                value: `${Math.floor(overview.systemHealth.uptimeSec / 60)}m`,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <p className="text-xs text-slate-500">{stat.label}</p>
                <p className="mt-2 font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleAdjustCredits}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Credit Management
            </h2>

            <div>
              <label
                htmlFor="admin-user-select"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Target User
              </label>
              <select
                id="admin-user-select"
                value={adjustUserId}
                onChange={(e) => setAdjustUserId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.email} ({u.credits_balance.toLocaleString("en-IN")} cr)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-credit-delta"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Credit Delta (+ grant or - deduct)
              </label>
              <input
                id="admin-credit-delta"
                type="number"
                required
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-mono text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="admin-credit-reason"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                Audit Reason
              </label>
              <input
                id="admin-credit-reason"
                type="text"
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="e.g. Promotional creator grant"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={adjusting || !adjustUserId}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              {adjusting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Apply Credit Adjustment</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Voice & Language Management
              </h2>
              <div className="mt-4 divide-y divide-slate-200">
                {voices.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{v.display_name}</p>
                      <p className="text-slate-500">
                        {v.primary_language} · Gemini {v.gemini_voice}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleVoice(v)}
                      className={`min-h-[38px] rounded-lg border px-3 py-1.5 font-medium cursor-pointer ${
                        v.enabled
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-500"
                      }`}
                    >
                      {v.enabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            User Management ({users.length})
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-3 pr-4 font-medium">Email</th>
                  <th className="py-3 pr-4 font-medium">Name</th>
                  <th className="py-3 pr-4 font-medium">Role</th>
                  <th className="py-3 pr-4 font-medium">Plan</th>
                  <th className="py-3 pr-4 font-medium text-right">Credits</th>
                  <th className="py-3 font-medium text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {users.map((u) => (
                  <tr key={u.id} className="text-slate-700">
                    <td className="py-3 pr-4">{u.email}</td>
                    <td className="py-3 pr-4 font-sans">{u.full_name || "—"}</td>
                    <td className="py-3 pr-4 uppercase">{u.role}</td>
                    <td className="py-3 pr-4 uppercase text-indigo-600 font-semibold">
                      {u.plan_id}
                    </td>
                    <td className="py-3 pr-4 text-right">
                      {u.credits_balance.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 text-right text-slate-500">
                      {new Date(u.created_at).toLocaleDateString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
