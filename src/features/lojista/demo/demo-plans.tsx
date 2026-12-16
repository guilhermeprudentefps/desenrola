"use client";

import { Check, CircleAlert, CreditCard, FlaskConical, Lock, Store } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { demoPlans } from "@/features/demo/data";
import { cn } from "@/lib/utils/cn";
import { useLojistaDemo } from "../lojista-demo-context";
import { demoAccess } from "./demo-access";

const money = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
const withPlan = ["Loja visível para motoboys na busca e nas oportunidades", "Publicar, editar e republicar oportunidades", "Buscar motoboys, ver perfis e fotos", "Ver a fila de interessados", "Solicitar contato por WhatsApp ou telefone"];
const always = ["Cadastrar e editar lojas, logo e fotos", "Encerrar oportunidades já publicadas", "Consultar histórico e notificações"];

/**
 * Planos e assinatura na demonstração (espelha /lojista/assinatura). A situação de cada loja é um
 * CENÁRIO demonstrativo: não há assinatura, cobrança nem checkout.
 */
export function DemoPlans() {
  const { stores, currentStore, hasPaidAccess } = useLojistaDemo();
  const paid = hasPaidAccess(currentStore.id);
  const access = demoAccess(currentStore);
  return (
    <>
      <PageHeader title="Planos e assinatura" description="Situação do plano de cada loja e planos disponíveis." />
      <div className="flex flex-col gap-6">
        <section className={cn("rounded-panel p-6 sm:p-8", paid ? "bg-ink text-white" : "border border-dashed border-ink/20 bg-white")}>
          <p className={cn("flex items-center gap-1.5 text-sm", paid ? "text-white/60" : "text-muted")}><FlaskConical className="size-3.5" aria-hidden /> Loja ativa · cenário demonstrativo</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-extrabold tracking-tight">{currentStore.name}</h2>
            {paid ? <Badge tone="success"><CreditCard className="size-3" aria-hidden /> Plano {currentStore.billing?.plan}</Badge> : <Badge>Sem assinatura</Badge>}
          </div>
          <p className={cn("mt-2 text-sm", paid ? "text-white/70" : "text-muted")}>
            {paid ? access.detail : "Loja oculta para motoboys. Publicar, buscar motoboys, ver interessados e solicitar contato estão bloqueados."}
          </p>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <CardTitle>Recursos</CardTitle>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Com assinatura ativa</p>
              <ul className="flex flex-col gap-2 text-sm">
                {withPlan.map((f) => (
                  <li key={f} className="flex gap-2">
                    {paid ? <Check className="mt-0.5 size-4 shrink-0 text-status-700" aria-hidden /> : <Lock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />}
                    <span className={paid ? "" : "text-ink/70"}>{f}{!paid && <span className="sr-only"> (bloqueado)</span>}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Sempre disponível</p>
              <ul className="flex flex-col gap-2 text-sm">
                {always.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-status-700" aria-hidden /> {f}</li>)}
              </ul>
            </div>
          </Card>

          <Card className="flex flex-col gap-4">
            <div>
              <CardTitle>Planos</CardTitle>
              <CardDescription>Os dois planos têm as mesmas funcionalidades; muda só a forma de pagamento.</CardDescription>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {demoPlans.map((p) => (
                <li key={p.code} className="flex flex-col gap-1 rounded-control border border-line p-4">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-2xl font-extrabold tracking-tight">{money(p.price)}</span>
                  <span className="text-xs text-muted">{p.months === 12 ? `por ano · equivale a ${money(p.price / 12)} por mês` : "por mês"}</span>
                </li>
              ))}
            </ul>
            <p className="flex gap-2 rounded-control bg-ice p-3 text-sm text-ink/80">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              O checkout está indisponível no momento. Nesta demonstração nenhuma assinatura é criada e nada é cobrado.
            </p>
          </Card>
        </div>

        <Card className="flex flex-col gap-4">
          <CardTitle className="flex items-center gap-2"><Store className="size-5 text-brand" aria-hidden /> Situação por loja (cenários)</CardTitle>
          <ul className="divide-y divide-line">
            {stores.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="font-medium">{s.name}</span>
                <span className="flex items-center gap-2">
                  {hasPaidAccess(s.id) ? <><Badge tone="success">Visível</Badge><span className="text-xs text-muted">{s.billing?.periodEndLabel}</span></> : <Badge>Oculta</Badge>}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">Use a faixa “Com assinatura / Sem assinatura” no topo para comparar os dois cenários.</p>
        </Card>
      </div>
    </>
  );
}
