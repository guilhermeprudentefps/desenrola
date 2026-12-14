import { ChevronDown } from "lucide-react";

/** Perguntas frequentes: respostas restritas a regras já aprovadas (DECISIONS) e ao que o produto faz. */
const items = [
  { q: "O DESENROLA é um aplicativo de entregas?", a: "Não. O DESENROLA não recebe pedidos, não despacha corridas e não intermedeia pagamentos entre lojas e motoboys. Ele aproxima as duas partes; a contratação e os combinados são feitos diretamente entre elas." },
  { q: "Quanto custa?", a: "Para motoboys, é gratuito. Para lojistas, há dois planos com os mesmos recursos: Mensal, de R$ 59,99, e Anual, de R$ 480,00 (equivale a R$ 40,00 por mês, com cobrança anual de R$ 480,00)." },
  { q: "Os motoboys da fila de interesse têm prioridade por ordem de chegada?", a: "Não. A fila reúne os interessados para a loja avaliar, sem ranking por ordem de entrada, nos dois planos." },
  { q: "Como funciona o contato?", a: "A loja solicita o contato pelo aplicativo e recebe o WhatsApp ou o telefone, somente pelos canais que o motoboy autorizou. Cada solicitação fica registrada. Um contato não é uma contratação." },
  { q: "Quais dados pessoais ficam visíveis?", a: "As lojas veem o nome de exibição, a idade, a região, as habilidades e a disponibilidade. A data de nascimento fica privada, e o endereço residencial nunca é pedido. O número de telefone só é entregue quando a loja solicita contato, e só nos canais autorizados." },
  { q: "Posso cadastrar mais de uma loja?", a: "Sim. Uma conta de lojista pode ter várias unidades, cada uma com sua região, suas oportunidades e sua fila." },
  { q: "Como instalo no celular?", a: "Abra o DESENROLA no navegador do celular. No Android, use o convite “Instalar app” ou o menu do Chrome. No iPhone, toque em Compartilhar e depois em “Adicionar à Tela de Início”." },
];

export function Faq() {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white">
      {items.map((i) => (
        <details key={i.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold sm:p-6 [&::-webkit-details-marker]:hidden">
            {i.q}
            <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <p className="-mt-1 px-5 pb-5 text-sm leading-relaxed text-muted sm:px-6 sm:pb-6">{i.a}</p>
        </details>
      ))}
    </div>
  );
}

export const faqItems = items;
