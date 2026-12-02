type LogoProps = { className?: string; showWordmark?: boolean };

/** A page with one highlighted line: the product in one picture. */
export function Logo({ className = "", showWordmark = true }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-7 flex-none" aria-hidden="true">
        <path d="M7 3h13l6 6v20H7z" fill="#17233B" />
        <path d="M20 3l6 6h-6z" fill="#3B4C70" />
        <rect x="11" y="14" width="11" height="4" fill="#FFE066" />
        <rect x="11" y="21" width="8" height="2" fill="#FFFFFF" opacity="0.7" />
      </svg>
      {showWordmark && <span className="font-serif text-[1.3rem] font-semibold tracking-tight text-ink">DocuMind</span>}
    </span>
  );
}
