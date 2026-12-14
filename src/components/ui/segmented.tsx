"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type Option<T extends string> = { value: T; label: string; icon?: LucideIcon };

/** Controle segmentado (grupo de botões de rádio). */
export function Segmented<T extends string>({
  options, value, onChange, label, tone = "light", className,
}: { options: Option<T>[]; value: T; onChange: (v: T) => void; label: string; tone?: "light" | "dark"; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", tone === "dark" ? "bg-white/10" : "bg-ink/6", className)}>
      {options.map(({ value: v, label: l, icon: Icon }) => {
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(v)}
            className={cn(
              "inline-flex flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-all",
              active
                ? tone === "dark" ? "bg-brand text-white shadow-brand" : "bg-white text-ink shadow-card"
                : tone === "dark" ? "text-white/70 hover:text-white" : "text-muted hover:text-ink",
            )}
          >
            {Icon && <Icon className="size-4" aria-hidden />}
            {l}
          </button>
        );
      })}
    </div>
  );
}
