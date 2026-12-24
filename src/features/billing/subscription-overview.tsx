import Link from "next/link";
import { Check, CircleAlert, CreditCard, Lock, Receipt, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { cn } from "@/lib/utils/cn";

type Tone = "success" | "neutral" | "brand" | "danger";
const subStatus: Record<string, { label: string; tone: Tone }> = {
  ativa: { label: "Ativa", tone: "success" }, pendente: { label: "Pendente", tone: "neutral" }, inadimplente: { label: "Inadimplente", tone: "danger" },
  cancelada: { label: "Cancelada", tone: "neutral" }, expirada: { label: "Expirada", tone: "neutral" },
};
const payStatus: Record<string, string> = { pendente: "Pendente", confirmado: "Confirmado", falhou: "Falhou", estornado: "Estornado", cancelado: "Cancelado", em_revisao: "Em revisão" };
const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const fmtDate = (v: string | null) => (v ? date.format(new Date(v)) : "—");
const money = (v: number, currency = "BRL") => new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(Number(v));

export type StoreCoverage = { id: string; name: string; paid: boolean; accessStatus: "confirmed" | "unavailable"; plan: string | null; periodEnd: string | null; demoUntil: string | null; trialUntil: string | null };
const trialFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
/** Teste gratuito: acesso sem plano (assinatura, quando existe, tem precedência na exibição). */
const inTrial = (s: StoreCoverage) => s.paid && !s.plan && Boolean(s.trialUntil);
export type BillingData = {
  subscriptions: { id: string; store_id: string | null; plan: string; price: number; status: string; current_period_end: string | null; cancel_at_period_end: boolean; created_at: string }[];
  plans: { code: string; name: string; price: number; billing_interval_months: number }[];
  history: { id: number; subscription_id: string; from_status: string | null; to_status: string; changed_at: string }[];
  payments: { id: string; subscription_id: string; amount: number; currency: string; status: string; due_at: string | null; paid_at: string | null; created_at: string }[];
};

/** Recursos reais conforme as regras do banco (store_has_paid_access). */
const withPlan = ["Loja visível para motoboys na busca e nas oportunidades", "Publicar, editar e republicar oportunidades", "Buscar motoboys, ver perfis e fotos", "Ver a fila de interessados", "Solicitar contato por WhatsApp ou telefone"];
const always = ["Cadastrar e editar lojas, logo e fotos", "Encerrar oportunidades já publicadas", "Consultar histórico e notificações"];

/** Situação do plano (somente leitura). Apresentacional: recebe os dados já lidos no servidor. */
export function SubscriptionOverview({ stores, currentStoreId, data }: { stores: StoreCoverage[]; currentStoreId: string; data: BillingData }) {
  const current = stores.find((s) => s.id === currentStoreId) ?? stores[0];
  const storeName = (id: string | null) => (id ? stores.find((s) => s.id === id)?.name ?? "Loja" : "Todas as lojas da conta");
  const needsAttention = data.subscriptions.filter((s) => s.status === "inadimplente" || (s.status === "ativa" && s.cancel_at_period_end));

  return (
    <div className="flex flex-col gap-6">
      {current && (
        <section className={cn("rounded-panel p-6 sm:p-8", current.paid ? "bg-ink text-white" : "border border-dashed border-ink/20 bg-white")}>
          <p className={cn("text-sm", current.paid ? "text-white/60" : "text-muted")}>Loja ativa</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-extrabold tracking-tight">{current.name}</h2>
            {current.accessStatus !== "confirmed"
              ? <Badge tone="brand">Acesso não confirmado</Badge>
              : inTrial(current)
              ? <Badge tone="brand">Teste gratuito</Badge>
              : current.paid && !current.plan && current.demoUntil
              ? <Badge tone="brand">Demonstração</Badge>
              : current.paid ? <Badge tone="success"><CreditCard className="size-3" aria-hidden /> Plano {current.plan}</Badge> : <Badge>Sem assinatura</Badge>}
          </div>
          <p className={cn("mt-2 text-sm", current.paid ? "text-white/70" : "text-muted")}>
            {current.accessStatus !== "confirmed"
              ? "Não foi possível confirmar o estado de acesso neste momento. Tente novamente mais tarde."
              : inTrial(current)
              ? `Funções pagas liberadas gratuitamente até ${trialFmt.format(new Date(current.trialUntil!))} (horário de Brasília). Não é uma assinatura e nada é cobrado. O selo e a prioridade de Assinante Anual são exclusivos do plano anual. Para continuar depois dessa data, assine um dos planos abaixo.`
              : current.paid && !current.plan && current.demoUntil
              ? `Funções pagas liberadas para demonstração até ${fmtDate(current.demoUntil)}. Não é uma assinatura e nada é cobrado.`
              : current.paid ? `Acesso liberado até ${fmtDate(current.periodEnd)}.` : "Loja oculta para motoboys. Publicar, buscar motoboys, ver interessados e solicitar contato estão bloqueados."}
          </p>
        </section>
      )}

      {needsAttention.map((s) => (
        <Notice key={s.id} tone="warning" title={s.status === "inadimplente" ? "Pagamento pendente" : "Renovação cancelada"}>
          {s.status === "inadimplente"
            ? `A assinatura de ${storeName(s.store_id)} está inadimplente. O acesso pago fica suspenso até a regularização.`
            : `A assinatura de ${storeName(s.store_id)} não será renovada e termina em ${fmtDate(s.current_period_end)}.`}
        </Notice>
      ))}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <CardTitle>Recursos</CardTitle>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Com assinatura ativa</p>
            <ul className="flex flex-col gap-2 text-sm">
              {withPlan.map((f) => (
                <li key={f} className="flex gap-2">
                  {current?.paid ? <Check className="mt-0.5 size-4 shrink-0 text-status-700" aria-hidden /> : <Lock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />}
                  <span className={current?.paid ? "" : "text-ink/70"}>{f}{!current?.paid && <span className="sr-only"> (bloqueado)</span>}</span>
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
          {data.plans.length === 0 ? (
            <p className="text-sm text-muted">Catálogo de planos indisponível no momento.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {data.plans.map((p) => (
                <li key={p.code} className="flex flex-col gap-1 rounded-control border border-line p-4">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-2xl font-extrabold tracking-tight">{money(p.price)}</span>
                  <span className="text-xs text-muted">{p.billing_interval_months === 12 ? `por ano · equivale a ${money(Number(p.price) / 12)} por mês` : "por mês"}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="flex gap-2 rounded-control bg-ice p-3 text-sm text-ink/80">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            O checkout está indisponível no momento. Nenhuma cobrança é feita por aqui.
          </p>
        </Card>
      </div>

      <Card className="flex flex-col gap-4">
        <CardTitle className="flex items-center gap-2"><Store className="size-5 text-brand" aria-hidden /> Situação por loja</CardTitle>
        <ul className="divide-y divide-line">
          {stores.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span className="font-medium">{s.name}</span>
              <span className="flex items-center gap-2">
                {s.accessStatus !== "confirmed"
                  ? <Badge tone="brand">Acesso não confirmado</Badge>
                  : s.paid ? <><Badge tone="success">Visível</Badge><span className="text-xs text-muted">{inTrial(s) ? `teste gratuito até ${trialFmt.format(new Date(s.trialUntil!))}` : !s.plan && s.demoUntil ? `demonstração até ${fmtDate(s.demoUntil)}` : `até ${fmtDate(s.periodEnd)}`}</span></> : <Badge>Oculta</Badge>}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <CardTitle>Assinaturas</CardTitle>
          {data.subscriptions.length === 0 ? (
            <p className="text-sm text-muted">Você ainda não tem assinaturas.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {data.subscriptions.map((s) => {
                const st = subStatus[s.status] ?? { label: s.status, tone: "neutral" as Tone };
                return (
                  <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                    <span>
                      <span className="block font-semibold">{s.plan === "anual" ? "Anual" : "Mensal"} · {money(s.price)}</span>
                      <span className="text-xs text-muted">{storeName(s.store_id)} · desde {fmtDate(s.created_at)}{s.current_period_end ? ` · até ${fmtDate(s.current_period_end)}` : ""}</span>
                    </span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
          {data.history.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-ink/80">Histórico de status ({data.history.length})</summary>
              <ul className="mt-2 flex flex-col gap-1 text-xs text-muted">
                {data.history.map((h) => (
                  <li key={h.id}>{fmtDate(h.changed_at)}: {h.from_status ? (subStatus[h.from_status]?.label ?? h.from_status) : "início"} → {subStatus[h.to_status]?.label ?? h.to_status}</li>
                ))}
              </ul>
            </details>
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <CardTitle className="flex items-center gap-2"><Receipt className="size-5 text-brand" aria-hidden /> Pagamentos</CardTitle>
          {data.payments.length === 0 ? (
            <p className="text-sm text-muted">Nenhum pagamento registrado.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {data.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span>
                    <span className="block font-semibold">{money(p.amount, p.currency || "BRL")}</span>
                    <span className="text-xs text-muted">{p.paid_at ? `Pago em ${fmtDate(p.paid_at)}` : p.due_at ? `Vence em ${fmtDate(p.due_at)}` : `Criado em ${fmtDate(p.created_at)}`}</span>
                  </span>
                  <Badge tone={p.status === "confirmado" ? "success" : p.status === "falhou" ? "danger" : "neutral"}>{payStatus[p.status] ?? p.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <p className="text-xs text-muted">Dúvidas sobre cobrança? Os dados acima são os registrados para as suas lojas. <Link href="/lojista/lojas" className="font-semibold text-ink underline-offset-4 hover:underline">Gerenciar lojas</Link></p>
    </div>
  );
}
