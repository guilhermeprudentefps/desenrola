/**
 * Registro de erros no servidor (aparece nos logs da função na hospedagem).
 * Regras: nunca registrar senha, token, cookie, chave ou dado pessoal. Tudo que vem de
 * mensagens de erro passa por `redact` (e-mails, JWTs, chaves e cadeias longas viram marcadores)
 * e é truncado. Sem dependências de servidor: também é usado por `instrumentation.ts`.
 */

const MAX_TEXT = 300;

const patterns: [RegExp, string][] = [
  [/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g, "[jwt]"],
  [/\b(?:sb_(?:publishable|secret)_|sk_|pk_)[\w-]{8,}/gi, "[chave]"],
  [/\bbearer\s+[\w.~+/-]+=*/gi, "Bearer [token]"],
  [/(access_token|refresh_token|token_hash|code|password|senha|apikey|api_key)=([^&\s"']+)/gi, "$1=[oculto]"],
  [/"(access_token|refresh_token|password|senha|token)"\s*:\s*"[^"]*"/gi, '"$1":"[oculto]"'],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]"],
  [/sb-[\w-]+-auth-token(?:\.\d+)?=[^;\s]+/g, "[cookie de sessão]"],
  [/\b\d{10,13}\b/g, "[número]"],
  [/\b[A-Za-z0-9+/_-]{48,}={0,2}/g, "[valor longo]"],
];

export function redact(input: unknown): string {
  let text = typeof input === "string" ? input : String(input ?? "");
  for (const [re, replacement] of patterns) text = text.replace(re, replacement);
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text;
}

/** Só o caminho, sem query string (pode conter códigos de links de e-mail). */
export function safePath(pathOrUrl: string | undefined): string | undefined {
  if (!pathOrUrl) return undefined;
  const path = pathOrUrl.split("?")[0].split("#")[0];
  return redact(path);
}

/** Extrai campos técnicos úteis de um erro qualquer (Error, AuthError, PostgrestError...). */
export function describeError(err: unknown) {
  if (err === null || typeof err !== "object") return { message: redact(err) };
  const e = err as { name?: unknown; message?: unknown; code?: unknown; status?: unknown; digest?: unknown; cause?: unknown };
  const cause = e.cause && typeof e.cause === "object" ? (e.cause as { name?: unknown; code?: unknown; message?: unknown }) : undefined;
  return {
    name: typeof e.name === "string" ? e.name : undefined,
    message: e.message !== undefined ? redact(e.message) : undefined,
    code: typeof e.code === "string" || typeof e.code === "number" ? String(e.code) : undefined,
    status: typeof e.status === "number" ? e.status : undefined,
    // O digest é um código técnico (hash) exibido na tela de erro: não é dado pessoal e precisa
    // ficar intacto para cruzar a tela com o log.
    digest: typeof e.digest === "string" ? e.digest.slice(0, 64) : undefined,
    cause: cause
      ? { name: typeof cause.name === "string" ? cause.name : undefined, code: typeof cause.code === "string" ? cause.code : undefined, message: cause.message !== undefined ? redact(cause.message) : undefined }
      : undefined,
  };
}

/**
 * Uma linha JSON por ocorrência, fácil de filtrar nos logs ("desenrola:error").
 * `context` deve conter apenas dados técnicos (rota, etapa, códigos), nunca entrada do usuário.
 */
/**
 * Sinal interno do Next com Cache Components: ao terminar a pré-renderização do shell, os
 * fetch() pendentes são rejeitados de propósito. Não é falha da aplicação; registrar só gera ruído.
 */
function isPrerenderAbort(err: unknown): boolean {
  const message = typeof err === "object" && err !== null && "message" in err ? String((err as { message: unknown }).message) : String(err ?? "");
  return message.includes("During prerendering, fetch() rejects when the prerender is complete");
}

export function logServerError(scope: string, err: unknown, context: Record<string, string | number | boolean | undefined> = {}) {
  if (isPrerenderAbort(err)) return;
  const safeContext = Object.fromEntries(Object.entries(context).map(([k, v]) => [k, typeof v === "string" ? redact(v) : v]));
  console.error(JSON.stringify({ tag: "desenrola:error", scope, at: new Date().toISOString(), ...safeContext, error: describeError(err) }));
}

export function logServerWarning(scope: string, context: Record<string, string | number | boolean | undefined>) {
  const safeContext = Object.fromEntries(Object.entries(context).map(([k, v]) => [k, typeof v === "string" ? redact(v) : v]));
  console.warn(JSON.stringify({ tag: "desenrola:warn", scope, at: new Date().toISOString(), ...safeContext }));
}
