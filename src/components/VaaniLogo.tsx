interface VaaniLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

export function VaaniLogo({ size = "sm", showText = false }: VaaniLogoProps) {
  const boxClass =
    size === "lg"
      ? "h-16 w-16 rounded-[20px] shadow-sm shadow-violet-200/80"
      : size === "md"
        ? "h-10 w-10 rounded-xl"
        : "h-8 w-8 rounded-lg";

  const svgClass =
    size === "lg" ? "h-8 w-8" : size === "md" ? "h-5 w-5" : "h-4 w-4";

  const textClass =
    size === "lg" ? "text-3xl sm:text-4xl" : size === "md" ? "text-xl" : "text-lg";

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-violet-600 to-purple-500 text-white ${boxClass}`}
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
      {showText && (
        <span
          className={`font-display font-bold tracking-tight text-slate-900 ${textClass}`}
        >
          Vaani AI
        </span>
      )}
    </span>
  );
}
