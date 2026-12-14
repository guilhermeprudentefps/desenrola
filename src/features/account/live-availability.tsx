"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Notice } from "@/components/ui/notice";
import { AvailabilityPanelView } from "@/features/motoboy/availability";
import { setAvailabilityAction } from "./actions";

/** Disponibilidade real: grava em `courier_profiles.is_available` (atualização otimista). */
export function LiveAvailability({ isAvailable, changedLabel }: { isAvailable: boolean; changedLabel: string }) {
  const [optimistic, setOptimistic] = useOptimistic(isAvailable);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = () =>
    startTransition(async () => {
      setError(null);
      setOptimistic(!optimistic);
      const res = await setAvailabilityAction(!optimistic);
      if (!res.ok) setError(res.message);
    });

  return (
    <div className="flex flex-col gap-3">
      <AvailabilityPanelView on={optimistic} onToggle={toggle} pending={pending} changedLabel={changedLabel} />
      {error && <Notice tone="warning">{error}</Notice>}
    </div>
  );
}
