import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/** Indicador numérico com rótulo. */
export function Stat({ icon: Icon, label, value, hint, tone = "light" }: { icon: LucideIcon; label: string; value: string | number; hint?: string; tone?: "light" | "brand" }) {
  return (
    <div className={cn("flex flex-col gap-3 rounded-card border p-4 sm:p-5", tone === "brand" ? "border-brand bg-brand text-white shadow-brand" : "border-line bg-white shadow-card")}>
      <span className={cn("grid size-10 place-items-center rounded-xl", tone === "brand" ? "bg-white/15" : "bg-brand-50 text-brand")}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div>
        <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">{value}</p>
        <p className={cn("text-sm font-medium", tone === "brand" ? "text-white/85" : "text-ink/80")}>{label}</p>
        {hint && <p className={cn("mt-0.5 text-xs", tone === "brand" ? "text-white/70" : "text-muted")}>{hint}</p>}
      </div>
    </div>
  );
}
