"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Radar, PauseCircle } from "lucide-react";
import { setStoreSearchingAction } from "@/features/account/actions";
import { cn } from "@/lib/utils/cn";

/**
 * Status de procura da loja, com os dois estados explícitos. Grava `stores.is_searching`
 * (setStoreSearchingAction, RLS do dono). O aviso só chega aos motoboys quando a loja está
 * visível (assinatura ativa): `visible` ajusta a explicação, não bloqueia a troca.
 */
export function SearchingStatus({ storeId, isSearching, visible, tone = "light" }: { storeId: string; isSearching: boolean; visible: boolean; tone?: "light" | "dark" }) {
  const [on, setOn] = useOptimistic(isSearching);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dark = tone === "dark";

  const choose = (value: boolean) => {
    if (value === on || pending) return;
    startTransition(async () => {
      setError(null);
      setOn(value);
      const res = await setStoreSearchingAction(storeId, value);
      if (!res.ok) setError(res.message);
    });
  };

  const option = (value: boolean, label: string, Icon: typeof Radar) => {
    const active = on === value;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={active}
        disabled={pending}
        onClick={() => choose(value)}
        className={cn(
          "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[0.85rem] px-3 py-2 text-left text-sm font-semibold transition-colors disabled:cursor-wait",
          active
            ? value ? "bg-status text-white shadow-sm" : dark ? "bg-white text-ink shadow-sm" : "bg-ink text-white shadow-sm"
            : dark ? "text-white/70 hover:text-white" : "text-ink/65 hover:text-ink",
        )}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        <span className="leading-tight">{label}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Status de procura de motoboys" className={cn("flex flex-col gap-1 rounded-control p-1 min-[420px]:flex-row", dark ? "bg-white/10" : "bg-ink/6")}>
        {option(true, "Procurando motoboys", Radar)}
        {option(false, "Não estamos procurando no momento", PauseCircle)}
      </div>
      <p className={cn("text-xs", dark ? "text-white/60" : "text-muted")} aria-live="polite">
        {visible
          ? on ? "Motoboys da região veem o aviso “Procurando motoboys” no perfil da loja." : "O perfil da loja continua visível, sem o aviso de procura."
          : "O status fica salvo, mas só aparece para motoboys quando a loja estiver visível (assinatura ativa)."}
      </p>
      {error && <p role="alert" className={cn("text-xs font-medium", dark ? "text-brand-100" : "text-danger")}>{error}</p>}
    </div>
  );
}
