import { VaaniLogo } from "./VaaniLogo";

interface LandingPageProps {
  onCreatorAccount: () => void;
  onLogin: () => void;
}

/**
 * First landing page intentionally contains ONLY:
 * 1. Vaani AI logo and brand name
 * 2. Creator Account button
 * 3. Login button
 */
export function LandingPage({ onCreatorAccount, onLogin }: LandingPageProps) {
  return (
    <main className="min-h-screen w-full flex items-center justify-center bg-gradient-to-b from-white via-[#F6F3FF] to-[#EDE8FB] px-6 py-12">
      <div className="vaani-enter w-full max-w-sm flex flex-col items-center text-center">
        <div className="flex flex-col items-center gap-4">
          <VaaniLogo size="lg" />
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900">
            Vaani AI
          </h1>
        </div>

        <div className="mt-10 w-full flex flex-col gap-3">
          <button
            type="button"
            onClick={onCreatorAccount}
            className="w-full min-h-[50px] inline-flex items-center justify-center rounded-xl bg-violet-600 px-6 py-3 text-sm sm:text-base font-semibold text-white shadow-sm shadow-violet-200 hover:bg-violet-700 transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
          >
            Creator Account
          </button>

          <button
            type="button"
            onClick={onLogin}
            className="w-full min-h-[50px] inline-flex items-center justify-center rounded-xl border border-violet-200 bg-white px-6 py-3 text-sm sm:text-base font-semibold text-violet-700 hover:bg-violet-50 hover:border-violet-300 transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
          >
            Login
          </button>
        </div>
      </div>
    </main>
  );
}
