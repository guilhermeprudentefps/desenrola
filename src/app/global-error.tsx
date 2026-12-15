"use client";

import "./globals.css";

/**
 * Último recurso: falha no layout raiz. Substitui o documento inteiro, por isso usa só HTML simples
 * (links e recarga são navegações completas, independentes do roteador).
 */
export default function GlobalError({ error }: { error: unknown; retry: () => void }) {
  const digest = typeof error === "object" && error !== null && "digest" in error && typeof error.digest === "string" ? error.digest : undefined;
  return (
    <html lang="pt-BR">
      <body className="flex min-h-dvh items-center justify-center bg-ice p-6 font-sans text-ink">
        <title>Algo deu errado | Desenrola</title>
        <main className="flex max-w-md flex-col items-center gap-4 text-center">
          <h1 className="text-2xl font-bold">Algo deu errado</h1>
          <p className="text-muted">Não foi possível abrir o Desenrola agora. Recarregue a página ou volte ao início.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => window.location.reload()} className="rounded-control bg-brand px-4 py-2.5 font-semibold text-white">Recarregar página</button>
            {/* Navegação completa de propósito: o roteador do cliente pode estar quebrado aqui. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="rounded-control px-4 py-2.5 font-semibold">Voltar ao início</a>
            <a href="/entrar" className="rounded-control px-4 py-2.5 font-semibold">Entrar de novo</a>
          </div>
          {digest && <p className="text-xs text-muted">Código para o suporte: <span className="font-mono">{digest}</span></p>}
        </main>
      </body>
    </html>
  );
}
