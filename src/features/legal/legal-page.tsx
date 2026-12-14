import type { ReactNode } from "react";
import Link from "next/link";
import { FileWarning } from "lucide-react";
import { legalDoc, legalDocuments, type LegalSlug } from "@/config/legal";
import { SiteFooter } from "@/features/landing/site-footer";
import { SiteHeader } from "@/features/landing/site-header";
import { cn } from "@/lib/utils/cn";

export type LegalSection = { id: string; title: string; body: ReactNode };

const fmt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });

/** Página institucional (rascunho). Marca visual clara de rascunho + versão + índice. */
export function LegalPage({ slug, intro, sections }: { slug: LegalSlug; intro: ReactNode; sections: LegalSection[] }) {
  const doc = legalDoc(slug);
  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-ink text-white">
        <SiteHeader />
        <div className="mx-auto w-full max-w-6xl px-5 pb-12 pt-6 sm:px-8">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Documentos</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-5xl">{doc.title}</h1>
          <p className="mt-3 text-sm text-white/60">Versão {doc.version} · atualizado em {fmt(doc.updatedAt)}</p>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[15rem_1fr] lg:py-14">
        <aside className="flex flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
          <nav aria-label="Outros documentos" className="flex flex-wrap gap-2 lg:flex-col">
            {legalDocuments.map((d) => (
              <Link key={d.slug} href={`/${d.slug}`} aria-current={d.slug === slug ? "page" : undefined}
                className={cn("rounded-full px-4 py-2 text-sm font-medium ring-1 ring-line lg:rounded-xl", d.slug === slug ? "bg-ink text-white ring-ink" : "bg-white text-muted hover:text-ink")}>
                {d.title}
              </Link>
            ))}
          </nav>
          <nav aria-label="Nesta página" className="hidden flex-col gap-1.5 text-sm lg:flex">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Nesta página</p>
            {sections.map((s, i) => <a key={s.id} href={`#${s.id}`} className="text-muted hover:text-ink">{i + 1}. {s.title}</a>)}
          </nav>
        </aside>

        <article className="flex min-w-0 flex-col gap-8">
          <div role="note" className="flex gap-3 rounded-card border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
            <FileWarning className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <p className="font-bold">Rascunho para revisão jurídica</p>
              <p className="mt-1">
                Este texto descreve como o Desenrola funciona hoje e ainda não foi revisado por profissional jurídico. Trechos marcados
                com <Pending>A DEFINIR</Pending> dependem de decisão do responsável pelo serviço. Esta versão não substitui o documento
                final.
              </p>
            </div>
          </div>
          <div className="text-[0.95rem] leading-relaxed text-ink/85">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-t`} className="scroll-mt-6 flex flex-col gap-3">
              <h2 id={`${s.id}-t`} className="text-xl font-bold tracking-tight">{i + 1}. {s.title}</h2>
              <div className="flex flex-col gap-3 text-[0.95rem] leading-relaxed text-ink/85 [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">{s.body}</div>
            </section>
          ))}
        </article>
      </div>
      <SiteFooter />
    </div>
  );
}

/** Marcador visível de ponto pendente de decisão. */
export function Pending({ children }: { children: ReactNode }) {
  return <mark className="rounded bg-amber-200/70 px-1 font-semibold text-amber-950">[{children}]</mark>;
}
