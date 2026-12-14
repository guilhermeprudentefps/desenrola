# Plano de testes da 03B.2 (Supabase real)

Estado: **preparado, não executado.** Nenhuma operação de escrita no Supabase sem autorização explícita.

## Alvo

- Exclusivamente o projeto **separado** `DESENROLA-TESTE`, sujeito à confirmação da referência. O projeto `zabplpwxzjcnemubtjqm` está **fora do escopo**.
- Antes de aplicar: repetir no alvo o diagnóstico somente leitura da 03B.1 (consultas em `docs/PROGRESS.md`, seção 03B.1). Os privilégios padrão podem variar entre projetos, e a migration 12 se autoverifica.

## Ordem de aplicação

1. As 11 migrations aprovadas (`20261207000100` … `20261207001100`).
2. Proposta `supabase/proposals/20261208000100_service_role_privileges.sql`: **em revisão**. Só entra no plano de aplicação depois de aprovada e movida para `supabase/migrations/`.
   - Antes de aplicar, se a autoverificação acusar PUBLIC, parar e avaliar. A migration não revoga PUBLIC sozinha.
   - A autoverificação só olha privilégios padrão globais e de `public`/`private`, e objetos de `public`/`private`. Os padrões de `storage` (concedidos pelo Supabase) não a bloqueiam nem são alterados.
   - Propostas 13 e 14 (`supabase/proposals/`): só depois de aprovadas, movidas para `supabase/migrations/`.
3. Aplicação com `supabase db push` como `postgres`, precedida de `--dry-run`. Cada arquivo roda em transação própria. A migration 12 aborta sozinha se encontrar privilégio indevido ou tabela com outro dono.

## Testes por papel (cada papel separadamente)

| Papel | Como | O que verificar |
|---|---|---|
| `anon` | chave publicável, sem sessão (PostgREST e Storage) | lê só `public_stores`, `public_opportunities`, `plans`, `legal_document_versions` e as colunas públicas de `stores`, `opportunities` e `store_photos`; nenhuma RPC; nenhum TRUNCATE; mídia só de loja pública |
| `authenticated` (motoboy, lojista, admin) | sessões reais de usuários de teste | RLS por linha; GRANT por coluna; as 11 RPCs; papel `admin` não vem de `user_metadata` |
| `service_role` | chave de serviço, só no servidor de teste | executa as funções do servidor; **sem** DML direto; **sem** TRUNCATE, TRIGGER ou REFERENCES; nada em `private` |

- **Isolamento entre usuários do mesmo papel:**
  - lojista A × lojista B: lojas, `store_private`, assinaturas, pagamentos, oportunidades e Storage;
  - motoboy A × motoboy B: perfil, `courier_private`, foto e notificações.
- **Isolamento entre papéis:** motoboy × lojista × admin × anon, nos mesmos recursos. Admin só pelas RPCs e políticas de admin.
- **RPCs:** allowlist **exata, por nome e assinatura**:
  - anon: nenhuma;
  - authenticated: as 11 listadas abaixo;
  - nada mais em `public` executável por esses papéis.

  As 11 RPCs:
  - `admin_resolve_payment_conflict(bigint, payment_status, text)`
  - `admin_resolve_report(uuid, report_status, text)`
  - `admin_set_account_status(uuid, account_status, text)`
  - `close_opportunity(uuid)`
  - `get_courier_card(uuid)`
  - `get_my_deletion_request()`
  - `list_my_stores()`
  - `request_account_deletion()`
  - `request_contact(contact_target, uuid, contact_channel, contact_context, uuid, uuid)`
  - `request_recovery(uuid)`
  - `search_couriers(text, text, text, boolean, integer, integer)`
- **Matriz de GRANTs:** comparar o catálogo do alvo com `supabase/tests/privileges.allowlist.json`, por papel, por tabela e por coluna. Qualquer diferença reprova.
- **Catálogo:**
  - RLS em todas as tabelas;
  - dono `postgres` em tudo;
  - `search_path` vazio nas funções `SECURITY DEFINER`;
  - privilégios padrão;
  - `private` não exposto;
  - `pg_graphql` desligado;
  - nenhuma tabela na publicação do Realtime;
  - `supabase db advisors`.
- **pgTAP:** a suíte do PGlite portada para pgTAP roda dentro de uma transação **sempre desfeita**, sem dados permanentes.

## Concorrência (`supabase/tests/concurrency-t6.mjs`)

| Teste | Repetições | Esperado |
|---|---|---|
| T6: ativação concorrente conta × loja | 20 | 1 `aplicado` + 1 `conflito`; cobertura integral do vencedor e zero do perdedor; `needs_review` no perdedor |
| T6b: mesmo evento de pagamento 2× | 50 | 1 `aplicado` + 1 `ignorado_repetido`; 1 aplicação; estado final igual ao de uma entrega |
| T6c: primeiro evento de pagamento inexistente 2× | 50 | nenhum erro de unicidade; 1 pagamento; 1 aplicação |
| T6b: mesmo evento de assinatura 2× | 50 | 1 `aplicado` + 1 `ignorado_repetido` |
| Intercalação forçada (commit e rollback) | 2 | B espera A; A confirma → B ignora; A desfaz → B aplica |
| Árbitro pela PK sem lock consultivo | 2 | B espera no índice; A confirma → `false`; A desfaz → `true` |
| T6w: dois workers reivindicam a fila ao mesmo tempo (só com a proposta 14 aplicada) | 1 × 20 tarefas | conjuntos disjuntos; cada tarefa entregue uma única vez; nenhum erro |

- Três conexões: controladora, A e B.
- A barreira é um lock consultivo. A controladora só libera depois de ver, em `pg_locks`, A e B esperando.
- A conexão vai pelo pooler em **modo sessão** (porta 5432) ou é direta. A URL vem de variável de ambiente, nunca é impressa, e a execução exige que o ref do projeto esteja contido nela.

## Registros permanentes criados pelos testes

Os testes de API e de concorrência confirmam transações. Por desenho, parte do que criam **não pode ser apagada**.

| Tabela | Criada por | Pode ser removida? |
|---|---|---|
| `auth.users` | usuários de teste | sim, pela API Admin do Auth; o perfil continua, com `auth_user_id` NULL |
| `profiles` | gatilho do cadastro | não pelo fluxo normal; só anonimização (LGPD) |
| `stores` | T6 e testes de API | exclusão lógica (`deleted_at`) |
| `store_private`, `store_photos`, Storage | testes de API | sim, pelo dono ou pela anonimização |
| `subscriptions`, `subscription_status_history` | checkout e eventos | não (FKs `restrict`, histórico) |
| `store_billing_coverage`, `subscription_conflicts` | T6 | só pelo fluxo de cobrança ou revisão |
| `provider_action_requests` | exclusão de conta e checkout substituído | não (fila auditável) |
| `payments`, `payment_conflicts` | T6b, T6c | não (FKs `restrict`) |
| `payment_provider_events` | todos os eventos | **não: imutável** |
| `provider_event_applications` | T6b, T6c | não (rastreabilidade) |
| `audit_logs` | quase todos os fluxos | **não: imutável, inclusive TRUNCATE** |
| `private.worker_claims` | T6w (proposta 14) | sim (estado operacional) |
| `contact_events`, `notifications`, `interests`, `opportunities`, `reports` | testes de API | parcialmente; histórico comercial preservado |

Consequência: o projeto de testes deve ser **descartável**. Se o projeto de produção for usado para qualquer teste, será preciso um reset autorizado antes do uso real.

## Dados de teste por execução

- Toda execução recebe a marca `t6_<AAAAMMDD>_<8 hex>` (concorrência) ou `api_<AAAAMMDD>_<8 hex>` (API, a implementar).
  - Ela aparece em `event_id`, `provider_payment_id`, `idempotency_key`, nome de loja, nome e e-mail (`<marca>_*@example.invalid`).
  - Provedor fictício: `t6`.
  - Os dados são claramente fictícios e não se passam por dados reais.
- O roteiro grava um **manifesto JSON** por execução (`t6-runs/<marca>.json`, ou `DESENROLA_T6_MANIFEST_DIR`) com:
  - alvo, data e repetições;
  - o resultado de cada cenário;
  - por tabela, a quantidade e os ids criados, e se o registro pode ser removido.
- Os manifestos fazem parte do relatório da 03B.2.
