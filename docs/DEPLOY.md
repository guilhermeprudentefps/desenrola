# DESENROLA: publicação e produção

Checklist para colocar o DESENROLA no ar. Nada aqui foi executado: depende do domínio, da
hospedagem e das credenciais, que ainda não foram definidos.

## 1. Variáveis de ambiente (produção)

| Variável | Onde | Obrigatória | Para quê |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | público | sim | Projeto Supabase de produção |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | público | sim | Chave publicável (respeita RLS) |
| `NEXT_PUBLIC_SITE_URL` | público | recomendada | `https://SEU-DOMINIO`, sem barra final. Links de e-mail, Open Graph, sitemap e robots. Sem ela, usa a URL do Netlify (`URL`/`DEPLOY_PRIME_URL`, fixada no build) ou da Vercel |
| `DESENROLA_INDEXAVEL` | servidor | fora da Vercel | `1` só em produção para liberar indexação |
| `SUPABASE_SERVICE_ROLE_KEY` | **servidor** | futuro (webhook) | Nunca com prefixo `NEXT_PUBLIC_` |
| `GOOGLE_PLACES_API_KEY` | **servidor** | não | Fotos reais de fachada (desligado sem ela) |
| `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY` | público | não | Mapa embutido (pendência 9) |
| `BILLING_PROVIDER`, `BILLING_WEBHOOK_SECRET` | **servidor** | reservado | Só após aprovar o provedor (pendência 6) |

Variáveis de teste (`SUPABASE_SECRET_KEY`, `E2E_PASSWORD`, `DESENROLA_DB_URL`, `DESENROLA_ADMIN_*`)
**nunca** vão para a hospedagem.

## 2. Domínio

1. Registrar o domínio e apontar o DNS para a hospedagem escolhida (`[A DEFINIR]`).
2. Ativar HTTPS (certificado automático da hospedagem) e redirecionar `www` ↔ raiz.
3. Ativar HSTS na hospedagem depois que o HTTPS estiver estável.
4. Definir `NEXT_PUBLIC_SITE_URL` com o domínio final e refazer o build.

## 3. Supabase (projeto de produção)

> O projeto de testes é o DESENROLA-TESTE. A produção deve ser um projeto **separado**.

- **Authentication → URL Configuration**
  - *Site URL*: `https://SEU-DOMINIO`
  - *Redirect URLs*: `https://SEU-DOMINIO/auth/callback**`
    (obrigatório: os modelos de e-mail usam `{{ .RedirectTo }}`; se o destino não estiver na
    lista, o Supabase cai na Site URL e o link de confirmação quebra).
- **Authentication → Email Templates**: colar o HTML de `supabase/templates/`
  - Confirm signup → `confirmation.html` (assunto: “Confirme seu e-mail no Desenrola”)
  - Reset password → `recovery.html` (assunto: “Redefina sua senha do Desenrola”)
  - Change email address → `email_change.html` (assunto: “Confirme a troca de e-mail no Desenrola”)
  - Para regerar após mudar a identidade: `node supabase/scripts/build-email-templates.mjs`
- **Authentication → SMTP**: configurar SMTP próprio (`[PROVEDOR DE E-MAIL A DEFINIR]`). O SMTP
  padrão do Supabase tem limite baixo de envios e não serve para produção.
- **Remetente**: endereço do domínio (ex.: `nao-responda@SEU-DOMINIO`) com SPF, DKIM e DMARC.
- Aplicar as migrations na ordem; não aplicar as propostas 13 e 14 sem aprovação.

## 4. Build e verificação

```bash
pnpm install --frozen-lockfile
pnpm exec next typegen && pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

Depois do primeiro deploy:

- `/robots.txt` libera as páginas públicas e bloqueia áreas logadas.
- `/sitemap.xml` usa o domínio final.
- `/manifest.webmanifest` e `/sw.js` respondem; o app pode ser instalado no celular.
- O link de compartilhamento mostra a imagem `/opengraph-image`.
- Cadastro real: o e-mail chega com a identidade nova e o link entra direto.
- `/dev/emails` responde 404 (sem `DESENROLA_EMAIL_PREVIEW`).
- `/api/billing/webhook` responde 501 (cobrança ainda não configurada).

## 5. Antes de abrir ao público

- Termos, Privacidade e Cookies estão em **rascunho** (`src/config/legal.ts`). Revisão jurídica,
  preenchimento dos campos `[A DEFINIR]` e registro do aceite (pendência 12) são necessários.
- Cobrança on-line (pendência 6): sem ela, nenhuma loja consegue ativar plano pelo app.

## 6. Google Places (fotos reais de fachadas): preparado, desligado

- Módulo: `src/lib/google/places.ts` (somente servidor) + `src/components/shared/place-photo.tsx`
  (foto com atribuição obrigatória). Nenhuma tela usa ainda.
- **Chave**: Google Cloud → criar projeto → ativar **Places API (New)** → criar chave →
  restringir por API (só Places API New) e por IP do servidor → definir `GOOGLE_PLACES_API_KEY`.
  Ativar faturamento e alerta de orçamento no Google Cloud.
- **Regras**: guardar só o `place_id`; buscar o link da foto a cada exibição (expira); sempre
  mostrar a atribuição dos autores; o lojista confirma qual local é a loja dele (sem vínculo
  automático); sem foto real → sem foto. Nunca usar imagem ilustrativa como se fosse a fachada.
- **Bloqueio**: falta a coluna `stores.google_place_id` (migration nova, exige aprovação) e a
  decisão do provedor de mapas (pendência 9).
