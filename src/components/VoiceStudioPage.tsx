import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Search,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EMOTIONS, LANGUAGES, SAMPLE_SCRIPTS, VOICE_CATALOG } from "../data/catalog";
import type {
  EmotionId,
  GeneratedAudioClip,
  GenerationRecord,
  LanguageCode,
  PageId,
  PersonalVoice,
  UserProfile,
  VoiceCatalogItem,
} from "../types/vaani";
import { createWavObjectUrl } from "../utils/audioExport";
import { AudioPlayerBar } from "./AudioPlayerBar";

interface VoiceStudioPageProps {
  accessToken: string | null;
  profile: UserProfile | null;
  personalVoices: PersonalVoice[];
  generations: GenerationRecord[];
  initialVoice: VoiceCatalogItem;
  initialLanguage: LanguageCode;
  initialEmotion: EmotionId;
  onRequireAuth: () => void;
  onNavigate: (page: PageId) => void;
  onGenerationCreated: (gen: GenerationRecord, newBalance: number) => void;
}

interface UnifiedVoiceOption {
  id: string;
  displayName: string;
  geminiVoice: string;
  primaryLanguage: LanguageCode;
  subtitle: string;
  isPersonal: boolean;
  isDefault: boolean;
  sampleLine: string;
}

const MAX_STUDIO_CHARS = 5000;

export function VoiceStudioPage({
  accessToken,
  profile,
  personalVoices,
  generations,
  initialVoice,
  initialLanguage,
  initialEmotion,
  onRequireAuth,
  onNavigate,
  onGenerationCreated,
}: VoiceStudioPageProps) {
  const [text, setText] = useState<string>(SAMPLE_SCRIPTS[initialLanguage]);
  const [language, setLanguage] = useState<LanguageCode>(initialLanguage);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(
    profile?.default_voice_id || initialVoice.id
  );
  const [emotion, setEmotion] = useState<EmotionId>(initialEmotion);
  const [voiceSearch, setVoiceSearch] = useState("");
  const [languageFilter, setLanguageFilter] = useState<"All" | LanguageCode>("All");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isPreviewingVoice, setIsPreviewingVoice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [activeClip, setActiveClip] = useState<GeneratedAudioClip | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.default_voice_id) {
      setSelectedVoiceId(profile.default_voice_id);
    }
  }, [profile?.default_voice_id]);

  const allVoices: UnifiedVoiceOption[] = useMemo(() => {
    const personalOptions: UnifiedVoiceOption[] = personalVoices.map((pv) => ({
      id: `personal:${pv.id}`,
      displayName: pv.name,
      geminiVoice: pv.base_voice,
      primaryLanguage: pv.language,
      subtitle: `Personal Voice · ${pv.base_voice}`,
      isPersonal: true,
      isDefault: pv.is_default || profile?.default_voice_id === `personal:${pv.id}`,
      sampleLine: SAMPLE_SCRIPTS[pv.language],
    }));

    const catalogOptions: UnifiedVoiceOption[] = VOICE_CATALOG.map((v) => ({
      id: v.id,
      displayName: v.displayName,
      geminiVoice: v.geminiVoice,
      primaryLanguage: v.primaryLanguage,
      subtitle: `${v.specialty} · ${v.tone}`,
      isPersonal: false,
      isDefault: profile?.default_voice_id === v.id,
      sampleLine: v.sampleLine,
    }));

    return [...personalOptions, ...catalogOptions];
  }, [personalVoices, profile?.default_voice_id]);

  const filteredVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    return allVoices.filter((v) => {
      if (languageFilter !== "All" && v.primaryLanguage !== languageFilter) {
        return false;
      }
      if (!q) return true;
      return (
        v.displayName.toLowerCase().includes(q) ||
        v.subtitle.toLowerCase().includes(q) ||
        v.primaryLanguage.toLowerCase().includes(q)
      );
    });
  }, [allVoices, languageFilter, voiceSearch]);

  const activeVoice =
    allVoices.find((v) => v.id === selectedVoiceId) ?? allVoices[0];

  const charCount = text.trim().length;

  const handlePreviewVoice = async (voice: UnifiedVoiceOption) => {
    setErrorMsg(null);
    setIsPreviewingVoice(voice.id);
    try {
      const res = await fetch("/api/tts/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: voice.sampleLine,
          language: voice.primaryLanguage,
          voiceName: voice.geminiVoice,
          emotion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Voice preview failed.");

      const audioUrl = createWavObjectUrl(data.audioBase64, data.mimeType || "audio/wav");
      setActiveClip((prev) => {
        if (prev?.audioUrl) URL.revokeObjectURL(prev.audioUrl);
        return {
          audioUrl,
          voiceName: voice.displayName,
          language: voice.primaryLanguage,
          emotion,
          estimatedCredits: 0,
          text: voice.sampleLine,
          createdAt: "Preview",
        };
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Voice preview failed.");
    } finally {
      setIsPreviewingVoice(null);
    }
  };

  const executeGeneration = async (reuseKey?: string) => {
    if (!accessToken || !profile) {
      onRequireAuth();
      return;
    }
    if (!profile.email_verified) {
      setErrorMsg("Please verify your email address in Profile before saving generated audio.");
      return;
    }
    if (charCount < 2 || charCount > MAX_STUDIO_CHARS) {
      setErrorMsg(`Please enter between 2 and ${MAX_STUDIO_CHARS} characters.`);
      return;
    }
    if (isGenerating) return;

    const idempotencyKey =
      reuseKey ||
      pendingKey ||
      `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    setPendingKey(idempotencyKey);
    setErrorMsg(null);
    setStatusNotice(null);
    setIsGenerating(true);

    try {
      const res = await fetch("/api/tts/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          text: text.trim(),
          language,
          voiceId: activeVoice.id,
          voiceName: activeVoice.displayName,
          geminiVoice: activeVoice.geminiVoice,
          emotion,
          idempotencyKey,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Speech generation failed.");
      }

      const gen = data.generation as GenerationRecord;
      const audioUrl = createWavObjectUrl(gen.audio_base64, gen.mime_type || "audio/wav");
      setActiveClip((prev) => {
        if (prev?.audioUrl) URL.revokeObjectURL(prev.audioUrl);
        return {
          audioUrl,
          voiceName: gen.voice_name,
          language: gen.language,
          emotion: gen.emotion,
          estimatedCredits: gen.credits_used,
          text: gen.text_content,
          createdAt: new Date(gen.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
      });

      setPendingKey(null);
      setStatusNotice(
        data.deduplicated
          ? "Loaded your existing audio take."
          : `Saved to My Audio using ${gen.model_used}.`
      );
      onGenerationCreated(gen, data.creditsBalance);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Speech generation failed.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePlayHistoryItem = (item: GenerationRecord) => {
    const audioUrl = createWavObjectUrl(item.audio_base64, item.mime_type || "audio/wav");
    setActiveClip((prev) => {
      if (prev?.audioUrl) URL.revokeObjectURL(prev.audioUrl);
      return {
        audioUrl,
        voiceName: item.voice_name,
        language: item.language,
        emotion: item.emotion,
        estimatedCredits: item.credits_used,
        text: item.text_content,
        createdAt: new Date(item.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
    });
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10 vaani-enter">
      <div className="flex flex-col gap-4 border-b border-violet-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Voice Generation
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Generate full scripts with catalog or personal voices, replay immediately, and export WAV or MP3.
          </p>
        </div>

        {!profile && (
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 cursor-pointer shrink-0"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Login to Save Audio</span>
          </button>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Composer */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-violet-100 bg-white p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700">Language</span>
              <div
                role="group"
                aria-label="Language"
                className="inline-flex rounded-xl border border-violet-100 bg-[#FAF9FD] p-1"
              >
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors cursor-pointer ${
                      language === lang
                        ? "bg-violet-600 text-white font-semibold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="studio-text-input"
                  className="text-xs font-semibold text-slate-700"
                >
                  Text to Speak
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setText(SAMPLE_SCRIPTS[language]);
                    setPendingKey(null);
                  }}
                  className="text-xs font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
                >
                  Insert {language} sample
                </button>
              </div>
              <textarea
                id="studio-text-input"
                rows={7}
                maxLength={MAX_STUDIO_CHARS}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setPendingKey(null);
                }}
                placeholder="Write or paste Hindi, English, or Hinglish text..."
                className="w-full rounded-xl border border-violet-200/80 bg-[#FAF9FD] p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-600/15"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                <span>
                  {charCount.toLocaleString("en-IN")} /{" "}
                  {MAX_STUDIO_CHARS.toLocaleString("en-IN")} chars
                </span>
                <span>WAV · MP3 export</span>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Emotion & Delivery
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {EMOTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setEmotion(item.id);
                      setPendingKey(null);
                    }}
                    title={item.nuance}
                    className={`min-h-[38px] rounded-xl border px-2 text-xs font-medium transition-colors cursor-pointer ${
                      emotion === item.id
                        ? "border-violet-600 bg-violet-50 text-violet-700 font-semibold"
                        : "border-violet-100 bg-white text-slate-600 hover:border-violet-200 hover:text-slate-900"
                    }`}
                  >
                    {item.id}
                  </button>
                ))}
              </div>
            </div>

            {!accessToken && (
              <div className="flex flex-col gap-3 rounded-xl border border-violet-200 bg-violet-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-violet-950">
                  Login to generate full scripts up to 5,000 characters and save them to My Audio.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate("gemini-tts")}
                    className="min-h-[38px] rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50 cursor-pointer"
                  >
                    Try Gemini TTS
                  </button>
                  <button
                    type="button"
                    onClick={onRequireAuth}
                    className="min-h-[38px] rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 cursor-pointer"
                  >
                    Login
                  </button>
                </div>
              </div>
            )}

            {profile && !profile.email_verified && (
              <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-amber-900">
                  Verify your email address in Profile to unlock saved voice generation.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("profile")}
                  className="min-h-[38px] rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 shrink-0 cursor-pointer"
                >
                  Open Profile
                </button>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <p className="flex-1">{errorMsg}</p>
                <button
                  type="button"
                  onClick={() => executeGeneration(pendingKey || undefined)}
                  className="inline-flex items-center gap-1 font-semibold text-red-800 hover:text-red-950 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {statusNotice && (
              <div className="flex items-center gap-2 text-xs text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{statusNotice}</span>
              </div>
            )}

            {activeClip && <AudioPlayerBar clip={activeClip} />}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-violet-100 pt-4">
              <p className="text-xs text-slate-500">
                Selected:{" "}
                <span className="font-semibold text-slate-900">
                  {activeVoice.displayName}
                </span>{" "}
                · {language} · {emotion}
              </p>

              <button
                type="button"
                disabled={isGenerating || charCount < 2}
                onClick={() => executeGeneration()}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" />
                    <span>Generate Speech</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Voice Selection & History */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-violet-100 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Voice Selection
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {filteredVoices.length} voices
              </span>
            </div>

            <div className="mt-4 space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={voiceSearch}
                  onChange={(e) => setVoiceSearch(e.target.value)}
                  placeholder="Search voices..."
                  className="w-full min-h-[42px] rounded-xl border border-violet-200/80 bg-[#FAF9FD] pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["All", ...LANGUAGES] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguageFilter(lang)}
                    className={`min-h-[34px] rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                      languageFilter === lang
                        ? "bg-violet-50 text-violet-700 font-semibold"
                        : "text-slate-600 hover:bg-violet-50/60"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 max-h-[340px] space-y-2 overflow-y-auto pr-1">
              {filteredVoices.map((voice) => {
                const selected = voice.id === activeVoice.id;
                const previewing = isPreviewingVoice === voice.id;
                return (
                  <div
                    key={voice.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                      selected
                        ? "border-violet-600 bg-violet-50/60"
                        : "border-violet-100 bg-white hover:border-violet-200"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVoiceId(voice.id);
                        setPendingKey(null);
                      }}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <span className="block text-sm font-semibold text-slate-900 truncate">
                        {voice.displayName}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500 truncate">
                        {voice.primaryLanguage} · {voice.subtitle}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={previewing}
                      onClick={() => handlePreviewVoice(voice)}
                      aria-label={`Preview ${voice.displayName}`}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-violet-200 bg-white text-violet-700 hover:bg-violet-50 cursor-pointer shrink-0"
                    >
                      {previewing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-violet-100 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Recent Audio
              </h2>
              {profile && (
                <button
                  type="button"
                  onClick={() => onNavigate("my-audio")}
                  className="text-xs font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
                >
                  View All
                </button>
              )}
            </div>

            {generations.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                {profile
                  ? "No audio takes saved yet."
                  : "Login to view your saved audio history."}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-violet-100">
                {generations.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900 truncate">
                        {item.text_content}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                        {item.voice_name} · {item.language} · {item.emotion}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handlePlayHistoryItem(item)}
                      aria-label={`Play ${item.voice_name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-violet-200 text-violet-700 hover:bg-violet-50 cursor-pointer shrink-0"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
