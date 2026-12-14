"use client";

import { useState } from "react";
import { BadgeCheck, CreditCard, HeartHandshake, Megaphone, MessageCircle, Motorbike, Power, Search, Store, UserRound } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";

type Audience = "lojista" | "motoboy";

const steps: Record<Audience, { icon: typeof Store; title: string; text: string }[]> = {
  lojista: [
    { icon: Store, title: "Cadastre sua loja", text: "Uma ou várias unidades na mesma conta, cada uma com sua região." },
    { icon: CreditCard, title: "Ative um plano", text: "Mensal ou anual, com os mesmos recursos. A loja passa a aparecer para motoboys." },
    { icon: Search, title: "Encontre motoboys", text: "Filtre por cidade, bairro e disponibilidade. Veja só os canais que cada um autorizou." },
    { icon: Megaphone, title: "Publique oportunidades", text: "Vagas fixas ou freelancer, sempre com a remuneração informada. Interessados entram na sua fila." },
  ],
  motoboy: [
    { icon: UserRound, title: "Crie seu perfil grátis", text: "Nome de exibição, região e habilidades. Sem endereço residencial." },
    { icon: Power, title: "Fique disponível", text: "Um toque avisa às lojas da sua região que você está pronto para trabalhar." },
    { icon: BadgeCheck, title: "Veja oportunidades", text: "Vagas fixas e freelancer perto de você, com turno e valor claros." },
    { icon: HeartHandshake, title: "Demonstre interesse", text: "Entre na fila da loja e combine direto, por WhatsApp ou telefone." },
  ],
};

export function HowItWorks() {
  const [audience, setAudience] = useState<Audience>("lojista");
  return (
    <div className="flex flex-col gap-10">
      <Segmented
        label="Para quem"
        value={audience}
        onChange={setAudience}
        className="self-start"
        options={[{ value: "lojista", label: "Para lojistas", icon: Store }, { value: "motoboy", label: "Para motoboys", icon: Motorbike }]}
      />
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps[audience].map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="group relative flex flex-col gap-4 overflow-hidden rounded-card border border-line bg-white p-6 shadow-card">
            <span aria-hidden className="absolute right-5 top-4 text-5xl font-extrabold leading-none text-ink/[0.07] transition-colors group-hover:text-brand/25">{i + 1}</span>
            <span className="grid size-12 place-items-center rounded-2xl bg-ink text-white transition-colors group-hover:bg-brand"><Icon className="size-5" aria-hidden /></span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Passo {i + 1}</p>
              <h3 className="mt-1 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href={`/cadastro/${audience}`}>{audience === "lojista" ? "Cadastrar minha loja" : "Criar perfil grátis"}</ButtonLink>
        <span className="flex items-center gap-2 text-sm text-muted"><MessageCircle className="size-4 text-brand" aria-hidden /> Contato direto, sem intermediários.</span>
      </div>
    </div>
  );
}
