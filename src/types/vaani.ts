export type PageId =
  | "landing"
  | "creator-account"
  | "login"
  | "dashboard"
  | "voice-generation"
  | "gemini-tts"
  | "voice-library"
  | "my-audio"
  | "profile"
  | "home"
  | "studio"
  | "library"
  | "audio"
  | "pricing"
  | "admin"
  | "signup";

export type LanguageCode = "Hinglish" | "Hindi" | "English";

export type EmotionId =
  | "Calm"
  | "Happiness"
  | "Excitement"
  | "Love"
  | "Suspense"
  | "Humor"
  | "Sadness"
  | "Surprise"
  | "Anger";

export type GeminiVoiceName = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";

export interface VoiceCatalogItem {
  id: string;
  displayName: string;
  geminiVoice: GeminiVoiceName;
  primaryLanguage: LanguageCode;
  supportedLanguages: LanguageCode[];
  specialty: string;
  tone: string;
  defaultEmotion: EmotionId;
  sampleLine: string;
}

export interface PricingTier {
  id: "starter" | "create" | "pro" | "enterprise";
  name: string;
  audience: string;
  priceLabel: string;
  priceInr: number;
  cadence: string;
  credits: number;
  durationDays: number;
  validity: string;
  highlighted?: boolean;
  features: string[];
}

export interface GeneratedAudioClip {
  audioUrl: string;
  voiceName: string;
  language: LanguageCode;
  emotion: EmotionId;
  estimatedCredits: number;
  text: string;
  createdAt: string;
}

export interface PublicRuntimeConfig {
  ttsConfigured: boolean;
  supabaseConfigured: boolean;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  razorpayConfigured: boolean;
  razorpayKeyId: string | null;
  adsenseClientId: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: "user" | "admin";
  plan_id: "starter" | "create" | "pro" | "enterprise";
  plan_expires_at: string;
  credits_balance: number;
  default_voice_id: string | null;
  email_verified: boolean;
  created_at: string;
}

export interface CreditTransaction {
  id: string;
  amount: number;
  type:
    | "starter_grant"
    | "generation_debit"
    | "generation_refund"
    | "subscription_credit"
    | "ad_reward"
    | "admin_adjustment";
  description: string;
  created_at: string;
}

export interface GenerationRecord {
  id: string;
  text_content: string;
  language: LanguageCode;
  voice_id: string;
  voice_name: string;
  emotion: EmotionId;
  model_used: string;
  credits_used: number;
  audio_base64: string;
  mime_type: string;
  created_at: string;
}

export interface PersonalVoice {
  id: string;
  name: string;
  language: LanguageCode;
  base_voice: GeminiVoiceName;
  style_prompt: string;
  sample_audio_base64: string;
  sample_mime_type: string;
  sample_duration_sec: number;
  consent_verified: boolean;
  consent_at: string;
  is_default: boolean;
  created_at: string;
}

export interface SubscriptionRecord {
  id: string;
  plan_id: "starter" | "create" | "pro" | "enterprise";
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  amount_inr: number;
  credits_granted: number;
  status: "created" | "paid" | "failed" | "expired";
  starts_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface AdRewardStatus {
  rewardsToday: number;
  dailyLimit: number;
  creditsPerReward: number;
  totalEarnedFromAds: number;
}

export interface ManagedVoiceSetting {
  id: string;
  display_name: string;
  gemini_voice: GeminiVoiceName;
  primary_language: LanguageCode;
  enabled: boolean;
}

export interface AdminOverview {
  totalUsers: number;
  activeSubscriptions: number;
  totalGenerations: number;
  totalRevenueInr: number;
  totalCreditsIssued: number;
  totalCreditsConsumed: number;
  adRewardsCount: number;
  adRewardCredits: number;
  systemHealth: {
    ttsConfigured: boolean;
    supabaseConfigured: boolean;
    razorpayConfigured: boolean;
    uptimeSec: number;
  };
}
