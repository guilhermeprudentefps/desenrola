"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Bell, FileText, KeyRound, LogOut, Store, UserRound, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { legalDocuments } from "@/config/legal";
import { demoMerchant } from "@/features/demo/data";
import { useLojistaDemo } from "../lojista-demo-context";
import { demoHref } from "./demo-shell-parts";

/** Configurações na demonstração (espelha /lojista/configuracoes; sem conta, senha ou sessão reais). */
export function DemoSettings() {
  const { stores, currentStore } = useLojistaDemo();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Configurações" description="Conta, segurança, lojas e documentos." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section icon={UserRound} title="Conta">
          <dl className="grid gap-3 text-sm">
            <Row label="Nome" value={demoMerchant.fullName} />
            <Row label="E-mail de acesso" value="Conta fictícia, sem e-mail" />
            <Row label="Perfil" value="Lojista" />
          </dl>
          <p className="text-xs text-muted">Uma conta tem um único perfil. Para usar o Desenrola como motoboy, é preciso outra conta, com outro e-mail.</p>
        </Section>
        <Section icon={KeyRound} title="Segurança">
          <p className="text-sm text-ink/75">Na área real, a senha é trocada por aqui. A demonstração não tem login nem senha.</p>
          <p className="rounded-control bg-ice px-4 py-3 text-sm font-semibold text-ink/50">Alterar senha (indisponível na demonstração)</p>
        </Section>
        <Section icon={Store} title="Lojas da conta">
          <p className="text-sm text-ink/75">{stores.length} {stores.length === 1 ? "loja cadastrada" : "lojas cadastradas"}. Loja ativa: <strong>{currentStore.name}</strong>.</p>
          <LinkRow href={demoHref("/lojas")} label="Gerenciar lojas e trocar a loja ativa" />
        </Section>
        <Section icon={Bell} title="Notificações">
          <p className="text-sm text-ink/75">Avisos da conta (novos interessados, situação da assinatura e da loja) ficam na central de notificações do painel.</p>
          <LinkRow href={demoHref("/notificacoes")} label="Abrir notificações" />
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
          <p className="text-sm text-ink/75">A demonstração não abre sessão. Ao sair, nada fica guardado.</p>
          <LinkRow href="/" label="Sair da demonstração" />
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
