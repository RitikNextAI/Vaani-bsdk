import {
  AlertCircle,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { PRICING_TIERS } from "../data/catalog";
import type {
  PricingTier,
  SubscriptionRecord,
  UserProfile,
} from "../types/vaani";

interface PricingPageProps {
  accessToken: string | null;
  profile: UserProfile | null;
  subscriptions: SubscriptionRecord[];
  razorpayConfigured: boolean;
  onRequireAuth: () => void;
  onPaymentVerified: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (res: unknown) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function PricingPage({
  accessToken,
  profile,
  subscriptions,
  razorpayConfigured,
  onRequireAuth,
  onPaymentVerified,
}: PricingPageProps) {
  const [processingPlan, setProcessingPlan] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleCheckout = async (tier: PricingTier) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!accessToken || !profile) {
      onRequireAuth();
      return;
    }

    if (tier.id === "starter") {
      setSuccessMsg("Starter tier (15,000 credits / 7 days) is included automatically on sign-up.");
      return;
    }

    if (!profile.email_verified) {
      setErrorMsg("Please verify your email address in Account before purchasing a plan.");
      return;
    }

    if (!razorpayConfigured) {
      setErrorMsg(
        "Razorpay keys are not configured on the server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets."
      );
      return;
    }

    setProcessingPlan(tier.id);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Could not load Razorpay Checkout script.");
      }

      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ planId: tier.id }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || "Failed to initialize Razorpay order.");
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency,
        name: "VAANI AI",
        description: `${tier.name} Plan (${tier.credits.toLocaleString("en-IN")} credits)`,
        order_id: orderData.orderId,
        prefill: {
          email: profile.email,
          name: profile.full_name || undefined,
        },
        theme: { color: "#4F46E5" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`,
              },
              body: JSON.stringify({
                ...response,
                planId: tier.id,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyData.error || "Payment verification failed.");
            }
            setSuccessMsg(
              `${tier.name} Plan verified and activated! Credits updated to ${Number(
                verifyData.creditsBalance
              ).toLocaleString("en-IN")}.`
            );
            onPaymentVerified();
          } catch (err: unknown) {
            setErrorMsg(
              err instanceof Error ? err.message : "Server payment verification failed."
            );
          } finally {
            setProcessingPlan(null);
          }
        },
        modal: {
          ondismiss: () => setProcessingPlan(null),
        },
      });

      rzp.open();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Payment initialization failed.");
      setProcessingPlan(null);
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-8 pb-28 sm:px-6 lg:px-8 lg:py-12">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-indigo-600">
              Premium Membership
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Pricing & Plans
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Fixed credit allocations with zero daily resets. Verified server-side via Razorpay.
            </p>
          </div>

          {profile && (
            <div className="text-xs text-slate-600 font-mono tabular-nums">
              Active plan:{" "}
              <span className="font-semibold text-indigo-600 uppercase">
                {profile.plan_id}
              </span>{" "}
              · Expires{" "}
              {new Date(profile.plan_expires_at).toLocaleDateString("en-IN")}
            </div>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PRICING_TIERS.map((tier) => {
            const isCurrent = profile?.plan_id === tier.id;
            const isBusy = processingPlan === tier.id;
            return (
              <div
                key={tier.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 bg-white ${
                  tier.highlighted
                    ? "border-indigo-600 shadow-md"
                    : "border-slate-200 shadow-xs"
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      {tier.name}
                    </h2>
                    {isCurrent ? (
                      <span className="text-xs font-semibold text-emerald-600">
                        Current Plan
                      </span>
                    ) : tier.highlighted ? (
                      <span className="text-xs font-semibold text-indigo-600">
                        Popular
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{tier.audience}</p>

                  <div className="mt-5 flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                      {tier.priceLabel}
                    </span>
                    <span className="text-xs text-slate-500">{tier.cadence}</span>
                  </div>

                  <p className="mt-2 font-mono text-xs text-indigo-600 tabular-nums">
                    {tier.credits.toLocaleString("en-IN")} credits · {tier.validity}
                  </p>

                  <ul className="mt-5 space-y-2.5 border-t border-slate-200 pt-5">
                    {tier.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-xs text-slate-700"
                      >
                        <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleCheckout(tier)}
                  className={`mt-6 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    tier.highlighted
                      ? "bg-indigo-600 text-white hover:bg-indigo-700"
                      : "border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Opening Razorpay...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>
                        {tier.id === "starter"
                          ? "Included on Sign-Up"
                          : isCurrent
                            ? `Renew ${tier.name}`
                            : `Subscribe to ${tier.name}`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Payment History */}
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Payment History
              </h2>
              <p className="text-xs text-slate-500">
                Server-verified Razorpay orders and credit allocations
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              <span>HMAC-SHA256 verified</span>
            </div>
          </div>

          {!profile ? (
            <p className="py-6 text-xs text-slate-500">
              Sign in to view your subscription history.
            </p>
          ) : subscriptions.length === 0 ? (
            <p className="py-6 text-xs text-slate-500">
              No paid Razorpay orders recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-3 pr-4 font-medium">Plan</th>
                    <th className="py-3 pr-4 font-medium">Amount</th>
                    <th className="py-3 pr-4 font-medium">Credits</th>
                    <th className="py-3 pr-4 font-medium">Status</th>
                    <th className="py-3 pr-4 font-medium">Order ID</th>
                    <th className="py-3 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {subscriptions.map((sub) => (
                    <tr key={sub.id} className="text-slate-700">
                      <td className="py-3 pr-4 uppercase">{sub.plan_id}</td>
                      <td className="py-3 pr-4">₹{sub.amount_inr.toLocaleString("en-IN")}</td>
                      <td className="py-3 pr-4">
                        +{sub.credits_granted.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={
                            sub.status === "paid"
                              ? "text-emerald-600 font-semibold"
                              : sub.status === "failed"
                                ? "text-red-600"
                                : "text-amber-600"
                          }
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-500">
                        {sub.razorpay_order_id || "—"}
                      </td>
                      <td className="py-3 text-right text-slate-500">
                        {new Date(sub.created_at).toLocaleDateString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
