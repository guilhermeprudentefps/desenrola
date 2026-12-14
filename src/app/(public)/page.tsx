import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, Banknote, Ban, Eye, MapPin, MessageCircle, Motorbike, Store, Users, Building2,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Audiences } from "@/features/landing/audiences";
import { Faq } from "@/features/landing/faq";
import { HeroVisual } from "@/features/landing/hero-visual";
import { HowItWorks } from "@/features/landing/how-it-works";
import { Pricing } from "@/features/landing/pricing";
import { SiteFooter } from "@/features/landing/site-footer";
import { SiteHeader } from "@/features/landing/site-header";

export const metadata: Metadata = {
  title: { absolute: "Desenrola | Lojas e motoboys da mesma região" },
  description: "Encontre motoboys profissionais perto da sua loja, publique vagas com remuneração clara e fale direto pelo WhatsApp. Para motoboys, é grátis.",
  alternates: { canonical: "/" },
};

const benefits = [
  { icon: MapPin, title: "Busca por bairro", text: "Encontre quem trabalha na sua cidade e no seu bairro, com filtro de disponibilidade." },
  { icon: MessageCircle, title: "Contato direto", text: "WhatsApp ou telefone, só pelos canais que cada pessoa autorizou. Sem chat obrigatório." },
  { icon: Banknote, title: "Remuneração clara", text: "Toda oportunidade informa quanto paga: diária, valor por km ou como for combinado." },
  { icon: Users, title: "Fila de interesse", text: "Motoboys interessados ficam reunidos para a loja avaliar, sem ranking por ordem de chegada." },
  { icon: Eye, title: "Privacidade de verdade", text: "Endereço residencial nunca é pedido. Data de nascimento fica privada; aparece só a idade." },
  { icon: Building2, title: "Várias lojas, uma conta", text: "Gerencie unidades diferentes, cada uma com sua região e suas oportunidades." },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-ink text-white">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 -z-10 size-[34rem] rounded-full bg-brand/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-56 -left-32 -z-10 size-[26rem] rounded-full bg-brand/10 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-full opacity-[0.05] [background:repeating-linear-gradient(-12deg,transparent_0_34px,white_34px_36px)] [mask-image:linear-gradient(to_right,black,transparent_60%)]" />

        <SiteHeader />

        <div className="mx-auto grid w-full max-w-6xl gap-14 px-5 pb-20 pt-8 sm:px-8 lg:grid-cols-[1.3fr_1fr] lg:items-center lg:gap-8 lg:pb-28 lg:pt-12">
          <div className="flex flex-col gap-8">
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-white/8 py-1.5 pl-1.5 pr-4 text-sm text-white/80 ring-1 ring-white/10">
              <span aria-hidden className="relative grid size-6 place-items-center"><span className="absolute size-2.5 animate-ping rounded-full bg-status/60" /><span className="size-2.5 rounded-full bg-status" /></span>
              Lojas e motoboys da mesma região
            </span>
            <h1 className="text-[2.6rem] font-extrabold leading-[1.04] tracking-tight sm:text-6xl lg:text-[3.6rem] xl:text-[4rem] lg:whitespace-nowrap">
              Mais que entregas.
              <br />
              <span className="relative inline-block text-brand">
                São oportunidades.
                <svg aria-hidden viewBox="0 0 300 12" className="absolute -bottom-2 left-0 h-3 w-full text-brand/60" preserveAspectRatio="none">
                  <path d="M2 9C60 3 140 2 298 6" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="max-w-lg text-lg text-white/70">
              O Desenrola conecta estabelecimentos que trabalham com delivery a motoboys profissionais da mesma região. Busca regional, vagas com remuneração clara e contato direto.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/cadastro/lojista" size="lg"><Store className="size-5" aria-hidden /> Sou lojista</ButtonLink>
              <ButtonLink href="/cadastro/motoboy" size="lg" variant="ghost" className="bg-white text-ink hover:bg-ice"><Motorbike className="size-5" aria-hidden /> Sou motoboy</ButtonLink>
            </div>
            <p className="text-sm text-white/55">
              Já tem conta? <Link href="/entrar" className="font-semibold text-white underline-offset-4 hover:underline">Entrar</Link>
              <span aria-hidden className="mx-2">·</span>
              Motoboys usam de graça.
            </p>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* FAIXA */}
      <div className="bg-brand text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-sm font-medium sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="flex items-center gap-2"><Ban className="size-4" aria-hidden /> Não é aplicativo de entregas.</span>
          <span className="text-white/85">Não recebe pedidos, não despacha corridas e não intermedeia pagamentos entre lojistas e motoboys.</span>
        </div>
      </div>

      {/* COMO FUNCIONA */}
      <section id="como-funciona" aria-labelledby="como-funciona-titulo" className="scroll-mt-6 mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Como funciona</p>
        <h2 id="como-funciona-titulo" className="mt-3 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">Do cadastro ao contato em quatro passos.</h2>
        <div className="mt-10"><HowItWorks /></div>
      </section>

      {/* BENEFÍCIOS */}
      <section id="beneficios" aria-labelledby="beneficios-titulo" className="scroll-mt-6 bg-white">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[22rem_1fr] lg:py-28">
          <div className="lg:sticky lg:top-10 lg:self-start">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Benefícios</p>
            <h2 id="beneficios-titulo" className="mt-3 text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-[2.75rem]">Feito para quem vive o delivery.</h2>
            <p className="mt-4 text-muted">Ferramentas simples para lojas acharem motoboys de confiança e para motoboys acharem trabalho perto de casa.</p>
          </div>
          <ul className="grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2">
            {benefits.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex flex-col gap-3 bg-white p-7">
                <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand"><Icon className="size-5" aria-hidden /></span>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="text-sm text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* PARA QUEM */}
      <section id="para-quem" aria-labelledby="para-quem-titulo" className="scroll-mt-6 mx-auto w-full max-w-6xl px-5 pt-20 sm:px-8 lg:pt-28">
        <div className="mb-10 max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Para quem</p>
          <h2 id="para-quem-titulo" className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">Dois lados. Um mesmo bairro.</h2>
        </div>
        <Audiences />
      </section>

      {/* PLANOS */}
      <section id="planos" aria-labelledby="planos-titulo" className="scroll-mt-6 mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <div className="mb-10 max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Planos para lojistas</p>
          <h2 id="planos-titulo" className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">Os mesmos recursos. Você escolhe como pagar.</h2>
        </div>
        <Pricing />
      </section>

      {/* DÚVIDAS */}
      <section id="duvidas" aria-labelledby="duvidas-titulo" className="scroll-mt-6 bg-white">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[22rem_1fr] lg:py-28">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Dúvidas</p>
            <h2 id="duvidas-titulo" className="mt-3 text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-[2.75rem]">Perguntas frequentes</h2>
            <p className="mt-4 text-muted">Não achou sua resposta? Veja os <Link href="/termos" className="font-semibold text-ink underline-offset-4 hover:underline">Termos de Uso</Link> e a <Link href="/privacidade" className="font-semibold text-ink underline-offset-4 hover:underline">Política de Privacidade</Link>.</p>
          </div>
          <Faq />
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="px-5 py-20 sm:px-8">
        <div className="relative isolate mx-auto flex max-w-6xl flex-col items-start gap-6 overflow-hidden rounded-panel bg-ink p-8 text-white sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div aria-hidden className="absolute -right-20 -top-20 -z-10 size-80 rounded-full bg-brand/35 blur-3xl" />
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Juntos, a gente chega mais longe.</h2>
            <p className="mt-2 text-white/65">Crie sua conta e veja quem está perto de você.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/cadastro" size="lg">Criar conta <ArrowRight className="size-5" aria-hidden /></ButtonLink>
            <ButtonLink href="/entrar" size="lg" variant="ghost" className="text-white ring-1 ring-white/20 hover:bg-white/10">Entrar</ButtonLink>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
