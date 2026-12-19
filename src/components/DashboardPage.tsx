import {
  ArrowRight,
  AudioLines,
  FolderOpen,
  Library,
  Mail,
  Mic2,
  Play,
  User,
} from "lucide-react";
import { VOICE_CATALOG } from "../data/catalog";
import type {
  GenerationRecord,
  PageId,
  PersonalVoice,
  UserProfile,
} from "../types/vaani";

interface DashboardPageProps {
  profile: UserProfile | null;
  generations: GenerationRecord[];
  personalVoices: PersonalVoice[];
  supabaseConfigured: boolean;
  onNavigate: (page: PageId) => void;
}

const WORKSPACE_LINKS: {
  id: PageId;
  title: string;
  description: string;
  icon: typeof Mic2;
}[] = [
  {
    id: "voice-generation",
    title: "Voice Generation",
    description:
      "Write scripts in Hindi, English, or Hinglish, select a voice and emotion, and save generated audio.",
    icon: Mic2,
  },
  {
    id: "gemini-tts",
    title: "Gemini TTS",
    description:
      "Synthesize speech directly with Gemini TTS models and export instant WAV or MP3 files.",
    icon: AudioLines,
  },
  {
    id: "voice-library",
    title: "Voice Library",
    description:
      "Preview catalog voices and create personal voice profiles with consent verification.",
    icon: Library,
  },
  {
    id: "my-audio",
    title: "My Audio",
    description:
      "Search, filter, replay, download, and manage your saved speech generations.",
    icon: FolderOpen,
  },
  {
    id: "profile",
    title: "Profile",
    description:
      "Update your account details, verify your email address, change password, or sign out.",
    icon: User,
  },
];

export function DashboardPage({
  profile,
  generations,
  personalVoices,
  supabaseConfigured,
  onNavigate,
}: DashboardPageProps) {
  const firstName = profile?.full_name?.trim().split(/\s+/)[0] || "Creator";

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10 vaani-enter space-y-8">
      {/* Welcome Header */}
      <section className="flex flex-col gap-4 border-b border-violet-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Choose a workspace below to generate, preview, or organize your voices.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("gemini-tts")}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <AudioLines className="h-4 w-4" />
          <span>Open Gemini TTS</span>
        </button>
      </section>

      {/* Setup / Verification Notices */}
      {!supabaseConfigured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900 leading-relaxed">
          Supabase Authentication is not configured in this environment yet. You can still use{" "}
          <button
            type="button"
            onClick={() => onNavigate("gemini-tts")}
            className="font-semibold underline cursor-pointer"
          >
            Gemini TTS
          </button>{" "}
          and preview catalog voices in Voice Library right away.
        </div>
      )}

      {profile && !profile.email_verified && (
        <div className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Mail className="h-4 w-4 text-violet-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-violet-950">
                Email verification pending
              </p>
              <p className="mt-0.5 text-xs text-violet-800">
                Verify {profile.email} to unlock saving generated speech and personal voice profiles.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("profile")}
            className="min-h-[40px] rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Verify in Profile
          </button>
        </div>
      )}

      {/* Clean Tabular Summary Metrics */}
      <section
        aria-label="Workspace overview"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-violet-100 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Saved Audio</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {generations.length.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="rounded-2xl border border-violet-100 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Personal Voices</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {personalVoices.length.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="rounded-2xl border border-violet-100 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Gemini Catalog Voices</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {VOICE_CATALOG.length.toLocaleString("en-IN")}
          </p>
        </div>
      </section>

      {/* Dedicated Workspace Pages */}
      <section>
        <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
          Workspace Pages
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WORKSPACE_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="group flex flex-col justify-between rounded-2xl border border-violet-100 bg-white p-5 text-left hover:border-violet-300 hover:bg-violet-50/30 transition-colors duration-150 cursor-pointer"
              >
                <div>
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>

                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700">
                  <span>Open</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Audio Activity */}
      <section className="rounded-2xl border border-violet-100 bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Recent Audio
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("my-audio")}
            className="text-xs font-semibold text-violet-700 hover:text-violet-800 whitespace-nowrap cursor-pointer"
          >
            View All
          </button>
        </div>

        {generations.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-slate-800">
              No saved audio takes yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first voiceover in Voice Generation or test instantly with Gemini TTS.
            </p>
            <button
              type="button"
              onClick={() => onNavigate("voice-generation")}
              className="mt-4 min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Go to Voice Generation</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-violet-100">
            {generations.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {item.text_content}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                    {item.voice_name} · {item.language} · {item.emotion} ·{" "}
                    {new Date(item.created_at).toLocaleDateString("en-IN")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate("my-audio")}
                  className="min-h-[38px] rounded-lg border border-violet-200 px-3 text-xs font-semibold text-violet-700 hover:bg-violet-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
