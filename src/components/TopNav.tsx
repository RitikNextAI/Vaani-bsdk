import {
  Crown,
  Home,
  LogIn,
  LogOut,
  Menu,
  Mic2,
  User,
  X,
} from "lucide-react";
import { useState } from "react";
import type { PageId } from "../types/vaani";

export function VaaniLogo({ size = "sm" }: { size?: "sm" | "lg" }) {
  const boxClass = size === "lg" ? "h-12 w-12 rounded-2xl" : "h-8 w-8 rounded-lg";
  const svgClass = size === "lg" ? "h-6 w-6" : "h-4 w-4";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center bg-indigo-600 text-white ${boxClass}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        className={svgClass}
      >
        <path d="M5 10v4" />
        <path d="M9.5 6v12" />
        <path d="M14.5 8v8" />
        <path d="M19 10.5v3" />
      </svg>
    </span>
  );
}

interface TopNavProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onScrollToFeatures?: () => void;
  userEmail: string | null;
  onLogout: () => void;
}

export function TopNav({
  activePage,
  onNavigate,
  userEmail,
  onLogout,
}: TopNavProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    setDrawerOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-14 lg:h-16 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Logo + Vaani AI */}
          <button
            type="button"
            onClick={() => handleSelect("home")}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-lg"
          >
            <VaaniLogo size="sm" />
            <span>Vaani AI</span>
          </button>

          {/* Zone 2: Clean single-line links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => handleSelect("home")}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                activePage === "home"
                  ? "text-slate-900 font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Home
              {activePage === "home" && (
                <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-indigo-600" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelect("studio")}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                activePage === "studio"
                  ? "text-slate-900 font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Voice Studio
              {activePage === "studio" && (
                <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-indigo-600" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelect("pricing")}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                activePage === "pricing"
                  ? "text-slate-900 font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Premium
              {activePage === "pricing" && (
                <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-indigo-600" />
              )}
            </button>

            {userEmail ? (
              <button
                type="button"
                onClick={() => handleSelect("profile")}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  activePage === "profile"
                    ? "text-slate-900 font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Account
                {activePage === "profile" && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-indigo-600" />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSelect("login")}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  activePage === "login"
                    ? "text-slate-900 font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Login
                {activePage === "login" && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-indigo-600" />
                )}
              </button>
            )}
          </nav>

          {/* Zone 3: Single CTA + mobile menu toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect(userEmail ? "studio" : "signup")}
              className="hidden lg:inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
            >
              {userEmail ? "Open Studio" : "Get Started"}
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="lg:hidden inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors duration-150 cursor-pointer"
            >
              {drawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/25 lg:hidden">
          <div className="w-full max-w-xs border-l border-slate-200 bg-white p-5 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <span className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900">
                  <VaaniLogo size="sm" />
                  <span>Vaani AI</span>
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav aria-label="Mobile Menu Links" className="mt-4 space-y-1">
                <button
                  type="button"
                  onClick={() => handleSelect("home")}
                  className={`w-full min-h-[44px] flex items-center gap-3 rounded-lg px-3 text-sm font-medium cursor-pointer ${
                    activePage === "home"
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Home className="h-4 w-4" />
                  <span>Home</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelect("studio")}
                  className={`w-full min-h-[44px] flex items-center gap-3 rounded-lg px-3 text-sm font-medium cursor-pointer ${
                    activePage === "studio"
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Mic2 className="h-4 w-4" />
                  <span>Voice Studio</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelect("pricing")}
                  className={`w-full min-h-[44px] flex items-center gap-3 rounded-lg px-3 text-sm font-medium cursor-pointer ${
                    activePage === "pricing"
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Crown className="h-4 w-4" />
                  <span>Premium</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelect(userEmail ? "profile" : "login")}
                  className={`w-full min-h-[44px] flex items-center gap-3 rounded-lg px-3 text-sm font-medium cursor-pointer ${
                    activePage === (userEmail ? "profile" : "login")
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {userEmail ? <User className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                  <span>{userEmail ? "Account" : "Login"}</span>
                </button>
              </nav>
            </div>

            {userEmail ? (
              <div className="space-y-2 border-t border-slate-200 pt-4">
                <p className="text-xs text-slate-500 truncate">{userEmail}</p>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onLogout();
                  }}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleSelect("signup")}
                className="w-full min-h-[44px] rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Get Started
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 border-t border-slate-200 bg-white/95 backdrop-blur-sm"
      >
        <div className="grid h-full grid-cols-4 items-center">
          {[
            { id: "home" as PageId, label: "Home", icon: Home },
            { id: "studio" as PageId, label: "Studio", icon: Mic2 },
            { id: "pricing" as PageId, label: "Premium", icon: Crown },
            userEmail
              ? { id: "profile" as PageId, label: "Account", icon: User }
              : { id: "login" as PageId, label: "Login", icon: LogIn },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activePage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelect(tab.id)}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                  isActive ? "text-indigo-600" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
