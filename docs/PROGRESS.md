# PROGRESS

Registro de andamento por fase. Atualizar ao concluir cada bloco funcional.

| Fase | Descrição | Status |
|---|---|---|
| 01 | Auditoria e fundação | ✅ Concluída (2026-12-07) |
| 02 | Design system e layout | ⏳ Próxima |
| 03 | Banco, migrations e RLS | — |
| 04 | Autenticação e autorização | — |
| 05 | Cadastro e perfis | — |
| 06 | Busca regional e mapas | — |
| 07 | Oportunidades | — |
| 08 | Contato direto | — |
| 09 | Fila de interesse | — |
| 10 | Notificações | — |
| 11 | Assinaturas e pagamentos | — |
| 12 | Painel administrativo | — |
| 13 | PWA e otimizações | — |
| 14 | Testes, auditoria e publicação | — |

## Fase 01 — Auditoria e fundação (2026-12-07)

Estado encontrado: projeto `create-next-app` recém-gerado (Next 16.5.0, React 19.3.1, Tailwind 4.3.3, pnpm 10.34.6, Node 26). Instalação completa; tsc, lint e build passavam. Sem git.

Feito:
- Dependências da stack oficial: `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `react-hook-form`, `@hookform/resolvers`, `lucide-react`.
- `src/lib/env.ts`: validação (Zod) das variáveis públicas, sob demanda.
- `src/lib/supabase/client.ts` (navegador) e `server.ts` (server-only, cookies).
- `.env.example`; `.gitignore` passa a permitir versionar apenas `.env.example`.
- Layout: `lang="pt-BR"`, Poppins, metadata/viewport da marca, tokens de cor no Tailwind.
- Home do boilerplate substituída por placeholder da marca.
- Estrutura `supabase/migrations`, `supabase/functions` e `docs/`.

Verificações: `tsc --noEmit` ✅, `pnpm lint` ✅, `pnpm build` ✅.

Pendências técnicas conhecidas:
- Projeto Supabase ainda não existe/configurado → sem `.env.local`.
- Repositório git não inicializado.
- Avisos de peer dependency: plugins do `eslint-config-next` declaram suporte até ESLint 9; projeto usa ESLint 10 (lint funciona).
- SVGs do boilerplate em `public/` ainda presentes (remover na Fase 02/13 junto com ícones PWA).
