import { Check, Motorbike, Store } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

/** Benefícios por público. Só o que o produto já faz (sem promessas de recursos futuros). */
const lojista = [
  "Encontre motoboys por cidade e bairro, vendo quem está disponível agora",
  "Publique vagas fixas ou freelancer com a remuneração informada",
  "Receba interessados numa fila da loja, sem ranking por ordem de chegada",
  "Fale direto por WhatsApp ou telefone, nos canais que o motoboy autorizou",
  "Gerencie várias unidades numa única conta",
];
const motoboy = [
  "Perfil profissional grátis, sem pedir endereço residencial",
  "Ligue a disponibilidade com um toque",
  "Veja vagas da sua região com turno e valor claros",
  "Entre na fila das lojas e seja avisado quando publicarem novas vagas",
  "Você decide se as lojas podem pedir seu WhatsApp, seu telefone ou nenhum",
];

export function Audiences() {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <article className="relative isolate flex flex-col gap-6 overflow-hidden rounded-panel bg-ink p-7 text-white sm:p-10">
        <div aria-hidden className="absolute -right-24 -top-24 -z-10 size-72 rounded-full bg-brand/30 blur-3xl" />
        <span className="grid size-12 place-items-center rounded-2xl bg-brand text-white"><Store className="size-6" aria-hidden /></span>
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Para lojistas</p>
          <h3 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Motoboy de confiança, perto da sua loja.</h3>
        </div>
        <ul className="flex flex-col gap-3 text-sm text-white/80">
          {lojista.map((t) => <li key={t} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden /> {t}</li>)}
        </ul>
        <div className="mt-auto flex flex-wrap gap-3">
          <ButtonLink href="/cadastro/lojista">Cadastrar minha loja</ButtonLink>
          <ButtonLink href="/#planos" variant="ghost" className="text-white ring-1 ring-white/20 hover:bg-white/10">Ver planos</ButtonLink>
        </div>
      </article>
      <article className="flex flex-col gap-6 rounded-panel border border-line bg-white p-7 shadow-card sm:p-10">
        <span className="grid size-12 place-items-center rounded-2xl bg-status-700 text-white"><Motorbike className="size-6" aria-hidden /></span>
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-status-700">Para motoboys</p>
          <h3 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Trabalho perto de casa. De graça.</h3>
        </div>
        <ul className="flex flex-col gap-3 text-sm text-ink/80">
          {motoboy.map((t) => <li key={t} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-status-700" aria-hidden /> {t}</li>)}
        </ul>
        <div className="mt-auto flex flex-wrap gap-3">
          <ButtonLink href="/cadastro/motoboy" variant="secondary">Criar perfil grátis</ButtonLink>
        </div>
      </article>
    </div>
  );
}
