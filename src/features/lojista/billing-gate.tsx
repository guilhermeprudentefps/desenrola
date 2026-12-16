"use client";

import { Lock } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

/** Estado bloqueado: ação que exige assinatura ativa + cobertura da loja. */
export function BillingGate({ storeName, action, storesHref = "/demo/lojista/lojas" }: { storeName?: string; action: string; storesHref?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-ink/20 bg-white px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-ink text-white"><Lock className="size-6" aria-hidden /></span>
      <h2 className="text-lg font-semibold">Assinatura necessária</h2>
      <p className="max-w-sm text-sm text-muted">
        {storeName ? <><strong className="text-ink">{storeName}</strong> não tem assinatura ativa. </> : null}
        Para {action}, a loja precisa de um plano ativo. Sem assinatura a loja fica oculta e não publica oportunidades.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <ButtonLink href={storesHref.startsWith("/demo") ? "/#planos" : "/lojista/assinatura"} variant="primary" size="sm">Ver assinatura e planos</ButtonLink>
        <ButtonLink href={storesHref} variant="outline" size="sm">Trocar de loja</ButtonLink>
      </div>
      <p className="text-xs text-muted">O checkout está indisponível no momento. Nenhuma cobrança é feita pelo aplicativo.</p>
    </div>
  );
}
