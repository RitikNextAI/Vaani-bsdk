import {
  AudioLines,
  FolderOpen,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Mic2,
  User,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import type { PageId, UserProfile } from "../types/vaani";
import { VaaniLogo } from "./VaaniLogo";

interface AppShellProps {
  activePage: PageId;
  profile: UserProfile | null;
  onNavigate: (page: PageId) => void;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: PageId; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard },
  { id: "voice-generation", label: "Voice Generation", shortLabel: "Generate", icon: Mic2 },
  { id: "gemini-tts", label: "Gemini TTS", shortLabel: "Gemini", icon: AudioLines },
  { id: "voice-library", label: "Voice Library", shortLabel: "Voices", icon: Library },
  { id: "my-audio", label: "My Audio", shortLabel: "Audio", icon: FolderOpen },
  { id: "profile", label: "Profile", shortLabel: "Profile", icon: User },
];

const MOBILE_TABS: PageId[] = [
  "dashboard",
  "voice-generation",
  "gemini-tts",
  "voice-library",
  "my-audio",
];

export function AppShell({
  activePage,
  profile,
  onNavigate,
  onLogout,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((item) => item.id === activePage);

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF9FD] text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-violet-100 bg-white">
        <div className="flex h-16 items-center px-6 border-b border-violet-100/80">
          <button
            type="button"
            onClick={() => handleSelect("dashboard")}
            className="cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
          >
            <VaaniLogo size="sm" showText />
          </button>
        </div>

        <nav aria-label="Workspace Navigation" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full min-h-[42px] flex items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-violet-50 text-violet-700 font-semibold"
                    : "text-slate-600 hover:bg-violet-50/50 hover:text-slate-900"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-violet-600" : "text-slate-400"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-violet-100 p-4 space-y-3">
          {profile ? (
            <>
              <div className="px-1 min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {profile.full_name || "Creator"}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{profile.email}</p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-violet-50 hover:text-violet-700 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleSelect("login")}
              className="w-full min-h-[40px] rounded-xl bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700 transition-colors cursor-pointer"
            >
              Login
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-40 h-14 border-b border-violet-100 bg-white/95 backdrop-blur-sm">
        <div className="flex h-full items-center justify-between px-4">
          <button
            type="button"
            onClick={() => handleSelect("dashboard")}
            className="cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
          >
            <VaaniLogo size="sm" showText />
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-700 hover:bg-violet-50 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-end bg-slate-900/25">
          <div className="w-full max-w-xs bg-white h-full border-l border-violet-100 p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-violet-100">
                <VaaniLogo size="sm" showText />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-violet-50 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav aria-label="Mobile Drawer Links" className="mt-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`w-full min-h-[44px] flex items-center gap-3 rounded-xl px-3 text-sm font-medium cursor-pointer ${
                        active
                          ? "bg-violet-50 text-violet-700 font-semibold"
                          : "text-slate-700 hover:bg-violet-50/50"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-violet-100 pt-4 space-y-2.5">
              {profile ? (
                <>
                  <p className="text-xs text-slate-500 truncate px-1">{profile.email}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onLogout();
                    }}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSelect("login")}
                  className="w-full min-h-[44px] rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                >
                  Login
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Region */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Desktop Contextual Header Bar */}
        <div className="hidden lg:flex h-16 items-center justify-between border-b border-violet-100 bg-white/80 backdrop-blur-sm px-8 sticky top-0 z-30">
          <p className="font-display text-sm font-semibold text-slate-900">
            {activeNav?.label || "Vaani AI"}
          </p>
          <button
            type="button"
            onClick={() => handleSelect("profile")}
            className="inline-flex items-center gap-2 rounded-xl border border-violet-100 bg-[#FAF9FD] px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-violet-200 hover:text-violet-700 transition-colors cursor-pointer"
          >
            <User className="h-3.5 w-3.5 text-violet-600" />
            <span className="max-w-[180px] truncate">
              {profile ? profile.full_name || profile.email : "Guest Session"}
            </span>
          </button>
        </div>

        <div className="flex-1 pb-20 lg:pb-10">{children}</div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 border-t border-violet-100 bg-white/95 backdrop-blur-sm"
      >
        <div className="grid h-full grid-cols-5 items-center">
          {MOBILE_TABS.map((tabId) => {
            const item = NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = activePage === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => handleSelect(tabId)}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                  active ? "text-violet-700" : "text-slate-500"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
