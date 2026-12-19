import "dotenv/config";
import crypto from "crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import Razorpay from "razorpay";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "";
const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "";
const ADSENSE_CLIENT_ID = process.env.ADSENSE_CLIENT_ID || "";

// Ephemeral fallback signing key when SESSION_SECRET is unset
const AD_TOKEN_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

const DAILY_AD_REWARD_LIMIT = 5;
const CREDITS_PER_AD_REWARD = 150;
const AD_MIN_VIEW_MS = 5000;
const AD_SESSION_TTL_MS = 10 * 60 * 1000;

const VALID_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);
const VALID_LANGUAGES = new Set(["Hindi", "English", "Hinglish"]);
const ALLOWED_AUDIO_MIMES = new Set([
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
]);

const EMOTION_STYLES: Record<string, string> = {
  Calm: "Calm, grounded, unhurried, and warmly reassuring with natural studio pacing",
  Happiness: "Warm, smiling, bright, and genuinely cheerful with natural melodic lift",
  Excitement: "Energetic, lively, upbeat, and enthusiastic while staying crisp and clear",
  Love: "Gentle, tender, affectionate, and intimate with soft breathing pauses",
  Suspense: "Hushed, dramatic, measured, and intriguing with deliberate tension pauses",
  Humor: "Playful, witty, expressive, and conversational with light comedic timing",
  Sadness: "Reflective, subdued, empathetic, and poignant with slower cadence",
  Surprise: "Alert, expressive, and genuinely astonished with dynamic pitch rise",
  Anger: "Firm, intense, commanding, and urgent without clipping or shouting",
};

const LANGUAGE_DIRECTIVES: Record<string, string> = {
  Hindi: "Natural modern conversational Hindi pronunciation with crisp Devanagari diction and Indian cadence",
  English: "Clear, natural neutral-Indian or global studio English pronunciation with human pauses",
  Hinglish: "Authentic urban Indian Hinglish blending Hindi and English seamlessly with natural code-switching rhythm",
};

const PLAN_CATALOG: Record<
  string,
  { id: string; name: string; priceInr: number; credits: number; durationDays: number }
> = {
  starter: { id: "starter", name: "Starter", priceInr: 0, credits: 15000, durationDays: 7 },
  create: { id: "create", name: "Create", priceInr: 699, credits: 70000, durationDays: 30 },
  pro: { id: "pro", name: "Pro", priceInr: 1499, credits: 200000, durationDays: 30 },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    priceInr: 6000,
    credits: 2000000,
    durationDays: 365,
  },
};

const DEFAULT_MANAGED_VOICES = [
  { id: "ananya-kore", display_name: "Ananya", gemini_voice: "Kore", primary_language: "Hinglish", enabled: true },
  { id: "aarav-charon", display_name: "Aarav", gemini_voice: "Charon", primary_language: "Hindi", enabled: true },
  { id: "kabir-puck", display_name: "Kabir", gemini_voice: "Puck", primary_language: "English", enabled: true },
  { id: "vikram-fenrir", display_name: "Vikram", gemini_voice: "Fenrir", primary_language: "Hindi", enabled: true },
  { id: "meera-zephyr", display_name: "Meera", gemini_voice: "Zephyr", primary_language: "English", enabled: true },
];

// Sliding-window rate limiters
const previewRateLimitMap = new Map<string, number[]>();
const studioRateLimitMap = new Map<string, number[]>();

function isRateLimited(
  store: Map<string, number[]>,
  key: string,
  windowMs: number,
  maxRequests: number
): boolean {
  const now = Date.now();
  const timestamps = (store.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    store.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  store.set(key, timestamps);
  return false;
}

// Dedicated Gemini TTS client using v1beta as required by @google/genai 3.x for speechMetadata
const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

const supabaseAdmin: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

const razorpayClient =
  RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET
    ? new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET })
    : null;

interface AuthenticatedRequest extends Request {
  rawBody?: Buffer;
  authUser?: User;
  userRole?: "user" | "admin";
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signAdToken(payload: { uid: string; nonce: string; issuedAt: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", AD_TOKEN_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyAdToken(
  token: string
): { uid: string; nonce: string; issuedAt: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", AD_TOKEN_SECRET)
    .update(encoded)
    .digest("base64url");
  if (!timingSafeHexEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (
      typeof parsed?.uid === "string" &&
      typeof parsed?.nonce === "string" &&
      typeof parsed?.issuedAt === "number"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function ensureUserProfile(user: User) {
  if (!supabaseAdmin) return null;
  const { data: existing } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (existing) return existing;

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: created, error } = await supabaseAdmin
    .from("profiles")
    .insert({
      id: user.id,
      email: user.email || "",
      full_name:
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : "",
      role: "user",
      plan_id: "starter",
      plan_expires_at: expiresAt,
      credits_balance: 15000,
    })
    .select("*")
    .single();

  if (!error && created) {
    await supabaseAdmin.from("credit_transactions").insert({
      user_id: user.id,
      amount: 15000,
      type: "starter_grant",
      description: "Starter Plan 7-day welcome allowance (15,000 credits)",
      idempotency_key: `starter:${user.id}`,
    });
  }

  return created;
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  if (!supabaseAdmin) {
    res.status(503).json({
      error:
        "Supabase backend is not configured. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in Settings > Secrets.",
    });
    return;
  }

  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    res.status(401).json({ error: "Invalid or expired session. Please sign in again." });
    return;
  }

  req.authUser = data.user;
  const profile = await ensureUserProfile(data.user);
  req.userRole = profile?.role === "admin" ? "admin" : "user";
  next();
}

function requireVerifiedEmail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.authUser?.email_confirmed_at) {
    res.status(403).json({
      error:
        "Please verify your email address before generating speech, creating voices, or managing credits.",
      code: "EMAIL_NOT_VERIFIED",
    });
    return;
  }
  next();
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  if (req.userRole !== "admin") {
    res.status(403).json({ error: "Administrator privileges required." });
    return;
  }
  next();
}

async function synthesizeWithGeminiFallback(params: {
  text: string;
  styleDirection: string;
  voiceName: string;
  preferFlagship?: boolean;
}): Promise<{ base64Audio: string; modelUsed: string }> {
  if (!ttsAi) {
    throw new Error(
      "Gemini TTS is not configured on the server yet. Add GEMINI_API_KEY in Settings > Secrets."
    );
  }

  const models = params.preferFlagship
    ? ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]
    : ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"];

  let lastError: Error | null = null;
  for (const model of models) {
    try {
      const response = await ttsAi.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: params.text,
                speechMetadata: {
                  style: params.styleDirection,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: params.voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        return { base64Audio, modelUsed: model };
      }
      lastError = new Error(`Model ${model} returned an empty audio payload.`);
    } catch (err: unknown) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw lastError || new Error("Speech generation failed across available Gemini TTS models.");
}

async function startServer() {
  const app = express();
  app.set("trust proxy", true);

  app.use(
    express.json({
      limit: "10mb",
      verify: (req: AuthenticatedRequest, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  // Public runtime configuration (strictly non-secret keys)
  app.get("/api/config/public", (_req, res) => {
    res.json({
      ttsConfigured: Boolean(process.env.GEMINI_API_KEY),
      supabaseConfigured: Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY),
      supabaseUrl: SUPABASE_URL || null,
      supabaseAnonKey: SUPABASE_ANON_KEY || null,
      razorpayConfigured: Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET),
      razorpayKeyId: RAZORPAY_KEY_ID || null,
      adsenseClientId: ADSENSE_CLIENT_ID || null,
    });
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "vaani-ai",
      ttsConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Public Home page preview endpoint (preserved)
  app.post("/api/tts/preview", async (req, res) => {
    const clientIp = req.ip || "unknown";
    if (isRateLimited(previewRateLimitMap, clientIp, 60_000, 12)) {
      res.status(429).json({
        error: "Rate limit reached for live previews. Please wait a minute and try again.",
      });
      return;
    }

    if (!ttsAi) {
      res.status(503).json({
        error:
          "Gemini TTS is not configured on the server yet. Add GEMINI_API_KEY in Settings > Secrets to generate live audio.",
      });
      return;
    }

    const { text, language, voiceName, emotion } = req.body ?? {};

    if (typeof text !== "string" || text.trim().length < 2 || text.trim().length > 500) {
      res.status(400).json({
        error: "Please enter between 2 and 500 characters for a Home preview.",
      });
      return;
    }

    const safeVoice =
      typeof voiceName === "string" && VALID_VOICES.has(voiceName) ? voiceName : "Kore";
    const safeLanguage =
      typeof language === "string" && VALID_LANGUAGES.has(language) ? language : "Hinglish";
    const safeEmotion =
      typeof emotion === "string" &&
      Object.prototype.hasOwnProperty.call(EMOTION_STYLES, emotion)
        ? emotion
        : "Calm";

    const styleDirection = `${LANGUAGE_DIRECTIVES[safeLanguage]}. Emotional delivery: ${EMOTION_STYLES[safeEmotion]}.`;
    const estimatedCredits = Math.max(10, text.trim().length * 2);

    try {
      const { base64Audio, modelUsed } = await synthesizeWithGeminiFallback({
        text: text.trim(),
        styleDirection,
        voiceName: safeVoice,
      });

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        voiceName: safeVoice,
        language: safeLanguage,
        emotion: safeEmotion,
        modelUsed,
        estimatedCredits,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to synthesize speech with Gemini TTS.";
      const statusCode =
        message.includes("429") || message.includes("RESOURCE_EXHAUSTED")
          ? 429
          : message.includes("403") || message.includes("400")
            ? 400
            : 502;
      res.status(statusCode).json({ error: message });
    }
  });

  // Authenticated User Profile & Account State
  app.get("/api/me", requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const profile = await ensureUserProfile(user);

    const [{ data: transactions }, { data: generations }] = await Promise.all([
      supabaseAdmin!
        .from("credit_transactions")
        .select("id, amount, type, description, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30),
      supabaseAdmin!
        .from("voice_generations")
        .select(
          "id, text_content, language, voice_id, voice_name, emotion, model_used, credits_used, audio_base64, mime_type, created_at"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    res.json({
      profile: {
        ...profile,
        email_verified: Boolean(user.email_confirmed_at),
      },
      transactions: transactions ?? [],
      generations: generations ?? [],
    });
  });

  app.patch("/api/me", requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { fullName, defaultVoiceId } = req.body ?? {};
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (typeof fullName === "string") {
      updates.full_name = fullName.trim().slice(0, 80);
    }
    if (typeof defaultVoiceId === "string" || defaultVoiceId === null) {
      updates.default_voice_id = defaultVoiceId;
    }

    const { data, error } = await supabaseAdmin!
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select("*")
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.json({
      profile: {
        ...data,
        email_verified: Boolean(user.email_confirmed_at),
      },
    });
  });

  // Full Authenticated Voice Studio Generation (Atomic Credits + Duplicate Protection + Fallback)
  app.post(
    "/api/tts/generate",
    requireAuth,
    requireVerifiedEmail,
    async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      if (isRateLimited(studioRateLimitMap, user.id, 60_000, 20)) {
        res.status(429).json({
          error: "Too many generation requests in one minute. Please wait briefly.",
        });
        return;
      }

      const {
        text,
        language,
        voiceId,
        voiceName,
        geminiVoice,
        emotion,
        idempotencyKey,
      } = req.body ?? {};

      if (typeof text !== "string" || text.trim().length < 2 || text.trim().length > 5000) {
        res.status(400).json({
          error: "Text must be between 2 and 5,000 characters.",
        });
        return;
      }

      if (typeof idempotencyKey !== "string" || idempotencyKey.trim().length < 8) {
        res.status(400).json({ error: "Missing duplicate-protection request key." });
        return;
      }

      const cleanText = text.trim();
      const safeKey = `${user.id}:${idempotencyKey.trim().slice(0, 120)}`;

      // Duplicate request protection: return cached generation if already completed
      const { data: existingGen } = await supabaseAdmin!
        .from("voice_generations")
        .select("*")
        .eq("idempotency_key", safeKey)
        .maybeSingle();

      if (existingGen) {
        const profile = await ensureUserProfile(user);
        res.json({
          generation: existingGen,
          creditsBalance: profile?.credits_balance ?? 0,
          deduplicated: true,
        });
        return;
      }

      const safeLanguage =
        typeof language === "string" && VALID_LANGUAGES.has(language)
          ? language
          : "Hinglish";
      const safeEmotion =
        typeof emotion === "string" &&
        Object.prototype.hasOwnProperty.call(EMOTION_STYLES, emotion)
          ? emotion
          : "Calm";

      let resolvedVoiceName =
        typeof voiceName === "string" && voiceName.trim() ? voiceName.trim() : "Ananya";
      let resolvedGeminiVoice =
        typeof geminiVoice === "string" && VALID_VOICES.has(geminiVoice)
          ? geminiVoice
          : "Kore";
      let customVoiceStyle = "";
      let preferFlagship = false;

      // If voiceId maps to a personal voice, verify ownership & consent
      if (typeof voiceId === "string" && voiceId.startsWith("personal:")) {
        const personalId = voiceId.slice("personal:".length);
        const { data: pv } = await supabaseAdmin!
          .from("personal_voices")
          .select("*")
          .eq("id", personalId)
          .eq("user_id", user.id)
          .maybeSingle();

        if (!pv) {
          res.status(404).json({ error: "Personal voice profile not found." });
          return;
        }
        if (!pv.consent_verified) {
          res.status(403).json({ error: "Speaker consent must be verified for this voice." });
          return;
        }
        resolvedVoiceName = pv.name;
        resolvedGeminiVoice = VALID_VOICES.has(pv.base_voice) ? pv.base_voice : "Kore";
        customVoiceStyle = pv.style_prompt ? ` Voice persona: ${pv.style_prompt}.` : "";
        preferFlagship = true;
      }

      const profile = await ensureUserProfile(user);
      if (!profile) {
        res.status(500).json({ error: "Unable to load user credit ledger." });
        return;
      }

      if (
        profile.plan_expires_at &&
        new Date(profile.plan_expires_at).getTime() < Date.now() &&
        profile.plan_id !== "starter"
      ) {
        res.status(402).json({
          error: "Your subscription period has expired. Please renew or choose a plan on Pricing.",
        });
        return;
      }

      const requiredCredits = Math.max(10, cleanText.length * 2);

      // Atomic credit deduction via Postgres RPC
      const { data: deductRows, error: deductError } = await supabaseAdmin!.rpc(
        "deduct_credits_atomic",
        {
          p_user_id: user.id,
          p_amount: requiredCredits,
          p_description: `Voice Studio (${safeLanguage} · ${resolvedVoiceName} · ${safeEmotion})`,
          p_idempotency_key: `gen:${safeKey}`,
        }
      );

      if (deductError) {
        res.status(500).json({ error: deductError.message });
        return;
      }

      const deductResult = Array.isArray(deductRows) ? deductRows[0] : deductRows;
      if (!deductResult?.success) {
        res.status(402).json({
          error:
            deductResult?.error_message ||
            "Insufficient credit balance. Upgrade your plan or earn rewarded credits.",
          creditsBalance: deductResult?.new_balance ?? profile.credits_balance,
        });
        return;
      }

      const styleDirection = `${LANGUAGE_DIRECTIVES[safeLanguage]}. Emotional delivery: ${EMOTION_STYLES[safeEmotion]}.${customVoiceStyle}`;

      try {
        const { base64Audio, modelUsed } = await synthesizeWithGeminiFallback({
          text: cleanText,
          styleDirection,
          voiceName: resolvedGeminiVoice,
          preferFlagship,
        });

        const { data: savedGen, error: saveErr } = await supabaseAdmin!
          .from("voice_generations")
          .insert({
            user_id: user.id,
            text_content: cleanText,
            language: safeLanguage,
            voice_id: typeof voiceId === "string" ? voiceId : resolvedGeminiVoice,
            voice_name: resolvedVoiceName,
            emotion: safeEmotion,
            model_used: modelUsed,
            credits_used: requiredCredits,
            idempotency_key: safeKey,
            audio_base64: base64Audio,
            mime_type: "audio/wav",
          })
          .select("*")
          .single();

        if (saveErr) {
          throw new Error(saveErr.message);
        }

        res.json({
          generation: savedGen,
          creditsBalance: deductResult.new_balance,
          deduplicated: false,
        });
      } catch (err: unknown) {
        // Refund credits automatically if synthesis fails
        await supabaseAdmin!.rpc("grant_credits_idempotent", {
          p_user_id: user.id,
          p_amount: requiredCredits,
          p_type: "generation_refund",
          p_description: `Automatic refund for failed generation (${resolvedVoiceName})`,
          p_idempotency_key: `refund:${safeKey}`,
        });

        const message =
          err instanceof Error ? err.message : "Speech synthesis failed.";
        res.status(502).json({ error: message });
      }
    }
  );

  // My Audio (Generation History)
  app.get("/api/generations", requireAuth, async (req: AuthenticatedRequest, res) => {
    const { data, error } = await supabaseAdmin!
      .from("voice_generations")
      .select("*")
      .eq("user_id", req.authUser!.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ generations: data ?? [] });
  });

  app.delete("/api/generations/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
    const { error } = await supabaseAdmin!
      .from("voice_generations")
      .delete()
      .eq("id", req.params.id)
      .eq("user_id", req.authUser!.id);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  // Personal Voice Library (Consent-Verified)
  app.get("/api/voices/personal", requireAuth, async (req: AuthenticatedRequest, res) => {
    const { data, error } = await supabaseAdmin!
      .from("personal_voices")
      .select("*")
      .eq("user_id", req.authUser!.id)
      .order("created_at", { ascending: false });

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ voices: data ?? [] });
  });

  app.post(
    "/api/voices/personal",
    requireAuth,
    requireVerifiedEmail,
    async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const {
        name,
        language,
        baseVoice,
        stylePrompt,
        sampleAudioBase64,
        sampleMimeType,
        sampleDurationSec,
        consentVerified,
      } = req.body ?? {};

      if (consentVerified !== true) {
        res.status(400).json({
          error:
            "Explicit speaker consent verification is required before saving a personal voice profile.",
        });
        return;
      }

      if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 60) {
        res.status(400).json({ error: "Voice name must be 2 to 60 characters." });
        return;
      }

      if (
        typeof sampleAudioBase64 !== "string" ||
        sampleAudioBase64.length < 100 ||
        sampleAudioBase64.length > 7_000_000
      ) {
        res.status(400).json({ error: "Please provide a valid audio sample under 5 MB." });
        return;
      }

      const safeMime =
        typeof sampleMimeType === "string" && ALLOWED_AUDIO_MIMES.has(sampleMimeType.split(";")[0])
          ? sampleMimeType.split(";")[0]
          : "audio/webm";
      const safeLanguage =
        typeof language === "string" && VALID_LANGUAGES.has(language)
          ? language
          : "Hinglish";
      const safeBaseVoice =
        typeof baseVoice === "string" && VALID_VOICES.has(baseVoice) ? baseVoice : "Kore";

      const { data, error } = await supabaseAdmin!
        .from("personal_voices")
        .insert({
          user_id: user.id,
          name: name.trim(),
          language: safeLanguage,
          base_voice: safeBaseVoice,
          style_prompt: typeof stylePrompt === "string" ? stylePrompt.trim().slice(0, 240) : "",
          sample_audio_base64: sampleAudioBase64,
          sample_mime_type: safeMime,
          sample_duration_sec:
            typeof sampleDurationSec === "number" && Number.isFinite(sampleDurationSec)
              ? Math.max(0, Math.min(300, sampleDurationSec))
              : 0,
          consent_verified: true,
          consent_at: new Date().toISOString(),
          is_default: false,
        })
        .select("*")
        .single();

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({ voice: data });
    }
  );

  app.patch(
    "/api/voices/personal/:id",
    requireAuth,
    requireVerifiedEmail,
    async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const voiceId = req.params.id;
      const { name, isDefault } = req.body ?? {};

      if (isDefault === true) {
        await supabaseAdmin!
          .from("personal_voices")
          .update({ is_default: false })
          .eq("user_id", user.id);

        await supabaseAdmin!
          .from("profiles")
          .update({
            default_voice_id: `personal:${voiceId}`,
            updated_at: new Date().toISOString(),
          })
          .eq("id", user.id);
      }

      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (typeof name === "string" && name.trim().length >= 2) {
        updates.name = name.trim().slice(0, 60);
      }
      if (typeof isDefault === "boolean") {
        updates.is_default = isDefault;
      }

      const { data, error } = await supabaseAdmin!
        .from("personal_voices")
        .update(updates)
        .eq("id", voiceId)
        .eq("user_id", user.id)
        .select("*")
        .single();

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({ voice: data });
    }
  );

  app.delete(
    "/api/voices/personal/:id",
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const voiceId = req.params.id;

      const { error } = await supabaseAdmin!
        .from("personal_voices")
        .delete()
        .eq("id", voiceId)
        .eq("user_id", user.id);

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }

      await supabaseAdmin!
        .from("profiles")
        .update({ default_voice_id: null })
        .eq("id", user.id)
        .eq("default_voice_id", `personal:${voiceId}`);

      res.json({ ok: true });
    }
  );

  // Rewarded Advertisements (Server-Issued Token + Daily Limit + Replay Protection)
  app.get("/api/ads/status", requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const today = new Date().toISOString().slice(0, 10);

    const [{ data: todayRows }, { data: allRows }] = await Promise.all([
      supabaseAdmin!
        .from("ad_rewards")
        .select("id")
        .eq("user_id", user.id)
        .eq("reward_date", today),
      supabaseAdmin!
        .from("ad_rewards")
        .select("reward_credits")
        .eq("user_id", user.id),
    ]);

    const totalEarned = (allRows ?? []).reduce(
      (sum, r) => sum + Number(r.reward_credits || 0),
      0
    );

    res.json({
      rewardsToday: todayRows?.length ?? 0,
      dailyLimit: DAILY_AD_REWARD_LIMIT,
      creditsPerReward: CREDITS_PER_AD_REWARD,
      totalEarnedFromAds: totalEarned,
    });
  });

  app.post(
    "/api/ads/session",
    requireAuth,
    requireVerifiedEmail,
    async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const today = new Date().toISOString().slice(0, 10);

      const { data: todayRows } = await supabaseAdmin!
        .from("ad_rewards")
        .select("id")
        .eq("user_id", user.id)
        .eq("reward_date", today);

      if ((todayRows?.length ?? 0) >= DAILY_AD_REWARD_LIMIT) {
        res.status(429).json({
          error: `Daily rewarded ad limit reached (${DAILY_AD_REWARD_LIMIT}/${DAILY_AD_REWARD_LIMIT}). Come back tomorrow.`,
        });
        return;
      }

      const token = signAdToken({
        uid: user.id,
        nonce: crypto.randomUUID(),
        issuedAt: Date.now(),
      });

      res.json({
        rewardSessionToken: token,
        minWatchSeconds: Math.ceil(AD_MIN_VIEW_MS / 1000),
        rewardCredits: CREDITS_PER_AD_REWARD,
      });
    }
  );

  app.post(
    "/api/ads/claim-reward",
    requireAuth,
    requireVerifiedEmail,
    async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const { rewardSessionToken, adNetwork } = req.body ?? {};
      if (typeof rewardSessionToken !== "string") {
        res.status(400).json({ error: "Missing rewarded ad verification token." });
        return;
      }

      const payload = verifyAdToken(rewardSessionToken);
      if (!payload || payload.uid !== user.id) {
        res.status(403).json({ error: "Invalid rewarded ad session signature." });
        return;
      }

      const elapsed = Date.now() - payload.issuedAt;
      if (elapsed < AD_MIN_VIEW_MS) {
        res.status(400).json({
          error: "Ad completion not verified yet. Please watch the full placement timer.",
        });
        return;
      }
      if (elapsed > AD_SESSION_TTL_MS) {
        res.status(400).json({ error: "Ad reward session expired. Please start a new placement." });
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      const { data: todayRows } = await supabaseAdmin!
        .from("ad_rewards")
        .select("id")
        .eq("user_id", user.id)
        .eq("reward_date", today);

      if ((todayRows?.length ?? 0) >= DAILY_AD_REWARD_LIMIT) {
        res.status(429).json({ error: "Daily rewarded ad limit reached." });
        return;
      }

      const { error: insertErr } = await supabaseAdmin!.from("ad_rewards").insert({
        user_id: user.id,
        ad_network: typeof adNetwork === "string" ? adNetwork.slice(0, 40) : "vaani_rewarded",
        reward_credits: CREDITS_PER_AD_REWARD,
        reward_date: today,
        verification_token: payload.nonce,
      });

      if (insertErr) {
        res.status(409).json({ error: "This rewarded ad session has already been claimed." });
        return;
      }

      const { data: grantRows } = await supabaseAdmin!.rpc("grant_credits_idempotent", {
        p_user_id: user.id,
        p_amount: CREDITS_PER_AD_REWARD,
        p_type: "ad_reward",
        p_description: `Verified rewarded ad completion (+${CREDITS_PER_AD_REWARD} credits)`,
        p_idempotency_key: `ad:${payload.nonce}`,
      });

      const grantResult = Array.isArray(grantRows) ? grantRows[0] : grantRows;
      res.json({
        creditsGranted: CREDITS_PER_AD_REWARD,
        creditsBalance: grantResult?.new_balance ?? 0,
        rewardsToday: (todayRows?.length ?? 0) + 1,
        dailyLimit: DAILY_AD_REWARD_LIMIT,
      });
    }
  );

  // Razorpay Orders, Verification & History
  app.get("/api/payments/history", requireAuth, async (req: AuthenticatedRequest, res) => {
    const { data, error } = await supabaseAdmin!
      .from("subscriptions")
      .select("*")
      .eq("user_id", req.authUser!.id)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ subscriptions: data ?? [] });
  });

  app.post(
    "/api/payments/create-order",
    requireAuth,
    requireVerifiedEmail,
    async (req: AuthenticatedRequest, res) => {
      if (!razorpayClient) {
        res.status(503).json({
          error:
            "Razorpay is not configured on the server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets.",
        });
        return;
      }

      const user = req.authUser!;
      const { planId } = req.body ?? {};
      const plan = typeof planId === "string" ? PLAN_CATALOG[planId] : undefined;
      if (!plan || plan.priceInr <= 0) {
        res.status(400).json({ error: "Please select a valid paid subscription plan." });
        return;
      }

      try {
        const order = await razorpayClient.orders.create({
          amount: plan.priceInr * 100,
          currency: "INR",
          receipt: `vaani_${plan.id}_${Date.now()}`,
          notes: {
            user_id: user.id,
            plan_id: plan.id,
          },
        });

        await supabaseAdmin!.from("subscriptions").insert({
          user_id: user.id,
          plan_id: plan.id,
          razorpay_order_id: order.id,
          amount_inr: plan.priceInr,
          credits_granted: plan.credits,
          status: "created",
        });

        res.json({
          orderId: order.id,
          amountPaise: order.amount,
          currency: order.currency,
          keyId: RAZORPAY_KEY_ID,
          plan,
        });
      } catch (err: unknown) {
        res.status(502).json({
          error: err instanceof Error ? err.message : "Failed to create Razorpay order.",
        });
      }
    }
  );

  app.post(
    "/api/payments/verify",
    requireAuth,
    requireVerifiedEmail,
    async (req: AuthenticatedRequest, res) => {
      if (!RAZORPAY_KEY_SECRET) {
        res.status(503).json({ error: "Razorpay secret is not configured." });
        return;
      }

      const user = req.authUser!;
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId } =
        req.body ?? {};

      if (
        typeof razorpay_order_id !== "string" ||
        typeof razorpay_payment_id !== "string" ||
        typeof razorpay_signature !== "string"
      ) {
        res.status(400).json({ error: "Incomplete Razorpay verification payload." });
        return;
      }

      const expectedSig = crypto
        .createHmac("sha256", RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (!timingSafeHexEqual(razorpay_signature, expectedSig)) {
        res.status(400).json({ error: "Invalid Razorpay payment signature." });
        return;
      }

      const { data: subRow } = await supabaseAdmin!
        .from("subscriptions")
        .select("*")
        .eq("razorpay_order_id", razorpay_order_id)
        .eq("user_id", user.id)
        .maybeSingle();

      const resolvedPlanId =
        subRow?.plan_id || (typeof planId === "string" ? planId : "create");
      const plan = PLAN_CATALOG[resolvedPlanId];
      if (!plan) {
        res.status(400).json({ error: "Unknown subscription plan." });
        return;
      }

      const startsAt = new Date();
      const expiresAt = new Date(
        startsAt.getTime() + plan.durationDays * 24 * 60 * 60 * 1000
      );

      await supabaseAdmin!
        .from("subscriptions")
        .update({
          razorpay_payment_id,
          status: "paid",
          starts_at: startsAt.toISOString(),
          expires_at: expiresAt.toISOString(),
        })
        .eq("razorpay_order_id", razorpay_order_id)
        .eq("user_id", user.id);

      await supabaseAdmin!
        .from("profiles")
        .update({
          plan_id: plan.id,
          plan_expires_at: expiresAt.toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      const { data: grantRows } = await supabaseAdmin!.rpc("grant_credits_idempotent", {
        p_user_id: user.id,
        p_amount: plan.credits,
        p_type: "subscription_credit",
        p_description: `${plan.name} Plan activation (${plan.credits.toLocaleString("en-IN")} credits · ${plan.durationDays} days)`,
        p_idempotency_key: `rzp:${razorpay_payment_id}`,
      });

      const grantResult = Array.isArray(grantRows) ? grantRows[0] : grantRows;
      res.json({
        verified: true,
        planId: plan.id,
        expiresAt: expiresAt.toISOString(),
        creditsBalance: grantResult?.new_balance ?? 0,
      });
    }
  );

  // Razorpay Webhook Verification
  app.post("/api/webhooks/razorpay", async (req: AuthenticatedRequest, res) => {
    if (!RAZORPAY_WEBHOOK_SECRET || !supabaseAdmin) {
      res.status(503).json({ error: "Webhook verification not configured." });
      return;
    }

    const signature = req.headers["x-razorpay-signature"];
    if (typeof signature !== "string" || !req.rawBody) {
      res.status(400).json({ error: "Missing webhook signature." });
      return;
    }

    const expected = crypto
      .createHmac("sha256", RAZORPAY_WEBHOOK_SECRET)
      .update(req.rawBody)
      .digest("hex");

    if (!timingSafeHexEqual(signature, expected)) {
      res.status(400).json({ error: "Invalid webhook signature." });
      return;
    }

    const event = req.body;
    if (event?.event === "payment.captured") {
      const payment = event?.payload?.payment?.entity;
      const orderId = payment?.order_id;
      const paymentId = payment?.id;
      if (orderId && paymentId) {
        const { data: subRow } = await supabaseAdmin
          .from("subscriptions")
          .select("*")
          .eq("razorpay_order_id", orderId)
          .maybeSingle();

        if (subRow && subRow.status !== "paid") {
          const plan = PLAN_CATALOG[subRow.plan_id];
          if (plan) {
            const startsAt = new Date();
            const expiresAt = new Date(
              startsAt.getTime() + plan.durationDays * 24 * 60 * 60 * 1000
            );
            await supabaseAdmin
              .from("subscriptions")
              .update({
                razorpay_payment_id: paymentId,
                status: "paid",
                starts_at: startsAt.toISOString(),
                expires_at: expiresAt.toISOString(),
              })
              .eq("id", subRow.id);

            await supabaseAdmin
              .from("profiles")
              .update({
                plan_id: plan.id,
                plan_expires_at: expiresAt.toISOString(),
              })
              .eq("id", subRow.user_id);

            await supabaseAdmin.rpc("grant_credits_idempotent", {
              p_user_id: subRow.user_id,
              p_amount: plan.credits,
              p_type: "subscription_credit",
              p_description: `${plan.name} Plan webhook credit`,
              p_idempotency_key: `rzp:${paymentId}`,
            });
          }
        }
      }
    }

    res.json({ received: true });
  });

  // Protected Admin Panel Endpoints
  app.get(
    "/api/admin/overview",
    requireAuth,
    requireAdmin,
    async (_req, res) => {
      const [
        { count: totalUsers },
        { data: paidSubs },
        { count: totalGenerations },
        { data: txs },
        { data: adRows },
      ] = await Promise.all([
        supabaseAdmin!.from("profiles").select("*", { count: "exact", head: true }),
        supabaseAdmin!
          .from("subscriptions")
          .select("amount_inr, expires_at, status")
          .eq("status", "paid"),
        supabaseAdmin!
          .from("voice_generations")
          .select("*", { count: "exact", head: true }),
        supabaseAdmin!.from("credit_transactions").select("amount"),
        supabaseAdmin!.from("ad_rewards").select("reward_credits"),
      ]);

      const now = Date.now();
      const activeSubscriptions = (paidSubs ?? []).filter(
        (s) => s.expires_at && new Date(s.expires_at).getTime() > now
      ).length;
      const totalRevenueInr = (paidSubs ?? []).reduce(
        (sum, s) => sum + Number(s.amount_inr || 0),
        0
      );
      const totalCreditsIssued = (txs ?? [])
        .filter((t) => t.amount > 0)
        .reduce((sum, t) => sum + Number(t.amount), 0);
      const totalCreditsConsumed = (txs ?? [])
        .filter((t) => t.amount < 0)
        .reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);
      const adRewardCredits = (adRows ?? []).reduce(
        (sum, r) => sum + Number(r.reward_credits || 0),
        0
      );

      res.json({
        overview: {
          totalUsers: totalUsers ?? 0,
          activeSubscriptions,
          totalGenerations: totalGenerations ?? 0,
          totalRevenueInr,
          totalCreditsIssued,
          totalCreditsConsumed,
          adRewardsCount: adRows?.length ?? 0,
          adRewardCredits,
          systemHealth: {
            ttsConfigured: Boolean(process.env.GEMINI_API_KEY),
            supabaseConfigured: Boolean(supabaseAdmin),
            razorpayConfigured: Boolean(razorpayClient),
            uptimeSec: Math.floor(process.uptime()),
          },
        },
      });
    }
  );

  app.get("/api/admin/users", requireAuth, requireAdmin, async (_req, res) => {
    const { data, error } = await supabaseAdmin!
      .from("profiles")
      .select("id, email, full_name, role, plan_id, plan_expires_at, credits_balance, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ users: data ?? [] });
  });

  app.post(
    "/api/admin/credits/adjust",
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res) => {
      const { userId, amount, reason } = req.body ?? {};
      if (
        typeof userId !== "string" ||
        typeof amount !== "number" ||
        !Number.isInteger(amount) ||
        amount === 0 ||
        Math.abs(amount) > 5_000_000
      ) {
        res.status(400).json({ error: "Provide a valid userId and non-zero integer credit delta." });
        return;
      }

      const { data: grantRows, error } = await supabaseAdmin!.rpc(
        "grant_credits_idempotent",
        {
          p_user_id: userId,
          p_amount: amount,
          p_type: "admin_adjustment",
          p_description:
            typeof reason === "string" && reason.trim()
              ? `Admin adjustment: ${reason.trim().slice(0, 120)}`
              : "Admin manual credit adjustment",
          p_idempotency_key: `admin:${req.authUser!.id}:${Date.now()}:${crypto.randomUUID()}`,
        }
      );

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      const grantResult = Array.isArray(grantRows) ? grantRows[0] : grantRows;
      res.json({ newBalance: grantResult?.new_balance ?? 0 });
    }
  );

  app.get("/api/admin/voices", requireAuth, requireAdmin, async (_req, res) => {
    const { data } = await supabaseAdmin!.from("managed_voices").select("*");
    if (!data || data.length === 0) {
      res.json({ voices: DEFAULT_MANAGED_VOICES });
      return;
    }
    res.json({ voices: data });
  });

  app.patch(
    "/api/admin/voices/:id",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      const voiceId = req.params.id;
      const { enabled } = req.body ?? {};
      const base = DEFAULT_MANAGED_VOICES.find((v) => v.id === voiceId);
      if (!base || typeof enabled !== "boolean") {
        res.status(400).json({ error: "Invalid voice configuration update." });
        return;
      }

      const { data, error } = await supabaseAdmin!
        .from("managed_voices")
        .upsert({
          id: base.id,
          display_name: base.display_name,
          gemini_voice: base.gemini_voice,
          primary_language: base.primary_language,
          enabled,
          updated_at: new Date().toISOString(),
        })
        .select("*")
        .single();

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({ voice: data });
    }
  );

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Application build not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VAANI AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start VAANI AI server:", err);
  process.exit(1);
});
