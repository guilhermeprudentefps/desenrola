"use client";

import Link from "next/link";
import { Bell, CreditCard, EyeOff, FlaskConical, LogOut } from "lucide-react";
import { demoMerchant } from "@/features/demo/data";
import { cn } from "@/lib/utils/cn";
import { useLojistaDemo } from "../lojista-demo-context";

/** Raiz da demonstração pública do lojista (sem login, dados fictícios, estado só no navegador). */
export const DEMO_ROOT = "/demo/lojista";
export const demoHref = (path = "") => `${DEMO_ROOT}${path}`;

export function DemoTagBadge() {
  return (
    <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-dashed border-brand/60 bg-brand-50 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-wide text-brand-700">
      <FlaskConical className="size-3" aria-hidden /> Demonstração
    </span>
  );
}

export function DemoBell() {
  const { unread } = useLojistaDemo();
  return (
    <Link href={demoHref("/notificacoes")} aria-label={unread ? `Notificações: ${unread} não lidas` : "Notificações"} className="relative grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-ink/5">
      <Bell className="size-5" aria-hidden />
      {unread > 0 && <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[0.6rem] font-bold leading-4 text-white">{unread}</span>}
    </Link>
  );
}

export function DemoAccount() {
  return (
    <div className="mb-1 min-w-0">
      <p className="truncate text-sm font-semibold">{demoMerchant.fullName}</p>
      <p className="truncate text-xs text-muted">Conta fictícia · sem login</p>
    </div>
  );
}

export function DemoExit() {
  return (
    <Link href="/" className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink">
      <LogOut className="size-4" aria-hidden /> Sair da demonstração
    </Link>
  );
}

/**
 * Faixa fixa da demonstração: deixa claro que tudo é fictício e permite comparar os dois
 * cenários comerciais trocando a loja ativa (uma com assinatura, outra sem). Nada é cobrado.
 */
export function DemoScenarioBar() {
  const { stores, currentStore, selectStore, hasPaidAccess } = useLojistaDemo();
  const paidStore = stores.find((s) => hasPaidAccess(s.id));
  const unpaidStore = stores.find((s) => !hasPaidAccess(s.id));
  const paid = hasPaidAccess(currentStore.id);
  const option = (target: typeof paidStore, label: string, Icon: typeof CreditCard) => {
    if (!target) return null;
    const active = target.id === currentStore.id;
    return (
      <button
        type="button"
        onClick={() => selectStore(target.id)}
        aria-pressed={active}
        className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors", active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink/80 hover:border-ink/40")}
      >
        <Icon className="size-3.5" aria-hidden /> {label}
      </button>
    );
  };
  return (
    <section aria-label="Cenário da demonstração" className="mb-6 flex flex-col gap-3 rounded-card border border-dashed border-brand/40 bg-brand-50/60 p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
      <p className="flex items-start gap-2.5 text-ink/80">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
        <span>
          <strong className="font-semibold text-ink">Demonstração com dados fictícios.</strong>{" "}
          Nada é salvo nem enviado; ao recarregar, tudo volta ao início. Cenário atual: <strong className="font-semibold text-ink">{paid ? "loja com assinatura" : "loja sem assinatura"}</strong>.
        </span>
      </p>
      <div className="flex shrink-0 flex-wrap gap-2" role="group" aria-label="Trocar cenário">
        {option(paidStore, "Com assinatura", CreditCard)}
        {option(unpaidStore, "Sem assinatura", EyeOff)}
      </div>
    </section>
  );
}
