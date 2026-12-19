import {
  AlertCircle,
  ArrowRight,
  Crown,
  FolderOpen,
  Loader2,
  Mic2,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { useState } from "react";
import { EMOTIONS, LANGUAGES, SAMPLE_SCRIPTS, VOICE_CATALOG } from "../data/catalog";
import type {
  EmotionId,
  GeneratedAudioClip,
  LanguageCode,
  PageId,
  VoiceCatalogItem,
} from "../types/vaani";
import { AudioPlayerBar } from "./AudioPlayerBar";
import { VaaniLogo } from "./TopNav";

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  onSelectForStudio: (
    voice: VoiceCatalogItem,
    language: LanguageCode,
    emotion: EmotionId
  ) => void;
  userEmail: string | null;
}

export function HomePage({
  onNavigate,
  onSelectForStudio,
  userEmail,
}: HomePageProps) {
  const [language, setLanguage] = useState<LanguageCode>("Hindi");
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(VOICE_CATALOG[0].id);
  const [emotion, setEmotion] = useState<EmotionId>("Calm");
  const [scriptText, setScriptText] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeClip, setActiveClip] = useState<GeneratedAudioClip | null>(null);

  const selectedVoice =
    VOICE_CATALOG.find((v) => v.id === selectedVoiceId) ?? VOICE_CATALOG[0];

  const charCount = scriptText.trim().length;

  const handleLanguageChange = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (
      scriptText === SAMPLE_SCRIPTS.Hinglish ||
      scriptText === SAMPLE_SCRIPTS.Hindi ||
      scriptText === SAMPLE_SCRIPTS.English
    ) {
      setScriptText(SAMPLE_SCRIPTS[nextLang]);
    }
  };

  const generateSpeech = async () => {
    const trimmed = scriptText.trim();
    if (isGenerating || trimmed.length < 2) return;

    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const response = await fetch("/api/tts/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          language,
          voiceName: selectedVoice.geminiVoice,
          emotion,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.error || "आवाज नहीं बन पाई। कृपया थोड़ी देर बाद दोबारा कोशिश करें।"
        );
      }

      const byteCharacters = atob(data.audioBase64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i += 1) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: data.mimeType || "audio/wav" });
      const audioUrl = URL.createObjectURL(blob);

      setActiveClip((prev) => {
        if (prev?.audioUrl) {
          URL.revokeObjectURL(prev.audioUrl);
        }
        return {
          audioUrl,
          voiceName: selectedVoice.displayName,
          language,
          emotion,
          estimatedCredits: data.estimatedCredits ?? Math.max(10, trimmed.length * 2),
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
          : "आवाज बनाने में समस्या आई। कृपया दोबारा प्रयास करें।"
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    generateSpeech();
  };

  return (
    <main className="min-h-[calc(100vh-3.5rem)] lg:min-h-[calc(100vh-4rem)] bg-white text-slate-900 pb-20 lg:pb-12">
      <div className="mx-auto max-w-3xl px-4 pt-8 pb-6 sm:px-6 sm:pt-12 lg:pt-16">
        {/* Clean Brand Header: Logo + Vaani AI + Single Flow Line */}
        <section className="text-center">
          <div className="inline-flex flex-col items-center gap-3">
            <VaaniLogo size="lg" />
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Vaani AI
            </h1>
          </div>

          <p className="mt-3 text-sm sm:text-base font-medium text-slate-600 text-balance">
            Text डालो → भाषा चुनो → आवाज बनाओ → डाउनलोड करो
          </p>
        </section>

        {/* Lightweight, Mobile-First 4-Step Voice Generator Card */}
        <form
          onSubmit={handleSubmit}
          className="mt-7 sm:mt-9 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-6 space-y-5"
        >
          {/* Step 1: Text डालो */}
          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <label
                htmlFor="vaani-text-input"
                className="text-sm font-semibold text-slate-900"
              >
                1. Text डालो
              </label>
              <button
                type="button"
                onClick={() => setScriptText(SAMPLE_SCRIPTS[language])}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sample डालो
              </button>
            </div>

            <textarea
              id="vaani-text-input"
              rows={4}
              maxLength={500}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="यहाँ अपना हिंदी, English या Hinglish text लिखें..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-white p-3.5 text-sm sm:text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            />

            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
              <span>{charCount} / 500</span>
              {scriptText.length > 0 && (
                <button
                  type="button"
                  onClick={() => setScriptText("")}
                  className="font-sans text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Step 2: भाषा चुनो */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-slate-900">2. भाषा चुनो</p>

            <div
              role="group"
              aria-label="भाषा चुनो"
              className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-white p-1"
            >
              {LANGUAGES.map((lang) => {
                const active = language === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => handleLanguageChange(lang)}
                    className={`min-h-[44px] rounded-lg px-2 text-xs sm:text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                      active
                        ? "bg-indigo-600 text-white font-semibold"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="vaani-voice-select"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Voice
                </label>
                <select
                  id="vaani-voice-select"
                  value={selectedVoiceId}
                  onChange={(e) => setSelectedVoiceId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
                  {VOICE_CATALOG.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.displayName} — {voice.primaryLanguage}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="vaani-emotion-select"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Emotion
                </label>
                <select
                  id="vaani-emotion-select"
                  value={emotion}
                  onChange={(e) => setEmotion(e.target.value as EmotionId)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
                  {EMOTIONS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Step 3: आवाज बनाओ */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={isGenerating || charCount < 2}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm sm:text-base font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>आवाज बन रही है...</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" />
                  <span>3. आवाज बनाओ</span>
                </>
              )}
            </button>
          </div>

          {/* Error Feedback */}
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs sm:text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <p className="flex-1">{errorMsg}</p>
              <button
                type="button"
                onClick={generateSpeech}
                className="inline-flex items-center gap-1 font-semibold text-red-800 hover:text-red-950 shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Step 4: डाउनलोड करो */}
          {activeClip ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold text-slate-700 mb-3">
                4. सुनें और डाउनलोड करो (WAV / MP3)
              </p>
              <AudioPlayerBar clip={activeClip} />
            </div>
          ) : (
            <p className="text-center text-xs text-slate-500">
              4. आवाज बनते ही यहीं से सुनें और WAV या MP3 में डाउनलोड करें।
            </p>
          )}
        </form>

        {/* Quiet Quick Links to Existing Working App Pages */}
        <section
          aria-label="More tools"
          className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <button
            type="button"
            onClick={() => onSelectForStudio(selectedVoice, language, emotion)}
            className="min-h-[48px] flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-800 hover:border-slate-300 hover:bg-slate-50 transition-colors duration-150 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5">
              <Mic2 className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>Voice Studio</span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate("audio")}
            className="min-h-[48px] flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-800 hover:border-slate-300 hover:bg-slate-50 transition-colors duration-150 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5">
              <FolderOpen className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>My Audio</span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate("pricing")}
            className="min-h-[48px] flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-800 hover:border-slate-300 hover:bg-slate-50 transition-colors duration-150 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5">
              <Crown className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>Premium</span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
          </button>
        </section>

        {/* Quiet Minimal Footer */}
        <footer className="mt-10 border-t border-slate-200 pt-6 flex flex-col gap-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Vaani AI</p>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <button
              type="button"
              onClick={() => onNavigate("studio")}
              className="hover:text-slate-900 cursor-pointer"
            >
              Voice Studio
            </button>
            <button
              type="button"
              onClick={() => onNavigate("pricing")}
              className="hover:text-slate-900 cursor-pointer"
            >
              Premium
            </button>
            <button
              type="button"
              onClick={() => onNavigate(userEmail ? "profile" : "login")}
              className="hover:text-slate-900 cursor-pointer"
            >
              {userEmail ? "Account" : "Login"}
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
}
