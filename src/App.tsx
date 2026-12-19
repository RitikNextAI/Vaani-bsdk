import { useCallback, useEffect, useState } from "react";
import { AppShell } from "./components/AppShell";
import { AuthPage } from "./components/AuthPage";
import { DashboardPage } from "./components/DashboardPage";
import { GeminiTtsPage } from "./components/GeminiTtsPage";
import { LandingPage } from "./components/LandingPage";
import { MyAudioPage } from "./components/MyAudioPage";
import { ProfilePage } from "./components/ProfilePage";
import { VoiceLibraryPage } from "./components/VoiceLibraryPage";
import { VoiceStudioPage } from "./components/VoiceStudioPage";
import { VOICE_CATALOG } from "./data/catalog";
import { fetchPublicConfig, getSupabaseClient } from "./lib/supabase";
import type {
  EmotionId,
  GenerationRecord,
  LanguageCode,
  PageId,
  PersonalVoice,
  PublicRuntimeConfig,
  UserProfile,
  VoiceCatalogItem,
} from "./types/vaani";

const ROUTE_PATHS: Record<PageId, string> = {
  landing: "/",
  home: "/",
  "creator-account": "/creator-account",
  signup: "/creator-account",
  login: "/login",
  dashboard: "/dashboard",
  "voice-generation": "/voice-generation",
  studio: "/voice-generation",
  "gemini-tts": "/gemini-tts",
  "voice-library": "/voice-library",
  library: "/voice-library",
  "my-audio": "/my-audio",
  audio: "/my-audio",
  profile: "/profile",
  pricing: "/dashboard",
  admin: "/dashboard",
};

function pathToPage(pathname: string): PageId {
  const clean = pathname.replace(/\/+$/, "") || "/";
  switch (clean) {
    case "/":
      return "landing";
    case "/creator-account":
    case "/signup":
      return "creator-account";
    case "/login":
      return "login";
    case "/dashboard":
      return "dashboard";
    case "/voice-generation":
    case "/studio":
      return "voice-generation";
    case "/gemini-tts":
      return "gemini-tts";
    case "/voice-library":
    case "/library":
      return "voice-library";
    case "/my-audio":
    case "/audio":
      return "my-audio";
    case "/profile":
      return "profile";
    default:
      return "landing";
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>(() => {
    if (window.location.hash.includes("type=recovery")) {
      return "login";
    }
    return pathToPage(window.location.pathname);
  });

  const [selectedVoice, setSelectedVoice] = useState<VoiceCatalogItem>(VOICE_CATALOG[0]);
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageCode>("Hinglish");
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionId>("Calm");

  const [runtimeConfig, setRuntimeConfig] = useState<PublicRuntimeConfig | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [generations, setGenerations] = useState<GenerationRecord[]>([]);
  const [personalVoices, setPersonalVoices] = useState<PersonalVoice[]>([]);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState<boolean>(() =>
    window.location.hash.includes("type=recovery")
  );

  const navigate = useCallback((page: PageId, replace = false) => {
    const normalized =
      page === "home"
        ? "landing"
        : page === "signup"
          ? "creator-account"
          : page === "studio"
            ? "voice-generation"
            : page === "library"
              ? "voice-library"
              : page === "audio"
                ? "my-audio"
                : page;

    const targetPath = ROUTE_PATHS[normalized] || "/";
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({}, "", targetPath);
      } else {
        window.history.pushState({}, "", targetPath);
      }
    }
    setActivePage(normalized);
    window.scrollTo({ top: 0 });
  }, []);

  const loadAccountData = useCallback(async (token: string) => {
    const headers = { Authorization: `Bearer ${token}` };
    const [meRes, voicesRes] = await Promise.all([
      fetch("/api/me", { headers }),
      fetch("/api/voices/personal", { headers }),
    ]);

    if (meRes.ok) {
      const meData = await meRes.json();
      setProfile(meData.profile ?? null);
      setGenerations(meData.generations ?? []);
    }
    if (voicesRes.ok) {
      const vData = await voicesRes.json();
      setPersonalVoices(vData.voices ?? []);
    }
  }, []);

  const clearAccountState = useCallback(() => {
    setAccessToken(null);
    setProfile(null);
    setGenerations([]);
    setPersonalVoices([]);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setActivePage(pathToPage(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    let active = true;
    let subscriptionCleanup: (() => void) | undefined;

    (async () => {
      try {
        const cfg = await fetchPublicConfig();
        if (!active) return;
        setRuntimeConfig(cfg);

        const supabase = await getSupabaseClient();
        if (!supabase || !active) return;

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.access_token && active) {
          setAccessToken(session.access_token);
          loadAccountData(session.access_token);
        }

        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((event, nextSession) => {
          if (!active) return;
          if (event === "PASSWORD_RECOVERY") {
            setPasswordRecoveryMode(true);
            navigate("login", true);
          }
          if (nextSession?.access_token) {
            setAccessToken(nextSession.access_token);
            loadAccountData(nextSession.access_token);
            if (event === "SIGNED_IN") {
              const current = pathToPage(window.location.pathname);
              if (current === "login" || current === "creator-account") {
                navigate("dashboard", true);
              }
            }
          } else if (event === "SIGNED_OUT") {
            clearAccountState();
          }
        });

        subscriptionCleanup = () => subscription.unsubscribe();
      } catch {
        // Keep public landing and Gemini TTS usable if optional services are unreachable
      }
    })();

    return () => {
      active = false;
      subscriptionCleanup?.();
    };
  }, [clearAccountState, loadAccountData, navigate]);

  const handleLogout = async () => {
    const supabase = await getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    clearAccountState();
    navigate("landing");
  };

  const handleSelectVoiceForStudio = (
    voice: VoiceCatalogItem,
    language: LanguageCode,
    emotion: EmotionId
  ) => {
    setSelectedVoice(voice);
    setSelectedLanguage(language);
    setSelectedEmotion(emotion);
    navigate("voice-generation");
  };

  if (activePage === "landing" || activePage === "home") {
    return (
      <LandingPage
        onCreatorAccount={() => navigate("creator-account")}
        onLogin={() => navigate("login")}
      />
    );
  }

  if (
    activePage === "creator-account" ||
    activePage === "signup" ||
    activePage === "login"
  ) {
    return (
      <AuthPage
        initialMode={
          activePage === "creator-account" || activePage === "signup"
            ? "creator-account"
            : "login"
        }
        recoveryMode={passwordRecoveryMode}
        supabaseConfigured={Boolean(runtimeConfig?.supabaseConfigured)}
        profile={profile}
        onNavigate={navigate}
        onAuthSuccess={() => {
          if (accessToken) loadAccountData(accessToken);
        }}
        onLogout={handleLogout}
        onRecoveryComplete={() => {
          setPasswordRecoveryMode(false);
          navigate("dashboard");
        }}
      />
    );
  }

  return (
    <AppShell
      activePage={activePage}
      profile={profile}
      onNavigate={navigate}
      onLogout={handleLogout}
    >
      {activePage === "dashboard" && (
        <DashboardPage
          profile={profile}
          generations={generations}
          personalVoices={personalVoices}
          supabaseConfigured={Boolean(runtimeConfig?.supabaseConfigured)}
          onNavigate={navigate}
        />
      )}

      {(activePage === "voice-generation" || activePage === "studio") && (
        <VoiceStudioPage
          accessToken={accessToken}
          profile={profile}
          personalVoices={personalVoices}
          generations={generations}
          initialVoice={selectedVoice}
          initialLanguage={selectedLanguage}
          initialEmotion={selectedEmotion}
          onRequireAuth={() => navigate("login")}
          onNavigate={navigate}
          onGenerationCreated={(gen, newBalance) => {
            setGenerations((prev) => [
              gen,
              ...prev.filter((item) => item.id !== gen.id),
            ]);
            setProfile((prev) =>
              prev ? { ...prev, credits_balance: newBalance } : prev
            );
            if (accessToken) loadAccountData(accessToken);
          }}
        />
      )}

      {activePage === "gemini-tts" && (
        <GeminiTtsPage
          initialVoice={selectedVoice}
          initialLanguage={selectedLanguage}
          initialEmotion={selectedEmotion}
        />
      )}

      {(activePage === "voice-library" || activePage === "library") && (
        <VoiceLibraryPage
          accessToken={accessToken}
          profile={profile}
          personalVoices={personalVoices}
          onRequireAuth={() => navigate("login")}
          onVoicesChanged={() => {
            if (accessToken) loadAccountData(accessToken);
          }}
          onSelectForStudio={handleSelectVoiceForStudio}
        />
      )}

      {(activePage === "my-audio" || activePage === "audio") && (
        <MyAudioPage
          accessToken={accessToken}
          profile={profile}
          generations={generations}
          onRequireAuth={() => navigate("login")}
          onNavigate={navigate}
          onDeleted={(id) =>
            setGenerations((prev) => prev.filter((item) => item.id !== id))
          }
        />
      )}

      {activePage === "profile" && (
        <ProfilePage
          accessToken={accessToken}
          profile={profile}
          onRequireAuth={() => navigate("login")}
          onProfileUpdated={() => {
            if (accessToken) loadAccountData(accessToken);
          }}
          onSignedOut={() => {
            clearAccountState();
            navigate("landing");
          }}
        />
      )}
    </AppShell>
  );
}
