import { escapeHtml as e, renderEmail } from "./layout.ts";

/* ------------------------------------------------------------------------------------------
 * 1) Modelos de AUTENTICAÇÃO (enviados pelo Supabase Auth).
 *    Usam variáveis do Supabase ({{ .SiteURL }}, {{ .RedirectTo }}, {{ .TokenHash }}) e são
 *    gerados em `supabase/templates/*.html` pelo script build-email-templates.mjs.
 *    O link usa `token_hash` (funciona em qualquer aparelho) e cai em /auth/callback, que já
 *    aceita esse formato. {{ .RedirectTo }} já contém `?next=...` (ver authCallbackUrl).
 * ---------------------------------------------------------------------------------------- */
const SB = { site: "{{ .SiteURL }}", redirect: "{{ .RedirectTo }}", hash: "{{ .TokenHash }}", email: "{{ .Email }}", newEmail: "{{ .NewEmail }}" };

export const authTemplates = {
  confirmation: {
    subject: "Confirme seu e-mail no Desenrola",
    html: renderEmail({
      siteUrl: SB.site,
      preheader: "Falta só um passo para ativar sua conta.",
      title: "Confirme seu e-mail",
      paragraphs: [
        "Que bom ter você no Desenrola! Para ativar sua conta, confirme que este e-mail é seu.",
        "Depois da confirmação, você entra direto e completa seu perfil profissional ou cadastra sua loja.",
      ],
      cta: { label: "Confirmar meu e-mail", href: `${SB.redirect}&token_hash=${SB.hash}&type=email` },
      note: "O link vale por tempo limitado e só pode ser usado uma vez. Se expirar, peça outro na tela de login.",
      footer: "Você recebeu este e-mail porque alguém criou uma conta no Desenrola com este endereço. Se não foi você, ignore esta mensagem.",
    }),
  },
  recovery: {
    subject: "Redefina sua senha do Desenrola",
    html: renderEmail({
      siteUrl: SB.site,
      preheader: "Crie uma nova senha para entrar na sua conta.",
      title: "Redefinir senha",
      paragraphs: [
        "Recebemos um pedido para redefinir a senha da sua conta no Desenrola.",
        "Toque no botão abaixo para criar uma nova senha.",
      ],
      cta: { label: "Criar nova senha", href: `${SB.redirect}&token_hash=${SB.hash}&type=recovery` },
      note: "O link vale por tempo limitado e só pode ser usado uma vez.",
      footer: "Não pediu a troca de senha? Ignore este e-mail: sua senha atual continua valendo.",
    }),
  },
  emailChange: {
    subject: "Confirme a troca de e-mail no Desenrola",
    html: renderEmail({
      siteUrl: SB.site,
      preheader: "Confirme o novo endereço da sua conta.",
      title: "Confirme seu novo e-mail",
      paragraphs: [
        `Recebemos um pedido para trocar o e-mail da sua conta de <strong>${SB.email}</strong> para <strong>${SB.newEmail}</strong>.`,
      ],
      cta: { label: "Confirmar novo e-mail", href: `${SB.redirect}&token_hash=${SB.hash}&type=email_change` },
      footer: "Se você não pediu essa troca, ignore este e-mail e altere sua senha.",
    }),
  },
} as const;

/* ------------------------------------------------------------------------------------------
 * 2) Modelos de NOTIFICAÇÃO (envio pelo app). Somente eventos que o banco já registra:
 *    nova oportunidade na região (motoboy), novo interessado (lojista), conta suspensa/reativada.
 *    O ENVIO ainda não está ligado: depende da escolha do provedor de e-mail (DECISIONS).
 * ---------------------------------------------------------------------------------------- */
export type NotificationEmail = { subject: string; html: string };

export function newOpportunityEmail(siteUrl: string, d: { firstName: string; storeName: string; title: string; neighborhood: string; city: string; pay: string; opportunityId: string }): NotificationEmail {
  return {
    subject: `Nova oportunidade em ${d.neighborhood}: ${d.title}`,
    html: renderEmail({
      siteUrl,
      preheader: `${d.storeName} publicou uma vaga perto de você.`,
      title: "Nova oportunidade na sua região",
      paragraphs: [
        `Olá, ${e(d.firstName)}! <strong>${e(d.storeName)}</strong> publicou uma oportunidade em ${e(d.neighborhood)}, ${e(d.city)}.`,
        `<strong>${e(d.title)}</strong><br>Remuneração: ${e(d.pay)}`,
      ],
      cta: { label: "Ver oportunidade", href: `${siteUrl}/motoboy/oportunidades` },
      footer: "Você recebe este aviso porque está na fila de interesse desta loja.",
    }),
  };
}

export function newInterestEmail(siteUrl: string, d: { firstName: string; courierName: string; opportunityTitle: string; opportunityId: string }): NotificationEmail {
  return {
    subject: `Novo interessado: ${d.opportunityTitle}`,
    html: renderEmail({
      siteUrl,
      preheader: `${d.courierName} demonstrou interesse na sua vaga.`,
      title: "Você tem um novo interessado",
      paragraphs: [
        `Olá, ${e(d.firstName)}! <strong>${e(d.courierName)}</strong> demonstrou interesse na oportunidade <strong>${e(d.opportunityTitle)}</strong>.`,
        "Veja o perfil e, se fizer sentido, solicite o contato pelo app.",
      ],
      cta: { label: "Ver interessados", href: `${siteUrl}/lojista/interessados?vaga=${encodeURIComponent(d.opportunityId)}` },
      footer: "Você recebe este aviso porque é responsável por esta loja no Desenrola.",
    }),
  };
}

export function accountStatusEmail(siteUrl: string, d: { firstName: string; status: "suspended" | "active" }): NotificationEmail {
  const suspended = d.status === "suspended";
  return {
    subject: suspended ? "Sua conta no Desenrola foi suspensa" : "Sua conta no Desenrola foi reativada",
    html: renderEmail({
      siteUrl,
      preheader: suspended ? "Informações sobre a situação da sua conta." : "Você já pode usar o Desenrola normalmente.",
      title: suspended ? "Conta suspensa" : "Conta reativada",
      paragraphs: suspended
        ? [`Olá, ${e(d.firstName)}. Sua conta foi suspensa pela equipe do Desenrola após análise.`, "Se você acredita que houve um engano, responda pelo canal de atendimento."]
        : [`Olá, ${e(d.firstName)}! Sua conta foi reativada e você já pode usar o Desenrola normalmente.`],
      cta: suspended ? undefined : { label: "Entrar", href: `${siteUrl}/entrar` },
    }),
  };
}

/** Exemplos usados SOMENTE na pré-visualização de desenvolvimento (/dev/emails). */
export function emailPreviews(siteUrl: string): { id: string; label: string; subject: string; html: string }[] {
  const demo = (html: string) => html.replaceAll("{{ .SiteURL }}", siteUrl).replaceAll("{{ .RedirectTo }}", `${siteUrl}/auth/callback?next=%2Fpainel`).replaceAll("{{ .TokenHash }}", "EXEMPLO").replaceAll("{{ .Email }}", "antigo@exemplo.com").replaceAll("{{ .NewEmail }}", "novo@exemplo.com");
  return [
    { id: "confirmacao", label: "Confirmação de cadastro", ...authTemplates.confirmation, html: demo(authTemplates.confirmation.html) },
    { id: "recuperacao", label: "Recuperação de senha", ...authTemplates.recovery, html: demo(authTemplates.recovery.html) },
    { id: "troca-email", label: "Troca de e-mail", ...authTemplates.emailChange, html: demo(authTemplates.emailChange.html) },
    { id: "oportunidade", label: "Nova oportunidade (motoboy)", ...newOpportunityEmail(siteUrl, { firstName: "Exemplo", storeName: "Loja Exemplo", title: "Motoboy freelancer para o jantar", neighborhood: "Bairro Exemplo", city: "Cidade Exemplo", pay: "R$ 00,00 por diária (exemplo)", opportunityId: "exemplo" }) },
    { id: "interessado", label: "Novo interessado (lojista)", ...newInterestEmail(siteUrl, { firstName: "Exemplo", courierName: "Motoboy Exemplo", opportunityTitle: "Motoboy fixo (exemplo)", opportunityId: "exemplo" }) },
    { id: "suspensa", label: "Conta suspensa", ...accountStatusEmail(siteUrl, { firstName: "Exemplo", status: "suspended" }) },
    { id: "reativada", label: "Conta reativada", ...accountStatusEmail(siteUrl, { firstName: "Exemplo", status: "active" }) },
  ];
}
