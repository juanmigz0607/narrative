export function BrandIcon({
  size = "md",
  inverted = false,
}: {
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
}) {
  const dims =
    size === "lg"
      ? "h-12 w-12 rounded-2xl"
      : size === "sm"
        ? "h-8 w-8 rounded-lg"
        : "h-9 w-9 rounded-xl";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${dims} ${
        inverted
          ? "bg-white/15 text-white ring-1 ring-white/25"
          : "bg-gradient-to-br from-blue-600 to-blue-800 text-white shadow-xs"
      }`}
      aria-hidden="true"
    >
      <svg
        className={size === "lg" ? "h-6 w-6" : "h-5 w-5"}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="8" y1="13" x2="14" y2="13" />
        <line x1="8" y1="17" x2="12" y2="17" />
        <path
          d="M18.5 13.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"
          fill="#FACC15"
          stroke="#FACC15"
          strokeWidth="0.6"
        />
      </svg>
    </span>
  );
}
