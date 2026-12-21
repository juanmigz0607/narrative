export function BrandIcon({
  size = "md",
  inverted = false,
}: {
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
}) {
  if (inverted && size === "lg") {
    // Large outlined translucent document icon with gold 4-point sparkle for the dark-blue auth branding panel
    return (
      <span
        className="relative inline-flex h-16 w-16 items-center justify-center"
        aria-hidden="true"
      >
        <svg className="h-16 w-16" viewBox="0 0 64 64" fill="none">
          <rect
            x="11"
            y="6"
            width="38"
            height="48"
            rx="6"
            fill="rgba(96, 165, 250, 0.16)"
            stroke="#BFDBFE"
            strokeWidth="2.75"
          />
          <line
            x1="20"
            y1="20"
            x2="40"
            y2="20"
            stroke="#DBEAFE"
            strokeWidth="2.75"
            strokeLinecap="round"
          />
          <line
            x1="20"
            y1="29"
            x2="40"
            y2="29"
            stroke="#DBEAFE"
            strokeWidth="2.75"
            strokeLinecap="round"
          />
          <line
            x1="20"
            y1="38"
            x2="32"
            y2="38"
            stroke="#DBEAFE"
            strokeWidth="2.75"
            strokeLinecap="round"
          />
          {/* Gold 4-point sparkle star */}
          <path
            d="M46 34L48.6 41.4L56 44L48.6 46.6L46 54L43.4 46.6L36 44L43.4 41.4L46 34Z"
            fill="#FACC15"
          />
          <path
            d="M55 31L56 33.8L58.8 34.8L56 35.8L55 38.6L54 35.8L51.2 34.8L54 33.8L55 31Z"
            fill="#FDE047"
          />
        </svg>
      </span>
    );
  }

  const dims =
    size === "lg"
      ? "h-11 w-11"
      : size === "sm"
        ? "h-8 w-8"
        : "h-9 w-9";

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${dims}`}
      aria-hidden="true"
    >
      <svg className="h-full w-full" viewBox="0 0 36 36" fill="none">
        <rect x="3" y="2" width="26" height="31" rx="5" fill="#1D5CE5" />
        <path d="M22 2L29 9H24C22.8954 9 22 8.10457 22 7V2Z" fill="#60A5FA" />
        <line
          x1="9"
          y1="14"
          x2="22"
          y2="14"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <line
          x1="9"
          y1="19.5"
          x2="22"
          y2="19.5"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <line
          x1="9"
          y1="25"
          x2="17"
          y2="25"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M27.5 21L29.1 25.4L33.5 27L29.1 28.6L27.5 33L25.9 28.6L21.5 27L25.9 25.4L27.5 21Z"
          fill="#FACC15"
        />
      </svg>
    </span>
  );
}
