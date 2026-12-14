import { cn } from "@/lib/utils/cn";

/** Símbolo oficial: letra "D" com traços de movimento. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-10", className)} aria-hidden>
      <rect width="48" height="48" rx="14" fill="#FF4D00" />
      <path d="M20 12h6.5C34 12 39 17 39 24s-5 12-12.5 12H20V12Zm6 6v12h.6c3.9 0 6.4-2.4 6.4-6s-2.5-6-6.4-6H26Z" fill="#fff" />
      <path d="M8 17h9M5 24h12M8 31h9" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className={cn("text-xl font-extrabold tracking-tight", tone === "light" ? "text-white" : "text-ink")}>
        DESENROLA
      </span>
    </span>
  );
}
