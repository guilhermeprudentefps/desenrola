"use client";

import { useState, useTransition } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { savePickupAddressAction, type PickupResult } from "./pickup-actions";

/** Endereço de retirada opcional (quando difere do endereço comercial da loja). */
export function PickupAddressForm({ opportunityId, initial }: { opportunityId: string; initial: string | null }) {
  const [value, setValue] = useState(initial ?? "");
  const [result, setResult] = useState<PickupResult | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = value.trim() !== (initial ?? "");
  return (
    <form
      className="flex flex-col gap-3"
      data-retirada-form
      onSubmit={(e) => { e.preventDefault(); startTransition(async () => setResult(await savePickupAddressAction({ opportunityId, address: value }))); }}
    >
      <InputField
        label="Endereço de retirada (opcional)"
        value={value}
        maxLength={200}
        onChange={(e) => { setValue(e.target.value); setResult(null); }}
        placeholder="Ex.: Rua das Flores, 120 - fundos"
        hint="Deixe em branco se a retirada é no endereço da loja. Some quando a oportunidade é encerrada."
      />
      {result && (result.ok ? <Notice tone="success">Endereço de retirada salvo.</Notice> : <Notice tone="warning">{result.message}</Notice>)}
      <Button type="submit" className="self-start" loading={pending} disabled={!dirty}><Save className="size-4" aria-hidden /> Salvar retirada</Button>
    </form>
  );
}
