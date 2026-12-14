"use client";

import { useSyncExternalStore } from "react";

/**
 * Histórico de contatos NESTE APARELHO (localStorage). Provisório: o registro oficial é
 * `contact_events` no banco, que hoje só o admin pode ler (DECISIONS, pendência 15).
 * Não guarda números de telefone: só quem, por qual loja, canal e quando.
 */
export type LocalContact = {
  id: string; courierId: string; courierName: string; storeId: string; storeName: string;
  channel: "whatsapp" | "telefone"; context: "perfil" | "busca" | "fila_interesse"; at: string;
};

const KEY = "desenrola:contatos:v1";
const EVENT = "desenrola:contatos";
const MAX = 200;
const EMPTY: LocalContact[] = [];
let cacheRaw: string | null = null;
let cacheValue: LocalContact[] = EMPTY;

function read(): LocalContact[] {
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(KEY); } catch { return EMPTY; }
  if (raw === cacheRaw) return cacheValue;
  cacheRaw = raw;
  try {
    const parsed = JSON.parse(raw ?? "[]");
    cacheValue = Array.isArray(parsed) ? (parsed as LocalContact[]) : EMPTY;
  } catch { cacheValue = EMPTY; }
  return cacheValue;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => { window.removeEventListener("storage", cb); window.removeEventListener(EVENT, cb); };
}

export function useLocalContacts() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function addLocalContact(entry: Omit<LocalContact, "id">) {
  try {
    const next = [{ ...entry, id: crypto.randomUUID() }, ...read()].slice(0, MAX);
    window.localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
  } catch { /* armazenamento indisponível (modo privado): segue sem histórico local */ }
}

export function clearLocalContacts() {
  try { window.localStorage.removeItem(KEY); window.dispatchEvent(new Event(EVENT)); } catch { /* ignore */ }
}
