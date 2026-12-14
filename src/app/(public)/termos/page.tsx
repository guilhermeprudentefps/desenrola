import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Pending } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Termos de Uso",
  description: "Rascunho dos Termos de Uso do Desenrola, em revisão jurídica.",
  alternates: { canonical: "/termos" },
};

export default function Page() {
  return (
    <LegalPage
      slug="termos"
      intro={<p>Estes termos regem o uso do Desenrola, serviço on-line que conecta estabelecimentos que trabalham com delivery (“lojistas”) a motoboys profissionais da mesma região. Responsável pelo serviço: <Pending>RAZÃO SOCIAL, CNPJ E ENDEREÇO</Pending>.</p>}
      sections={[
        { id: "servico", title: "O que é o Desenrola", body: <>
          <p>O Desenrola é uma plataforma de aproximação profissional. Ele permite que lojistas encontrem motoboys por região, publiquem oportunidades de trabalho e solicitem contato, e que motoboys mantenham um perfil profissional e demonstrem interesse em oportunidades.</p>
          <p>O Desenrola <strong>não é aplicativo de entregas</strong>: não recebe pedidos, não despacha corridas, não intermedeia pagamentos entre lojistas e motoboys e não é parte das contratações feitas entre eles.</p>
        </>},
        { id: "contas", title: "Cadastro e conta", body: <>
          <ul>
            <li>Cada conta tem um único perfil: lojista ou motoboy.</li>
            <li>O e-mail precisa ser confirmado antes do primeiro acesso.</li>
            <li>O usuário é responsável pela veracidade dos dados informados e pelo sigilo da senha.</li>
            <li>Idade mínima para uso: <Pending>IDADE MÍNIMA</Pending>.</li>
          </ul>
        </>},
        { id: "lojistas", title: "Regras para lojistas", body: <>
          <ul>
            <li>Uma conta de lojista pode cadastrar várias lojas, cada uma com sua região.</li>
            <li>Buscar motoboys, publicar oportunidades e solicitar contato exigem plano ativo.</li>
            <li>Toda oportunidade deve informar a remuneração oferecida.</li>
            <li>A fila de interesse não ordena motoboys por ordem de chegada; a escolha é da loja.</li>
            <li>Os dados de contato recebidos só podem ser usados para tratar da oportunidade de trabalho. <Pending>REGRAS ADICIONAIS DE USO DOS CONTATOS</Pending></li>
          </ul>
        </>},
        { id: "motoboys", title: "Regras para motoboys", body: <>
          <ul>
            <li>O uso é gratuito para motoboys.</li>
            <li>O motoboy escolhe se as lojas podem receber seu WhatsApp, seu telefone ou nenhum dos dois, e pode mudar isso quando quiser.</li>
            <li>Demonstrar interesse em uma oportunidade não garante contratação.</li>
          </ul>
        </>},
        { id: "planos", title: "Planos e pagamento", body: <>
          <p>Planos oficiais para lojistas, com os mesmos recursos:</p>
          <ul>
            <li>Mensal: R$ 59,99 por mês.</li>
            <li>Anual: R$ 480,00 por ano (equivale a R$ 40,00 por mês).</li>
          </ul>
          <p>Forma de pagamento, renovação, cancelamento, reembolso e tolerância por atraso: <Pending>CONDIÇÕES COMERCIAIS E PROVEDOR DE PAGAMENTO</Pending>. A cobrança on-line ainda não está disponível.</p>
        </>},
        { id: "conduta", title: "Conduta e denúncias", body: <>
          <p>Usuários podem denunciar perfis, lojas e oportunidades. A equipe do Desenrola analisa as denúncias e pode suspender ou bloquear contas. Critérios, prazos e direito de contestação: <Pending>POLÍTICA DE MODERAÇÃO</Pending>.</p>
        </>},
        { id: "responsabilidade", title: "Responsabilidades", body: <>
          <p>As relações de trabalho, combinados e pagamentos entre lojistas e motoboys são de responsabilidade exclusiva das partes. <Pending>CLÁUSULAS DE LIMITAÇÃO DE RESPONSABILIDADE</Pending></p>
        </>},
        { id: "dados", title: "Dados pessoais", body: <>
          <p>O tratamento de dados pessoais está descrito na <Link href="/privacidade" className="font-semibold text-brand hover:underline">Política de Privacidade</Link> e o uso de cookies na <Link href="/cookies" className="font-semibold text-brand hover:underline">Política de Cookies</Link>.</p>
        </>},
        { id: "alteracoes", title: "Alterações e encerramento", body: <>
          <p>Cada versão destes termos é identificada por um número. Forma de aviso sobre novas versões, encerramento de conta e exclusão de dados: <Pending>REGRAS DE ALTERAÇÃO, ENCERRAMENTO E RETENÇÃO</Pending>.</p>
        </>},
        { id: "contato", title: "Contato e foro", body: <>
          <p>Canal de atendimento: <Pending>E-MAIL DE CONTATO</Pending>. Foro e legislação aplicável: <Pending>FORO</Pending>.</p>
        </>},
      ]}
    />
  );
}
