"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { demoCourier, demoOpportunities, type DemoCourierProfile } from "@/features/demo/data";
import type { Opportunity } from "@/features/opportunities/model";

/**
 * Estado DEMONSTRATIVO da área do motoboy. Vive só na memória do navegador durante a sessão
 * (some ao recarregar). Nenhuma chamada ao Supabase.
 */
type MotoboyDemo = {
  profile: DemoCourierProfile;
  updateProfile: (patch: Partial<DemoCourierProfile>) => void;
  setAvailable: (value: boolean) => void;
  opportunities: Opportunity[];
  /** Lojas em cuja fila de interesse o motoboy entrou (fila é por loja; a oportunidade é a origem). */
  interestStoreIds: Set<string>;
  toggleInterest: (storeId: string) => void;
};

const Ctx = createContext<MotoboyDemo | null>(null);

export function MotoboyDemoProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState(demoCourier);
  const [interestStoreIds, setInterests] = useState<Set<string>>(() => new Set(["demo-ext-3"]));

  const value = useMemo<MotoboyDemo>(() => ({
    profile,
    updateProfile: (patch) => setProfile((p) => ({ ...p, ...patch })),
    setAvailable: (v) => setProfile((p) => (p.isAvailable === v ? p : { ...p, isAvailable: v, availabilityLabel: "agora mesmo" })),
    opportunities: demoOpportunities,
    interestStoreIds,
    toggleInterest: (storeId) =>
      setInterests((prev) => {
        const next = new Set(prev);
        if (next.has(storeId)) next.delete(storeId); else next.add(storeId);
        return next;
      }),
  }), [profile, interestStoreIds]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMotoboyDemo() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useMotoboyDemo fora de MotoboyDemoProvider");
  return ctx;
}
