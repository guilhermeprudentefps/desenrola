import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

type Tone = "neutral" | "brand" | "success" | "danger" | "dark";

const tones: Record<Tone, string> = {
  neutral: "bg-ink/5 text-ink",
  brand: "bg-brand-50 text-brand-700",
  success: "bg-status-50 text-status-700",
  danger: "bg-danger-50 text-danger",
  dark: "bg-ink text-white",
};

export function Badge({ tone = "neutral", className, ...rest }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn("inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", tones[tone], className)}
      {...rest}
    />
  );
}

/** Status sempre com texto + cor (não depende só de cor — acessibilidade). */
export function StatusBadge({ active, activeLabel, inactiveLabel }: { active: boolean; activeLabel: string; inactiveLabel: string }) {
  return (
    <Badge tone={active ? "success" : "neutral"}>
      <span aria-hidden className={cn("size-2 rounded-full", active ? "bg-status" : "bg-muted")} />
      {active ? activeLabel : inactiveLabel}
    </Badge>
  );
}
