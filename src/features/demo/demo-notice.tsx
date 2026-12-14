import type { ReactNode } from "react";
import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/** Faixa obrigatória em toda tela que exibe dados demonstrativos. */
export function DemoNotice({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <p className={cn("mb-6 flex items-start gap-2.5 rounded-control border border-dashed border-brand/40 bg-brand-50/60 px-3.5 py-2.5 text-xs text-ink/80 sm:px-4 sm:py-3 sm:text-sm", className)}>
      <FlaskConical className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
      <span>
        <strong className="font-semibold text-ink">Dados demonstrativos.</strong>{" "}
        {children ?? (
          <>
            <span className="sm:hidden">Tudo aqui é fictício e nada é salvo.</span>
            <span className="max-sm:hidden">Pessoas, lojas e oportunidades desta tela são fictícias. Suas ações valem só nesta sessão e nada é enviado ao servidor.</span>
          </>
        )}
      </span>
    </p>
  );
}

/** Selo curto para cartões e cabeçalhos. */
export function DemoTag({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-dashed border-brand/50 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-brand-700", className)}>
      <FlaskConical className="size-3" aria-hidden /> Demo
    </span>
  );
}
