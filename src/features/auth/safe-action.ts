"use client";

import { unstable_rethrow } from "next/navigation";

export const connectionErrorMessage =
  "Não conseguimos falar com o servidor agora. Confira sua internet e tente de novo em instantes.";
export const serverErrorMessage =
  "O servidor não conseguiu concluir agora. Tente de novo em instantes; nada foi enviado em dobro.";

/**
 * Chama uma Server Action sem deixar uma falha de rede ou do servidor derrubar a página
 * (sem isso, o erro sobe até a tela genérica "Algo deu errado"). Redirecionamentos e
 * demais sinais internos do Next continuam funcionando (unstable_rethrow).
 */
export async function callSafely<T>(run: () => Promise<T>): Promise<T | { ok: false; message: string; code: "network" | "server" }> {
  try {
    return await run();
  } catch (err) {
    unstable_rethrow(err);
    // Sem rede o fetch nem sai (TypeError); com rede, a falha é do servidor (o log
    // "desenrola:error" na hospedagem tem os detalhes).
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    const network = offline || (err instanceof TypeError && /fetch|network|load failed/i.test(err.message));
    console.error("[desenrola] falha ao chamar a ação no servidor", err instanceof Error ? err.name : typeof err);
    return { ok: false, message: network ? connectionErrorMessage : serverErrorMessage, code: network ? "network" : "server" };
  }
}

/**
 * Navegação completa para o destino pós-login/logout: o navegador já gravou os cookies
 * da resposta anterior, e o cache do roteador da sessão anterior é descartado.
 */
export function hardNavigate(path: string) {
  // replace: o botão Voltar não retorna ao formulário de login.
  window.location.replace(path);
}
