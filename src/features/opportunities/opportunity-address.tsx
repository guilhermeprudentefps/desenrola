"use client";

import { useEffect, useState } from "react";
import { MapPin, PackageOpen } from "lucide-react";
import { getOpportunityAddressAction, type AddressResult } from "./address-actions";
import { formatCommercialAddress } from "./address-format";


/**
 * Endereço comercial completo e de retirada da oportunidade, lidos no servidor ao abrir o detalhe.
 * Rotulado de forma distinta da posição APROXIMADA do mapa. Enquanto a migration não estiver
 * aplicada (`unavailable`), não mostra nada (o detalhe continua com bairro e cidade).
 */
export function OpportunityAddressBlock({ opportunityId }: { opportunityId: string }) {
  const [result, setResult] = useState<AddressResult | "loading">("loading");

  useEffect(() => {
    let alive = true;
    getOpportunityAddressAction(opportunityId)
      .then((r) => { if (alive) setResult(r); })
      .catch(() => { if (alive) setResult({ status: "denied" }); });
    return () => { alive = false; };
  }, [opportunityId]);

  if (result === "loading") {
    return <p className="text-sm text-muted" aria-live="polite" data-endereco-oportunidade="carregando">Carregando endereço…</p>;
  }
  if (result.status === "unavailable") return null;
  if (result.status === "denied") {
    return <p className="text-sm text-muted" data-endereco-oportunidade="indisponivel">Endereço indisponível: a oportunidade pode ter sido encerrada.</p>;
  }

  const a = result.address;
  const hasStreet = Boolean(a.street);
  return (
    <dl className="grid gap-3 rounded-control border border-line p-4 text-sm" data-endereco-oportunidade="ok">
      <div>
        <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted"><MapPin className="size-3.5" aria-hidden /> Endereço da loja</dt>
        <dd className="mt-1 font-medium" data-endereco-comercial>{formatCommercialAddress(a)}</dd>
        {!hasStreet && <dd className="mt-1 text-xs text-muted">A loja ainda não informou rua e número.</dd>}
      </div>
      {a.pickup_address && (
        <div>
          <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted"><PackageOpen className="size-3.5" aria-hidden /> Endereço de retirada</dt>
          <dd className="mt-1 font-medium" data-endereco-retirada>{a.pickup_address}</dd>
        </div>
      )}
      <dd className="text-xs text-muted">Endereço informado pela loja. No mapa, a posição é só aproximada (centro do bairro).</dd>
    </dl>
  );
}
