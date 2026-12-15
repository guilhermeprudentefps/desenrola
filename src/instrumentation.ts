import type { Instrumentation } from "next";
import { logServerError, safePath } from "@/lib/observability/log";

/**
 * Todo erro capturado pelo servidor do Next (renderização, Server Action, Route Handler, proxy)
 * vira uma linha "desenrola:error" nos logs da função, com o mesmo `digest` exibido na tela de erro.
 * Não registra cabeçalhos (cookies/tokens), query string nem corpo da requisição.
 */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  logServerError("request", err, {
    method: request.method,
    path: safePath(request.path),
    routePath: context.routePath,
    routeType: context.routeType,
    renderSource: "renderSource" in context ? String(context.renderSource ?? "") : undefined,
    runtime: process.env.NEXT_RUNTIME,
  });
};
