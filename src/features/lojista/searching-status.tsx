"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setStoreSearchingAction } from "@/features/account/actions";
import { SearchingToggle } from "./searching-toggle";

/**
 * Status de procura da loja, com os dois estados explícitos. Grava `stores.is_searching`
 * (setStoreSearchingAction, RLS do dono). O aviso só chega aos motoboys quando a loja está
 * visível (assinatura ativa): `visible` ajusta a explicação, não bloqueia a troca.
 */
export function SearchingStatus({ storeId, isSearching, visible, tone = "light" }: { storeId: string; isSearching: boolean; visible: boolean; tone?: "light" | "dark" }) {
  const [on, setOn] = useOptimistic(isSearching);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const choose = (value: boolean) => {
    startTransition(async () => {
      setError(null);
      setOn(value);
      const res = await setStoreSearchingAction(storeId, value);
      if (!res.ok) setError(res.message);
    });
  };

  return <SearchingToggle on={on} onChoose={choose} visible={visible} pending={pending} error={error} tone={tone} />;
}
