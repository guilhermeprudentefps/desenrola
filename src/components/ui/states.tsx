import type { ReactNode } from "react";
import { CircleExclamationPoint, Inbox, LoaderCircle, WifiOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function Spinner({ label = "Carregando", className }: { label?: string; className?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-2 text-muted", className)}>
      <LoaderCircle className="size-5 animate-spin text-brand" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-xl bg-ink/8", className)} />;
}

type StateProps = { title: string; description?: string; action?: ReactNode; icon?: LucideIcon; tone?: "neutral" | "danger"; className?: string };

function StateBlock({ title, description, action, icon: Icon = Inbox, tone = "neutral", className }: StateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-6 py-12 text-center", className)}>
      <span className={cn("grid size-14 place-items-center rounded-2xl", tone === "danger" ? "bg-danger-50 text-danger" : "bg-brand-50 text-brand")}>
        <Icon className="size-7" aria-hidden />
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function EmptyState(props: StateProps) {
  return <StateBlock {...props} />;
}

export function ErrorState(props: StateProps) {
  return <StateBlock icon={CircleExclamationPoint} tone="danger" {...props} />;
}

export function OfflineState(props: Partial<StateProps>) {
  return <StateBlock icon={WifiOff} title="Sem conexão" description="Verifique sua internet e tente novamente." tone="danger" {...props} />;
}

export function LoadingState({ label = "Carregando…" }: { label?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center py-16">
      <Spinner label={label} />
    </div>
  );
}
