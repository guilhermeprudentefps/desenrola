# TEST PLAN — Fase 04B (autenticação e autorização)

Alvo: **somente DESENROLA-TESTE** (ref `julwgbkyqgnwybygjpsd`). App rodando em `http://localhost:3000` (`pnpm dev`) com `.env.local` (só chave pública).

Legenda de status: ✅ passou · ❌ falhou · ⏳ aguardando execução · ⛔ bloqueado (depende de configuração).

---

## 1. Configuração prévia no painel do Supabase (manual, responsável do projeto)

### 1.1 URLs de redirecionamento (Authentication > URL Configuration)

| Campo | Valor | Por quê |
|---|---|---|
| Site URL | `http://localhost:3000` (depois: domínio de produção) | Base padrão dos links dos e-mails |
| Redirect URLs | `http://localhost:3000/**` | Libera `/auth/callback?next=...` em desenvolvimento |
| Redirect URLs (produção, futuro) | `https://<domínio>/**` | Mesmo callback em produção |

O app envia estes destinos (montados a partir de `NEXT_PUBLIC_SITE_URL`, nunca do cabeçalho Host):

| Fluxo | `redirectTo` enviado ao Supabase | Destino final |
|---|---|---|
| Confirmação de cadastro / reenvio | `{SITE_URL}/auth/callback?next=%2Fpainel` | `/painel` → `/bem-vindo` (1º acesso) ou área do papel |
| Recuperação de senha | `{SITE_URL}/auth/callback?next=%2Fredefinir-senha` | `/redefinir-senha` |

Se a URL não estiver na lista, o Supabase ignora o `redirectTo` e usa a Site URL. O sintoma é cair na home sem sessão.

### 1.2 E-mail

- **SMTP padrão do Supabase:** entrega apenas para e-mails de **membros da organização** do projeto, com limite baixo por hora. Para os testes manuais abaixo, use um e-mail seu que seja membro da organização.
- Para usuários reais é preciso um SMTP próprio (Authentication > SMTP Settings). É uma dependência externa.
- Opcional: modelos de e-mail com `{{ .TokenHash }}` (`{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup&next=/painel`) permitem abrir o link em outro aparelho. Com o modelo padrão (`?code=`), o link precisa ser aberto **no mesmo navegador** do cadastro; em outro navegador, o e-mail é confirmado e o app pede para entrar com a senha.

---

## 2. Checklist manual com e-mail real

Use uma janela anônima por conta. Anote o e-mail usado apenas localmente (não no repositório).

### Cadastro e confirmação

| ID | Passo | Resultado esperado | Status |
|---|---|---|---|
| M1 | `/cadastro/motoboy`: preencher conta, aceitar termos, "Criar conta" | Tela "Confirme seu e-mail" com o endereço | ⏳ |
| M2 | Abrir o e-mail recebido | Remetente Supabase/projeto; link para `.../auth/callback?...` | ⏳ |
| M3 | Clicar no link **no mesmo navegador** | Entra logado e vai para `/bem-vindo` ("Olá, Nome!") | ⏳ |
| M4 | Preencher perfil profissional e salvar | Vai para `/motoboy`; região e canais aparecem no resumo | ⏳ |
| M5 | Alternar disponibilidade e recarregar a página | O estado persiste (gravado no banco) | ⏳ |
| M6 | `/motoboy/perfil`: alterar nome de exibição e celular, salvar, recarregar | Alterações persistem; data de nascimento continua preenchida | ⏳ |
| M7 | Repetir M1–M3 em `/cadastro/lojista` (outro e-mail) | Vai para `/bem-vindo` pedindo a primeira loja | ⏳ |
| M8 | Cadastrar loja (com CNPJ válido opcional) | Vai para `/lojista`; loja listada com "Sem plano ativo"; `/lojista/lojas` mostra os dados privados | ⏳ |
| M9 | `/lojista/lojas/nova` com o **mesmo CNPJ** da M8 | Mensagem "Este CNPJ já está cadastrado…"; ao corrigir ou limpar o CNPJ e salvar, a loja é concluída sem duplicar | ⏳ |
| M10 | Tentar entrar **antes** de confirmar o e-mail (novo cadastro) | "E-mail ainda não confirmado" + botão "Reenviar link de confirmação" | ⏳ |
| M11 | Abrir o link de confirmação em **outro navegador** | Cai em `/entrar` com o aviso "Quase lá"; login com senha funciona | ⏳ |

### Login, logout e proteção

| ID | Passo | Resultado esperado | Status |
|---|---|---|---|
| M12 | `/entrar` com senha errada | "E-mail ou senha incorretos." | ✅ (automatizado, 2026-12-09) |
| M13 | Login do motoboy | Vai direto para `/motoboy` | ⏳ |
| M14 | Logado como motoboy, abrir `/lojista` e `/admin` | Redirecionado para `/painel` → `/motoboy` | ⏳ |
| M15 | Logado, abrir `/entrar` ou `/cadastro` | Redirecionado para o painel | ⏳ |
| M16 | "Sair" (sidebar no desktop; ícone no topo no mobile) | Vai para `/entrar` com "Você saiu da sua conta" | ⏳ |
| M17 | Depois de sair, voltar (botão do navegador) e recarregar `/motoboy` | Pede login (`/entrar?next=/motoboy`) | ⏳ |
| M18 | Sem login, abrir `/motoboy/perfil`, entrar | Após o login, volta para `/motoboy/perfil` | ⏳ |
| M19 | Sem login, abrir as rotas protegidas | Redirecionam para `/entrar` | ✅ (automatizado, 2026-12-09) |

### Recuperação de senha

| ID | Passo | Resultado esperado | Status |
|---|---|---|---|
| M20 | `/esqueci-senha` com o e-mail da conta | Mensagem neutra "Se existir uma conta…" | ⏳ |
| M21 | Clicar no link do e-mail (mesmo navegador) | Abre `/redefinir-senha` | ⏳ |
| M22 | Definir nova senha (8+ caracteres, letras e números) | Vai para o painel do papel | ⏳ |
| M23 | Sair e entrar com a senha **antiga**, depois com a **nova** | Antiga recusada; nova aceita | ⏳ |
| M24 | Reabrir o mesmo link de recuperação | "Link expirado ou já usado" em `/esqueci-senha` | ⏳ |
| M25 | `/esqueci-senha` com e-mail inexistente | Mesma mensagem neutra (não revela se a conta existe) | ✅ (automatizado, 2026-12-09) |

---

## 3. Testes automatizados de autorização (`supabase/tests/auth-04b.mjs`)

### 3.1 Travas do script

1. **Projeto:** aborta se o host da URL não for `julwgbkyqgnwybygjpsd.supabase.co` (verificado: outra URL → saída 2).
2. **Confirmação explícita:** a parte B só roda com `DESENROLA_E2E_CONFIRM=julwgbkyqgnwybygjpsd`.
3. **Sem operações destrutivas:** o script lê o próprio código e aborta se houver exclusão de linhas ou usuários, DROP, TRUNCATE, reset ou RPC administrativa (verificado com uma cópia adulterada: abortou). As operações usadas são SELECT, INSERT/UPDATE em linhas dos próprios usuários de teste, `auth.signUp` (recusado), login/logout, `updateUser` (metadata, restaurado ao final) e, na Admin API, `createUser`, `listUsers` e `updateUserById` (só nos usuários `e2e-04b-*`).
4. **Nada é impresso:** URL, chaves e senha nunca aparecem na saída.

### 3.2 Usuários e dados de teste (permanentes, identificáveis)

| Usuário | Papel | Dados gravados |
|---|---|---|
| `e2e-04b-motoboy@example.com` ("E2E 04B Motoboy") | motoboy | `courier_profiles` (display "E2E 04B Motoboy", SP/São Paulo/Centro, indisponível, sem canais publicados) |
| `e2e-04b-lojista-a@example.com` ("E2E 04B Lojista A") | lojista | loja "E2E 04B Loja A" + `store_private` (WhatsApp fictício) |
| `e2e-04b-lojista-b@example.com` ("E2E 04B Lojista B") | lojista | nenhum (usado para tentar invadir os dados do A) |

- Reexecuções **reutilizam** os mesmos usuários (senha redefinida para `E2E_PASSWORD`) e não duplicam loja nem perfil.
- Não são apagados: `profiles.auth_user_id` impede remover o usuário do Auth fora do fluxo de exclusão de conta.
- **Não interferem na demonstração:** `/demo/*` usa só dados fictícios do código (`src/features/demo/data.ts`), sem acesso ao banco. A loja de teste não tem plano, então não é pública (`store_is_public` exige acesso pago). O motoboy de teste só aparece na busca de lojistas pagantes, que ainda não existem no projeto.
- A tentativa de cadastro com papel admin (A10/B9) usa `e2e-04b-admin-<timestamp>@example.com` e é recusada pelo banco: nenhum usuário é criado.

### 3.3 Cenários

| ID | Cenário | Requer chave secreta | Status |
|---|---|---|---|
| A1–A6 | Anônimo não lê profiles, courier_profiles, courier_private, store_private, terms_acceptances, subscriptions | não | ✅ |
| A7 | Anônimo não cria loja | não | ✅ |
| A8 | Anônimo não executa `list_my_stores` | não | ✅ |
| A9 | Anônimo lê `plans` (controle positivo) | não | ✅ |
| A10 | Cadastro público com papel admin é recusado | não | ✅ |
| B1 | Login de motoboy; papel lido do banco | sim | ⛔ |
| B2 | Motoboy grava o próprio perfil profissional | sim | ⛔ |
| B3 | Motoboy NÃO cria loja | sim | ⛔ |
| B4 | Lojista NÃO cria perfil profissional | sim | ⛔ |
| B5 | Lojista cria loja + dados privados | sim | ⛔ |
| B6 | Isolamento (8 verificações: perfil alheio, perfil profissional sem plano, dados privados, alteração e gravação na loja alheia, `list_my_stores`, edição de perfil alheio, data de nascimento alheia) | sim | ⛔ |
| B7 | Alterar o próprio metadata não muda o papel nem libera criar loja | sim | ⛔ |
| B8 | Papel e status não são editáveis pelo titular | sim | ⛔ |
| B9 | Admin API também não cria admin via metadata | sim | ⛔ |

### 3.4 Como executar a parte B (no seu terminal; a chave não passa pelo chat)

1. Crie `.env.test.local` na raiz (já ignorado pelo git pela regra `.env*`) com:
   ```
   SUPABASE_SECRET_KEY=<Project Settings > API Keys > Secret key do DESENROLA-TESTE>
   E2E_PASSWORD=<senha forte só para os usuários de teste>
   DESENROLA_E2E_CONFIRM=julwgbkyqgnwybygjpsd
   ```
2. Execute:
   ```
   node --env-file=.env.local --env-file=.env.test.local supabase/tests/auth-04b.mjs
   ```
3. A saída lista `PASSOU`/`FALHOU`/`N/EXEC` por cenário e termina com um resumo; o código de saída é 1 se algo falhar.
4. Se quiser, apague `.env.test.local` depois e gere uma nova chave secreta no painel.
