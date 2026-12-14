import type { ReactNode } from "react";
import { CircleCheck, CircleExclamationPoint, Info, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type Tone = "info" | "success" | "warning";

const tones: Record<Tone, { box: string; icon: LucideIcon; iconClass: string }> = {
  info: { box: "border-ink/10 bg-white", icon: Info, iconClass: "text-ink" },
  success: { box: "border-status/30 bg-status-50", icon: CircleCheck, iconClass: "text-status-700" },
  warning: { box: "border-brand/25 bg-brand-50", icon: CircleExclamationPoint, iconClass: "text-brand-700" },
};

/** Aviso em linha (role="status" para leitores de tela). */
export function Notice({ tone = "info", title, children, action, className }: { tone?: Tone; title?: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  const { box, icon: Icon, iconClass } = tones[tone];
  return (
    <div role="status" className={cn("flex gap-3 rounded-2xl border p-4 text-sm", box, className)}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", iconClass)} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-ink/75">{children}</div>}
        {action && <div className="mt-2 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
