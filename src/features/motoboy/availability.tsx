"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Power } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useMotoboyDemo } from "./motoboy-demo-context";

/** Chip da barra superior: mostra e alterna a disponibilidade. */
export function AvailabilityChip() {
  const { profile, setAvailable } = useMotoboyDemo();
  const on = profile.isAvailable;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setAvailable(!on)}
      className={cn(
        "inline-flex items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5 text-sm font-semibold transition-colors",
        on ? "bg-status-50 text-status-700 ring-1 ring-status/30" : "bg-ink/6 text-muted ring-1 ring-ink/10",
      )}
    >
      <span className={cn("relative grid size-6 place-items-center rounded-full", on ? "bg-status text-white" : "bg-muted/30 text-muted")}>
        {on && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-status/50" />}
        <Power className="relative size-3.5" aria-hidden />
      </span>
      {on ? "Disponível" : "Indisponível"}
    </button>
  );
}

/** Painel grande de disponibilidade (dashboard e página dedicada) — versão demonstrativa. */
export function AvailabilityPanel({ compact }: { compact?: boolean }) {
  const { profile, setAvailable } = useMotoboyDemo();
  return (
    <AvailabilityPanelView
      on={profile.isAvailable}
      onToggle={() => setAvailable(!profile.isAvailable)}
      changedLabel={profile.availabilityLabel}
      footer={compact && (
        <Link href="/demo/motoboy/disponibilidade" className="mt-6 inline-flex text-sm font-medium text-white/70 underline-offset-4 hover:text-white hover:underline">
          Entender como a disponibilidade funciona
        </Link>
      )}
    />
  );
}

type AvailabilityPanelViewProps = {
  on: boolean;
  onToggle: () => void;
  /** Ex.: "há 2 horas". */
  changedLabel?: string;
  pending?: boolean;
  footer?: ReactNode;
};

/** Visual do painel de disponibilidade (compartilhado entre a demonstração e a área real). */
export function AvailabilityPanelView({ on, onToggle, changedLabel, pending, footer }: AvailabilityPanelViewProps) {
  return (
    <section
      aria-labelledby="disp-titulo"
      className={cn(
        "relative isolate overflow-hidden rounded-panel p-6 text-white transition-colors duration-500 sm:p-8",
        on ? "bg-ink" : "bg-ink-700",
      )}
    >
      <div aria-hidden className={cn("absolute -right-20 -top-24 -z-10 size-72 rounded-full blur-3xl transition-colors duration-500", on ? "bg-status/35" : "bg-white/5")} />
      <div aria-hidden className="absolute inset-y-0 right-0 -z-10 hidden w-1/2 opacity-[0.07] sm:block [background:repeating-linear-gradient(-12deg,transparent_0_18px,white_18px_20px)]" />

      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/50">Sua disponibilidade</p>
          <h2 id="disp-titulo" className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">
            {on ? <>Você está <span className="text-status">disponível</span></> : <>Você está <span className="text-white/60">indisponível</span></>}
          </h2>
          <p className="mt-2 text-sm text-white/65">
            {on
              ? "Lojistas da sua região veem você como disponível na busca de motoboys."
              : "Seu perfil continua na busca, mas marcado como indisponível."}
            {changedLabel && <>{" "}Alterado {changedLabel}.</>}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="disp-titulo"
          onClick={onToggle}
          disabled={pending}
          aria-busy={pending || undefined}
          className={cn(
            "group relative h-20 w-40 disabled:cursor-wait disabled:opacity-80 shrink-0 rounded-full p-2 transition-colors duration-300 focus-visible:outline-white",
            on ? "bg-status" : "bg-white/15",
          )}
        >
          <span className="sr-only">{on ? "Ficar indisponível" : "Ficar disponível"}</span>
          <span aria-hidden className={cn("absolute inset-y-0 grid place-items-center text-xs font-bold uppercase tracking-wider", on ? "left-6 text-white" : "right-6 text-white/60")}>
            {on ? "On" : "Off"}
          </span>
          <span
            aria-hidden
            className={cn(
              "relative grid size-16 place-items-center rounded-full bg-white text-ink shadow-lg transition-transform duration-300 group-active:scale-95",
              on ? "translate-x-20" : "translate-x-0",
            )}
          >
            <Power className={cn("size-7", on ? "text-status-700" : "text-muted")} />
          </span>
        </button>
      </div>

      {footer}
    </section>
  );
}
