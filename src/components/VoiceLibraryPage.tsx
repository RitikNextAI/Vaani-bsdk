import {
  AlertCircle,
  Check,
  Edit3,
  Loader2,
  Lock,
  Mic,
  Pause,
  Play,
  ShieldCheck,
  Square,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LANGUAGES, VOICE_CATALOG } from "../data/catalog";
import type {
  EmotionId,
  GeneratedAudioClip,
  GeminiVoiceName,
  LanguageCode,
  PersonalVoice,
  UserProfile,
  VoiceCatalogItem,
} from "../types/vaani";
import { createWavObjectUrl } from "../utils/audioExport";
import { AudioPlayerBar } from "./AudioPlayerBar";

interface VoiceLibraryPageProps {
  accessToken: string | null;
  profile: UserProfile | null;
  personalVoices: PersonalVoice[];
  onRequireAuth: () => void;
  onVoicesChanged: () => void;
  onSelectForStudio?: (
    voice: VoiceCatalogItem,
    language: LanguageCode,
    emotion: EmotionId
  ) => void;
}

const BASE_VOICE_OPTIONS: { value: GeminiVoiceName; label: string }[] = [
  { value: "Kore", label: "Ananya (Kore — Warm)" },
  { value: "Charon", label: "Aarav (Charon — Deep)" },
  { value: "Puck", label: "Kabir (Puck — Expressive)" },
  { value: "Fenrir", label: "Vikram (Fenrir — Dramatic)" },
  { value: "Zephyr", label: "Meera (Zephyr — Soft)" },
];

export function VoiceLibraryPage({
  accessToken,
  profile,
  personalVoices,
  onRequireAuth,
  onVoicesChanged,
  onSelectForStudio,
}: VoiceLibraryPageProps) {
  const [activeTab, setActiveTab] = useState<"catalog" | "personal">("catalog");
  const [previewingCatalogId, setPreviewingCatalogId] = useState<string | null>(null);
  const [catalogClip, setCatalogClip] = useState<GeneratedAudioClip | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [language, setLanguage] = useState<LanguageCode>("Hinglish");
  const [baseVoice, setBaseVoice] = useState<GeminiVoiceName>("Kore");
  const [stylePrompt, setStylePrompt] = useState("");
  const [consentOwnVoice, setConsentOwnVoice] = useState(false);
  const [consentSafetyRules, setConsentSafetyRules] = useState(false);

  const [sampleBase64, setSampleBase64] = useState<string | null>(null);
  const [sampleMimeType, setSampleMimeType] = useState<string>("audio/webm");
  const [samplePreviewUrl, setSamplePreviewUrl] = useState<string | null>(null);
  const [sampleDurationSec, setSampleDurationSec] = useState<number>(0);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [playingId, setPlayingId] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (samplePreviewUrl) URL.revokeObjectURL(samplePreviewUrl);
    };
  }, [samplePreviewUrl]);

  const handlePreviewCatalogVoice = async (voice: VoiceCatalogItem) => {
    setCatalogError(null);
    setPreviewingCatalogId(voice.id);
    try {
      const res = await fetch("/api/tts/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: voice.sampleLine,
          language: voice.primaryLanguage,
          voiceName: voice.geminiVoice,
          emotion: voice.defaultEmotion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to preview voice.");

      const audioUrl = createWavObjectUrl(data.audioBase64, data.mimeType || "audio/wav");
      setCatalogClip((prev) => {
        if (prev?.audioUrl) URL.revokeObjectURL(prev.audioUrl);
        return {
          audioUrl,
          voiceName: voice.displayName,
          language: voice.primaryLanguage,
          emotion: voice.defaultEmotion,
          estimatedCredits: 0,
          text: voice.sampleLine,
          createdAt: "Preview",
        };
      });
    } catch (err: unknown) {
      setCatalogError(
        err instanceof Error ? err.message : "Could not load voice preview."
      );
    } finally {
      setPreviewingCatalogId(null);
    }
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const base64 = result.includes(",") ? result.split(",")[1] : result;
        resolve(base64);
      };
      reader.onerror = () => reject(new Error("Failed to read audio sample."));
      reader.readAsDataURL(blob);
    });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Audio file must be smaller than 5 MB.");
      return;
    }
    const base64 = await blobToBase64(file);
    if (samplePreviewUrl) URL.revokeObjectURL(samplePreviewUrl);
    setSampleBase64(base64);
    setSampleMimeType(file.type || "audio/wav");
    setSamplePreviewUrl(URL.createObjectURL(file));
    setSampleDurationSec(15);
  };

  const startRecording = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      setRecordingSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const base64 = await blobToBase64(blob);
        if (samplePreviewUrl) URL.revokeObjectURL(samplePreviewUrl);
        setSampleBase64(base64);
        setSampleMimeType(blob.type || "audio/webm");
        setSamplePreviewUrl(URL.createObjectURL(blob));
        setSampleDurationSec(recordingSec || 5);
      };

      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordingSec((prev) => prev + 1);
      }, 1000);
    } catch {
      setErrorMsg("Microphone permission is required to record a voice sample.");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleSaveVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!accessToken || !profile) {
      onRequireAuth();
      return;
    }
    if (!profile.email_verified) {
      setErrorMsg("Please verify your email address in Profile before saving personal voices.");
      return;
    }
    if (!consentOwnVoice || !consentSafetyRules) {
      setErrorMsg("Please complete both consent verification checkboxes first.");
      return;
    }
    if (!sampleBase64) {
      setErrorMsg("Please record or upload a voice sample first.");
      return;
    }
    if (name.trim().length < 2) {
      setErrorMsg("Please enter a name (at least 2 characters).");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/voices/personal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          language,
          baseVoice,
          stylePrompt: stylePrompt.trim(),
          sampleAudioBase64: sampleBase64,
          sampleMimeType,
          sampleDurationSec,
          consentVerified: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to save voice profile.");

      setName("");
      setStylePrompt("");
      setSampleBase64(null);
      if (samplePreviewUrl) URL.revokeObjectURL(samplePreviewUrl);
      setSamplePreviewUrl(null);
      setConsentOwnVoice(false);
      setConsentSafetyRules(false);
      setSuccessMsg(`Saved "${data.voice.name}" to your Voice Library.`);
      onVoicesChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save voice profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleRename = async (id: string) => {
    if (!accessToken || renameText.trim().length < 2) return;
    const res = await fetch(`/api/voices/personal/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ name: renameText.trim() }),
    });
    if (res.ok) {
      setRenamingId(null);
      setRenameText("");
      onVoicesChanged();
    }
  };

  const handleSetDefault = async (id: string) => {
    if (!accessToken) return;
    const res = await fetch(`/api/voices/personal/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ isDefault: true }),
    });
    if (res.ok) onVoicesChanged();
  };

  const handleDelete = async (id: string) => {
    if (!accessToken) return;
    const res = await fetch(`/api/voices/personal/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) onVoicesChanged();
  };

  const togglePlaySavedVoice = (voice: PersonalVoice) => {
    const audio = audioPlayerRef.current;
    if (!audio) return;
    if (playingId === voice.id) {
      audio.pause();
      setPlayingId(null);
      return;
    }
    audio.src = `data:${voice.sample_mime_type};base64,${voice.sample_audio_base64}`;
    audio
      .play()
      .then(() => setPlayingId(voice.id))
      .catch(() => setPlayingId(null));
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10 vaani-enter">
      <audio ref={audioPlayerRef} onEnded={() => setPlayingId(null)} />

      <div className="flex flex-col gap-4 border-b border-violet-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Voice Library
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Preview Gemini catalog voices and manage your personal voice profiles.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Voice library sections"
          className="inline-flex rounded-xl border border-violet-200/80 bg-white p-1 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "catalog"}
            onClick={() => setActiveTab("catalog")}
            className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === "catalog"
                ? "bg-violet-600 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Catalog Voices ({VOICE_CATALOG.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "personal"}
            onClick={() => setActiveTab("personal")}
            className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === "personal"
                ? "bg-violet-600 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Personal Voices ({personalVoices.length})
          </button>
        </div>
      </div>

      {activeTab === "catalog" ? (
        <div className="mt-6 space-y-6">
          {catalogError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <span>{catalogError}</span>
            </div>
          )}

          {catalogClip && (
            <div className="rounded-2xl border border-violet-200 bg-white p-5">
              <AudioPlayerBar clip={catalogClip} />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {VOICE_CATALOG.map((voice) => {
              const previewing = previewingCatalogId === voice.id;
              return (
                <div
                  key={voice.id}
                  className="flex flex-col justify-between rounded-2xl border border-violet-100 bg-white p-5 gap-4"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="font-display text-lg font-semibold text-slate-900">
                        {voice.displayName}
                      </h2>
                      <span className="font-mono text-xs text-violet-700">
                        {voice.geminiVoice}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {voice.primaryLanguage} · {voice.specialty} · {voice.defaultEmotion}
                    </p>
                    <p className="mt-3 text-sm text-slate-700 leading-relaxed">
                      “{voice.sampleLine}”
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-violet-100 pt-4">
                    <button
                      type="button"
                      disabled={previewing}
                      onClick={() => handlePreviewCatalogVoice(voice)}
                      className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-50 cursor-pointer"
                    >
                      {previewing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current" />
                      )}
                      <span>Preview</span>
                    </button>

                    {onSelectForStudio && (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectForStudio(
                            voice,
                            voice.primaryLanguage,
                            voice.defaultEmotion
                          )
                        }
                        className="min-h-[42px] inline-flex items-center rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 cursor-pointer"
                      >
                        Use Voice
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleSaveVoice}
            className="lg:col-span-6 rounded-2xl border border-violet-100 bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Create Personal Voice Profile
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Record or upload WAV/MP3/WebM audio under 5 MB.
                </p>
              </div>
              {!profile && (
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 cursor-pointer shrink-0"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Login</span>
                </button>
              )}
            </div>

            <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-800">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Speaker Consent Required</span>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentOwnVoice}
                  onChange={(e) => setConsentOwnVoice(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-violet-600"
                />
                <span>
                  I confirm this sample is my own voice or I have explicit permission from the speaker.
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentSafetyRules}
                  onChange={(e) => setConsentSafetyRules(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-violet-600"
                />
                <span>
                  I will not use Vaani AI for impersonation, fraud, or non-consensual audio.
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {!isRecording ? (
                <button
                  type="button"
                  disabled={!consentOwnVoice || !consentSafetyRules}
                  onClick={startRecording}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-[#FAF9FD] px-4 text-xs font-medium text-slate-800 hover:border-violet-300 disabled:opacity-40 cursor-pointer"
                >
                  <Mic className="h-4 w-4 text-violet-600" />
                  <span>Record Sample</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-xs font-semibold text-red-700 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span className="font-mono tabular-nums">
                    Stop ({recordingSec}s)
                  </span>
                </button>
              )}

              <label
                className={`min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-[#FAF9FD] px-4 text-xs font-medium text-slate-800 ${
                  consentOwnVoice && consentSafetyRules
                    ? "hover:border-violet-300 cursor-pointer"
                    : "opacity-40 cursor-not-allowed"
                }`}
              >
                <Upload className="h-4 w-4 text-violet-600" />
                <span>Upload Audio</span>
                <input
                  type="file"
                  accept="audio/*"
                  disabled={!consentOwnVoice || !consentSafetyRules}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {samplePreviewUrl && (
              <div className="border-t border-violet-100 pt-4">
                <p className="text-xs text-slate-500 mb-2">Sample Preview</p>
                <audio controls src={samplePreviewUrl} className="w-full h-10" />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pv-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Voice Name
                </label>
                <input
                  id="pv-name"
                  type="text"
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="My Podcast Voice"
                  className="w-full min-h-[44px] rounded-xl border border-violet-200/80 bg-[#FAF9FD] px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pv-lang"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Language
                </label>
                <select
                  id="pv-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="w-full min-h-[44px] rounded-xl border border-violet-200/80 bg-[#FAF9FD] px-3 text-sm text-slate-900 focus:border-violet-600 focus:bg-white focus:outline-none"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="pv-base"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Base Gemini Voice
              </label>
              <select
                id="pv-base"
                value={baseVoice}
                onChange={(e) => setBaseVoice(e.target.value as GeminiVoiceName)}
                className="w-full min-h-[44px] rounded-xl border border-violet-200/80 bg-[#FAF9FD] px-3 text-sm text-slate-900 focus:border-violet-600 focus:bg-white focus:outline-none"
              >
                {BASE_VOICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="pv-style"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Style Notes (Optional)
              </label>
              <input
                id="pv-style"
                type="text"
                maxLength={240}
                value={stylePrompt}
                onChange={(e) => setStylePrompt(e.target.value)}
                placeholder="Warm conversational pacing"
                className="w-full min-h-[44px] rounded-xl border border-violet-200/80 bg-[#FAF9FD] px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none"
              />
            </div>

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
              <div className="flex items-center gap-2 text-xs text-emerald-700">
                <Check className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Voice Profile</span>
              )}
            </button>
          </form>

          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Saved Profiles ({personalVoices.length})
            </h2>

            {personalVoices.length === 0 ? (
              <div className="rounded-2xl border border-violet-100 bg-white p-8 text-center">
                <Mic className="mx-auto h-8 w-8 text-violet-400" />
                <p className="mt-3 text-sm font-medium text-slate-900">
                  No personal voice profiles saved yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Verify consent and record or upload a sample to add a profile.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {personalVoices.map((voice) => {
                  const isDefault =
                    voice.is_default ||
                    profile?.default_voice_id === `personal:${voice.id}`;
                  const isPlaying = playingId === voice.id;
                  const isEditing = renamingId === voice.id;

                  return (
                    <div
                      key={voice.id}
                      className="rounded-xl border border-violet-100 bg-white p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={renameText}
                                onChange={(e) => setRenameText(e.target.value)}
                                className="min-h-[38px] flex-1 rounded-lg border border-violet-600 bg-white px-2.5 text-sm text-slate-900 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleRename(voice.id)}
                                className="min-h-[38px] rounded-lg bg-violet-600 px-3 text-xs font-semibold text-white cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                                {voice.name}
                              </h3>
                              {isDefault && (
                                <span className="text-xs font-semibold text-violet-700">
                                  Default
                                </span>
                              )}
                            </div>
                          )}

                          <p className="mt-1 text-xs text-slate-500">
                            {voice.language} · Base {voice.base_voice}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => togglePlaySavedVoice(voice)}
                          aria-label={`Preview ${voice.name}`}
                          className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-violet-200 text-violet-700 hover:bg-violet-50 cursor-pointer shrink-0"
                        >
                          {isPlaying ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4 fill-current" />
                          )}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-violet-100 pt-3">
                        <button
                          type="button"
                          onClick={() => handleSetDefault(voice.id)}
                          disabled={isDefault}
                          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-violet-200 px-3 text-xs font-medium text-slate-700 hover:bg-violet-50 disabled:opacity-40 cursor-pointer"
                        >
                          <Star className="h-3.5 w-3.5 text-violet-600" />
                          <span>{isDefault ? "Default" : "Set Default"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(voice.id);
                            setRenameText(voice.name);
                          }}
                          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-violet-200 px-3 text-xs font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Rename</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(voice.id)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
