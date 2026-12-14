# ARCHITECTURE

## Stack
Next.js 16.5 (App Router, Turbopack, Cache Components) · React 19 · TypeScript strict · Tailwind 4 · Lucide · Zod 4 · React Hook Form · Supabase (Postgres, Auth, Storage, RLS, Edge Functions) · PWA.

> Next 16 difere das versões antigas. Consultar `node_modules/next/dist/docs/` antes de usar APIs novas (ver `AGENTS.md`).

## Estrutura
```
src/
  app/            rotas: (public) (auth) motoboy/ lojista/ admin/
  components/     ui/ layout/ shared/
  features/       auth motoboy stores opportunities interests notifications subscriptions payments admin
  lib/            env.ts, supabase/, validations/, utils/
  services/       acesso a dados reutilizável no servidor
  types/          tipos compartilhados (inclui tipos gerados do banco)
  proxy.ts        sessão + proteção de rotas por papel (Fase 04)
supabase/
  migrations/     SQL versionado (fonte da verdade do schema)
  functions/      Edge Functions (webhooks de pagamento, push)
docs/             PROGRESS, DECISIONS, ARCHITECTURE, DATABASE
```
Pastas são criadas quando recebem o primeiro arquivo.

## Princípios
- **Autorização no banco**: RLS em toda tabela com dados de usuário; a UI nunca é a barreira de segurança.
- **Mutação no servidor**: Server Actions / Route Handlers validam com Zod (mesmos schemas do formulário em `lib/validations`).
- **Clientes Supabase**: `lib/supabase/client.ts` (browser, chave pública), `lib/supabase/server.ts` (cookies da sessão). Cliente com service role apenas em código `server-only` para webhooks/admin.
- **Pagamentos**: assinatura só é ativada por evento autenticado do provedor (webhook), nunca pelo redirect do checkout.
- **Contatos**: telefone/WhatsApp entregues pelo servidor somente se autorizados pelo dono; cada clique gera `contact_events`.
- **Localização**: nunca expor endereço residencial de motoboy; precisão definida em DECISIONS (pendente).
- **Papéis**: `motoboy`, `lojista`, `admin` — resolvidos no servidor a partir do perfil, não de dados do cliente.

## Arquitetura de dados e segurança (Fases 03A e 03A.1)

Detalhes em `docs/DATABASE.md`.

- **Identidade:** o Supabase Auth guarda credenciais e e-mail. `public.profiles` tem id próprio, com `auth_user_id` apontando para `auth.users`, e é criado por gatilho no cadastro (`role` motoboy ou lojista, `full_name`, `phone`). `admin` nunca vem do cliente.
  - A autorização sempre passa por `private.current_profile_id()`, que exige conta `ativo`.
  - Os metadados do usuário não são usados para autorizar.
- **Schemas:**
  - `public` é exposto pela API: tabelas com RLS, as views `public_stores` e `public_opportunities` (`security_invoker`) e 11 RPCs.
  - `private` não é exposto: helpers, gatilhos e funções de servidor.
  - Os privilégios padrão de funções e tabelas estão revogados, então tudo é concedido explicitamente.
- **Defesa em camadas:**
  1. GRANT por coluna: o cliente não lê `owner_id` nem `created_by` e não grava campos de servidor.
  2. RLS por linha.
  3. Gatilhos de invariantes:
     - máquina de estados da conta;
     - transições de oportunidade;
     - status de assinatura só via evento;
     - fila;
     - caminhos de arquivo.
  4. CHECK, UNIQUE e FKs compostas `(id, role)`.
- **SECURITY DEFINER:** toda função desse tipo usa `search_path = ''` e nomes qualificados. Helpers de política são chamados como `(select fn())`.
- **Escritas privilegiadas** são feitas apenas com `service_role`, em código server-only (Route Handler ou Edge Function). Isso cobre checkout, aplicação de eventos do provedor, expiração, anonimização e limpeza de Storage.
  - O `service_role` age **só por funções** (`SECURITY DEFINER`, com EXECUTE explícito). Não tem DML direto nas tabelas, nem TRUNCATE, TRIGGER ou REFERENCES (migration 12, em revisão). A leitura das filas pelos workers depende de uma decisão pendente (DECISIONS, Fase 03B).
  - O banco não chama o provedor de pagamento. Ações como cancelar checkout ou não renovar ficam em `provider_action_requests` para um worker do servidor, ainda a implementar.
- **Pagamentos:** uma assinatura só muda de status por evento autenticado do provedor, deduplicado e ordenado por `occurred_at`. O redirect do checkout nunca ativa nada.
  - O acesso pago e a visibilidade pública dependem **só** da assinatura `ativa` + cobertura. O status de um pagamento nunca concede acesso; em particular, `em_revisao` (conflito não ordenável entre eventos do provedor) não equivale a pagamento confirmado.
  - Conflitos de pagamento são resolvidos só pelo admin (`admin_resolve_payment_conflict`), com justificativa e auditoria. Conferência com o provedor, eventos retidos e recuperação de falhas da resolução são pendências obrigatórias antes da Fase 11.
- **CNPJ:** opcional e único quando informado; numérico ou alfanumérico, gravado na forma canônica (14 posições, maiúsculas, sem máscara) e validado no banco pelo algoritmo oficial da Receita.
- **Exclusão LGPD:**
  1. solicitação;
  2. pedido de não renovação ao provedor;
  3. confirmação do provedor;
  4. anonimização atômica no banco;
  5. limpeza de Storage;
  6. remoção no Auth.

  Cada etapa é idempotente e retomável (`account_deletion_requests.stage`, `next_attempt_at`).
- **Novas migrations:** habilitar RLS na criação da tabela e conceder explicitamente o que for preciso. Toda nova função em `public` precisa entrar na lista fechada verificada pelo teste.
- **Tipos TypeScript** do banco serão gerados (`supabase gen types`) na Fase 03B, em `src/types/database.ts`.
