import type { Metadata } from "next";
import { LegalPage, Pending } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Política de Cookies",
  description: "Rascunho da Política de Cookies do Desenrola, em revisão jurídica.",
  alternates: { canonical: "/cookies" },
};

/** Lista factual: reflete exatamente o que o código grava hoje. Atualize ao criar novos cookies. */
const cookies = [
  { name: "sb-…-auth-token", what: "Mantém você conectado (sessão de login).", lasts: "Enquanto a sessão estiver ativa" },
  { name: "desenrola_loja", what: "Lembra qual loja o lojista selecionou por último.", lasts: "180 dias" },
  { name: "desenrola_contato_recente", what: "Evita solicitações de contato repetidas em sequência.", lasts: "1 minuto" },
];
const local = [
  { name: "desenrola:contatos:v1", what: "Histórico de contatos feitos neste aparelho (lojista)." },
  { name: "desenrola:instalar:dispensado", what: "Lembra que você dispensou o convite para instalar o app." },
];

export default function Page() {
  return (
    <LegalPage
      slug="cookies"
      intro={<p>O Desenrola usa apenas cookies <strong>essenciais</strong>, necessários para o login e o funcionamento do serviço. Não usamos cookies de publicidade nem ferramentas de análise de terceiros. Por isso não exibimos banner de consentimento; se isso mudar, esta política e o aviso serão atualizados.</p>}
      sections={[
        { id: "essenciais", title: "Cookies essenciais", body: <Table head={["Nome", "Para que serve", "Duração"]} rows={cookies.map((c) => [c.name, c.what, c.lasts])} /> },
        { id: "local", title: "Armazenamento no aparelho", body: <>
          <p>Algumas preferências ficam só no seu navegador (localStorage) e não são enviadas ao servidor. Você pode apagá-las limpando os dados do site.</p>
          <Table head={["Chave", "Para que serve"]} rows={local.map((c) => [c.name, c.what])} />
          <p>Quando o app é instalado, o navegador também guarda arquivos do próprio site (ícones e código) para abrir mais rápido. Páginas com dados pessoais não são guardadas.</p>
        </>},
        { id: "gerenciar", title: "Como gerenciar", body: <>
          <p>Você pode bloquear ou apagar cookies nas configurações do navegador. Sem os cookies essenciais não é possível entrar na conta.</p>
          <p>Contato: <Pending>E-MAIL DE CONTATO</Pending>.</p>
        </>},
      ]}
    />
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="bg-ice text-xs uppercase tracking-wider text-muted"><tr>{head.map((h) => <th key={h} className="px-3 py-3 font-semibold sm:px-4">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={i === 0 ? "break-all px-3 py-3 align-top font-mono text-xs sm:px-4" : "px-3 py-3 align-top sm:px-4"}>{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}
