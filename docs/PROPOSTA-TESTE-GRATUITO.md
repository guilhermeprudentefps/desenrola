# Proposta — Teste gratuito global de 7 dias (lojistas)

**Migration:** `supabase/proposals/20261224000100_free_trial.sql`. Status: **aplicada no DESENROLA-TESTE em 2026-12-24** (backup cifrado, ensaio com ROLLBACK e executor controlado). Campanha criada **desligada**; ativação por autorização específica.
**Decisão:** aprovada pelo responsável em 2026-12-24 (ver `DECISIONS.md`).
**Banco:** DESENROLA-TESTE (`julwgbkyqgnwybygjpsd`), **compartilhado entre homologação e produção**. A gratuidade vale nos dois sites.

## 1. Regra

| Situação do lojista | Início | Fim |
|---|---|---|
| Cadastrado antes da ativação (T) | T | T + 168 h |
| Cadastrado na janela de inscrição [T, T + 168 h) | cadastro | cadastro + 168 h |
| Cadastrado a partir de T + 168 h | — | sem teste |
| Encerramento antecipado (stop) em S | — | min(fim, S); cadastros a partir de S ficam sem teste |

- **"7 dias" = 168 horas exatas** (`interval '168 hours'`), independentes de fuso e de horário de verão. O teste vale enquanto `início ≤ agora < fim`: o fim não está incluso.
- **Datas pelo relógio do banco.** `activated_at` e `stopped_at` são gravados com `now()` pelo gatilho, que ignora qualquer valor informado. `profiles.created_at` nasce com `default now()` no cadastro, e o usuário não pode alterá-lo: o GRANT de UPDATE cobre só `full_name` e `phone`.
- **Expiração automática, sem tarefa agendada:** toda leitura compara com `now()`, como as assinaturas já fazem.
- **Continuam valendo:** responsável com conta `ativo`, papel `lojista`, loja não excluída e sem pedido de exclusão em andamento.
- **Teste não é assinatura:**
  - não cria linha em `subscriptions`, `payments` nem `store_billing_coverage`;
  - não tem plano, preço nem cobrança.

  Os preços comerciais não mudam: R$ 59,99 por mês ou R$ 480,00 por ano.
- **Selo e prioridade anual:** exclusivos de assinatura anual ativa. `private.store_active_plan` **não foi alterada**: continua lendo apenas assinaturas, e a loja só em teste recebe `NULL`.

## 2. O que muda no banco

| Objeto | Mudança |
|---|---|
| `private.free_trial_campaign` (nova) | Uma linha só (`id = true`), RLS ligada, sem políticas e sem nenhum privilégio para `anon`, `authenticated` ou `service_role`. Gatilhos: ativação única com `now()`; stop único e irreversível; proibido apagar ou truncar; auditoria (`free_trial.activated` e `free_trial.stopped` em `audit_logs`). |
| `private.free_trial_length()` (nova) | `168 hours`, valor único para o teste e para a janela de inscrição. |
| `private.owner_free_trial(owner)` (nova) | Janela do lojista (início e fim), independente de `now()`. |
| `private.owner_free_trial_until(owner)` (nova) | Fim do teste se ele estiver valendo agora; senão `NULL`. |
| `private.store_has_active_subscription(loja)` (nova) | A condição de assinatura que já existia, separada: `ativa`, dentro do período, com cobertura. |
| `private.store_has_paid_access(loja)` (alterada) | (assinatura **ou** teste) **e** responsável ativo **e** loja não excluída **e** sem exclusão em andamento. Mesma assinatura e mesmos GRANTs. |
| `public.search_stores_ranked(...)` (alterada) | Quem aparece é decidido por `store_has_paid_access`, e não mais por "tem plano". O selo e a ordem continuam decididos por `store_active_plan = 'anual'`. Ordem: anual → demais (mensal e teste juntas) por distância → nome → id. Mesma assinatura e mesmo retorno. |
| `public.my_store_entitlements()` (nova) | Para o titular, sobre as próprias lojas: acesso, plano de assinatura e fim do teste. |
| `public.admin_store_entitlements(ids)` (nova) | O mesmo para o admin, por ids (máximo de 200). Qualquer outro papel recebe `42501`. |

Com a campanha desligada (estado logo após aplicar), o comportamento é **idêntico** ao atual. O teste confirma isso para acesso, plano e busca.

## 3. Caminhos pagos revisados

Todos passam por `store_has_paid_access`: diretamente ou via `store_is_public` / `viewer_has_paid_access`. Não há outra porta.

| Caminho | Onde decide | Com teste ativo | Teste expirado |
|---|---|---|---|
| Loja visível (anon/motoboy) | RLS `stores_select*`, `store_photos_select*` → `store_is_public` | visível | oculta |
| Publicar e editar oportunidade | RLS `opportunities_insert_paid` / `_update_paid` | permitido | `row-level security` |
| Oportunidade visível | RLS `opportunities_select*` → `store_is_public` | visível | oculta |
| Fila de interessados | RLS `interests_select` (titular), `interests_insert_own` (motoboy) | permitido | bloqueado |
| Buscar motoboys e ver perfil | `search_couriers`, `get_courier_card` → `viewer_has_paid_access` | permitido | "Assinatura ativa necessária" |
| Motoboys em 30 km, endereço de retirada | `search_couriers_nearby`, `can_edit_opportunity` | permitido | recusado |
| Endereço da oportunidade (motoboy) | `get_opportunity_address` | permitido | recusado |
| Contato (WhatsApp e telefone) | `request_contact` | permitido | "Assinatura ativa necessária" |
| Fotos de motoboy e mídia da loja (Storage) | `courier_photo_readable` → `viewer_has_paid_access`; `store_media_readable` → `store_is_public` | permitido | bloqueado |
| Notificação "nova oportunidade" | gatilho `opportunities_notify_interested` (dispara no INSERT, que já exige acesso) | enviada | não há INSERT |
| Busca de lojas do motoboy | `search_stores_ranked` | aparece, sem selo | some |

Não existe liberação só no frontend: a interface apenas **exibe** o que o banco decide (`my_store_entitlements`).

## 4. Interface

- `getMyStores()` lê `my_store_entitlements`. Se a função não existir ainda, recorre a `my_store_access` (demonstração, não aplicada); se também não existir, usa a regra anterior, por assinatura. Com a migration aplicada, vale `my_store_entitlements`.
- **"Teste gratuito"**, com data e hora de fim no horário de Brasília, aparece em:
  - painel do lojista (selo e aviso);
  - estabelecimento;
  - "Planos e assinatura" (cabeçalho e situação por loja);
  - seletor de loja ("(teste gratuito)");
  - admin → Estabelecimentos ("Teste gratuito até …").
- Assinatura tem precedência na exibição: quem assina vê o plano, mesmo com o teste ainda valendo.
- O selo "Assinante Anual" continua vindo só de `is_annual` (banco) e de `hasAnnualBadge` (assinatura).

## 5. Antes × depois

| Cenário | Antes | Depois (campanha desligada) | Depois (campanha ativa) |
|---|---|---|---|
| Lojista sem assinatura | bloqueado, loja oculta | igual | liberado até o fim do teste; loja visível; "Teste gratuito até …" |
| Mensal ativo | liberado | igual | igual (pode ter teste em paralelo; exibe o plano) |
| Anual ativo | liberado, selo e 1º na busca | igual | igual: **o único com selo e prioridade** |
| Loja só em teste na busca | — | — | aparece depois das anuais, junto com as mensais, sem selo |
| Responsável suspenso ou com exclusão em andamento | bloqueado | igual | **bloqueado** |
| Cadastro após o fim da inscrição | bloqueado | igual | bloqueado |
| Teste terminou | — | — | bloqueado na hora exata, sem depender de acesso ao site |

## 6. Testes

| Suíte | Resultado (PGlite 0.3 = PostgreSQL 17) |
|---|---|
| `supabase/tests/pglite-trial.test.mjs` (nova) | **88/88** |
| `pglite-rls.test.mjs` com a proposta (sem a demonstração; ver §8) | 398/398 |
| `pglite-rls.test.mjs` sem a proposta (estado anterior, com a demonstração) | 418/418 |
| `pglite-geo.test.mjs` (ignora esta proposta) | 103/103 |
| `tsc --noEmit`, `eslint`, `next build` | ✅ |

O `pglite-trial` cobre:
- **Campanha desligada:** comportamento idêntico ao anterior.
- **Privilégios:**
  - campanha sem acesso para os papéis da API;
  - funções internas sem EXECUTE;
  - RPCs novas só para `authenticated`;
  - usuário não altera `created_at`.
- **Ativação:**
  - grava `now()` e ignora a data informada;
  - é auditada;
  - é única, não pode ser apagada nem truncada;
  - não existe segunda campanha.
- **Janelas:**
  - lojista existente;
  - novo na inscrição;
  - tardio;
  - limite T + 168 h − 1 s (entra) × T + 168 h (não entra);
  - 168 h exatas também com o fuso `America/Sao_Paulo` na sessão.
- **Expiração:** com T = agora − 168 h + 3 s ainda vale; com T = agora − 168 h já expirou.
- **Selo anual:** `store_active_plan` nulo no teste; busca com a ordem exata; só a assinatura anual tem `is_annual`; nenhuma assinatura ou pagamento criado.
- **Caminhos pagos:** todos os de §3, durante o teste e depois da expiração.
- **Stop:** imediato, auditado, irreversível; cadastro posterior fica sem teste.
- **Down:** catálogo (estrutura, GRANTs e **corpo** das funções) e comportamento idênticos aos de antes.

Para executar (fora do projeto, sem adicionar dependência):

```
mkdir pgt && cd pgt && npm i @electric-sql/pglite@0.3
node pglite-trial.test.mjs <repo>/supabase/migrations <repo>/supabase/proposals
```

Atenção: o PGlite 0.6.x roda PostgreSQL 19; use a 0.3.x para reproduzir a versão do remoto (17).

## 7. Aplicação e operação (cada passo exige autorização própria)

1. **Backup lógico** com `supabase/backup/geo-backup.mjs`. As tabelas afetadas por dado são nenhuma: a migration só cria a campanha.
2. **Aplicar a migration** com um executor controlado (como o da geo): uma transação, verificação antes do COMMIT e registro da versão `20261224000100` em `supabase_migrations.schema_migrations`. **Não usar `supabase db push`**, que aplicaria também `20261215000100_demo_access.sql`.
3. **Conferir com a campanha desligada:** acesso, plano e busca iguais aos de antes.
4. **Ativar:** `supabase/proposals/campaign/free_trial.activate.sql`. O script termina em `ROLLBACK`; trocar por `COMMIT` depois de revisar as contagens.
5. **Encerramento antecipado, se necessário:** `campaign/free_trial.stop.sql`. É irreversível.
6. **Remover a estrutura:** `rollback/20261224000100_free_trial.down.sql`, seguido da remoção do registro no histórico.

## 8. Riscos

| # | Risco | Mitigação |
|---|---|---|
| R1 | **Vale na produção** (banco compartilhado): qualquer lojista, em qualquer site, usa as funções pagas de graça por 7 dias | Decisão aprovada. Stop imediato disponível |
| R2 | **Contas novas em série** durante a inscrição: cada conta ganha 168 h a partir do próprio cadastro, até no máximo T + 336 h | O cadastro exige telefone e aceite dos termos. Avaliar limite por telefone ou CNPJ se houver abuso. Stop disponível |
| R3 | **Dados reais expostos a lojistas em teste:** telefone e WhatsApp de motoboys via `request_contact` | Mesmo controle das assinaturas: canais autorizados pelo motoboy, limite de contatos (`contact_rate_limit`) e registro em `contact_events` |
| R4 | **Conflito com `20261215000100_demo_access.sql`** (não aplicada): as duas redefinem `store_has_paid_access`, e a última aplicada apaga a regra da outra | Não aplicar a demonstração depois desta sem reescrevê-la para incluir `store_has_active_subscription OR owner_free_trial_until OR demo_access_active`. A suíte RLS ignora a demonstração quando esta proposta está presente |
| R5 | **Fim do teste** derruba visibilidade, oportunidades e fila na hora exata, como uma assinatura vencida | Aviso com data e hora em todas as telas do lojista. Os dados são mantidos (nada é apagado); voltam ao assinar |
| R6 | **Custo de consulta:** `store_has_paid_access` faz uma leitura a mais (campanha + perfil) por loja | Tabela de uma linha e perfil por PK; impacto desprezível no volume atual |
| R7 | Mudança de papel de motoboy para lojista dá direito à janela pelo `created_at` antigo | O papel só muda por admin (auditado) |
| R8 | `database.types.ts` editado à mão (2 funções) | Regenerar com `supabase gen types` depois de aplicar |
