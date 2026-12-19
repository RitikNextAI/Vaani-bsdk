import {
  AlertCircle,
  AudioLines,
  Loader2,
  Play,
  RotateCcw,
} from "lucide-react";
import { useState } from "react";
import {
  EMOTIONS,
  LANGUAGES,
  SAMPLE_SCRIPTS,
  VOICE_CATALOG,
} from "../data/catalog";
import type {
  EmotionId,
  GeneratedAudioClip,
  LanguageCode,
  VoiceCatalogItem,
} from "../types/vaani";
import { createWavObjectUrl } from "../utils/audioExport";
import { AudioPlayerBar } from "./AudioPlayerBar";

interface GeminiTtsPageProps {
  initialVoice: VoiceCatalogItem;
  initialLanguage: LanguageCode;
  initialEmotion: EmotionId;
}

const MAX_GEMINI_PREVIEW_CHARS = 500;

export function GeminiTtsPage({
  initialVoice,
  initialLanguage,
  initialEmotion,
}: GeminiTtsPageProps) {
  const [language, setLanguage] = useState<LanguageCode>(initialLanguage);
  const [voiceId, setVoiceId] = useState<string>(initialVoice.id);
  const [emotion, setEmotion] = useState<EmotionId>(initialEmotion);
  const [text, setText] = useState<string>(SAMPLE_SCRIPTS[initialLanguage]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeClip, setActiveClip] = useState<GeneratedAudioClip | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);

  const activeVoice =
    VOICE_CATALOG.find((v) => v.id === voiceId) ?? VOICE_CATALOG[0];
  const charCount = text.trim().length;

  const handleLanguageChange = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (
      text === SAMPLE_SCRIPTS.Hinglish ||
      text === SAMPLE_SCRIPTS.Hindi ||
      text === SAMPLE_SCRIPTS.English
    ) {
      setText(SAMPLE_SCRIPTS[nextLang]);
    }
  };

  const handleSynthesize = async () => {
    const trimmed = text.trim();
    if (isGenerating || trimmed.length < 2) return;

    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const res = await fetch("/api/tts/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          language,
          voiceName: activeVoice.geminiVoice,
          emotion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gemini TTS synthesis failed.");
      }

      const audioUrl = createWavObjectUrl(
        data.audioBase64,
        data.mimeType || "audio/wav"
      );

      setModelUsed(typeof data.modelUsed === "string" ? data.modelUsed : null);
      setActiveClip((prev) => {
        if (prev?.audioUrl) URL.revokeObjectURL(prev.audioUrl);
        return {
          audioUrl,
          voiceName: activeVoice.displayName,
          language,
          emotion,
          estimatedCredits: 0,
          text: trimmed,
          createdAt: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to synthesize speech with Gemini TTS."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10 vaani-enter">
      <div className="border-b border-violet-100 pb-6">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Gemini TTS
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Generate natural Hindi, English, and Hinglish speech directly via Google Gemini TTS and download WAV or MP3.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-violet-100 bg-white p-5 sm:p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="gemini-tts-text"
                className="text-xs font-semibold text-slate-700"
              >
                Script
              </label>
              <button
                type="button"
                onClick={() => setText(SAMPLE_SCRIPTS[language])}
                className="text-xs font-semibold text-violet-700 hover:text-violet-800 cursor-pointer"
              >
                Load {language} sample
              </button>
            </div>
            <textarea
              id="gemini-tts-text"
              rows={6}
              maxLength={MAX_GEMINI_PREVIEW_CHARS}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write Hindi, English, or Hinglish text..."
              className="w-full resize-none rounded-xl border border-violet-200/80 bg-[#FAF9FD] p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-600/15"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
              <span>
                {charCount} / {MAX_GEMINI_PREVIEW_CHARS} chars
              </span>
              {modelUsed && <span>{modelUsed}</span>}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700">Language</p>
            <div
              role="group"
              aria-label="Language"
              className="grid grid-cols-3 gap-1.5 rounded-xl border border-violet-100 bg-[#FAF9FD] p-1"
            >
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => handleLanguageChange(lang)}
                  className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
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
            <p className="text-xs font-semibold text-slate-700 mb-2">Emotion</p>
            <div className="grid grid-cols-3 gap-2">
              {EMOTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setEmotion(item.id)}
                  title={item.nuance}
                  className={`min-h-[40px] rounded-xl border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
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

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <p className="flex-1">{errorMsg}</p>
              <button
                type="button"
                onClick={handleSynthesize}
                className="inline-flex items-center gap-1 font-semibold text-red-800 hover:text-red-950 shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={isGenerating || charCount < 2}
            onClick={handleSynthesize}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Synthesizing...</span>
              </>
            ) : (
              <>
                <AudioLines className="h-4 w-4" />
                <span>Synthesize with Gemini TTS</span>
              </>
            )}
          </button>

          {activeClip && <AudioPlayerBar clip={activeClip} />}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-violet-100 bg-white p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Select Gemini Voice
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            All five studio voices support multilingual emotional synthesis.
          </p>

          <div className="mt-4 space-y-2.5">
            {VOICE_CATALOG.map((voice) => {
              const selected = voice.id === activeVoice.id;
              return (
                <button
                  key={voice.id}
                  type="button"
                  onClick={() => setVoiceId(voice.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    selected
                      ? "border-violet-600 bg-violet-50/70"
                      : "border-violet-100 bg-white hover:border-violet-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-slate-900">
                      {voice.displayName}
                    </span>
                    <span className="font-mono text-[11px] text-violet-700">
                      {voice.geminiVoice}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {voice.primaryLanguage} · {voice.specialty}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">{voice.tone}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-5 border-t border-violet-100 pt-4 text-xs text-slate-500 flex items-center gap-2">
            <Play className="h-3.5 w-3.5 text-violet-600 shrink-0" />
            <span>Audio exports as 24 kHz WAV and 128 kbps MP3.</span>
          </div>
        </div>
      </div>
    </main>
  );
}
