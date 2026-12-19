import { AudioLines, Lock, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { LANGUAGES } from "../data/catalog";
import type {
  GeneratedAudioClip,
  GenerationRecord,
  LanguageCode,
  PageId,
  UserProfile,
} from "../types/vaani";
import { createWavObjectUrl } from "../utils/audioExport";
import { AudioPlayerBar } from "./AudioPlayerBar";

interface MyAudioPageProps {
  accessToken: string | null;
  profile: UserProfile | null;
  generations: GenerationRecord[];
  onRequireAuth: () => void;
  onNavigate: (page: PageId) => void;
  onDeleted: (id: string) => void;
}

export function MyAudioPage({
  accessToken,
  profile,
  generations,
  onRequireAuth,
  onNavigate,
  onDeleted,
}: MyAudioPageProps) {
  const [search, setSearch] = useState("");
  const [languageFilter, setLanguageFilter] = useState<"All" | LanguageCode>("All");
  const [activeClip, setActiveClip] = useState<GeneratedAudioClip | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return generations.filter((g) => {
      if (languageFilter !== "All" && g.language !== languageFilter) return false;
      if (!q) return true;
      return (
        g.text_content.toLowerCase().includes(q) ||
        g.voice_name.toLowerCase().includes(q) ||
        g.emotion.toLowerCase().includes(q)
      );
    });
  }, [generations, languageFilter, search]);

  const handlePlay = (item: GenerationRecord) => {
    const audioUrl = createWavObjectUrl(item.audio_base64, item.mime_type || "audio/wav");
    setActiveClip((prev) => {
      if (prev?.audioUrl) URL.revokeObjectURL(prev.audioUrl);
      return {
        audioUrl,
        voiceName: item.voice_name,
        language: item.language,
        emotion: item.emotion,
        estimatedCredits: 0,
        text: item.text_content,
        createdAt: new Date(item.created_at).toLocaleString(),
      };
    });
  };

  const handleDelete = async (id: string) => {
    if (!accessToken) return;
    const res = await fetch(`/api/generations/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      onDeleted(id);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10 vaani-enter">
      <div className="flex flex-col gap-4 border-b border-violet-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            My Audio
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Search, replay, and download your saved WAV or MP3 files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("voice-generation")}
          className="min-h-[42px] inline-flex items-center justify-center rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 cursor-pointer shrink-0"
        >
          New Voice Generation
        </button>
      </div>

      {!profile ? (
        <div className="mt-8 rounded-2xl border border-violet-100 bg-white p-8 text-center">
          <Lock className="mx-auto h-8 w-8 text-violet-600" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
            Login to view your saved audio
          </h2>
          <p className="mt-1.5 text-xs text-slate-600">
            Audio generated from your account is organized here for playback and export.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-5 min-h-[44px] rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 cursor-pointer"
          >
            Login
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {activeClip && (
            <div className="rounded-2xl border border-violet-200 bg-white p-5">
              <AudioPlayerBar clip={activeClip} />
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search scripts, voices, or emotions..."
                className="w-full min-h-[44px] rounded-xl border border-violet-200/80 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["All", ...LANGUAGES] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguageFilter(lang)}
                  className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    languageFilter === lang
                      ? "border-violet-600 bg-violet-50 text-violet-700 font-semibold"
                      : "border-violet-100 bg-white text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-violet-100 bg-white p-10 text-center">
              <AudioLines className="mx-auto h-8 w-8 text-violet-400" />
              <p className="mt-3 text-sm font-medium text-slate-900">
                No audio clips match your filter
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Generate speech in Voice Generation to build your archive.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-violet-100 rounded-2xl border border-violet-100 bg-white">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-900 line-clamp-2">
                      {item.text_content}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                      {item.voice_name} · {item.language} · {item.emotion} ·{" "}
                      {new Date(item.created_at).toLocaleDateString("en-IN")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePlay(item)}
                      className="min-h-[42px] rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 cursor-pointer"
                    >
                      Play & Download
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete audio generation"
                      className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-violet-200 text-slate-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
