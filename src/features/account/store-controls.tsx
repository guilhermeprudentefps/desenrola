"use client";

import { useOptimistic, useState, useTransition } from "react";
import { ChevronDown, Radar, Store } from "lucide-react";
import { Notice } from "@/components/ui/notice";
import { StoreStep } from "@/features/auth/signup-steps";
import type { StoreValues } from "@/lib/validations/store";
import { callSafely, hardNavigate } from "@/features/auth/safe-action";
import { selectStoreAction, setStoreSearchingAction, updateStoreAction, type SaveResult } from "./actions";

/** Seletor da loja ativa (mesmo visual da demonstração), gravado em cookie no servidor. */
export function LiveStoreSwitcher({ stores, currentId }: { stores: { id: string; name: string; paid: boolean; trial?: boolean; accessStatus: "confirmed" | "unavailable" }[]; currentId: string }) {
  const [optimisticId, setOptimisticId] = useOptimistic(currentId);
  const [, startTransition] = useTransition();
  const current = stores.find((s) => s.id === optimisticId) ?? stores[0];
  return (
    <label className="relative flex max-w-[17rem] items-center gap-2 rounded-full border border-line bg-white py-1.5 pl-2 pr-8 shadow-card sm:max-w-xs">
      <span className="sr-only">Loja ativa</span>
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-white"><Store className="size-3.5" aria-hidden /></span>
      <span aria-hidden className={current.paid ? "size-2 shrink-0 rounded-full bg-status" : "size-2 shrink-0 rounded-full bg-muted"} />
      <select
        value={current.id}
        onChange={(e) => {
          const id = e.target.value;
          startTransition(async () => { setOptimisticId(id); await selectStoreAction(id); });
        }}
        className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
        aria-label="Loja ativa"
      >
        {stores.map((s) => <option key={s.id} value={s.id}>{s.name}{s.accessStatus !== "confirmed" ? " (acesso não confirmado)" : s.trial ? " (teste gratuito)" : s.paid ? "" : " (sem assinatura)"}</option>)}
      </select>
      <span className="truncate text-sm font-semibold">{current.name}</span>
      <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted" aria-hidden />
    </label>
  );
}

export function UseStoreButton({ storeId }: { storeId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(async () => { await selectStoreAction(storeId); })}
      className="rounded-control bg-ink/6 px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 disabled:opacity-60"
    >
      Usar esta loja
    </button>
  );
}

export function StoreSearchingToggle({ storeId, isSearching }: { storeId: string; isSearching: boolean }) {
  const [on, setOn] = useOptimistic(isSearching);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 font-medium"><Radar className="size-4 text-brand" aria-hidden /> Buscando motoboys</span>
        <input
          type="checkbox"
          role="switch"
          checked={on}
          disabled={pending}
          onChange={() => startTransition(async () => {
            setError(null);
            setOn(!on);
            const res = await setStoreSearchingAction(storeId, !on);
            if (!res.ok) setError(res.message);
          })}
          className="peer sr-only"
        />
        <span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-ink/15 transition-colors peer-checked:bg-brand peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
      </label>
      {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

export function StoreEditForm({ storeId, defaultValues }: { storeId: string; defaultValues: StoreValues }) {
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <StoreStep
      defaultValues={defaultValues}
      note=""
      submitLabel="Salvar loja"
      pending={pending}
      error={result && !result.ok ? <Notice tone="warning" title="Não foi possível salvar">{result.message}</Notice> : null}
      onNext={(values) => startTransition(async () => {
        setResult(null);
        const res = await callSafely(() => updateStoreAction(storeId, values));
        if (res.ok && res.redirectTo) { hardNavigate(res.redirectTo); return; }
        setResult(res);
      })}
    />
  );
}
