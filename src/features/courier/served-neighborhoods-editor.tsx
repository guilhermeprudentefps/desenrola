"use client";

import { useState, useTransition, type KeyboardEvent } from "react";
import { Plus, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { normalizeSearch } from "@/lib/utils/text";
import { saveServedNeighborhoodsAction, type CourierResult } from "./actions";

const MAX_SERVED = 20; // CHECK private.valid_neighborhood_list

/** Bairros que o motoboy atende (só nomes de bairro; o endereço residencial não é pedido nem guardado). */
export function ServedNeighborhoodsEditor({ initial, homeNeighborhood }: { initial: string[]; homeNeighborhood: string }) {
  const [items, setItems] = useState(initial);
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<CourierResult | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = items.join("|") !== initial.join("|");
  const has = (s: string) => items.some((k) => normalizeSearch(k) === normalizeSearch(s));

  function add(value: string) {
    const s = value.replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (s.length < 2 || items.length >= MAX_SERVED || has(s)) return;
    setItems([...items, s]);
    setDraft("");
    setResult(null);
  }
  function onKey(e: KeyboardEvent<HTMLInputElement>) { if (e.key === "Enter") { e.preventDefault(); add(draft); } }

  return (
    <div className="flex flex-col gap-4" data-bairros-atendidos>
      <ul className="flex flex-wrap gap-2" aria-label="Bairros atendidos">
        {items.map((s) => (
          <li key={s} className="flex items-center gap-1 rounded-full bg-ink py-1 pl-3 pr-1 text-sm font-medium text-white">
            {s}
            <button type="button" onClick={() => { setItems(items.filter((k) => k !== s)); setResult(null); }} className="grid size-6 place-items-center rounded-full hover:bg-white/15" aria-label={`Remover ${s}`}>
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="text-sm text-muted">Nenhum bairro adicionado ainda.</li>}
      </ul>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <InputField label="Bairro atendido" value={draft} maxLength={80} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} disabled={items.length >= MAX_SERVED} hint={`${items.length}/${MAX_SERVED}`} />
        </div>
        <Button variant="outline" onClick={() => add(draft)} disabled={draft.trim().length < 2 || items.length >= MAX_SERVED} className="mb-6 h-12" aria-label="Adicionar bairro">
          <Plus className="size-4" aria-hidden />
        </Button>
      </div>
      {!has(homeNeighborhood) && items.length < MAX_SERVED && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">Sugestão:</span>
          <button type="button" onClick={() => add(homeNeighborhood)} className="rounded-full border border-line bg-white px-2.5 py-1 font-medium hover:border-brand hover:text-brand">+ {homeNeighborhood}</button>
        </div>
      )}
      {result && (result.ok ? <Notice tone="success">Bairros salvos.</Notice> : <Notice tone="warning">{result.message}</Notice>)}
      <Button className="self-start" loading={pending} disabled={!dirty} onClick={() => startTransition(async () => setResult(await saveServedNeighborhoodsAction(items)))}>
        <Save className="size-4" aria-hidden /> Salvar bairros
      </Button>
    </div>
  );
}
