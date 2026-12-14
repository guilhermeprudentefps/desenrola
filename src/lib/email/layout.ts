/**
 * Identidade visual dos e-mails do Desenrola. HTML de e-mail (tabelas + estilos inline),
 * compatível com Gmail, Outlook e Apple Mail. Sem dependências e sem aliases `@/`, para que o
 * script `supabase/scripts/build-email-templates.mjs` possa importá-lo direto com Node.
 */
export const emailBrand = {
  name: "DESENROLA",
  brand: "#FF4D00",
  brandDark: "#C23A00",
  ink: "#111111",
  muted: "#6B6B6B",
  line: "#E5E5E5",
  ice: "#F5F5F5",
  font: "Poppins, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
} as const;

export type EmailContent = {
  /** Texto curto exibido na prévia da caixa de entrada. */
  preheader: string;
  title: string;
  /** Parágrafos (HTML já confiável/escapado). */
  paragraphs: string[];
  cta?: { label: string; href: string };
  /** Texto pequeno abaixo do botão (ex.: validade do link). */
  note?: string;
  /** Linhas do rodapé (ex.: por que recebeu este e-mail). */
  footer?: string;
  /** URL base do site, usada para o logo. Em modelos do Supabase: "{{ .SiteURL }}". */
  siteUrl: string;
};

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function renderEmail(c: EmailContent): string {
  const b = emailBrand;
  const p = (html: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:${b.ink};">${html}</p>`;
  const cta = c.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;"><tr><td style="border-radius:999px;background:${b.brand};">
<a href="${c.cta.href}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${b.font};font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;">${c.cta.label}</a>
</td></tr></table>
<p style="margin:0 0 16px;font-size:12px;line-height:18px;color:${b.muted};">Se o botão não funcionar, copie e cole este endereço no navegador:<br><a href="${c.cta.href}" style="color:${b.brandDark};word-break:break-all;">${c.cta.href}</a></p>`
    : "";
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${c.title}</title>
</head>
<body style="margin:0;padding:0;background:${b.ice};font-family:${b.font};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${c.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${b.ice};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:0 4px 20px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle;"><img src="${c.siteUrl}/icons/icon-192.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:10px;"></td>
<td style="vertical-align:middle;padding-left:10px;font-size:18px;font-weight:800;letter-spacing:-0.3px;color:${b.ink};">${b.name}</td>
</tr></table>
</td></tr>
<tr><td style="background:#FFFFFF;border:1px solid ${b.line};border-radius:20px;overflow:hidden;">
<div style="height:6px;background:${b.brand};line-height:6px;font-size:0;">&nbsp;</div>
<div style="padding:32px 28px 12px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:30px;font-weight:800;color:${b.ink};">${c.title}</h1>
${c.paragraphs.map(p).join("\n")}
${cta}
${c.note ? `<p style="margin:0 0 20px;font-size:13px;line-height:20px;color:${b.muted};">${c.note}</p>` : ""}
</div>
</td></tr>
<tr><td style="padding:20px 8px 0;font-size:12px;line-height:18px;color:${b.muted};text-align:center;">
${c.footer ? `${c.footer}<br>` : ""}DESENROLA · Conexão profissional entre lojas e motoboys da mesma região.<br>
Não é aplicativo de entregas e não intermedeia pagamentos.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}
