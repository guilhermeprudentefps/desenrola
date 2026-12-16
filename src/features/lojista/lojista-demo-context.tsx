"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import {
  demoContacts, demoCouriers, demoInterests, demoNotifications, demoStoreOpportunities, demoStores,
  type DemoContact, type DemoCourierCard, type DemoInterest, type DemoNotification, type DemoStore,
} from "@/features/demo/data";
import type { Opportunity } from "@/features/opportunities/model";
import { parseMoney } from "@/lib/validations/common";
import type { OpportunityValues } from "@/lib/validations/opportunity";
import type { StoreValues } from "@/lib/validations/store";

/**
 * Estado DEMONSTRATIVO da área do lojista (memória do navegador, some ao recarregar).
 * Reproduz as regras do banco para a interface fazer sentido; a barreira real continua sendo o RLS.
 */
type LojistaDemo = {
  stores: DemoStore[];
  currentStore: DemoStore;
  selectStore: (id: string) => void;
  addStore: (values: StoreValues) => string;
  updateStore: (id: string, values: StoreValues) => void;
  toggleSearching: (id: string) => void;
  setSearching: (id: string, value: boolean) => void;
  opportunities: Opportunity[];
  /** Acesso pago da loja = assinatura ativa + cobertura (`store_has_paid_access`). */
  hasPaidAccess: (storeId: string) => boolean;
  /** Busca de motoboys: alguma loja do lojista com acesso pago (`viewer_has_paid_access`). */
  viewerHasPaidAccess: boolean;
  publish: (values: OpportunityValues) => string;
  /** Edita uma oportunidade ABERTA da loja (exige acesso pago, como a RLS real). */
  update: (id: string, values: OpportunityValues) => boolean;
  close: (id: string) => void;
  republish: (id: string) => string | null;
  /** Última oportunidade criada nesta sessão (destaque na lista). */
  lastPublishedId: string | null;
  /** Fila de interesse da loja ativa (vazia sem acesso pago, como a RLS real). */
  queue: (DemoInterest & { courier: DemoCourierCard })[];
  courierById: (id: string) => DemoCourierCard | undefined;
  /** Pedidos de contato da loja ativa, do mais recente ao mais antigo. */
  contacts: (DemoContact & { courier: DemoCourierCard })[];
  /** Registra um pedido de contato (só nesta sessão). Exige acesso pago. */
  requestContact: (courierId: string, channel: DemoContact["channel"], origin: DemoContact["origin"]) => boolean;
  notifications: DemoNotification[];
  unread: number;
  markAllRead: () => void;
};

const Ctx = createContext<LojistaDemo | null>(null);

const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export function LojistaDemoProvider({ children }: { children: ReactNode }) {
  const [stores, setStores] = useState(demoStores);
  const [currentId, setCurrentId] = useState(demoStores[0].id);
  const [opportunities, setOpportunities] = useState(demoStoreOpportunities);
  const [lastPublishedId, setLastPublishedId] = useState<string | null>(null);
  const [contacts, setContacts] = useState(demoContacts);
  const [notifications, setNotifications] = useState(demoNotifications);

  const value = useMemo<LojistaDemo>(() => {
    const currentStore = stores.find((s) => s.id === currentId) ?? stores[0];
    const hasPaidAccess = (id: string) => stores.find((s) => s.id === id)?.billing?.status === "ativa";
    const courierById = (id: string) => demoCouriers.find((c) => c.id === id);
    const withCourier = <T extends { courierId: string }>(rows: T[]) =>
      rows.flatMap((r) => { const courier = courierById(r.courierId); return courier ? [{ ...r, courier }] : []; });
    const paidNow = hasPaidAccess(currentStore.id);
    const visibleNotifications = notifications.filter((n) => n.storeId === null || stores.some((s) => s.id === n.storeId));

    return {
      lastPublishedId,
      stores,
      currentStore,
      selectStore: setCurrentId,
      addStore: (v) => {
        const id = newId("demo-store");
        setStores((prev) => [...prev, {
          id, name: v.name.trim(), description: v.description.trim(), state: v.state, city: v.city.trim(), neighborhood: v.neighborhood.trim(),
          cnpj: v.cnpj.trim(), isSearching: false, showPhone: v.showPhone, showWhatsapp: v.showWhatsapp, billing: null, interestedCount: 0,
        }]);
        return id;
      },
      updateStore: (id, v) => setStores((prev) => prev.map((s) => (s.id === id ? {
        ...s, name: v.name.trim(), description: v.description.trim(), state: v.state, city: v.city.trim(), neighborhood: v.neighborhood.trim(),
        cnpj: v.cnpj.trim(), showPhone: v.showPhone, showWhatsapp: v.showWhatsapp, phone: v.storePhone.trim(), whatsapp: v.storeWhatsapp.trim(),
      } : s))),
      toggleSearching: (id) => setStores((prev) => prev.map((s) => (s.id === id ? { ...s, isSearching: !s.isSearching } : s))),
      setSearching: (id, value) => setStores((prev) => prev.map((s) => (s.id === id ? { ...s, isSearching: value } : s))),
      opportunities,
      hasPaidAccess,
      viewerHasPaidAccess: stores.some((s) => hasPaidAccess(s.id)),
      publish: (v) => {
        const id = newId("demo-sop");
        setOpportunities((prev) => [{
          id, storeId: currentStore.id, storeName: currentStore.name, state: v.state, city: v.city.trim(), neighborhood: v.neighborhood.trim(),
          modality: v.modality, shift: v.shift.trim(), remuneration: v.remuneration.trim(),
          payDaily: parseMoney(v.payDaily), payPerKm: parseMoney(v.payPerKm), description: v.description.trim(),
          status: "aberta", publishedLabel: "agora mesmo", republishedFrom: null, rootOpportunityId: null,
        }, ...prev]);
        setLastPublishedId(id);
        return id;
      },
      update: (id, v) => {
        const src = opportunities.find((o) => o.id === id);
        if (!src || src.status !== "aberta" || !hasPaidAccess(src.storeId)) return false;
        setOpportunities((prev) => prev.map((o) => (o.id === id ? {
          ...o, state: v.state, city: v.city.trim(), neighborhood: v.neighborhood.trim(), modality: v.modality, shift: v.shift.trim(),
          remuneration: v.remuneration.trim(), payDaily: parseMoney(v.payDaily), payPerKm: parseMoney(v.payPerKm), description: v.description.trim(),
        } : o)));
        return true;
      },
      // Encerrar é permitido mesmo sem assinatura (DECISIONS). Só aberta → encerrada.
      close: (id) => setOpportunities((prev) => prev.map((o) => (o.id === id && o.status === "aberta" ? { ...o, status: "encerrada" } : o))),
      // Republicar cria NOVA oportunidade ligada à original; a original nunca reabre. Exige acesso pago.
      republish: (id) => {
        const src = opportunities.find((o) => o.id === id);
        if (!src || src.status === "aberta" || !hasPaidAccess(src.storeId)) return null;
        const nid = newId("demo-sop");
        setOpportunities((prev) => [{
          ...src, id: nid, status: "aberta", publishedLabel: "agora mesmo",
          republishedFrom: src.id, rootOpportunityId: src.rootOpportunityId ?? src.id,
        }, ...prev]);
        setLastPublishedId(nid);
        return nid;
      },
      queue: paidNow ? withCourier(demoInterests.filter((i) => i.storeId === currentStore.id)) : [],
      courierById,
      contacts: withCourier(contacts.filter((c) => c.storeId === currentStore.id)),
      requestContact: (courierId, channel, origin) => {
        if (!paidNow || !courierById(courierId)) return false;
        setContacts((prev) => [{ id: newId("demo-ct"), storeId: currentStore.id, courierId, channel, origin, whenLabel: "agora mesmo" }, ...prev]);
        return true;
      },
      notifications: visibleNotifications,
      unread: visibleNotifications.filter((n) => !n.read).length,
      markAllRead: () => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))),
    };
  }, [stores, currentId, opportunities, lastPublishedId, contacts, notifications]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLojistaDemo() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLojistaDemo fora de LojistaDemoProvider");
  return ctx;
}
