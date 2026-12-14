import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type JourneyRole = "motoboy" | "lojista";

/** Etapas reais do primeiro acesso: cadastro → confirmação do e-mail → perfil/loja → painel. */
export function journeySteps(role: JourneyRole) {
  return [
    { title: "Criar conta", text: "Nome, e-mail, celular e senha." },
    { title: "Confirmar e-mail", text: "Abra o link que enviamos." },
    role === "motoboy"
      ? { title: "Perfil profissional", text: "Nome de exibição, região e canais." }
      : { title: "Primeira loja", text: "Nome, categoria e região." },
    role === "motoboy"
      ? { title: "Ficar disponível", text: "Ligue a disponibilidade no painel." }
      : { title: "Ativar plano", text: "Para aparecer e contatar motoboys." },
  ];
}

/**
 * Indicador de progresso da jornada inteira de entrada. `current` é o índice da etapa em andamento
 * (as anteriores aparecem concluídas). Compacto no celular (só o título da etapa atual).
 */
export function JourneyProgress({ role, current, className }: { role: JourneyRole; current: number; className?: string }) {
  const steps = journeySteps(role);
  return (
    <nav aria-label="Progresso do cadastro" className={cn("flex flex-col gap-2", className)}>
      <p className="text-xs font-semibold text-muted">
        Etapa {Math.min(current + 1, steps.length)} de {steps.length}
        <span className="sm:hidden"> · <span className="text-ink">{steps[current]?.title}</span></span>
      </p>
      <ol className="grid grid-cols-4 gap-1.5">
        {steps.map((s, i) => (
          <li key={s.title} aria-current={i === current ? "step" : undefined} className="flex flex-col gap-1.5">
            <span className={cn("h-1.5 rounded-full", i < current ? "bg-brand" : i === current ? "bg-brand/60" : "bg-ink/10")} />
            <span className={cn("hidden items-center gap-1 text-xs font-semibold sm:flex", i === current ? "text-ink" : "text-muted")}>
              {i < current && <Check className="size-3.5 shrink-0 text-brand" aria-hidden />}
              <span className="sr-only">{i < current ? "Concluída: " : i === current ? "Em andamento: " : "Próxima: "}</span>
              {s.title}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Lista "o que vem depois" para orientar o usuário. */
export function NextSteps({ role, from }: { role: JourneyRole; from: number }) {
  const steps = journeySteps(role).slice(from);
  return (
    <ol className="flex flex-col gap-3 text-left">
      {steps.map((s, i) => (
        <li key={s.title} className="flex gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand">{from + i + 1}</span>
          <span className="text-sm"><strong className="font-semibold">{s.title}.</strong> <span className="text-muted">{s.text}</span></span>
        </li>
      ))}
    </ol>
  );
}
