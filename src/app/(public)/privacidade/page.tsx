import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Pending } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description: "Rascunho da Política de Privacidade do Desenrola, em revisão jurídica.",
  alternates: { canonical: "/privacidade" },
};

export default function Page() {
  return (
    <LegalPage
      slug="privacidade"
      intro={<p>Esta política descreve quais dados pessoais o Desenrola trata, para quê e quem pode vê-los. Controlador: <Pending>RAZÃO SOCIAL E CNPJ</Pending>. Encarregado (DPO): <Pending>NOME E CONTATO DO ENCARREGADO</Pending>.</p>}
      sections={[
        { id: "coletados", title: "Dados que coletamos", body: <>
          <p><strong>De todos os usuários:</strong> nome completo, e-mail, celular, senha (armazenada de forma cifrada pelo provedor de autenticação) e tipo de perfil.</p>
          <p><strong>De motoboys:</strong> nome de exibição, data de nascimento, estado, cidade e bairro de atuação, habilidades, disponibilidade, foto de perfil (opcional) e as preferências de contato (WhatsApp e telefone).</p>
          <p><strong>De lojistas:</strong> dados das lojas (nome, categoria, região, logo e fotos opcionais), oportunidades publicadas e situação da assinatura.</p>
          <p><strong>Registros de uso:</strong> interesses em oportunidades, solicitações de contato (qual loja pediu o contato de qual motoboy e quando), notificações, denúncias e registros de auditoria de ações administrativas.</p>
          <p>O Desenrola <strong>não pede endereço residencial</strong>.</p>
        </>},
        { id: "visibilidade", title: "Quem vê o quê", body: <>
          <ul>
            <li>Lojistas com plano ativo veem do motoboy: nome de exibição, idade (não a data de nascimento), região, habilidades, disponibilidade e foto, se houver.</li>
            <li>O número de celular só é entregue a uma loja quando ela solicita contato, e apenas pelos canais que o motoboy autorizou. Cada solicitação fica registrada.</li>
            <li>Motoboys veem das lojas: nome, categoria, região, logo, fotos e oportunidades publicadas.</li>
            <li>A equipe administrativa do Desenrola acessa os dados necessários para suporte, moderação e segurança, e suas ações ficam registradas.</li>
          </ul>
        </>},
        { id: "finalidades", title: "Para que usamos", body: <>
          <ul>
            <li>Criar e manter a conta e autenticar o acesso.</li>
            <li>Permitir a busca regional e a aproximação entre lojas e motoboys.</li>
            <li>Enviar avisos dentro do aplicativo (novas oportunidades, interesses) e e-mails de conta (confirmação e recuperação de senha).</li>
            <li>Analisar denúncias, prevenir abusos e manter a segurança.</li>
          </ul>
          <p>Bases legais de cada finalidade: <Pending>BASES LEGAIS (LGPD, ART. 7º)</Pending>.</p>
        </>},
        { id: "compartilhamento", title: "Com quem compartilhamos", body: <>
          <p>Os dados ficam armazenados em provedor de banco de dados e autenticação (Supabase). Hospedagem do site: <Pending>PROVEDOR DE HOSPEDAGEM</Pending>. Envio de e-mails: <Pending>PROVEDOR DE E-MAIL</Pending>. Pagamentos: <Pending>PROVEDOR DE PAGAMENTO</Pending>. Localização dos servidores e transferência internacional: <Pending>A DEFINIR</Pending>.</p>
          <p>O Desenrola não vende dados pessoais.</p>
        </>},
        { id: "retencao", title: "Por quanto tempo guardamos", body: <>
          <p><Pending>PRAZOS DE RETENÇÃO E EXCLUSÃO</Pending></p>
        </>},
        { id: "direitos", title: "Seus direitos", body: <>
          <p>Você pode corrigir seus dados a qualquer momento em <strong>Minha conta</strong> e no seu perfil, e mudar as preferências de contato quando quiser. Para os demais direitos previstos na LGPD (acesso, portabilidade, eliminação, entre outros): <Pending>CANAL E PRAZO DE ATENDIMENTO</Pending>.</p>
        </>},
        { id: "seguranca", title: "Segurança", body: <>
          <p>O acesso aos dados é restrito por regras no próprio banco de dados, de modo que cada usuário só acessa o que lhe é permitido. Fotos ficam em armazenamento privado e são exibidas por links temporários. Conexões usam HTTPS.</p>
        </>},
        { id: "cookies", title: "Cookies e armazenamento local", body: <>
          <p>Veja a <Link href="/cookies" className="font-semibold text-brand hover:underline">Política de Cookies</Link>.</p>
        </>},
      ]}
    />
  );
}
