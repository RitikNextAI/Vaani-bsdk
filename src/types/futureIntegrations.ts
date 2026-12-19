/**
 * Architecture extension contracts for future Razorpay, Ads, and Credits integrations.
 *
 * These interfaces are intentionally not wired into active UI flows yet so that
 * monetization features can be enabled cleanly later without refactoring core pages.
 */

export type BillingProvider = "razorpay";

export type MonetizationFeatureFlags = {
  creditsEnabled: boolean;
  paymentsEnabled: boolean;
  adsEnabled: boolean;
};

export const FUTURE_FEATURE_FLAGS: Readonly<MonetizationFeatureFlags> = {
  creditsEnabled: false,
  paymentsEnabled: false,
  adsEnabled: false,
};

export interface FutureCreditAccount {
  userId: string;
  balance: number;
  updatedAt: string;
}

export interface FuturePaymentOrder {
  provider: BillingProvider;
  planId: "starter" | "create" | "pro" | "enterprise";
  orderId: string;
  amountInr: number;
  currency: "INR";
}

export interface FutureAdPlacementConfig {
  placementId: string;
  provider: "google_adsense";
  clientId?: string;
  enabled: boolean;
}
