# DESENROLA — Relatório da Etapa 2A

**Primeira passada:** 2026-12-15. **Revisão e validação:** 2026-12-16.
**Escopo autorizado:** correções P2, P3, P4, P6, P7 e P8 de `docs/REVISAO-ETAPA-1.md`. P1, P5, P9 e P10 ficaram fora.
**Restrições observadas:** nenhuma migration ou SQL aplicado; script demo não executado (nenhum modo, nem `plano`); nenhuma conexão com Supabase; nenhuma conta ou dado criado; sem commit, push ou deploy. A remoção staged preexistente (`area-placeholder.tsx`) e as demais alterações locais foram preservadas. Não houve `git reset`, `git clean` nem operação no índice.

## Estado do Git antes de editar (2026-12-16)

- Branch `main`, HEAD `259c2a7`.
- Staged: `D src/components/layout/area-placeholder.tsx`.
- Unstaged: 45 caminhos modificados (inventário da Etapa 1, mais `store-controls.tsx`, `lojista-topbar.tsx` e `docs/PROGRESS.md` alterados pela primeira passada da 2A).
- Untracked: `docs/AUDITORIA-PDF-DESENROLA.md`, `docs/ETAPA-2A-RELATORIO.md`, `docs/RECONCILIACAO-ATUAL.md`, `docs/REVISAO-ETAPA-1.md`, `supabase/demo/demo.mjs`, `supabase/migrations/20261215000100_demo_access.sql`.

As correções da primeira passada já estavam no disco. A revisão de 2026-12-16 conferiu cada uma, corrigiu três problemas nelas (P2, P4 e P6, abaixo) e executou a validação que antes não tinha sido possível.

## Nota da Etapa 2B (2026-12-16)

O commit local da Etapa 2B **não inclui** o mecanismo de acesso de demonstração (migration, `supabase/demo/` e o código que consulta `my_store_access()`). Por isso as correções P2, P3, P4 (script demo) e P6 (consulta da RPC) ficam preservadas apenas na cópia de trabalho, até a decisão sobre P1/P5. P7 e P8 estão no commit. Ver `docs/PROGRESS.md`, seção "Etapa 2B".

## Correções

### P2 — TLS da conexão PostgreSQL (`supabase/demo/demo.mjs`)

- `rejectUnauthorized: true` e `servername` igual ao host já validado pela trava do projeto. Não existe caminho sem verificação.
- **Revisão de 2026-12-16:** o certificado do Postgres do Supabase é emitido pela CA própria do Supabase, que não está na cadeia padrão do Node. Só com `rejectUnauthorized: true`, a conexão direta seria recusada (seguro, mas inutilizável). Foram adicionadas duas coisas:
  - `DESENROLA_DB_CA_FILE` (opcional): caminho do certificado baixado em Dashboard → Database → SSL, usado como `ca`;
  - remoção de `sslmode`, `sslrootcert`, `sslcert`, `sslkey` e `uselibpqcompat` da URL, para que um `sslmode=require` copiado do painel não substitua a configuração explícita.
- Nenhuma conexão foi tentada.

### P3 — Seed sem transação global (`supabase/demo/demo.mjs`)

Uma transação única não é possível: contas são criadas pela API pública de Auth, e os dados, como cada usuário (RLS). A escolha foi execução **retomável e rastreável**:

- Manifesto local (`supabase/demo/manifest.local.json`, ignorado pelo Git):
  - criado antes da primeira escrita;
  - gravado de forma atômica (arquivo temporário + rename);
  - atualizado por checkpoint a cada etapa;
  - guarda `runId` e os IDs de Auth, perfil, loja e oportunidade, além de indicar se a conta Auth foi criada pela campanha ou reaproveitada.
- Manifesto inválido ou de outra versão interrompe a execução sem ser sobrescrito.
- Cada criação consulta antes de inserir, então a retomada não duplica perfis, lojas, oportunidades ou filas.
- Conta existente sem o prefixo `DEMO · ` é recusada: o seed nunca altera conta real.
- Conta ou contato que ficou `in-flight` (resultado incerto) interrompe a retomada e exige conciliação manual. Assim um contato não é duplicado, já que `request_contact` não tem chave de idempotência.
- A liberação de demonstração (fase B) segue em uma transação própria.

### P4 — Escopo do modo `limpar` (`supabase/demo/demo.mjs`)

- Cabeçalho e logs descrevem o comportamento real:
  - remove todas as liberações de demonstração;
  - desliga a chave global;
  - torna os motoboys demo indisponíveis;
  - tira as lojas demo da busca.
- Não apaga nem encerra contas, lojas, oportunidades, filas ou contatos. Nenhum dado histórico é removido sem decisão aprovada.
- **Revisão de 2026-12-16:** o ajuste por conta chamava `session()`, que encerra o processo (`process.exit`) quando o login falha. O `.catch(() => null)` não tinha efeito, e a limpeza parava na primeira conta ausente. Agora o ajuste usa `demoLogin()`, que:
  - só faz login, sem cadastro;
  - não encerra o processo;
  - pula, com aviso, conta ausente ou não identificada como demonstração (papel e prefixo `DEMO · `);
  - altera apenas lojas com o prefixo `[Demonstração] `.

### P6 — Fallback permissivo (`src/features/account/queries.ts`)

- **Primeira passada:** qualquer erro, inclusive a função ausente, virava "Acesso não confirmado". Isso seria uma **regressão**, porque a migration demo não está aplicada no DESENROLA-TESTE (a RPC não existe lá). Após um deploy, todo lojista veria "Acesso não confirmado", mesmo com assinatura ativa.
- **Revisão de 2026-12-16** (alinhada à recomendação da revisão: "tratar `PGRST202` separadamente de falha geral"):
  - **RPC ausente** (`PGRST202`/`42883`): vale a regra do HEAD, por assinatura ativa. Sem a migration não existe demonstração, então essa regra é exata para a interface.
  - **Qualquer outra falha**, ou loja sem linha na resposta: o erro vai para o log (`logServerError`, com dados sensíveis mascarados) e a loja aparece como "Acesso não confirmado", com `paid=false` e sem prazo de demonstração. Nada é inferido de `subscriptions`.
  - O estado passou a ter dois valores (`confirmed` | `unavailable`). O texto específico de "função ausente" saiu de `subscription-overview.tsx`, e o tipo foi ajustado em `store-controls.tsx`.
- A decisão real continua no banco (RLS / `store_has_paid_access`); a interface só indica o estado.

### P7 — Critérios de suspensão pendentes (`src/features/admin/forms.tsx`)

O diálogo de suspensão/reativação mostra de novo o aviso "Critérios pendentes": os critérios de suspensão e recuperação ainda aguardam decisão, e a ação só registra o motivo na auditoria. A action e as permissões não mudaram.

### P8 — Promessa de contratação "em breve"

`billing-gate.tsx`, `subscription-overview.tsx` e `src/app/lojista/page.tsx` dizem agora que o checkout está indisponível e que nenhuma cobrança é feita pelo aplicativo. Não há promessa de prazo.

## Arquivos alterados na Etapa 2A

- `supabase/demo/demo.mjs` (untracked)
- `src/features/account/queries.ts`
- `src/features/account/store-controls.tsx`
- `src/features/account/lojista-topbar.tsx`
- `src/features/billing/subscription-overview.tsx`
- `src/app/lojista/assinatura/page.tsx`
- `src/app/lojista/page.tsx`
- `src/features/admin/forms.tsx`
- `src/features/lojista/billing-gate.tsx`
- `docs/PROGRESS.md`
- `docs/ETAPA-2A-RELATORIO.md` (este arquivo)

Não foram alterados: migrations, policies/RLS, `docs/DECISIONS.md`, variáveis de ambiente, `package.json`/lockfile e o índice Git.

## Validação (2026-12-16, resultados reais)

| Comando | Resultado |
|---|---|
| `node --check supabase/demo/demo.mjs` | ✅ sintaxe OK. O script **não** foi executado. |
| `pnpm exec tsc --noEmit` | ✅ sem erros. |
| `pnpm lint` | ✅ sem erros nem avisos. |
| `pnpm build` | ✅ compilou e gerou todas as rotas. A falha de rede da primeira passada (Google Fonts) não se repetiu. |
| `pglite-rls.test.mjs` com `supabase/migrations` + `supabase/proposals` (inclui a migration demo) | ✅ **417 passaram, 0 falharam**. |
| Mesmo teste **sem** a migration demo (estado aplicado no DESENROLA-TESTE) | ✅ **396 passaram, 0 falharam**. |

O PGlite rodou de uma pasta temporária fora do repositório, com o arquivo de teste e a allowlist copiados. Nenhuma dependência do projeto foi instalada ou alterada.

Não validado: comportamento em sessão real (nenhum acesso ao Supabase nesta etapa); conexão TLS real do `demo.mjs`; layout em 320/390/768/1440 px das telas com "Acesso não confirmado" (as mudanças são de texto e selo, sem mudança estrutural).

## Pendências

1. **P1:** decisão específica sobre o mecanismo de acesso de demonstração (migration `20261215000100_demo_access.sql` e RPC `my_store_access()`). A migration continua sem aplicação.
2. **P5:** revisar a ACL efetiva (incluindo `service_role`) de `private.demo_access_grants` no DESENROLA-TESTE antes de qualquer aplicação.
3. Para usar `demo.mjs` (só depois de autorizar P1/P5):
   - `.env.demo.local` com `DESENROLA_DB_URL`, `DESENROLA_DEMO_CONFIRM`, `DEMO_EMAIL_DOMAIN` e, preferencialmente, `DESENROLA_DB_CA_FILE`;
   - domínio de e-mail controlado pelo responsável.
4. Fora do escopo de P8, ainda há textos com promessa ou condição de prazo, ligados a decisões pendentes:
   - push em `notifications-page.tsx` ("Em breve, os avisos também chegarão…");
   - `admin/lojistas/[id]` e `admin/oportunidades/[id]`;
   - lista de contatos em `motoboy/page.tsx`;
   - itens de navegação desabilitados ("em breve" em `app-shell.tsx`).
   Ajustar só com autorização.
5. P9 (mapa/perfil público da loja) e P10 (pagamentos/push) continuam dependentes de decisões (`docs/DECISIONS.md`).
6. Pendências anteriores:
   - deploy no Netlify (falta `.env.netlify.local`);
   - e2e de login com conta real (falta `.env.test.local`);
   - as alterações locais da Etapa 1 e da 2A ainda não foram commitadas.

## Próxima etapa recomendada

1. Revisar os diffs locais e autorizar o commit das Etapas 1 e 2A (mantendo a migration demo fora do commit, ou incluída mas sem aplicação, conforme a decisão sobre P1).
2. Decidir P1 e P5. Só então aplicar a migration no DESENROLA-TESTE e rodar a homologação com seed demo, com autorização própria para cada passo.
