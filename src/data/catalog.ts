import type {
  EmotionId,
  LanguageCode,
  PricingTier,
  VoiceCatalogItem,
} from "../types/vaani";

export const LANGUAGES: LanguageCode[] = ["Hinglish", "Hindi", "English"];

export const EMOTIONS: { id: EmotionId; nuance: string }[] = [
  { id: "Calm", nuance: "Steady, composed narration" },
  { id: "Happiness", nuance: "Warm, uplifting delivery" },
  { id: "Excitement", nuance: "High-energy, bright cadence" },
  { id: "Love", nuance: "Gentle, intimate warmth" },
  { id: "Suspense", nuance: "Measured dramatic tension" },
  { id: "Humor", nuance: "Playful timing and inflection" },
  { id: "Sadness", nuance: "Subdued, reflective tone" },
  { id: "Surprise", nuance: "Alert, expressive lift" },
  { id: "Anger", nuance: "Firm, urgent authority" },
];

export const SAMPLE_SCRIPTS: Record<LanguageCode, string> = {
  Hinglish:
    "Namaste creators! Aaj hum dekhenge ki kaise natural Hinglish voiceovers aapke podcasts aur reels ko bilkul human feel de sakte hain.",
  Hindi:
    "नमस्ते! वाणी एआई के साथ अब आप हिंदी, अंग्रेज़ी और हिंग्लिश में बिल्कुल स्वाभाविक और भावपूर्ण आवाज़ें बना सकते हैं।",
  English:
    "Welcome to VAANI AI. Craft natural, emotionally resonant speech across Hindi, English, and Hinglish with studio-grade clarity.",
};

export const VOICE_CATALOG: VoiceCatalogItem[] = [
  {
    id: "ananya-kore",
    displayName: "Ananya",
    geminiVoice: "Kore",
    primaryLanguage: "Hinglish",
    supportedLanguages: ["Hinglish", "Hindi", "English"],
    specialty: "Conversational Storytelling",
    tone: "Warm · Clear · Balanced",
    defaultEmotion: "Happiness",
    sampleLine:
      "Chalo ek nayi kahani shuru karte hain — jahan har shabd mein asli ehsaas aur clarity ho.",
  },
  {
    id: "aarav-charon",
    displayName: "Aarav",
    geminiVoice: "Charon",
    primaryLanguage: "Hindi",
    supportedLanguages: ["Hindi", "Hinglish", "English"],
    specialty: "Documentary & News",
    tone: "Deep · Grounded · Authoritative",
    defaultEmotion: "Calm",
    sampleLine:
      "शाम की मुख्य खबरों में आपका स्वागत है। आज हम तकनीक और आवाज़ की नई दुनिया पर बात करेंगे।",
  },
  {
    id: "kabir-puck",
    displayName: "Kabir",
    geminiVoice: "Puck",
    primaryLanguage: "English",
    supportedLanguages: ["English", "Hinglish"],
    specialty: "Creators & Explainers",
    tone: "Crisp · Agile · Expressive",
    defaultEmotion: "Excitement",
    sampleLine:
      "Here is the fastest way to turn your written script into studio-ready voice narration in seconds.",
  },
  {
    id: "vikram-fenrir",
    displayName: "Vikram",
    geminiVoice: "Fenrir",
    primaryLanguage: "Hindi",
    supportedLanguages: ["Hindi", "English", "Hinglish"],
    specialty: "Cinema & Audio Drama",
    tone: "Resonant · Textured · Intense",
    defaultEmotion: "Suspense",
    sampleLine:
      "Raat ke baarah baje jab studio ki lights band hui, tab us recording mein ek anjaani aawaz sunai di.",
  },
  {
    id: "meera-zephyr",
    displayName: "Meera",
    geminiVoice: "Zephyr",
    primaryLanguage: "English",
    supportedLanguages: ["English", "Hinglish", "Hindi"],
    specialty: "Wellness & Audiobooks",
    tone: "Soft · Airy · Intimate",
    defaultEmotion: "Love",
    sampleLine:
      "Take a slow breath in, settle into the moment, and let every sentence unfold at its own natural pace.",
  },
];

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    audience: "For testing voice quality",
    priceLabel: "₹0",
    priceInr: 0,
    cadence: "7-day trial",
    credits: 15000,
    durationDays: 7,
    validity: "7 days · No daily reset",
    features: [
      "15,000 starter credits",
      "Hindi, English & Hinglish TTS",
      "9 emotional speech modes",
      "WAV downloads & rewarded ad credits",
    ],
  },
  {
    id: "create",
    name: "Create",
    audience: "For solo creators & reels",
    priceLabel: "₹699",
    priceInr: 699,
    cadence: "per month",
    credits: 70000,
    durationDays: 30,
    validity: "30 days · Rollover-free fixed bucket",
    features: [
      "70,000 monthly credits",
      "MP3 & 24 kHz WAV exports",
      "Personal Voice Library (up to 5 profiles)",
      "Priority Gemini TTS queue",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    audience: "For podcasters & studios",
    priceLabel: "₹1,499",
    priceInr: 1499,
    cadence: "per month",
    credits: 200000,
    durationDays: 30,
    validity: "30 days · Full studio workflow",
    highlighted: true,
    features: [
      "200,000 monthly credits",
      "Unlimited personal voice profiles",
      "Duplicate-request & credit ledger audit",
      "Commercial broadcast rights",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    audience: "For media & product teams",
    priceLabel: "₹6,000",
    priceInr: 6000,
    cadence: "per year",
    credits: 2000000,
    durationDays: 365,
    validity: "12 months · Annual allocation",
    features: [
      "2,000,000 annual credits",
      "Dedicated voice & language governance",
      "Team admin & usage monitoring",
      "Priority support & SLA",
    ],
  },
];

export const CAPABILITIES = [
  {
    index: "01",
    title: "Natural Hindi, English & Hinglish",
    description:
      "Code-switches smoothly between Devanagari Hindi, urban Hinglish, and clear studio English without robotic syllable breaks.",
  },
  {
    index: "02",
    title: "Nine Expressive Emotional Registers",
    description:
      "Shape cadence, warmth, and dramatic pauses across Calm, Happiness, Excitement, Love, Suspense, Humor, Sadness, Surprise, and Anger.",
  },
  {
    index: "03",
    title: "Personal Voice Library with Consent Safeguards",
    description:
      "Record or upload voice samples into reusable profiles with explicit speaker consent verification and default voice selection.",
  },
  {
    index: "04",
    title: "Server-Verified Credits & Instant Exports",
    description:
      "Calculate exact credit usage before synthesis, prevent duplicate deductions, and export studio WAV or MP3 files immediately.",
  },
];
