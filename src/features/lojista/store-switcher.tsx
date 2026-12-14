"use client";

import { ChevronDown, Store } from "lucide-react";
import { useLojistaDemo } from "./lojista-demo-context";

/** Seletor da loja ativa (barra superior). Todas as telas do lojista seguem a loja escolhida. */
export function StoreSwitcher() {
  const { stores, currentStore, selectStore, hasPaidAccess } = useLojistaDemo();
  const paid = hasPaidAccess(currentStore.id);
  return (
    <label className="relative flex max-w-[17rem] items-center gap-2 rounded-full border border-line bg-white py-1.5 pl-2 pr-8 shadow-card sm:max-w-xs">
      <span className="sr-only">Loja ativa</span>
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-white"><Store className="size-3.5" aria-hidden /></span>
      <span aria-hidden className={paid ? "size-2 shrink-0 rounded-full bg-status" : "size-2 shrink-0 rounded-full bg-muted"} />
      <select
        value={currentStore.id}
        onChange={(e) => selectStore(e.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
        aria-label="Loja ativa"
      >
        {stores.map((s) => (
          <option key={s.id} value={s.id}>{s.name}{hasPaidAccess(s.id) ? "" : " (sem assinatura)"}</option>
        ))}
      </select>
      <span className="truncate text-sm font-semibold">{currentStore.name}</span>
      <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted" aria-hidden />
    </label>
  );
}
