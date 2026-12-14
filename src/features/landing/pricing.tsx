import { Check, Motorbike } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

/** Planos aprovados (DECISIONS, "Regras comerciais aprovadas"). Mesmos recursos nos dois. */
const features = [
  "Busca de motoboys por cidade e bairro",
  "Publicação de oportunidades fixas e freelancer",
  "Fila de interesse, sem prioridade por ordem de entrada",
  "Contato direto por WhatsApp ou telefone",
  "Loja visível para motoboys da região",
];

export function Pricing() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-5 md:grid-cols-2">
        <PlanCard
          name="Mensal"
          price="R$ 59,99"
          period="/mês"
          lines={["Cobrança mensal"]}
        />
        <PlanCard
          featured
          name="Anual"
          price="R$ 480,00"
          period="/ano"
          lines={["Equivale a R$ 40,00/mês", "cobrança anual de R$ 480,00"]}
        />
      </div>
      <p className="text-sm text-muted">
        Valores oficiais. O plano é contratado dentro da conta do lojista; a cobrança on-line ainda está em preparação e nenhum valor é cobrado no cadastro.
      </p>
      <div className="flex flex-col items-start gap-3 rounded-card border border-status/30 bg-status-50 p-5 sm:flex-row sm:items-center">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-status text-white"><Motorbike className="size-5" aria-hidden /></span>
        <p className="text-sm text-ink/80"><strong className="text-ink">Motoboys não pagam nada.</strong> Perfil, disponibilidade, oportunidades e fila de interesse são gratuitos.</p>
        <ButtonLink href="/cadastro/motoboy" variant="secondary" size="sm" className="sm:ml-auto">Criar perfil grátis</ButtonLink>
      </div>
    </div>
  );
}

function PlanCard({ name, price, period, lines, featured }: { name: string; price: string; period: string; lines: string[]; featured?: boolean }) {
  return (
    <article className={cn("relative flex flex-col gap-6 overflow-hidden rounded-panel p-7", featured ? "bg-ink text-white" : "border border-line bg-white shadow-card")}>
      {featured && <div aria-hidden className="absolute -right-16 -top-20 size-56 rounded-full bg-brand/30 blur-3xl" />}
      <div className="relative flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold">Plano {name}</h3>
        {featured && <span className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">Menor valor mensal</span>}
      </div>
      <div className="relative">
        <p className="flex items-baseline gap-1">
          <span className="text-5xl font-extrabold tracking-tight">{price}</span>
          <span className={featured ? "text-white/60" : "text-muted"}>{period}</span>
        </p>
        {lines.map((l, i) => (
          <p key={l} className={cn("text-sm", i === 0 && featured ? "mt-2 font-semibold text-brand" : featured ? "text-white/65" : "mt-2 text-muted")}>{l}</p>
        ))}
      </div>
      <ul className="relative flex flex-col gap-3 text-sm">
        {features.map((f) => (
          <li key={f} className="flex gap-3">
            <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", featured ? "bg-brand text-white" : "bg-brand-50 text-brand")}><Check className="size-3" strokeWidth={3} aria-hidden /></span>
            {f}
          </li>
        ))}
      </ul>
      <ButtonLink href="/cadastro/lojista" variant={featured ? "primary" : "secondary"} className="relative mt-auto">Começar com o plano {name.toLowerCase()}</ButtonLink>
    </article>
  );
}
