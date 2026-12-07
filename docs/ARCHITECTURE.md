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
