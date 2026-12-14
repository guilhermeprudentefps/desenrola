import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { legalDocuments } from "@/config/legal";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <Logo />
          <p className="max-w-xs text-sm text-muted">Conexão profissional entre estabelecimentos que trabalham com delivery e motoboys da mesma região.</p>
        </div>
        <nav aria-label="Produto" className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">Produto</p>
          <Link href="/#como-funciona" className="text-muted hover:text-ink">Como funciona</Link>
          <Link href="/#para-quem" className="text-muted hover:text-ink">Para quem</Link>
          <Link href="/#planos" className="text-muted hover:text-ink">Planos</Link>
          <Link href="/#duvidas" className="text-muted hover:text-ink">Dúvidas</Link>
        </nav>
        <nav aria-label="Conta" className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">Conta</p>
          <Link href="/entrar" className="text-muted hover:text-ink">Entrar</Link>
          <Link href="/cadastro/lojista" className="text-muted hover:text-ink">Cadastro de lojista</Link>
          <Link href="/cadastro/motoboy" className="text-muted hover:text-ink">Cadastro de motoboy</Link>
          <Link href="/demo/lojista" className="text-muted hover:text-ink">Demonstração de lojista</Link>
          <Link href="/demo/motoboy" className="text-muted hover:text-ink">Demonstração de motoboy</Link>
        </nav>
        <nav aria-label="Documentos" className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">Documentos</p>
          {legalDocuments.map((d) => <Link key={d.slug} href={`/${d.slug}`} className="text-muted hover:text-ink">{d.title}</Link>)}
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-5 text-xs text-muted sm:flex-row sm:justify-between sm:px-8">
          <span>© Desenrola</span>
          <span>Documentos legais em versão de rascunho, em revisão jurídica.</span>
        </div>
      </div>
    </footer>
  );
}
