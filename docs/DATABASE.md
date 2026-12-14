# DATABASE

Fonte da verdade: `supabase/migrations/*.sql`, aplicadas na ordem do prefixo. Este documento resume o modelo.

**Status (Fase 03A.1, 2026-12-07):** modelo validado localmente em PGlite (Postgres 17). **Ainda não foi executado em nenhum projeto Supabase.**

## Migrations

A ordem não tem referências à frente: toda FK aponta para uma tabela criada na mesma migration ou numa anterior, e não há ciclos. O teste T8 verifica isso pelo catálogo.

| # | Arquivo | Conteúdo |
|---|---|---|
| 1 | `…0100_base` | Schemas `extensions` e `private`, `unaccent`, revogação de privilégios padrão (funções, tabelas e sequências), todos os enums, `private.app_settings`, `normalize_text`, `set_updated_at`, `setting` |
| 2 | `…0200_audit` | `audit_logs` (somente inserção), `private.audit()` |
| 3 | `…0300_identity` | `profiles` (id próprio + `auth_user_id`), máquina de estados da conta, `handle_new_user`, `account_deletion_requests`, `courier_profiles`, `courier_private` (data de nascimento), `legal_document_versions`, `terms_acceptances` |
| 4 | `…0400_stores` | `stores` (várias por lojista), `store_private`, `store_photos`, `owns_store` |
| 5 | `…0500_billing` | `plans`, `payment_provider_events`, `subscriptions`, `store_billing_coverage`, `subscription_status_history`, `subscription_conflicts`, `payments`, `provider_action_requests`, funções de acesso pago e de cobrança, gatilhos de cobertura em `stores` |
| 6 | `…0600_opportunities` | `opportunities` (republicação encadeada), `opportunity_revisions`, `close_opportunity`, `expire_due_opportunities`, `interests` |
| 7 | `…0700_notifications_contacts` | `notifications` (aviso aos interessados), `contact_events`, `request_contact` |
| 8 | `…0800_moderation` | `reports`, `report_moderation` (notas internas), `admin_set_account_status`, `admin_resolve_report` |
| 9 | `…0900_access` | RPCs de leitura (`search_couriers`, `get_courier_card`, `list_my_stores`), views `public_stores` e `public_opportunities`, todos os GRANTs e políticas RLS |
| 10 | `…1000_storage` | Buckets privados `courier-photos` e `store-media` e suas políticas |
| 11 | `…1100_lifecycle` | Exclusão de conta: `account_deletion_files`, `private.retention_policies`, anonimização, `request_account_deletion`, `get_my_deletion_request`, liberação pela confirmação do provedor |

Toda tabela de `public` nasce com RLS habilitada na mesma migration. O teste T7 verifica isso depois de cada arquivo.

## Schemas

- **`public`** (exposto pela API): tabelas com RLS, as duas views públicas e 11 RPCs.
- **`private`** (não exposto pelo PostgREST): funções auxiliares de política (`current_profile_id`, `is_admin`, `owns_store`, `store_has_paid_access`…), gatilhos, cobrança, anonimização, `app_settings` e `retention_policies`.
  - `anon` e `authenticated` têm apenas `USAGE` no schema e `EXECUTE` nas funções usadas dentro de políticas.
  - As funções internas (cobrança, anonimização, expiração) só podem ser executadas pelo `service_role`.
- **Privilégios padrão revogados:** uma função ou tabela criada depois não fica executável nem acessível automaticamente. Cada migration concede o que for preciso, explicitamente.
- **`service_role` (03B.1 e migration 12, em revisão):**
  - No Supabase real, o `service_role` **não** recebe SELECT, INSERT, UPDATE nem DELETE nas tabelas criadas por `postgres`. Recebia TRUNCATE, REFERENCES, TRIGGER e MAINTAIN.
  - A proposta `supabase/proposals/20261208000100_service_role_privileges.sql` revoga TRUNCATE, TRIGGER e REFERENCES (tabelas e views de `public` e `private`, mais os privilégios padrão por schema e global de `postgres`) e se autoverifica. Sobra só MAINTAIN, que não lê nem altera dados. Está em revisão e não é aplicável como migration.
  - O servidor opera **só pelas funções** (`SECURITY DEFINER`, com EXECUTE explícito). Nenhum DML direto é concedido.
  - A autoverificação falha também se os privilégios padrão de `postgres` (global, `public` ou `private`), ou uma tabela de `public`/`private`, concederem TRUNCATE, TRIGGER ou REFERENCES a **PUBLIC**. A migration **não** revoga PUBLIC sozinha: isso exige avaliar o impacto.
  - **Abrangência:** privilégios padrão são conferidos só no escopo global e nos específicos de `public` e `private`; privilégios de objetos, só em `public` e `private`. Schemas gerenciados pelo Supabase (`storage`, `auth`, `realtime`…) não são alterados nem verificados: o Supabase concede, por padrão de `postgres` em `storage`, todos os privilégios de tabela aos papéis da API, e isso não afeta as tabelas da aplicação.
  - **Leitura das filas pelos workers:** nenhum SELECT direto. A proposta 14 (`supabase/proposals/20261208000300_worker_queues.sql`, em revisão) cria funções de reivindicação com prazo e token (ver abaixo).
  - Fora do alcance da migration: objetos criados por outro papel (por exemplo, pelo painel como `supabase_admin`) e os schemas gerenciados (`auth`, `storage`…). Por isso a migration exige que tudo em `public` e `private` pertença a `postgres`.

## Diagrama ER (resumo)

```mermaid
erDiagram
  AUTH_USERS |o--o| PROFILES : "auth_user_id (null após exclusão)"
  PROFILES ||--o| COURIER_PROFILES : motoboy
  PROFILES ||--o| COURIER_PRIVATE : "data de nascimento"
  PROFILES ||--o{ STORES : "lojista (várias)"
  PROFILES ||--o{ ACCOUNT_DELETION_REQUESTS : solicita
  PROFILES ||--o{ TERMS_ACCEPTANCES : aceita
  LEGAL_DOCUMENT_VERSIONS ||--o{ TERMS_ACCEPTANCES : versão
  STORES ||--o| STORE_PRIVATE : "contatos/endereço"
  STORES ||--o{ STORE_PHOTOS : tem
  PROFILES ||--o{ SUBSCRIPTIONS : "assinante (conta ou loja)"
  SUBSCRIPTIONS ||--o{ STORE_BILLING_COVERAGE : cobre
  STORES ||--o| STORE_BILLING_COVERAGE : "coberta por 1"
  SUBSCRIPTIONS ||--o{ SUBSCRIPTION_STATUS_HISTORY : histórico
  SUBSCRIPTIONS ||--o{ SUBSCRIPTION_CONFLICTS : conflitos
  SUBSCRIPTIONS ||--o{ PAYMENTS : gera
  SUBSCRIPTIONS ||--o{ PROVIDER_ACTION_REQUESTS : "ações no provedor"
  PAYMENT_PROVIDER_EVENTS ||--o{ SUBSCRIPTIONS : "último evento"
  STORES ||--o{ OPPORTUNITIES : publica
  OPPORTUNITIES ||--o{ OPPORTUNITIES : "republicada de"
  OPPORTUNITIES ||--o{ OPPORTUNITY_REVISIONS : histórico
  STORES ||--o{ INTERESTS : fila
  PROFILES ||--o{ INTERESTS : motoboy
  PROFILES ||--o{ NOTIFICATIONS : recebe
  PROFILES ||--o{ CONTACT_EVENTS : ator
  PROFILES ||--o{ REPORTS : denuncia
  REPORTS ||--o| REPORT_MODERATION : "notas internas"
  ACCOUNT_DELETION_REQUESTS ||--o{ ACCOUNT_DELETION_FILES : arquivos
```

`audit_logs` não tem FK para o ator, para que o histórico seja preservado.

## Identidade e conta

- `profiles.id` é o identificador interno. `auth_user_id` aponta para `auth.users` com `on delete set null`, de modo que excluir o usuário no Auth não apaga o histórico.
- Toda autorização usa `private.current_profile_id()`, que devolve o perfil apenas quando `status = 'ativo'`. Nenhuma decisão de autorização usa `user_metadata`; o papel vem do perfil e `admin` nunca é aceito no cadastro.
- **Máquina de estados** da conta, aplicada por gatilho:
  - `ativo ⇄ suspenso`
  - `ativo | suspenso → exclusao_pendente → excluido`
  - Não há volta de `exclusao_pendente` ou `excluido`. A anonimização é irreversível e uma conta `excluido` é imutável.
- **Data de nascimento** fica em `courier_private`, visível só para o dono e o admin. Datas no futuro são rejeitadas. A idade é calculada (`private.age_years`) e só sai pelas RPCs de busca e cartão do motoboy.
- **Termos:** `terms_acceptances` referencia `legal_document_versions` por FK. Não é possível aceitar uma versão que não existe.

## Lojas e caminhos de arquivo

- Um lojista pode ter várias lojas. O dono de uma loja é imutável e a loja é excluída de forma lógica (`deleted_at`), sem restauração.
- **CNPJ** (`store_private.cnpj`): opcional, mas **único quando informado**.
  - Aceita os formatos **numérico e alfanumérico** (IN RFB nº 2.119/2022, alterada pela IN RFB nº 2.229/2024).
  - **Forma canônica:** 14 posições; as 12 primeiras alfanuméricas (`0`–`9`, `A`–`Z`); as 2 últimas (dígitos verificadores) numéricas; letras em maiúsculas. CHECK da coluna: `^[0-9A-Z]{12}[0-9]{2}$`.
  - O gatilho `store_private_normalize_cnpj`:
    - remove os espaços externos e a pontuação da máscara (`.`, `/`, `-`) e converte letras para maiúsculas;
    - rejeita (`CNPJ inválido`): dígitos verificadores errados, letra nas posições dos DVs, tamanho diferente de 14, espaço interno, letra acentuada ou qualquer caractere não ASCII (verificado **antes** de `upper()`, para que um caractere como `ı` não vire `I`), outros símbolos e sequências de 14 caracteres iguais;
    - transforma texto vazio em NULL.
    - Algoritmo oficial dos dígitos verificadores (Receita Federal, FAQ do CNPJ alfanumérico, pergunta 14; Serpro, "Cálculo dos dígitos verificadores de CNPJ alfanumérico"):
      1. valor de cada caractere = código ASCII − 48 (`0`–`9` → 0–9; `A` = 17 … `Z` = 42);
      2. DV1: pesos 5,4,3,2,9,8,7,6,5,4,3,2 sobre as 12 primeiras posições; DV2: pesos 6,5,4,3,2,9,8,7,6,5,4,3,2 sobre as 12 posições + DV1;
      3. resto = soma mod 11; DV = 0 se o resto for 0 ou 1, senão 11 − resto.
    - Conferido com o exemplo oficial `12.ABC.345/01DE-35` (somas 459 e 424) e com `00.000.000/E08G-12`.
  - Vale para qualquer papel, inclusive o servidor. Se o gatilho fosse contornado, o CHECK ainda recusaria minúsculas, máscara e letra nos DVs.
  - O índice único parcial `store_private_cnpj_unique … where cnpj is not null` compara a forma canônica: `12.345.678/0001-95` = `12345678000195`, e `00.000.000/e08g-12` = `00000000E08G12`. Lojas sem CNPJ nunca conflitam.
  - A anonimização apaga `store_private`, o que libera o CNPJ.
- **Caminhos validados no banco** por CHECK com expressão regular, rejeitando `..` e pastas de outro dono:
  - `courier_profiles.photo_path`: `{user_id}/{uuid}.(jpg|jpeg|png|webp)`
  - `stores.logo_path` e `store_photos.storage_path`: `{store_id}/{uuid}.ext`
- Storage:
  - Escrita somente na própria pasta.
  - Lojistas com acesso pago leem **apenas a foto atual** de cada motoboy, não arquivos soltos.
  - A mídia de uma loja só é lida enquanto a loja está pública, ou pelo dono e pelo admin.
  - Enquanto houver uma exclusão em andamento, o dono não pode escrever mídia.

## Cobrança

### Escopo e cobertura

- Uma assinatura tem um de dois escopos:
  - **Conta:** `store_id` nulo. Cobre todas as lojas do assinante, inclusive as criadas depois.
  - **Loja:** cobre uma única loja.
- `scope_key` é gerado a partir do escopo. Índices únicos garantem:
  - no máximo 1 assinatura pendente por escopo;
  - no máximo 1 assinatura vigente (`ativa` ou `inadimplente`) por escopo.
- `store_billing_coverage` tem a loja como chave primária. Assim, uma loja tem no máximo uma assinatura cobrindo-a e a sobreposição entre conta e loja fica impossível.
- **Não existe cobertura parcial.** A ativação insere todas as coberturas dentro de um subbloco `begin … exception when unique_violation`. Se uma loja já estiver coberta, ou se houver uma corrida:
  1. todo o bloco é desfeito;
  2. a assinatura fica com o status anterior e `needs_review = true`;
  3. `subscription_conflicts` e `audit_logs` são gravados fora do bloco desfeito;
  4. a função devolve `conflito`.

  Um advisory lock por assinante serializa a ativação.

### Ciclo de vida e eventos

- **Status só muda por evento do provedor.** O gatilho exige a flag `app.billing_apply`. Ela é ligada por `apply_subscription_state` e, apenas para cancelar checkouts pendentes, por `begin_checkout` (checkout substituído) e `request_account_deletion`.
- Os eventos ficam em `payment_provider_events` com `unique(provider, event_id)`. Isso garante:
  - eventos imutáveis;
  - apenas eventos com assinatura verificada;
  - marcação `processed_at` e `processing_result`.
- **Ordenação de eventos** (mesmo critério em `apply_subscription_state` e `apply_payment_state`):
  1. **Reivindicação antes de qualquer alteração** (`private.claim_provider_event`): insere (evento, entidade) em `provider_event_applications` com `on conflict do nothing`. Se o par já existe, o resultado é `ignorado_repetido`, e o resultado original é preservado. A PK é o árbitro da idempotência, e não o carimbo de tempo. `private.finish_provider_event` grava o resultado final na mesma transação e recusa uma aplicação não reivindicada.
  2. `occurred_at` anterior ao último estado aplicado (`provider_state_at`) → `ignorado_antigo`.
  3. `occurred_at` **igual** ao do último estado (empate entre eventos diferentes):
     - **Pagamentos:** as transições formam uma ordem parcial (pendente → falhou → confirmado/cancelado; confirmado → estornado).
       - Transição permitida → aplica.
       - Estado anterior na ordem → `ignorado_empate`: por exemplo, `pendente` e `confirmado` empatados terminam em `confirmado` em qualquer ordem de chegada.
       - **Estados não comparáveis** (`confirmado` × `cancelado`, `estornado` × `cancelado`) → `conflito_revisao`. O pagamento passa a `em_revisao`, **nenhum dos dois estados é escolhido**, `payment_conflicts` guarda os dois eventos (estado e data de pagamento de cada um) e a auditoria registra `payment.state_conflict`.
       - Enquanto o pagamento está `em_revisao`, novos eventos são retidos (`retido_revisao`, auditoria `payment.event_held`), e eventos antigos continuam `ignorado_antigo`.
       - A saída da revisão é só pela resolução administrativa (abaixo).
     - **Assinaturas:** com o mesmo status, aplica (atualiza os dados). Com status diferente, **não escolhe em silêncio**: devolve `empate_revisao`, marca `needs_review` e grava a auditoria `subscription.event_tie`. Uma precedência entre status de assinatura não foi decidida.
  4. `occurred_at` posterior → aplica. Em pagamentos, uma transição proibida não aborta o webhook: devolve `transicao_invalida` e o pagamento não muda.

  Todo resultado, inclusive os não aplicados, fica em `provider_event_applications` (só servidor) e em `processing_result` do evento.
- **Resolução de conflito de pagamento** (`public.admin_resolve_payment_conflict(conflito, estado, justificativa)`):
  - Só o admin pode resolver; a justificativa é obrigatória.
  - Só pode escolher **um dos dois estados registrados** no conflito. Escolher `confirmado` usa o evento e a data de pagamento do evento confirmado.
  - A justificativa fica no conflito; a auditoria `payment.conflict_resolved` registra a decisão, sem o texto livre.
  - O banco **não** decide nem comunica nada ao provedor. A conferência com o provedor antes da decisão é procedimento operacional, a definir com a integração de pagamentos (Fase 11).
  - Eventos retidos durante a revisão não são reaplicados automaticamente.
  - A resolução é uma única transação: se falhar em qualquer ponto, nada muda (conflito aberto, pagamento `em_revisao`). Um conflito resolvido não pode ser reaberto nem corrigido pelo banco.
  - **Pendências obrigatórias antes da Fase 11:** (1) procedimento de conferência com o provedor antes de resolver; (2) reavaliação e tratamento dos eventos retidos depois da resolução; (3) comportamento de falha e recuperação da resolução administrativa (correção de decisão errada, divergência posterior do provedor, retomada).
- **`em_revisao` nunca concede acesso pago** nem equivale a pagamento confirmado:
  - o acesso pago e a visibilidade pública (`store_has_paid_access`, `store_is_public`, `viewer_has_paid_access`) dependem **só** de assinatura `ativa` no período + cobertura; nenhuma função de acesso, política RLS ou view lê `payments`;
  - `apply_payment_state` e `admin_resolve_payment_conflict` não alteram assinatura nem cobertura; nem resolver um conflito para `confirmado` ativa assinatura;
  - verificado por catálogo e por cenário (lojista sem assinatura ativa continua sem acesso e oculto; lojista com acesso o mantém).
- **Concorrência (desenho; não comprovado em PGlite):**
  - O lock consultivo por pagamento (`payment:<provedor>:<id>`) é tomado **antes** da leitura e serializa até o primeiro evento de um pagamento que ainda não existe.
  - O `SELECT … FOR UPDATE` bloqueia a linha.
  - A PK de `provider_event_applications` decide a reivindicação: uma segunda transação espera no índice e recebe conflito se a primeira confirmar.
  - `unique (provider, provider_payment_id)` impede o pagamento duplicado.
  - Assinaturas: lock por assinante, `FOR UPDATE` e a mesma reivindicação.
  - O teste com conexões simultâneas reais é **obrigatório na 03B**.
- **Checkout pendente:**
  - `begin_checkout` é idempotente pela `idempotency_key`.
  - Um novo checkout no mesmo escopo cancela o pendente anterior e enfileira `cancelar_checkout` no provedor.
  - A ativação tardia de um checkout substituído vira conflito.
- **Inadimplência:**
  - Não há carência: o acesso pago e a visibilidade pública caem na hora.
  - Um novo checkout no escopo é recusado.
  - `request_recovery` reaproveita a **mesma** assinatura, com os identificadores do provedor.
  - O pagamento confirmado volta a assinatura para `ativa`.
  - Se o provedor encerrar a assinatura, a cobertura é liberada e um novo checkout passa a ser permitido.
- **Ações no provedor:** `provider_action_requests` funciona como fila de saída (`cancelar_checkout`, `cancelar_renovacao`). O banco não chama o provedor.

### Acesso pago e visibilidade

`store_has_paid_access(loja)` exige:
- cobertura existente;
- status `ativa` com `current_period_end > now()`;
- dono com conta `ativo`;
- nenhuma exclusão em andamento.

`store_is_public` é o mesmo critério. Uma loja sem acesso pago fica oculta, e com ela suas oportunidades, mídia e fila.

## Oportunidades

- Nasce `aberta`. O status só muda por `close_opportunity`, chamada pelo dono e permitida mesmo sem assinatura, ou por `private.expire_due_opportunities`. Ambas são controladas pela flag `app.opportunity_transition`. As únicas transições são `aberta → encerrada` e `aberta → expirada`.
- Uma oportunidade encerrada ou expirada não é editada e não reabre.
- Uma oportunidade vencida mas ainda `aberta` na base nunca aparece como aberta para terceiros. A view mostra `effective_status = 'expirada'`.
- **Republicação** é um INSERT com `republished_from`:
  - a origem precisa ser da mesma loja e estar encerrada ou vencida;
  - `root_opportunity_id` mantém a cadeia (A→B→C, raiz = A);
  - republicações sucessivas são permitidas;
  - a oportunidade original é preservada.
- Toda edição gera um registro em `opportunity_revisions`.
- A publicação de uma oportunidade avisa todos os interessados ativos de uma só vez, com 1 aviso por motoboy e oportunidade.

## Fila de interesse e contato

- A fila de interesse exige que a loja seja pública. O dono só vê a fila com acesso pago.
  - Há no máximo 1 interesse ativo por (loja, motoboy).
  - Sair da fila grava `removed_at`; voltar cria um novo registro.
- `request_contact`:
  - **Contato de uma loja:** a loja precisa ser pública e a oportunidade precisa estar realmente aberta.
  - **Contato de um motoboy:** exige um lojista com uma loja de origem (`p_actor_store_id`) própria e com acesso pago, ou um admin.
  - Só entrega canais que o dono publicou e registra cada pedido em `contact_events`.
  - O limite de pedidos é configurável em `private.app_settings` e vem nulo, ou seja, desligado até uma decisão.

## Exclusão de conta e anonimização

1. `request_account_deletion()` é idempotente.
   - Cancela os checkouts pendentes e enfileira `cancelar_checkout`.
   - Para cada assinatura vigente, enfileira `cancelar_renovacao` (não renovar ao fim do período). Não presume reembolso nem cancelamento imediato.
   - Se ainda houver uma assinatura `ativa`, `inadimplente` ou `pendente`, o estágio é `aguardando_cancelamento` e a conta continua `ativo`. Mesmo assim:
     - as funções pagas ficam bloqueadas;
     - lojas e oportunidades somem do público;
     - não é possível editar a loja ou o perfil, criar uma loja ou fazer checkout.
     - Ler os próprios dados e encerrar oportunidades continua permitido.
   - Sem assinaturas pendentes de encerramento, o estágio vira `pendente` e a conta passa a `exclusao_pendente`, com o acesso revogado.
2. **Liberação:** somente um evento autenticado do provedor que encerre a **última** assinatura muda o estágio para `pendente` e a conta para `exclusao_pendente`, com auditoria. Ver o teste T12.
3. `private.anonymize_account(request_id)`, executada pelo serviço, é atômica e idempotente. Ela:
   - remove o perfil público, a data de nascimento e as notificações;
   - encerra os interesses e anonimiza os dados pessoais do perfil;
   - em cada loja:
     - encerra as oportunidades abertas;
     - apaga o texto livre e a remuneração, inclusive do histórico;
     - remove contatos, endereço e fotos;
     - mantém a região e o histórico comercial;
   - lista os arquivos do Storage a apagar em `account_deletion_files`.

   Uma loja com assinatura própria vigente não é anonimizada.
4. Quando o Storage é limpo (`mark_deletion_file`), a conta vira `excluido`. O usuário é então apagado no Auth, o que zera `auth_user_id`, e a solicitação é concluída.
5. **Preservados:** pagamentos, assinaturas, eventos do provedor, aceites de termos, auditoria, eventos de contato e denúncias, por obrigação legal ou defesa de direitos.
   - `private.retention_policies` lista 11 categorias com prazo **nulo**: os prazos não foram decididos e não foram inventados.
6. `get_my_deletion_request()` permite ao titular acompanhar o pedido mesmo sem acesso, incluindo as assinaturas que bloqueiam. Outros usuários recebem vazio.

## RPCs expostas (lista fechada; nenhuma para `anon`)

| Função | Quem | O que faz |
|---|---|---|
| `search_couriers(uf, cidade, bairro?, só_disponíveis?, limite, offset)` | lojista com acesso pago, ou admin | Busca regional; devolve a idade calculada, nunca a data de nascimento |
| `get_courier_card(user_id)` | idem | Cartão do motoboy |
| `list_my_stores()` | lojista | Lojas próprias, com colunas restritas ao dono |
| `request_contact(...)` | autenticado ativo | Contato autorizado e registrado |
| `close_opportunity(id)` | dono | Encerra; não exige assinatura |
| `request_recovery(subscription_id)` | assinante | Regularização de assinatura inadimplente |
| `request_account_deletion()` | titular | Inicia a exclusão |
| `get_my_deletion_request()` | titular | Acompanha a exclusão |
| `admin_set_account_status(perfil, status, motivo)` | admin | Suspende ou reativa; auditado; não toca contas em exclusão |
| `admin_resolve_report(denúncia, status, notas)` | admin | Decide a denúncia; as notas ficam em `report_moderation` |
| `admin_resolve_payment_conflict(conflito, estado, justificativa)` | admin | Resolve um conflito de pagamento escolhendo um dos dois estados registrados |

As funções do servidor (`private.begin_checkout`, `apply_subscription_state`, `apply_payment_state`, `record_provider_event`, `complete_provider_action`, `expire_due_opportunities`, `anonymize_account`, `mark_deletion_*`) são executadas apenas pelo `service_role`, a partir de um Route Handler ou Edge Function server-only.

## Matriz de permissões

| Recurso | anon | Motoboy | Lojista | Admin |
|---|---|---|---|---|
| `public_stores` / `public_opportunities` | lojas públicas e oportunidades abertas | idem, mais encerradas e expiradas marcadas como indisponíveis | idem, mais as próprias | tudo |
| `stores` (tabela) | colunas públicas de lojas públicas | idem | idem, mais as próprias (com `owner_id`, sem permissão de coluna; usar `list_my_stores`) | tudo |
| `store_private` | — | — | da própria loja; edição bloqueada durante exclusão | ler |
| `profiles` | — | próprio (editar nome e telefone) | próprio | ler; status via RPC |
| `courier_profiles` | — | próprio | via RPC, com acesso pago | ler |
| `courier_private` | — | própria data de nascimento | — | ler |
| `opportunities` | abertas, de lojas públicas | idem | criar e editar com acesso pago; encerrar via RPC | ler |
| `interests` | — | criar e sair (loja pública) | ler a fila com acesso pago | ler |
| `notifications` | — | próprias | próprias | próprias |
| `subscriptions` / `payments` / histórico | — | — | ler as próprias | ler |
| `store_billing_coverage`, `subscription_conflicts`, `payment_conflicts`, `provider_action_requests`, `contact_events`, `report_moderation`, `audit_logs`, `account_deletion_*` | — | — | — | ler |
| `payment_provider_events` | — | — | — | — (somente servidor) |
| `reports` | — | criar; ver o status das próprias, sem notas internas | idem | ler e decidir via RPC |
| `plans`, `legal_document_versions` | ler | ler | ler | ler |
| Storage `courier-photos` | — | escrever e ler a própria pasta | ler só a foto atual, com acesso pago | ler |
| Storage `store-media` | ler mídia de loja pública | idem | escrever na pasta da própria loja (exceto durante exclusão) | ler |

Contas `suspenso`, `exclusao_pendente` e `excluido` não passam por `current_profile_id()`, perdendo todo acesso e saindo das buscas e dos avisos. Uma conta em `aguardando_cancelamento` continua `ativo`, com as restrições descritas acima.

## Índices

- **Busca regional:** `(state, city_key, neighborhood_key)`, em que `*_key = normalize_text()` (minúsculas, sem acento).
- **Parciais:** por disponibilidade, procura de motoboys, oportunidades abertas e vencimento.
- **FKs:** toda FK tem um índice de apoio. O índice é integral ou parcial apenas por `col IS NOT NULL`, o que ainda serve à busca da FK. Isso é verificado pelo catálogo.

## Validação local

`supabase/tests/pglite-rls.test.mjs` aplica as migrations uma a uma em PGlite (Postgres 17), com `check_function_bodies = on` e stubs de `auth`, `storage` e dos papéis do Supabase.

- **Desde 2026-12-08, o stub reproduz os privilégios padrão observados no Supabase real** (diagnóstico 03B.1). O `service_role` não ganha mais DML fictício.
- Os testes que provavam um gatilho "até para o servidor" passaram a provar duas camadas: o `service_role` recebe *permission denied*, **e** nem o dono (`postgres`) contorna o gatilho ou o CHECK.
- A matriz de GRANTs por papel é comparada com `supabase/tests/privileges.allowlist.json` (tabela e coluna, por papel). As RPCs são comparadas por allowlist exata, com assinatura.

**Resultado em 2026-12-08:**
- **331/331** com `supabase/migrations` (11 aprovadas + a 12 em revisão).
- **383/383** com `supabase/migrations` + `supabase/proposals` (propostas 13 e 14).

Uso: `node supabase/tests/pglite-rls.test.mjs supabase/migrations [supabase/proposals]`. As pastas extras são aplicadas junto, na ordem do nome.

Provas de mutação, em cópias fora do projeto:
- sem a migration 12, 15 testes falham;
- sem as verificações de PUBLIC, 5;
- sem ENABLE ALWAYS, 4;
- sem a checagem de token na listagem de arquivos, 4;
- sem o prazo da reivindicação, 4.

Resultado anterior (2026-12-08, primeira versão da migration 12): 322/322.

Resultado anterior (2026-12-07): 285/285.

Escopo acumulado: W1, CNPJ numérico e alfanumérico (forma canônica, algoritmo oficial conferido caractere a caractere contra uma referência independente), conflitos confirmado × cancelado e estornado × cancelado, resolução administrativa, `em_revisao` sem acesso pago e as provas sequenciais da reivindicação.

- PGlite tem uma única conexão, então a concorrência real não é testada aqui. Os testes de idempotência por reivindicação **provam a regra só em sequência**.
- Obrigatórios na Fase 03B, no Postgres do Supabase:
  - **T6:** ativação de assinatura concorrente.
  - **T6b:** entregas simultâneas do mesmo evento de pagamento e de assinatura (2 conexões × 50 repetições). Esperado: exatamente 1 `aplicado` e 1 `ignorado_repetido`, uma linha em `provider_event_applications`, nenhum erro de unicidade e estado final igual ao de uma única entrega.
  - **T6c:** primeiro evento simultâneo de um pagamento inexistente, sem erro de unicidade.
- Este teste não substitui os testes pgTAP no Supabase.

## Propostas em revisão (`supabase/proposals/`, fora de `supabase/migrations/`)

Ficam fora da pasta de migrations para que nenhum `db push` as aplique antes da aprovação.

### 13: `payment_provider_events` protegida contra TRUNCATE

- Gatilho `BEFORE TRUNCATE` por comando, equivalente ao de `audit_logs`. Vale para o dono (`postgres`) e para superusuário, inclusive em `TRUNCATE … CASCADE` a partir de outra tabela.
- `ENABLE ALWAYS` nos quatro gatilhos de imutabilidade (`payment_provider_events` e `audit_logs`). Sem isso, `session_replication_role = replica` (que o papel `postgres` pode definir no Supabase) desliga os gatilhos comuns.
- Limite: o dono ainda pode remover ou desativar o gatilho com DDL deliberado. O catálogo é conferido nos testes.

### 14: filas dos workers

- Tabela `private.worker_claims (queue, task_key)`, com token, worker e prazo, RLS ligada e **nenhum** grant. As tabelas das filas não mudam.

| Função (só `service_role`) | Devolve | Regras |
|---|---|---|
| `claim_provider_actions(worker, limite, prazo)` | `action_id, claim_token, action, provider, provider_subscription_id, checkout_key, attempts` | só `pendente`; `FOR UPDATE … SKIP LOCKED`; pula reivindicação vigente |
| `complete_claimed_provider_action(id, token, sucesso, erro)` | — | exige o token vigente; remove a reivindicação; erro truncado em 500 caracteres |
| `claim_deletion_tasks(worker, limite, prazo)` | `request_id, claim_token, stage, auth_user_id, auth_banned, attempts` | etapas `pendente`, `dados_anonimizados` e `arquivos_removidos`; respeita `next_attempt_at`; `auth_user_id` só onde é necessário |
| `list_deletion_files(pedido, token, limite)` | `bucket, path` dos arquivos pendentes | exige token vigente e etapa `dados_anonimizados` |
| `release_deletion_task(pedido, token)` | `boolean` | libera ao fim de uma etapa |

- Parâmetros: worker com 1 a 80 caracteres, limite de 1 a 100 (1 a 1000 na listagem), prazo de 30 s a 1 h.
- Chamadas externas (provedor, Storage, Auth) precisam ser idempotentes, porque um worker lento pode agir depois de vencido o prazo.
