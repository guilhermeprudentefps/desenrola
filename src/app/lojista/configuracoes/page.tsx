import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bell, FileText, KeyRound, LogOut, Store, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { legalDocuments } from "@/config/legal";
import { getCurrentStore } from "@/features/account/queries";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { getSession, requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Configurações — Lojista" };

/**
 * Configurações da conta do lojista: só o que tem fluxo real. Preferências de notificação e
 * push dependem de decisão (DECISIONS, item 16); exclusão de conta depende da operação do
 * provedor de pagamento (fila provider_action_requests) e não é exposta aqui.
 */
export default async function Page() {
  const { profile } = await requireRole("lojista");
  const [session, { stores, current }] = await Promise.all([getSession(), getCurrentStore()]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Configurações" description="Conta, segurança, lojas e documentos." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Section icon={UserRound} title="Conta">
          <dl className="grid gap-3 text-sm">
            <Row label="Nome" value={profile.fullName} />
            <Row label="E-mail de acesso" value={session?.email ?? "—"} />
            <Row label="Perfil" value="Lojista" />
            <Row label="Situação" value={profile.status === "ativo" ? "Ativa" : profile.status} />
          </dl>
          <p className="text-xs text-muted">Uma conta tem um único perfil. Para usar o Desenrola como motoboy, é preciso outra conta, com outro e-mail.</p>
        </Section>

        <Section icon={KeyRound} title="Segurança">
          <p className="text-sm text-ink/75">Troque a senha de acesso. Depois de salvar, você volta ao painel.</p>
          <LinkRow href="/redefinir-senha" label="Alterar senha" />
          <p className="text-xs text-muted">Esqueceu a senha? Saia da conta e use “Esqueci minha senha” na tela de entrada.</p>
        </Section>

        <Section icon={Store} title="Lojas da conta">
          <p className="text-sm text-ink/75">
            {stores.length} {stores.length === 1 ? "loja cadastrada" : "lojas cadastradas"}.{current ? <> Loja ativa: <strong>{current.name}</strong>.</> : null}
          </p>
          <LinkRow href="/lojista/lojas" label="Gerenciar lojas e trocar a loja ativa" />
          <LinkRow href="/lojista/lojas/nova" label="Cadastrar outra loja" />
        </Section>

        <Section icon={Bell} title="Notificações">
          <p className="text-sm text-ink/75">
            Avisos da conta (novos interessados, situação da assinatura e da loja) ficam na central de notificações do painel.
          </p>
          <LinkRow href="/lojista/notificacoes" label="Abrir notificações" />
          <p className="text-xs text-muted">Notificações no celular (push) e preferências por tipo de aviso ainda não estão disponíveis.</p>
        </Section>

        <Section icon={FileText} title="Documentos">
          <ul className="flex flex-col divide-y divide-line">
            {legalDocuments.map((d) => (
              <li key={d.slug} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <Link href={`/${d.slug}`} className="font-medium hover:text-brand">{d.title}</Link>
                <Badge tone={d.status === "vigente" ? "success" : "neutral"}>{d.status === "vigente" ? "Vigente" : "Rascunho"}</Badge>
              </li>
            ))}
          </ul>
        </Section>

        <Section icon={LogOut} title="Sessão">
          <p className="text-sm text-ink/75">Encerre o acesso neste aparelho.</p>
          <SignOutButton className="w-fit rounded-control border border-line px-4 py-2.5 font-semibold hover:bg-ink/5" />
        </Section>
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
      <h2 className="flex items-center gap-2 font-bold"><Icon className="size-5 text-brand" aria-hidden /> {title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-all font-medium">{value}</dd>
    </div>
  );
}

function LinkRow({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-3 rounded-control bg-ice px-4 py-3 text-sm font-semibold transition-colors hover:bg-ink/6">
      {label} <ArrowRight className="size-4 shrink-0 text-brand" aria-hidden />
    </Link>
  );
}
