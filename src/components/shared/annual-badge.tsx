import { Award } from "lucide-react";
import { ANNUAL_BADGE_LABEL } from "@/lib/billing/annual-badge";
import { cn } from "@/lib/utils/cn";

/**
 * Selo visual "Assinante Anual". Só renderize quando o SERVIDOR (ou, na demonstração, os dados
 * fictícios avaliados por `hasAnnualBadge`) indicar plano anual ativo. Nunca a partir de dado do navegador.
 */
export function AnnualBadge({ className }: { className?: string }) {
  return (
    <span
      data-selo="assinante-anual"
      className={cn("inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white", className)}
    >
      <Award className="size-3.5 text-brand" aria-hidden />
      {ANNUAL_BADGE_LABEL}
    </span>
  );
}
