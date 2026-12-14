"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { getSession } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/features/account/queries";

/**
 * Contato direto lojista → motoboy. Única fonte do número: `request_contact` (banco), que
 *  - exige lojista ativo agindo por loja PRÓPRIA com acesso pago;
 *  - entrega o número só no canal que o motoboy publicou (show_whatsapp / show_phone);
 *  - aplica o limite técnico `contact_rate_limit` (quando configurado);
 *  - registra o evento em `contact_events` (data/hora, ator, loja, motoboy, canal e contexto)
 *    na mesma transação.
 * O app só acrescenta uma trava contra clique repetido (mesmo motoboy e canal em 30 s).
 * O número nunca é logado nem guardado no servidor do app.
 */
const COOLDOWN_COOKIE = "desenrola_contato_recente";
const COOLDOWN_MS = 30_000;

const input = z.object({
  courierId: z.uuid(),
  channel: z.enum(["whatsapp", "telefone"]),
  context: z.enum(["perfil", "busca", "fila_interesse"]),
});

export type ContactResult =
  | { ok: true; number: string; storeId: string; storeName: string; at: string }
  | { ok: false; message: string; code?: "cooldown" | "limit" | "unavailable" | "billing" };

function message(code: string | undefined): ContactResult {
  switch (code) {
    case "53400": return { ok: false, code: "limit", message: "Muitas solicitações de contato em pouco tempo. Tente novamente mais tarde." };
    case "P0002": return { ok: false, code: "unavailable", message: "Este canal não está mais disponível. O motoboy pode ter desativado o contato ou a conta." };
    case "42501": return { ok: false, code: "billing", message: "Contato liberado só para lojas com assinatura ativa." };
    default: return { ok: false, message: "Não foi possível solicitar o contato agora." };
  }
}

export async function requestCourierContactAction(raw: z.input<typeof input>): Promise<ContactResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Dados inválidos." };
  const session = await getSession();
  if (session?.profile?.role !== "lojista" || session.profile.status !== "ativo") {
    return { ok: false, message: "Acesso restrito a lojistas com conta ativa." };
  }
  const { current: store } = await getCurrentStore();
  if (!store) return { ok: false, message: "Cadastre uma loja para solicitar contatos." };

  const { courierId, channel, context } = parsed.data;
  const jar = await cookies();
  const key = `${store.id}:${courierId}:${channel}`;
  const now = Date.now();
  let recent: [string, number][] = [];
  try {
    const value = JSON.parse(jar.get(COOLDOWN_COOKIE)?.value ?? "[]");
    if (Array.isArray(value)) recent = value.filter((e): e is [string, number] => Array.isArray(e) && typeof e[0] === "string" && typeof e[1] === "number" && now - e[1] < COOLDOWN_MS);
  } catch { /* cookie inválido: ignora */ }
  if (recent.some(([k]) => k === key)) {
    return { ok: false, code: "cooldown", message: "Você acabou de solicitar este contato. Aguarde alguns segundos antes de repetir." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_contact", {
    p_target_kind: "motoboy", p_target_id: courierId, p_channel: channel, p_context: context, p_actor_store_id: store.id,
  });
  if (error || !data) {
    console.error(`[contato] erro ${error?.code ?? "sem número"}`);
    return message(error?.code ?? "P0002");
  }

  jar.set(COOLDOWN_COOKIE, JSON.stringify([...recent, [key, now]].slice(-30)), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/lojista", maxAge: 60,
  });
  return { ok: true, number: data, storeId: store.id, storeName: store.name, at: new Date(now).toISOString() };
}
