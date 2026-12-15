import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSiteUrl } from "@/lib/auth/site-url";
import { emailPreviews } from "@/lib/email/templates";

export const metadata: Metadata = { title: "Pré-visualização de e-mails", robots: { index: false, follow: false } };

/** Pré-visualização dos modelos de e-mail com dados de EXEMPLO. Só existe em desenvolvimento. */
export default function Page({ searchParams }: PageProps<"/dev/emails">) {
  if (process.env.NODE_ENV === "production" && process.env.DESENROLA_EMAIL_PREVIEW !== "1") notFound();
  return <Suspense><Preview searchParams={searchParams} /></Suspense>;
}

async function Preview({ searchParams }: Pick<PageProps<"/dev/emails">, "searchParams">) {
  const { m } = await searchParams;
  const previews = emailPreviews(getSiteUrl() ?? "http://localhost:3000");
  const current = previews.find((p) => p.id === m) ?? previews[0];
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-8 lg:flex-row">
      <nav aria-label="Modelos" className="flex flex-wrap gap-2 lg:w-64 lg:flex-col">
        <p className="w-full text-xs font-semibold uppercase tracking-wider text-muted">Modelos de e-mail (exemplo)</p>
        {previews.map((p) => (
          <a key={p.id} href={`?m=${p.id}`} aria-current={p.id === current.id ? "page" : undefined}
            className={p.id === current.id ? "rounded-xl bg-ink px-4 py-2 text-sm font-medium text-white" : "rounded-xl bg-white px-4 py-2 text-sm text-muted ring-1 ring-line hover:text-ink"}>
            {p.label}
          </a>
        ))}
      </nav>
      <section className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="text-sm"><span className="text-muted">Assunto:</span> <strong>{current.subject}</strong></p>
        <iframe title={current.label} srcDoc={current.html} sandbox="" className="h-[46rem] w-full rounded-2xl border border-line bg-white" />
      </section>
    </main>
  );
}
