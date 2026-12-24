# PROGRESS

Registro de andamento por fase. Atualizar ao concluir cada bloco funcional.

| Fase | Descrição | Status |
|---|---|---|
| 01 | Auditoria e fundação | ✅ Concluída (2026-12-07) |
| 02 | Design system e layout | ✅ Concluída (2026-12-07) |
| 03A | Modelagem, migrations e RLS (sem conexão) | ✅ Concluída (2026-12-07) |
| 03A.1 | Correções da auditoria (sem conexão) | 🔎 Implementada e validada localmente, aguardando revisão |
| 03B | Aplicar no Supabase, tipos TS, testes pgTAP | ⏳ Próxima (requer projeto Supabase) |
| 04 | Interface navegável (demonstração, sem banco) | 🔎 Implementada, aguardando revisão |
| 04.1 | Refinamento visual e fotografias | 🔎 Implementada localmente; Google Maps e persistência de fotos dependem de integrações externas |
| 04B | Autenticação e autorização (Supabase Auth, `proxy.ts`) | 🔎 Implementada; testes com usuários confirmados e envio real de e-mail pendentes (ver seção) |
| 05 | Cadastro e perfis (+ persistência real dos blocos 07, 09, 10 e busca da 06) | 🔎 Implementada (2026-12-10); caminho pago não testável sem cobrança (ver seção) |
| 06 | Busca regional e mapas | 🟡 Busca por cidade/bairro feita na 05; mapas fora do escopo |
| 07 | Oportunidades | 🟡 Publicar, editar, encerrar, republicar e histórico feitos na 05 |
| 08 | Contato direto | 🔎 Implementado (2026-12-10); não testado com sessão real (credenciais e assinatura pendentes); histórico oficial do lojista e limite dependem das pendências 15 e 7 |
| 09 | Fila de interesse | 🟡 Entrada, saída e lista de interessados feitas na 05 |
| 10 | Notificações | 🟡 Internas (lista, não lidas, marcar lidas) feitas na 05; push pendente |
| 11 | Assinaturas e pagamentos | 🟡 Área de consulta do lojista feita na Fase 09; contratação e cobrança dependem da pendência 6 |
| 12 | Painel administrativo | 🔎 Fase 06A implementada (2026-12-10); sem conta admin no DESENROLA-TESTE para teste com sessão (ver seção) |
| 13 | PWA e otimizações | 🔎 Base feita na Fase 08 (motoboy): manifest, ícones, service worker seguro, página offline, instalação |
| 14 | Testes, auditoria e publicação | 🟡 Fase 10 (2026-12-10): landing, onboarding, documentos em rascunho, e-mails, SEO e guia de deploy prontos; publicação depende de domínio, revisão jurídica e cobrança |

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

## Fase 02 — Design system e layout (2026-12-07)

- Tokens da marca em `src/app/globals.css` (`@theme`): brand/ink/ice/status/danger, raio e sombras; foco visível global; `prefers-reduced-motion`.
- UI (`src/components/ui`): `Button`/`ButtonLink` (variantes, tamanhos, loading), `Card`, `Badge`/`StatusBadge` (cor + texto), `InputField`/`SelectField`/`TextareaField` (label, hint, erro, ARIA; compatíveis com RHF), `Spinner`, `Skeleton`, `EmptyState`, `ErrorState`, `OfflineState`, `LoadingState`.
- Marca (`src/components/shared`): `Logo`/`LogoMark` (SVG "D" com traços de movimento — provisório), `RoleChoice`.
- Layout: `AppShell` (sidebar desktop; barra inferior mobile para motoboy/lojista; nav horizontal mobile no admin), `PageHeader`, `AreaPlaceholder`. Navegação por papel em `src/config/navigation.ts` (itens `ready:false` aparecem desabilitados, sem links quebrados).
- Rotas: `/` (abertura com "Sou motoboy", "Sou lojista", "Entrar"), grupo `(auth)` com `/entrar`, `/cadastro/motoboy`, `/cadastro/lojista` (estado "Disponível em breve", sem formulário simulado), `/motoboy`, `/lojista`, `/admin` com layouts próprios; `not-found` e `error` globais.
- Removidos SVGs do boilerplate; adicionado `.gitattributes` (LF).

Verificações: `tsc` ✅, `lint` ✅, `build` ✅ (10 rotas estáticas); servidor de produção: todas as rotas 200, rota inexistente 404.

Observação: áreas `/motoboy`, `/lojista`, `/admin` ainda sem proteção de acesso (não exibem dados). Proteção na Fase 04.

## Fase 03A — Modelagem do banco (2026-12-07)

- 9 migrations em `supabase/migrations/` (17 tabelas, 1 view, 2 buckets, RLS em todas as tabelas de `public`).
- Documentação: `DATABASE.md` (ER, tabelas, matriz de permissões), `ARCHITECTURE.md` (segurança de dados), `DECISIONS.md` (decisões + lacunas).
- Validação local: `supabase/tests/pglite-rls.test.mjs` — migrations aplicadas em Postgres 17 (PGlite) com stubs de auth/storage; 70/70 cenários.
- **Não executado em Supabase.** Nenhuma conexão externa, credencial ou dado fictício no projeto.

Próximos passos (03B): criar projeto Supabase → `supabase link` + `db push` (com aprovação) → gerar `src/types/database.ts` → portar testes para pgTAP → configurar Auth (confirmação de e-mail, URLs de redirect).

## Fase 03A.1 — Correções da auditoria (2026-12-07)

Implementa o plano v2 com as correções v3 aprovadas.

**Migrations.** As 9 migrations da 03A foram substituídas por 11, sem referências à frente:
`base → audit → identity → stores → billing → opportunities → notifications_contacts → moderation → access → storage → lifecycle`.
Há um backup da versão 03A fora do repositório, no scratchpad da sessão.

**Correções:**
- Caminhos de arquivo validados no banco.
- Schema `private`, com lista fechada de RPCs em `public`.
- Conflitos entre gatilhos e FKs resolvidos (id próprio no perfil, `set null` no Auth).
- Transições de oportunidade controladas; republicação encadeada.
- Anonimização com preservação legal.
- Leitura restrita da foto atual do motoboy; notas internas de moderação separadas.
- Checkout pendente substituível; eventos fora de ordem ignorados.
- Data de nascimento privada, com idade calculada.
- Cobertura de assinatura por conta ou loja, sem cobertura parcial, com conflitos e histórico.
- Regularização da inadimplência na mesma assinatura.
- Fluxo de exclusão com pedido de não renovação ao provedor.

**Validação local** (`supabase/tests/pglite-rls.test.mjs`, PGlite, Postgres 17): **194/194**.
- Inclui T1–T5 e T7–T13, aplicação sequencial com `check_function_bodies = on`, RLS verificada depois de cada migration, FKs (ordem, ciclos, índices de apoio), lista fechada de RPCs, acesso público, Storage e regressões da 03A.
- O T6 (2 conexões × 50 repetições) não roda no PGlite e é **obrigatório na 03B**.

**Projeto:** `tsc` ✅, `lint` ✅ (0 avisos), `build` ✅.

**Não executado em Supabase nem em produção.** Nenhuma conexão externa e nenhum commit.

**Pendências para a 03B:**
- Criar o projeto Supabase e aplicar as migrations (com aprovação).
- Rodar o T6 de concorrência real.
- Portar os testes para pgTAP.
- Gerar os tipos.
- Configurar o Auth, a exclusão no Auth (bloqueio de login) e o agendamento de `expire_due_opportunities`.

**Dependem do provedor de pagamento (não escolhido):**
- Verificação de assinatura dos webhooks.
- Worker de `provider_action_requests`.
- Mapeamento de eventos para `apply_subscription_state` e `apply_payment_state`.

### 03A.1 — Correções pós-auditoria (2026-12-07)

**Escopo autorizado:** W1 (eventos com o mesmo `occurred_at`) e CNPJ.

**W1** (`20261207000500_billing.sql`):
- Nova tabela `provider_event_applications` (só servidor), para idempotência por (evento, entidade).
- `private.payment_transition_allowed`, fonte única das transições, usada também por `payments_guard`.
- `private.finish_provider_event` registra o resultado de cada evento.
- `apply_payment_state` reescrita:
  - o empate é resolvido pela ordem (parcial) das transições permitidas; confirmado × cancelado empatados ficam com o primeiro a chegar, registrado;
  - uma transição proibida não aborta mais o webhook e devolve `transicao_invalida`.
- `apply_subscription_state` padronizada no mesmo critério: um empate com status diferente vira `empate_revisao` + `needs_review` + auditoria.

**CNPJ** (`20261207000400_stores.sql`): o índice comum foi trocado pelo índice único parcial `store_private_cnpj_unique` (`where cnpj is not null`).

**Testes:**
- 23 casos novos: 13 de W1, 2 de acesso à nova tabela e 8 de CNPJ.
- O teste T4 de reentrega agora espera `ignorado_repetido`.
- A checagem de funções internas inclui as 2 novas.
- Prova de regressão: com a comparação antiga (`<=`) reintroduzida numa cópia fora do projeto, os 9 testes de pagamento de W1 falham (208/217).

**Validação:**
- PGlite: **217/217**.
- Migrations aplicadas uma a uma em banco vazio, com `check_function_bodies = on`.
- RLS conferida após cada migration; FKs com ordem, sem ciclos e com índices.
- `tsc` ✅, `lint` ✅, `build` ✅.

**Não executado em Supabase. Sem commit. Aguardando revisão; a fase não está aprovada.**

### 03A.1 — Revisão pontual (2026-12-07)

**1. Empate confirmado × cancelado:**
- Não há mais "vence o primeiro a chegar". Estados não comparáveis geram `conflito_revisao`:
  - o pagamento fica `em_revisao`, sem escolher nenhum dos dois estados;
  - `payment_conflicts` guarda os dois eventos;
  - a auditoria registra `payment.state_conflict`;
  - eventos posteriores são retidos (`retido_revisao`).
- Mecanismo de resolução: `public.admin_resolve_payment_conflict`. Só o admin resolve, com justificativa obrigatória, escolhendo um dos dois estados; a decisão é auditada.
- Pendência obrigatória antes da Fase 11: o procedimento de conferência com o provedor e o tratamento dos eventos retidos.
- Novo valor `em_revisao` em `payment_status`. Entrar e sair dele só é possível pelos fluxos oficiais (flag `app.payment_review`).

**2. CNPJ:**
- O gatilho `store_private_normalize_cnpj` aceita o CNPJ com ou sem pontuação, grava os 14 dígitos e valida os dígitos verificadores.
- O índice único parcial compara a forma canônica.
- O formato alfanumérico da Receita Federal **não** é aceito; isso precisa de decisão (DECISIONS, pendência 17).

**3. Concorrência:**
- Análise da versão anterior:
  - Com o pagamento já existente, o `FOR UPDATE` serializava as entregas.
  - Para o primeiro evento de um pagamento novo, duas entregas simultâneas passavam pela verificação e a segunda **falhava por unicidade**. Não havia aplicação dupla, mas também não havia tratamento adequado.
- Correção:
  - reivindicação pela PK antes de qualquer alteração (`claim_provider_event`), também em assinaturas;
  - lock consultivo por pagamento antes da leitura;
  - `finish_provider_event` recusa uma aplicação não reivindicada.
- **Não comprovado pelo PGlite**, que tem uma conexão só. T6b e T6c são **obrigatórios na 03B**.

**Testes:** 35 novos.
- 10 de CNPJ.
- 19 de conflito e resolução.
- 6 de reivindicação, em prova sequencial.
- Ajustes nos testes existentes:
  - os CNPJs dos testes antigos (dígitos inválidos) trocados por CNPJs válidos;
  - a lista fechada de RPCs passa a ter 11;
  - a checagem de funções internas passa a incluir as 2 novas.

**Validação:**
- PGlite: **252/252**. As migrations aplicam em banco vazio, uma a uma, com `check_function_bodies = on`.
- RLS conferida após cada migration; FKs com ordem, sem ciclos e com índices.
- `tsc` ✅, `lint` ✅, `build` ✅.

**Não executado em Supabase. Sem commit. Aguardando revisão; a fase não está aprovada.**

### 03A.1 — Decisões da revisão aplicadas (2026-12-07)

**1. CNPJ alfanumérico implementado** (`20261207000400_stores.sql`):
- CHECK da coluna: `^[0-9A-Z]{12}[0-9]{2}$`.
- Gatilho `store_private_normalize_cnpj` reescrito: remove espaços externos e a máscara (`.`, `/`, `-`), converte para maiúsculas, valida só ASCII antes de `upper()`, rejeita letra nos DVs, espaço interno, acentos, outros símbolos e sequências repetidas.
- Algoritmo dos DVs conferido nos documentos oficiais (FAQ da Receita, pergunta 14; documento do Serpro): valor = ASCII − 48, pesos 2–9 da direita para a esquerda, resto 0 ou 1 → DV 0. Não bastou trocar a expressão regular: a conversão foi conferida no exemplo oficial (somas 459 e 424) e por varredura de todas as letras em todas as posições.
- O índice único parcial continua aceitando NULL e compara a forma canônica.

**2. `em_revisao` aprovado:**
- Garantia de que nunca concede acesso pago: o acesso depende só de assinatura `ativa` + cobertura; nenhuma função de acesso, política ou view lê `payments`. Sem mudança de código: a garantia já valia e agora é coberta por testes.
- Conflito `estornado` × `cancelado` passa a ter teste nas duas ordens.
- Pendências obrigatórias antes da Fase 11 registradas em DECISIONS (18) e DATABASE: conferência com o provedor, eventos retidos, falha e recuperação da resolução.

**3. Concorrência:** sem mudança. T6b e T6c seguem obrigatórios na 03B; a prova no PGlite é só sequencial.

**Testes:** 33 novos, 1 ajustado.
- 25 de CNPJ alfanumérico:
  - referência JS independente reproduz o exemplo oficial `12.ABC.345/01DE-35` (somas 459 e 424) e `00.000.000/E08G-12`;
  - aceitação e forma canônica dos dois exemplos; minúsculas, mistura de caixa e espaços externos; numérico com espaços e máscara;
  - duplicidade após normalização (minúsculas sem máscara; com máscara);
  - rejeição: DV1 errado, DV2 errado, DVs trocados, letra no DV, letra trocada, acento, `ı`, espaço interno, símbolo, 13 e 15 posições;
  - varredura: cada letra A–Z em cada uma das 12 posições (312 aceitos e 312 com DV errado recusados) e 300 CNPJs pseudoaleatórios de semente fixa, comparando o gatilho com a referência;
  - CHECK da coluna no catálogo e recusa direta com o gatilho desativado.
- 2 de conflito `estornado` × `cancelado` (as duas ordens).
- 6 de acesso com `em_revisao`: catálogo (funções, políticas, views), corpo de `store_has_paid_access`, lojista sem assinatura ativa continua sem acesso e oculto, assinatura e cobertura intactas, resolver para `confirmado` não concede acesso, lojista com acesso o mantém.
- Ajustado: o antigo "letras são rejeitadas" passou a "letra com dígitos verificadores errados é rejeitada".

**Validação:**
- PGlite: **285/285**. As 11 migrations aplicam em banco vazio, uma a uma, com `check_function_bodies = on`; RLS conferida após cada migration; FKs com ordem, sem ciclos e com índices.
- `tsc` ✅, `lint` ✅, `build` ✅.

**Não executado em Supabase. Sem credenciais externas. Sem commit. 03B não iniciada. Aguardando revisão; a fase não está aprovada.**

## Fase 03B — Validação no Supabase real

### 03B.1 — Preparação e diagnóstico (2026-12-08)

- Apenas operações de leitura no projeto `zabplpwxzjcnemubtjqm`:
  - `projects list`;
  - consultas de catálogo em transação somente leitura;
  - `config pull --dry-run`;
  - `backups list` e `branches list`.
- O projeto está vazio. Não tem backups nem PITR. A titularidade e a finalidade ainda não foram confirmadas.
- Incompatibilidade encontrada: os privilégios do `service_role` diferem do que o stub do PGlite supunha (DATABASE, `service_role`).
- As consultas de diagnóstico estão fora do repositório (`diag1.sql` e `diag2.sql`, no scratchpad da sessão) e serão repetidas no alvo antes da 03B.2.

### 03B.2 — Preparação local (2026-12-08)

- Proposta 12 `supabase/proposals/20261208000100_service_role_privileges.sql` criada: **em revisão, não incorporada ao plano de aplicação.**
- Stub do PGlite fiel ao Supabase real. Testes ajustados sem enfraquecer, e uma seção nova de privilégios por papel:
  - TRUNCATE recusado em todas as tabelas, para os três papéis da API;
  - TRIGGER e REFERENCES ausentes;
  - `service_role` sem DML;
  - tabelas futuras em `public` e `private`;
  - privilégios padrão;
  - dono `postgres`;
  - funções `SECURITY DEFINER` preservadas;
  - RPCs por allowlist exata com assinatura, por papel;
  - matriz de GRANTs comparada a `supabase/tests/privileges.allowlist.json`.
- `supabase/tests/concurrency-t6.mjs`: T6, T6b, T6c, intercalação forçada, árbitro pela PK e manifesto por execução com todos os registros permanentes. **Não executado.**
- `docs/TEST-PLAN-03B.md`: plano de testes por papel, isolamento, allowlist, registros permanentes e dados por execução.
- Ferramentas:
  - dependência de desenvolvimento `pg`;
  - `supabase init` (cria `supabase/config.jsonc` e `supabase/.gitignore`);
  - `supabase/.temp/` e `supabase/.branches/` no `.gitignore`;
  - `supabase link` **não** executado.
- Validação: PGlite **322/322**. Sem a migration 12, 15 testes falham. `tsc` ✅, `lint` ✅, `build` ✅.

**Sem escrita no Supabase. Sem commit. Aguardando revisão da migration 12 e a confirmação do projeto de testes.**

### 03B.2 — Preparação local, 2ª rodada (2026-12-08)

- **Migration 12:** a autoverificação passou a detectar TRUNCATE, TRIGGER e REFERENCES concedidos a **PUBLIC**, nos privilégios padrão de `postgres` (por schema e global) e nas tabelas. A migration falha com mensagem clara e não revoga PUBLIC sozinha.
  - 9 testes novos, inclusive com tabela criada depois da migration e a prova de que PUBLIC não é revogado.
- **Proposta 13** (`supabase/proposals/20261208000200_provider_events_truncate_guard.sql`): TRUNCATE bloqueado em `payment_provider_events` também para o dono; `ENABLE ALWAYS` nos gatilhos de imutabilidade. 9 testes.
- **Proposta 14** (`supabase/proposals/20261208000300_worker_queues.sql`): funções de reivindicação com prazo e token para os workers, sem SELECT direto nas filas. 41 testes (mais 2 de aplicação dos arquivos das propostas), mais o cenário T6w (concorrência real) no roteiro da 03B.
- **Runner do PGlite:** aceita pastas extras (`supabase/proposals`).
- **Validação:**
  - PGlite **331/331** (migrations) e **383/383** (migrations + propostas);
  - 4 mutações detectadas;
  - as 11 migrations aprovadas são idênticas à versão aprovada (comparação byte a byte);
  - `tsc` ✅, `lint` ✅, `build` ✅.

**Sem operação remota. Sem commit. Propostas 13 e 14 e a migration 12 aguardam revisão.**

### 03B.2 — Correção da migration 12 após falha remota (2026-12-08)

- **Ocorrido:** na aplicação em DESENROLA-TESTE, as migrations 001 a 011 foram aplicadas e a 012 parou na autoverificação, que encontrou privilégios padrão de `postgres` no schema `storage` (TRUNCATE, REFERENCES e TRIGGER para anon, authenticated e service_role).
- **Causa:** as verificações 0a (PUBLIC) e 2 (papéis da API) olhavam `pg_default_acl` de **todos** os schemas.
- **Correção** (só na migration 12): as duas verificações passam a considerar apenas o escopo global e os padrões de `public` e `private`. As verificações de objetos já eram limitadas a `public`/`private`. Nenhuma revogação nova, nenhum comando em `storage`; as revogações e as demais verificações ficaram iguais.
- **PGlite:** o stub passou a reproduzir o padrão do Supabase em `storage`. Com o stub novo, a migration 12 antiga falha com o mesmo erro visto no projeto remoto. 13 testes novos de abrangência: storage e outro schema gerenciado não bloqueiam; storage não é alterado; padrões globais, de `public` e de `private`, grants indevidos e dono diferente continuam bloqueando. O teste antigo de privilégios padrão foi alinhado ao mesmo escopo.
- **Validação:** PGlite **344/344** (migrations) e **396/396** (migrations + propostas); migrations 001 a 011 idênticas byte a byte; `tsc` ✅, `lint` ✅, `build` ✅.

**Sem SQL remoto, sem `db push`, sem commit. A migration 12 corrigida aguarda aprovação para reaplicação.**

## Fase 04 — Interface navegável (2026-12-08)

Primeira versão visual do produto, **sem banco e sem autenticação**. Nenhuma chamada ao Supabase, nenhuma dependência nova, nenhuma alteração em migrations, banco remoto ou propostas 13 e 14.

**Rotas (16 estáticas + 404):**
| Área | Rotas |
|---|---|
| Pública | `/` (landing: header, hero, como funciona por perfil, benefícios, planos, CTA, rodapé) |
| Autenticação | `/entrar`, `/cadastro` (escolha de perfil), `/cadastro/motoboy`, `/cadastro/lojista` |
| Motoboy (demo) | `/motoboy`, `/motoboy/oportunidades`, `/motoboy/disponibilidade`, `/motoboy/perfil` |
| Lojista (demo) | `/lojista`, `/lojista/lojas`, `/lojista/motoboys`, `/lojista/oportunidades`, `/lojista/oportunidades/nova` |
| Admin | `/admin` (inalterado, placeholder) |

**Autenticação (visual):**
- Login e cadastro com React Hook Form + Zod. Os schemas ficam em `src/lib/validations/` (`auth`, `store`, `opportunity`, `cnpj`, `common`) para serem reaproveitados no servidor.
- Cadastro em 3 etapas (conta → perfil profissional ou loja → confirmação), com validação por etapa.
- **Nada é enviado nem simulado:** ao final, o usuário vê que os dados passaram na validação e que nenhuma conta foi criada. O login válido mostra "Login ainda não conectado" e oferece os painéis demonstrativos.
- O CNPJ (numérico e alfanumérico) é validado no navegador pelo mesmo algoritmo do gatilho do banco; conferido com `12.ABC.345/01DE-35` e `00.000.000/E08G-12`.

**Painéis demonstrativos:**
- Todos os dados fictícios estão em um único módulo, `src/features/demo/data.ts`. Não há telefones nem e-mails. Toda tela de painel mostra a faixa "Dados demonstrativos" e a barra superior mostra o selo "Demonstração".
- O estado das interações vive em contextos React (`MotoboyDemoProvider`, `LojistaDemoProvider`). Ele dura só a sessão e some ao recarregar.
- **Motoboy:**
  - Disponibilidade alternável no painel, na página dedicada e no chip da barra superior.
  - Oportunidades com filtros de modalidade, bairro e indisponíveis, e um detalhe com "Tenho interesse" (entra na fila da loja) e "Sair da fila".
  - Perfil editável: nome de exibição, região, habilidades (até 20) e canais visíveis.
- **Lojista:**
  - Seletor de loja ativa na barra superior.
  - Lojas: lista, nova loja (modal) e "buscando motoboys".
  - Busca de motoboys por cidade, bairro e "só disponíveis", com o perfil num modal.
  - Publicação de oportunidade com pré-visualização ao vivo, e a lista de publicadas com filtro por status, encerrar e republicar.
- **Regras do banco refletidas na interface:**
  - Publicar e republicar exigem uma loja com assinatura ativa (a loja demo 2 está sem assinatura, para mostrar o bloqueio).
  - Encerrar é permitido sem assinatura.
  - Oportunidades encerradas ou expiradas aparecem indisponíveis e não reabrem; republicar cria uma nova, ligada à original.
  - A busca de motoboys exige acesso pago e não mostra números, só os canais autorizados.
  - A fila de interesse não tem prioridade por ordem de entrada.
  - A data de nascimento é privada (aparece só a idade) e o endereço residencial nunca é pedido.
- **Pendências de DECISIONS não presumidas:**
  - Sem prazo padrão de expiração.
  - Sem endereço público da loja.
  - Termos marcados como "em elaboração".
  - Sem mapa nem distância.
  - Sem idade mínima (só "data não futura").
  - Sem upload de foto.

**Componentes novos:**
- UI: `Dialog` (`<dialog>` nativo, folha inferior no celular), `SwitchField`/`CheckboxField`, `Segmented`, `Avatar`, `Notice`, `Stat` e `PasswordField`.
- Compartilhados: `RegionFields`, `StoreFields`, `OpportunityCard`.
- `AppShell` ganhou `topbar` e `demo`.
- `navigation.ts`: as rotas novas estão marcadas `ready: true`. Interesses, notificações, assinatura, interessados e busca de lojas continuam "em breve".

**Verificações:**
- `tsc` ✅, `lint` ✅, `build` ✅ (16 rotas estáticas).
- Servidor de produção: todas as rotas 200 e rota inexistente 404.
- Chrome headless com emulação de 390 px e 1440 px: sem rolagem horizontal.
- 13 interações automatizadas aprovadas, sem erros no console:
  - validação do login;
  - cadastro (senhas, CNPJ inválido e válido, aceite);
  - disponibilidade;
  - fila de interesse;
  - publicação vazia e válida;
  - encerrar;
  - bloqueio sem assinatura;
  - filtro da busca.

**Ainda não feito (próximas fases):**
- Autenticação real (Supabase Auth) e proteção de rotas por papel (`src/proxy.ts`). Hoje `/motoboy` e `/lojista` são abertos e só exibem dados fictícios.
- Troca dos dados demonstrativos por consultas reais.
- Área do admin.

**Sem commit.**

## Fase 04.1 — Refinamento visual e fotografias (2026-12-08)

- **Interface compartilhada:** tokens de raio centralizados e aplicados a botões, campos, avatares e modais; cards já usam `rounded-card`. Layouts continuam responsivos.
- **Foto do motoboy:** perfil permite escolher JPG/PNG/WebP até 5 MB e mostra uma prévia apenas na sessão demonstrativa. O avatar compartilhado mostra a imagem quando há URL e usa iniciais como padrão. Busca e perfil aceitam URL de foto opcional.
- **Supabase Storage:** a migration existente já define o bucket privado `courier-photos`, limite de 5 MB, MIME types permitidos e políticas RLS: escrita na pasta do próprio perfil e leitura da foto atual somente pelo dono/admin ou lojista com acesso pago. Nenhuma migration foi criada/aplicada. O upload persistente aguarda Auth real e projeto Supabase de destino confirmado; a prévia atual não envia nem persiste o arquivo.
- **Maps/Places:** não há `place_id` nos dados atuais e as lojas/oportunidades demonstrativas são fictícias; nenhuma imagem ou fachada foi associada a elas. Foi preparado `StoreLocationMedia`, que só embute mapa para `place_id` e chave Embed configurados e recebe foto/atribuição do servidor. A decisão de provedor de mapas (DECISIONS, pendência 9), quais dados comerciais podem ser públicos (pendência 3) e coordenadas no schema ainda faltam. A foto Places exige projeto Google Cloud com faturamento e Places API habilitada; os pedidos são tarifados conforme o SKU vigente e podem exigir atribuição de autor. Os nomes de recursos de foto podem expirar e não devem ser persistidos como IDs permanentes. O Maps Embed também exige chave e projeto com faturamento, embora seja gratuito por requisição; restringir a chave por site e API. Um `place_id` verificado é necessário para garantir a correspondência do mapa/foto. Não foi adicionada chave nem integração que possa revelar/atribuir local incorreto. Fontes oficiais: [Place Photos](https://developers.google.com/maps/documentation/places/web-service/place-photos), [Maps Embed billing](https://developers.google.com/maps/documentation/embed/usage-and-billing), [configuração da chave Embed](https://developers.google.com/maps/documentation/embed/get-api-key), [segurança de chaves](https://developers.google.com/maps/api-security-best-practices).
- **Dependências externas:** confirmar provedor e localização comercial pública; definir/obter `place_id` verificado por estabelecimento (o schema ainda não o persiste); configurar Google Cloud, `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY` restrita ao Maps Embed para mapas e credencial server-side restrita ao Places para fotos; implementar busca de Place Details/Photos e encaminhar atribuição; configurar Auth/Supabase correto para upload real. O projeto `zabplpwxzjcnemubtjqm` permanece fora do escopo.
- Nenhuma decisão de negócio alterada. Typecheck, lint e build executados ao finalizar.

## Fase 04.2 — Revisão visual (2026-12-09)

Revisão de acabamento com a aplicação rodando: todas as rotas em 320, 390, 768 e 1440 px, pelo Chrome headless com emulação de dispositivo. As referências visuais fornecidas pelo responsável não estavam disponíveis na sessão; a revisão seguiu a identidade aprovada (cores, Poppins, tokens). Nenhuma regra de negócio, migration ou integração foi alterada.

**Corrigido:**
- **Raios:**
  - Novo token `--radius-panel` (1,75 rem) para hero, planos, CTA e blocos escuros, no lugar de `rounded-[1.75rem]` e `rounded-[2rem]`.
  - Interruptores, caixas de aviso e o botão de foto passaram a usar `rounded-control`, o mesmo raio dos campos.
- **Selos (`Badge`):**
  - Não esticam mais na largura do cartão (o "Disponível" ocupava a linha inteira) e não quebram linha.
  - O status de oportunidade fechada mostra só "Encerrada" ou "Expirada"; "indisponível" fica para leitores de tela e no `title`. Antes, "Encerrada · indisponível" quebrava em 2 linhas e espremia o título.
- **Botões:** não quebram mais o texto ("Ver perfil" ia para duas linhas em 320 px).
- **Cabeçalho móvel das áreas logadas:**
  - O selo de papel foi removido na demonstração, liberando espaço para o seletor de loja, que agora mostra o nome inteiro.
  - O selo "Demonstração" ficou compacto.
- **Faixa "Dados demonstrativos":** versão curta no celular ("Tudo aqui é fictício e nada é salvo."), de ~100 px para ~50 px; texto completo a partir de `sm`.
- **Busca de motoboys:**
  - Saiu o campo UF somente leitura, que ficava desalinhado no desktop; a UF aparece no rótulo "Cidade (SP)".
  - Filtros em 2 colunas no celular e em uma abaixo de 360 px.
  - O rodapé do cartão reflui: em 320 px havia rolagem horizontal.
- **Localização dos estabelecimentos (`StoreLocationMedia`):**
  - O bloco grande "Foto indisponível" e o texto técnico sobre integração foram trocados por um cartão de região (bairro, cidade/UF) com textura decorativa.
  - Foto e mapa reais continuam aparecendo quando houver `place_id` verificado e a chave configurada.
  - O cartão também aparece em cada loja de `/lojista/lojas`.
  - No detalhe da oportunidade, a mídia saiu de dentro do `<dl>` (HTML inválido) e o campo "Local" duplicado foi removido.
- **Lojas:** o nome da loja não é mais cortado ("Forno da Vila (de…").
- **Oportunidades do lojista:** o filtro de status ocupa a largura no celular e rola sem barra visível; antes "Expiradas" ficava escondida.
- **Perfil do motoboy:**
  - O botão de foto usa o estilo de botão compartilhado e vira "Trocar foto" quando há foto; o texto técnico sobre envio seguro foi removido.
  - "Adicionar" deixou de ficar cinza quando desabilitado.
  - "Salvar" ocupa a largura toda no celular.
- **Login e cadastro:** o painel lateral escuro, que estava vazio, ganhou 3 pontos de valor do produto; há também o link "Voltar ao site" no desktop.
- **Landing:**
  - O título do hero ocupa 2 linhas no desktop (antes eram 4).
  - O número dos passos estava cortado no canto do cartão e parecia uma falha.
  - O título de Benefícios tinha linhas sobrepostas.
  - O selo flutuante "12 disponíveis" da ilustração cobria o selo "Fixo".
- `git diff --check`: removidos espaços em linhas vazias de `app-shell.tsx`, `ARCHITECTURE.md` e `DATABASE.md`. Só espaços; nenhum conteúdo mudou.

**Validação:**
- `tsc` ✅, `lint` ✅ (0 avisos), `build` ✅ (16 rotas estáticas), `git diff --check` ✅.
- Servidor de produção: as 15 rotas respondem 200; rota inexistente, 404.
- Sem rolagem horizontal em 18 telas (incluindo 3 modais) × 4 larguras (320, 390, 768 e 1440 px).
- Roteiro de interações: 13/13, sem erros no console.

**Problemas conhecidos:**
- Fotos de motoboys e de lojas são iniciais ou cartão de região: não há fotos reais (upload persistente e Places dependem de integrações).
- O menu lateral ainda lista 6 itens "em breve" (interesses, notificações, assinatura, interessados, busca de lojas e admin), desabilitados.
- `/admin` continua um placeholder sem identidade de painel.
- As áreas `/motoboy` e `/lojista` são abertas (demonstração) até a autenticação real.

**Dependem de integrações externas:**
- Login e cadastro reais (Supabase Auth).
- Proteção de rotas por papel (`proxy.ts`).
- Persistência de perfil, lojas, oportunidades e fila (Supabase).
- Upload de foto do motoboy (Supabase Storage + Auth).
- Foto da fachada e mapa do estabelecimento: Google Places/Maps Embed, `place_id` verificado e decisões pendentes 3, 4 e 9.
- Assinatura e cobrança: provedor de pagamento, pendência 6.
- Notificações push: pendência 10.

**Sem commit.**

## Fase 04B — Autenticação real no DESENROLA-TESTE (2026-12-09)

**Implementado:**
- Conexão: `.env.local` com URL, chave publishable e `NEXT_PUBLIC_SITE_URL` (git-ignored). Tipos do banco gerados.
- `src/proxy.ts`: renovação da sessão e redirecionamentos otimistas. DAL `src/lib/auth/dal.ts` (`getSession`, `requireSession`, `requireProfile`, `requireRole`, `getOnboardingState`).
- Server Actions (`src/features/auth/actions.ts`): cadastro (papel, nome e celular normalizado no metadata do gatilho), login, logout, reenvio da confirmação, pedido de recuperação e nova senha. Todas revalidam com os schemas Zod.
- Rotas novas: `/auth/callback`, `/esqueci-senha`, `/redefinir-senha`, `/painel` (roteador por papel), `/bem-vindo` (primeiro acesso).
- Áreas reais: `/motoboy` (disponibilidade gravada no banco, resumo do perfil), `/motoboy/perfil` (perfil profissional, data de nascimento privada, nome e celular), `/lojista` (lojas da conta), `/lojista/lojas` (dados públicos e privados), `/lojista/lojas/nova`, `/admin` (protegido por papel; ainda placeholder).
- Demonstração movida para `/demo/motoboy/*` e `/demo/lojista/*`, sem mudanças de conteúdo. O login tem links para ela.
- Sidebar da área real com nome, e-mail e "Sair"; botão de sair no topo no mobile.

**Validação:**
- `tsc` ✅, `lint` ✅, `build` ✅ (26 rotas; áreas reais como Partial Prerender).
- `supabase/tests/auth-04b.mjs`, parte A (chave pública, real): **10/10 passaram**. O anônimo é negado (42501) em profiles, courier_profiles, courier_private, store_private, terms_acceptances, subscriptions, insert de loja e `list_my_stores`; lê `plans` (controle positivo). **Cadastro público com papel `admin` é recusado pelo banco.**
- Parte B (9 cenários com usuários confirmados: papel do banco, motoboy não cria loja, lojista não cria perfil profissional, isolamento de perfis/lojas/dados privados, metadata alterado não muda papel, papel/status não editáveis, Admin API não cria admin): **não executada**, por falta de `SUPABASE_SECRET_KEY`.
- HTTP no servidor de produção:
  - sem sessão, as 8 rotas protegidas redirecionam para `/entrar?next=…` (`/redefinir-senha` → `/esqueci-senha`);
  - um cookie de sessão forjado é recusado;
  - o callback trata link ausente, expirado, `code` inválido e `token_hash` inválido.
- `safeNextPath`: 14 casos de open redirect. **Encontrou e corrigiu** o caso `/a/../..//host`.
- Navegador (Chrome headless):
  - credenciais erradas → mensagem real do Supabase;
  - recuperação → resposta neutra;
  - cadastro em 2 etapas com termos obrigatórios;
  - demonstrações acessíveis, com links internos em `/demo`;
  - nenhum erro de JS.

**Pendente / depende do responsável:**
- **Envio de e-mail:** o SMTP padrão do Supabase só entrega para membros da organização e tem limite baixo por hora. Para usuários reais é preciso configurar SMTP próprio (Auth > SMTP). Cadastro com envio real e confirmação **não foram testados ponta a ponta**.
- **URL Configuration** (Auth): Site URL e Redirect URLs precisam incluir `http://localhost:3000/**` e, depois, o domínio de produção.
- **Telas autenticadas** (`/bem-vindo`, `/motoboy`, `/lojista` e demais) compilam, mas não foram renderizadas com sessão real: exigem um usuário confirmado.
- Opcional: modelo de e-mail com `token_hash`, para o link funcionar em outro aparelho.
- Termos: aceite não persistido (pendência 12).

**Sem commit.**

## Fase 04B.1 — Validação final (2026-12-09)

Plano e checklist completos em `docs/TEST-PLAN-04B.md`.

**Preparado:**
- Checklist manual com e-mail real (M1–M25): cadastro, confirmação, primeiro acesso, login, logout, proteção por papel e recuperação de senha.
- URLs de redirecionamento documentadas (Site URL, `http://localhost:3000/**` e o futuro domínio de produção), com o `redirectTo` exato de cada fluxo.
- `supabase/tests/auth-04b.mjs` endurecido:
  - trava de host (verificada: outra URL → abortado);
  - confirmação explícita `DESENROLA_E2E_CONFIRM` para a parte B;
  - autoverificação contra exclusão, DROP, TRUNCATE, reset e RPC administrativa (verificada com uma cópia adulterada → abortado);
  - busca de usuário paginada;
  - todos os dados de teste com prefixo "E2E 04B".
- Usuários de teste fixos e identificáveis (`e2e-04b-motoboy|lojista-a|lojista-b@example.com`). Não interferem na demonstração: `/demo/*` não acessa o banco, e a loja de teste não é pública sem plano.
- Nenhuma migration, política ou grant alterado. Nenhuma credencial gravada pelo agente.

**Status exato de cada validação:**

| Validação | Status |
|---|---|
| Typecheck, lint, build | ✅ (2026-12-09) |
| A1–A10: anônimo negado; cadastro com papel admin recusado; `plans` legível | ✅ 10/10 (reexecutado em 2026-12-09) |
| Travas do script (host, autoverificação destrutiva) | ✅ verificadas |
| Rotas protegidas sem login → `/entrar` (M19); cookie forjado recusado | ✅ |
| Callback com link ausente, expirado ou inválido | ✅ |
| Open redirect em `next` (14 casos) | ✅ |
| Senha errada (M12); recuperação com resposta neutra (M25) | ✅ |
| B1–B9: autorização com usuários confirmados | ⛔ não executados: `SUPABASE_SECRET_KEY` não configurada localmente |
| M1–M11: cadastro e confirmação com e-mail real | ⏳ aguardando teste manual do responsável |
| M13–M18: login, redirecionamento por papel, logout | ⏳ aguardando teste manual |
| M20–M24: recuperação de senha com e-mail real | ⏳ aguardando teste manual |
| URL Configuration no painel do Supabase | ⏳ conferir manualmente (não acessível ao agente) |
| SMTP próprio para usuários reais | ⛔ dependência externa (o SMTP padrão só entrega para membros da organização) |
| Aceite dos termos persistido | ⛔ pendência 12 (sem versão legal no banco) |

**Aguardando confirmação do responsável** sobre os testes manuais com e-mail real. Sem commit.

## Fase 05 — Persistência real e funcionalidades principais (2026-12-10)

Tudo no DESENROLA-TESTE, com a sessão do usuário (chave pública) e as regras do banco (RLS e gatilhos). Nenhuma migration, política ou grant alterado. Propostas 13/14 intocadas. Sem pagamentos e sem Google Maps.

**Bloco 1 — Dashboards, perfil, lojas e disponibilidade**
- Loja ativa do lojista: seletor na barra superior, gravado em cookie `httpOnly` e validado contra `list_my_stores`.
- `/lojista/lojas` no visual aprovado:
  - por loja: abertas, interessados, visível, plano, contatos privados e CNPJ;
  - interruptor "Buscando motoboys" gravado no banco;
  - botões "Usar esta loja" e "Editar".
- `/lojista/lojas/[id]/editar`: edição de dados públicos e privados. CNPJ duplicado mostra mensagem própria; id alheio dá 404.
- `/lojista`: dashboard real da loja ativa (hero, 4 indicadores, últimas oportunidades).
- `/motoboy`: dashboard real com:
  - disponibilidade persistida;
  - oportunidades abertas na cidade e no bairro;
  - filas;
  - notificações não lidas;
  - oportunidades recentes;
  - canais.
- `/motoboy/perfil` (04B) mantido.

**Bloco 2 — Oportunidades**
- O formulário da demonstração virou um editor compartilhado (`OpportunityEditor`), com o mesmo visual e pré-visualização. A demonstração usa o mesmo componente.
- `/lojista/oportunidades`:
  - lista real da loja ativa, com filtro por status;
  - encerrar (RPC `close_opportunity`, sem exigir assinatura);
  - republicar e detalhes.
- `/lojista/oportunidades/nova`:
  - publicar e republicar (`?republicar=<id>` pré-preenche; o banco valida a origem);
  - sem plano, mostra o bloqueio de assinatura.
- `/lojista/oportunidades/[id]`:
  - edição enquanto aberta e paga;
  - histórico de alterações (`opportunity_revisions`, gravado pelo banco);
  - cadeia de republicações.
- Oportunidade aberta com prazo vencido aparece como expirada. Nenhum prazo padrão é aplicado (pendência 1).

**Bloco 3 — Busca de motoboys**
- `/lojista/motoboys`:
  - `search_couriers` real: cidade e bairro sem acento e sem diferenciar maiúsculas, filtro "só disponíveis" e paginação de 24;
  - formulário GET, que funciona sem JavaScript;
  - cartão no visual aprovado, só com a idade (sem data de nascimento).
- Sem acesso pago, mostra o bloqueio de assinatura.

**Bloco 4 — Fila de interesse**
- Motoboy:
  - `/motoboy/oportunidades`: vagas abertas da cidade do perfil, filtros por modalidade e bairro, e o detalhe com "Tenho interesse" / "Sair da fila" gravados no banco;
  - `/motoboy/interesses`: filas ativas com "Sair da fila" e histórico de saídas.
- Lojista:
  - `/lojista/interessados`: fila da loja ativa, via `get_courier_card`. Exige plano.

**Bloco 5 — Notificações internas**
- `/motoboy/notificacoes` e `/lojista/notificacoes`:
  - lista, marcar como lida (ao abrir) e marcar todas;
  - sino com contador na barra superior.
- Os avisos de "nova oportunidade" são criados pelo gatilho do banco ao publicar, para quem está na fila da loja.

**Correções feitas durante a fase:**
- `usePathname` do AppShell isolado em `<Suspense>`, para as rotas com `[id]` continuarem com o shell pré-renderizado (o build falhava).
- `Date.now()` saiu do corpo das páginas (regra de pureza do lint).

**Validação:**

| Validação | Status |
|---|---|
| Typecheck, lint, build (40+ rotas) | ✅ ao fim de cada bloco |
| `supabase/tests/fase05.mjs`, parte A (anônimo: publicar, buscar, entrar na fila, ler notificações, encerrar, ler histórico; view pública) | ✅ 7/7 |
| `fase05.mjs`, parte B: 9 cenários com usuários confirmados, sem plano | ⛔ não executada: `.env.test.local` não configurado |
| Rotas novas sem login → `/entrar?next=…` (12 rotas) | ✅ |
| Demonstração após a refatoração do formulário: validação, publicar e navegação `/demo` | ✅ sem erros de JS |
| Telas logadas renderizadas com sessão real | ⏳ dependem de usuário confirmado (teste manual ou parte B) |
| Caminho com plano ativo (publicar, buscar, fila da loja, notificação de nova vaga) | ⛔ **bloqueado**: nenhuma loja tem acesso pago (ver DECISIONS) |

**Fora do escopo desta fase:** contato direto e entrega de números (`request_contact`, Fase 08), foto do motoboy e da loja (Storage), push (pendência 10), mapas, pagamentos.

**Sem commit.**

### 05.1 — Plano de teste fictício e caminho pago (2026-12-10)

Autorização do responsável: registros permanentes de assinatura fictícia **somente** no DESENROLA-TESTE.

**Preparado:**
- `supabase/scripts/grant-test-subscription.mjs` concede o plano mensal fictício à loja "E2E 04B Loja A" pelas funções oficiais: `begin_checkout`, depois `record_provider_event` (provedor `teste_manual`; payload `{"teste": true}`) e por fim `apply_subscription_state('ativa', 30 dias)`.
  - **Travas** (verificadas sem conectar): ref na URL + `DESENROLA_GRANT_CONFIRM`; loja exigida pelo nome **e** pelo e-mail do dono de teste, exatamente 1; idempotente; transação única; autoverificação contra operações destrutivas.
  - Nenhum provedor é chamado e nenhum pagamento é simulado. Sem alteração de migrations, RLS ou código do app.
- `supabase/tests/fase05-pago.mjs`: 13 cenários com sessões reais.
  - Publicação e notificação: publicar; motoboy vê a vaga; nova publicação notifica quem está na fila; marcar como lida.
  - Busca e fila: a busca encontra o motoboy sem data de nascimento; entrar na fila; o lojista vê interessados e o cartão; outro lojista não vê a fila; sair da fila.
  - Ciclo de vida: edição gera histórico; encerrar; encerrada não edita; republicar fica ligada à original.

**Status:**

| Etapa | Status |
|---|---|
| Conferência do ref antes de gravar | ✅ host e confirmação conferem com `julwgbkyqgnwybygjpsd` |
| Conexão Postgres local (`.env.t6.local`) | ❌ `28P01`, senha recusada (mesmo erro da T6). **Não repetido**, para evitar bloqueio de IP no pooler |
| Usuários e loja "E2E 04B" | ⛔ não existem: dependem de `auth-04b.mjs` parte B, que exige `.env.test.local` (ausente) |
| Execução do script de assinatura | ⛔ **não executado**; nada gravado |
| Sessões reais e cenários P1–P13 | ⛔ não executados (dependem dos dois itens acima) |
| Typecheck, lint, build | ✅ |

**Para destravar (no terminal do responsável; nenhuma chave passa pelo chat):**
1. Corrigir `DESENROLA_DB_URL` em `.env.t6.local`. A senha precisa estar URL-encoded (ex.: colchetes e `@` codificados) e sem colchetes em volta. Acrescentar `DESENROLA_GRANT_CONFIRM=julwgbkyqgnwybygjpsd`.
2. Criar `.env.test.local` (ver `docs/TEST-PLAN-04B.md` §3.4).
3. Ordem de execução (uma vez cada):
   - `node --env-file=.env.local --env-file=.env.test.local supabase/tests/auth-04b.mjs`
   - `node --env-file=.env.t6.local supabase/scripts/grant-test-subscription.mjs`
   - `node --env-file=.env.local --env-file=.env.test.local supabase/tests/fase05-pago.mjs`

**Sem commit.**

## Fase 06A — Painel administrativo (2026-12-10)

Área `/admin` com dados reais, lidos com a sessão do administrador. O RLS de admin (`private.is_admin()`) é o que libera; não há chave de serviço no app. Cada página chama `requireRole("admin")`, que lê o papel em `profiles` (banco). O `proxy.ts` já protegia `/admin`.

**Telas:**

| Rota | Conteúdo |
|---|---|
| `/admin` | 12 métricas reais (contagens `head`), alerta de cobrança, denúncias pendentes e auditoria recente. Leitura que falha mostra "—", nunca número inventado |
| `/admin/motoboys` e `/[id]` | Lista com busca (nome/telefone), filtro de situação e paginação de 25. Detalhe: conta, perfil profissional, filas ativas, denúncias, auditoria; suspender/reativar |
| `/admin/lojistas` e `/[id]` | Lista igual. Detalhe: conta, assinaturas (com link para a loja), auditoria; suspender/reativar |
| `/admin/estabelecimentos` e `/[id]` | Lista (nome, UF, assinatura vigente). Detalhe: dados públicos e privados, oportunidades, fila, assinatura e titular, denúncias, auditoria |
| `/admin/oportunidades` e `/[id]` | Lista (turno, status, UF). Detalhe: dados, origem (republicação), histórico de revisões com autor, denúncias |
| `/admin/denuncias` e `/[id]` | Padrão "pendentes" (abertas + em análise). Detalhe: relato, alvo, denunciante, última decisão; formulário de status + notas internas |
| `/admin/assinaturas` | Consulta com filtro de status e marcas "Revisar" e "Cancela no fim", além dos alertas de conflitos. Somente leitura |
| `/admin/auditoria` | Registro imutável com filtro por tipo, resumo de status e motivo, links para o registro e autor |

**Ações (todas auditadas pelo próprio banco):**
- Suspender/reativar conta: `admin_set_account_status`, com motivo obrigatório (5–500). O gatilho grava `profile.account_change` com status de/para e o motivo. O banco impede alterar a própria conta e contas em exclusão.
- Tratar denúncia: `admin_resolve_report`. Grava `report_moderation` (notas internas) e a auditoria `report.decision`.
- O app **não** grava `audit_logs` diretamente (sem grant); a auditoria só nasce das funções e gatilhos do banco.

**Arquivos:**
- `src/features/admin/`:
  - `queries.ts`: leituras;
  - `actions.ts`: Server Actions com Zod e checagem de admin ativo;
  - `forms.tsx`: diálogo de status e decisão de denúncia;
  - `ui.tsx`: tabela, filtros GET, paginação, trilha de auditoria.
- `src/config/navigation.ts`: itens admin marcados `live`; novo item "Estabelecimentos".

**Status:**

| Item | Status |
|---|---|
| Typecheck, lint, build | ✅ |
| Renderização com sessão de admin | ⏳ não testada: não há conta admin no DESENROLA-TESTE. Criar exige promover um perfil por SQL, o que não foi feito sem autorização |
| Indicadores com gráficos (`/admin/indicadores`) | — continua "em breve"; os números estão na visão geral |
| Encerrar/ocultar oportunidade pelo admin | ⛔ bloqueado (ver DECISIONS 06A) |
| Ligação loja ↔ lojista dono | 🟡 parcial, só via assinatura (ver DECISIONS 06A) |
| Resolver conflitos de cobrança | ⛔ fora do escopo (pagamentos, pendência 6) |
| Caminho pago (fase 05.1) | ⏸ pendente por decisão do responsável; sem novas tentativas de conexão |

**Sem commit.**

### 06A.1 — Script de admin de teste (2026-12-10)

- `supabase/scripts/promote-test-admin.mjs`, com modos `verificar` (padrão, só leitura), `promover` e `reverter`. Alvo: `e2e-04b-lojista-b@example.com`.
- Mecanismo: `UPDATE profiles.role` com `app.audit_reason`. O gatilho `profiles_audit` grava `profile.account_change`.
- Travas:
  - ref na URL + `DESENROLA_ADMIN_CONFIRM`, e e-mail confirmado para gravar;
  - só `e2e-04b-*`, com perfil "E2E " vinculado pelo id do Auth;
  - aborta se houver vínculos ao papel;
  - transação com autoverificação de papel e auditoria;
  - sem metadata.
- **Não executado** (aguarda autorização). Depende de os usuários E2E existirem (`auth-04b.mjs` parte B) e de `DESENROLA_DB_URL` válida.
- Enquanto a lojista B for admin, os testes `fase05.mjs` e `fase05-pago.mjs` que a usam como "outro lojista" ficam inválidos. Reverter antes de rodá-los.

## Fase 08 — Contato direto lojista → motoboy (2026-12-10)

Sem migration e sem mudança de permissão. Usa a função existente `public.request_contact`, que:
- exige lojista ativo agindo por loja **própria** com acesso pago;
- entrega o número só no canal que o motoboy autorizou (`show_whatsapp` / `show_phone`);
- aplica o limite `contact_rate_limit`;
- grava `contact_events` (data/hora, autor, loja, motoboy, canal e contexto) na mesma transação.

**Telas reais:**

| Onde | O que mudou |
|---|---|
| `/lojista/motoboys` (busca) | Nome leva ao perfil. Cartão com "Contato por WhatsApp" e "Contato por telefone", só nos canais autorizados (contexto `busca`) |
| `/lojista/motoboys/[id]` (novo) | Perfil (`get_courier_card`: idade, região, disponibilidade, habilidades, canais) e painel "Falar com…" em nome da loja ativa (contexto `perfil`, ou `fila_interesse` quando vem dos interessados). Exige acesso pago |
| `/lojista/interessados` | Mesmos botões no cartão (contexto `fila_interesse`) |
| `/lojista/contatos` (novo, no menu) | Histórico de contatos **deste aparelho**, por loja (ver bloqueio) |
| `/admin/motoboys/[id]` e `/admin/estabelecimentos/[id]` | Registro oficial de contatos (`contact_events`), lido pelo admin |

**Fluxo:**
1. "Contato por WhatsApp" chama a Server Action, que chama `request_contact`. O banco valida e registra.
2. O número aparece formatado, com o botão "Abrir WhatsApp" (`wa.me` com mensagem pronta com o nome da loja) ou "Ligar" (`tel:`).
3. Novos cliques só abrem o atalho, sem novo registro.
4. Erros têm mensagem própria: sem assinatura; canal desativado; muitas solicitações (53400); clique repetido.

**Contra repetição e abuso:**
- no aparelho, o número revelado é reaproveitado;
- no servidor do app, o mesmo loja + motoboy + canal é recusado por 30 s (cookie httpOnly) antes de chamar o banco;
- no banco, `contact_rate_limit`, que ainda está **sem valor** (pendência 7).

**Arquivos:**
- `src/features/contacts/`:
  - `actions.ts`;
  - `contact-actions.tsx`;
  - `contact-history.tsx`;
  - `local-history.ts`;
  - `phone.ts` (normalização +55, `wa.me`, `tel:`).
- `CourierCard` ganhou as props `href` e `actions`.

**Status:**

| Item | Status |
|---|---|
| Typecheck, lint, build | ✅ |
| Conversão de telefone (nacional, +55, internacional) | ✅ conferida localmente |
| Fluxo com sessão real | ⏳ não testado: exige loja com acesso pago e credenciais (pausados) |
| Histórico oficial do lojista | ⛔ bloqueado (pendência 15; ver DECISIONS 08). Provisório: histórico local, sem números |
| Limite de contatos no banco | ⛔ sem valor definido (pendência 7). O app só tem a trava de 30 s |
| Contato motoboy → loja | — fora do pedido; a função já suporta e entra numa próxima entrega |

**Sem commit.**

## Fase 08 — Experiência completa do motoboy (2026-12-10)

Sem migration, RLS ou permissões alteradas. Não houve conexão ao banco (credenciais pausadas).

**Notificações:**
- `/motoboy/notificacoes` (e a do lojista) virou central com abas Todas/Não lidas (`?filtro=nao-lidas`), contador, agrupamento por dia (Hoje/Ontem/data, fuso de Brasília), "Marcar como lida" por item e "Marcar todas".
- O aviso de nova vaga leva ao histórico (`/motoboy/historico#vaga-…`), que mostra o status ATUAL, nunca uma vaga encerrada como aberta.
- Duplicadas: o banco já impede (índice único por motoboy e vaga). O app não cria notificações.

**Perfil profissional (`/motoboy/perfil`):**
- Checklist de completude (foto, habilidades, canal, celular, nascimento) com barra de progresso.
- Foto real no Storage (`courier-photos/{perfil}/{uuid}.webp`): recorte quadrado e redução para 640 px no aparelho, WebP sem EXIF/GPS, upload com a sessão (política `courier_photos_insert_own`) e gravação de `photo_path` validada pelo mesmo padrão do CHECK. A foto anterior é removida pelo próprio dono (`*_delete_own`); "Remover foto".
- Habilidades: antes não eram editáveis nas telas reais. Editor com até 20 itens, sugestões e sem duplicadas.
- Consentimento: os rótulos passaram a "Permitir contato por WhatsApp" e "Permitir ligações", porque o número nunca é exibido no cartão.
- Prévia "Como as lojas veem você" via `get_courier_card`, a mesma RPC da busca.
- Lojas com acesso pago passam a ver a foto (URL assinada de 1 h; o Storage decide) na busca, nos interessados e no perfil do motoboy.

**Painel (`/motoboy`):**
- Convite de instalação.
- Aviso de perfil incompleto.
- Indicadores reais (vagas abertas na cidade e no bairro, filas ativas, não lidas).
- Oportunidades da região.
- Notificações recentes.
- Suas filas.
- Atalho para o histórico.
- Bloco "Lojas que pediram seu contato", sinalizado como ainda indisponível.

**Histórico (`/motoboy/historico`, novo):** vagas de onde entrou na fila e vagas avisadas, com o status atual. Vagas de lojas que deixaram de ser públicas são só contadas.

**PWA e mobile:**
- `app/manifest.ts`, com ícones gerados do símbolo oficial (`public/icons`: any, maskable e apple-touch) e `appleWebApp`.
- `public/sw.js`, registrado só em produção:
  - navegação sempre pela rede, com fallback para `/offline` (estática, sem dados);
  - cache só de `/_next/static` e `/icons`;
  - páginas, RSC, Server Actions e Supabase nunca cacheados;
  - cabeçalhos `no-cache` e CSP para `/sw.js`.
- `experimental.useOffline` com aviso fixo "Sem conexão… podem estar desatualizadas" no topo da área logada.
- Convite de instalação: prompt nativo no Android e desktop; instruções no iOS; dispensável.
- Barra inferior: novo botão "Mais" com as telas que não cabem nela (antes inacessíveis no celular). Interesses entrou na barra do motoboy.
- Botões de contato com container query (não estouram cartões estreitos); etiquetas de canal não duplicadas.

**Correção encontrada no teste:** o matcher do `proxy.ts` tinha `\.` numa string JS (virava `.`). Rotas terminadas em "ico", "txt", "png" etc., como `/motoboy/historico`, escapavam do proxy. A página continuava protegida pela DAL, que redirecionava, mas sem renovar a sessão. Corrigido para `\\.`; `sw.js` e o manifest saíram do proxy.

**Verificação:**

| Item | Status |
|---|---|
| Typecheck, lint, build | ✅ |
| `/manifest.webmanifest`, `/sw.js` (cabeçalhos), `/offline`, ícones | ✅ 200 no servidor de produção local |
| Rotas protegidas sem sessão (incl. `/motoboy/historico`) | ✅ 307 para `/entrar` |
| Visual 320, 390 px (emulação mobile) e 1440 px | ✅ componentes novos com dados de EXEMPLO numa página temporária, removida depois; `/offline`; demo |
| Telas logadas com dados reais | ⏳ não exibíveis sem sessão (credenciais pausadas) |
| Upload real de foto | ⏳ depende de sessão real |

**Bloqueios:** ver DECISIONS (Fase 08 — motoboy).

**Sem commit.**

## Fase 09 — Experiência completa do lojista (2026-12-10)

Sem migration, RLS ou permissões alteradas; sem conexão ao banco; nenhum pagamento ou assinatura criado.

**Telas reais:**

| Rota | O que mudou |
|---|---|
| `/lojista` | Logo da loja no topo. 6 atalhos (Publicar, Buscar, Interessados, Contatos, Lojas, Assinatura): os que exigem plano aparecem com cadeado e levam à assinatura. Indicadores reais, últimos 3 interessados (com foto), contatos recentes do aparelho, convite de instalação |
| `/lojista/lojas` | Logo e número de fotos por loja; estado vazio com ação |
| `/lojista/lojas/[id]/editar` | Novo painel "Logo e fotos": logo quadrado e galeria 4:3 (até 20, limite do banco), enviados ao bucket `store-media` com a sessão, reduzidos no aparelho e sem EXIF. Remoção com confirmação. Voltar para Lojas |
| `/lojista/oportunidades` | Cada vaga mostra "N interessados", com link para a fila filtrada (filtros por status e confirmação de encerrar já existiam) |
| `/lojista/oportunidades/[id]` | Atalho "N motoboys entraram na fila por esta vaga" |
| `/lojista/interessados` | Filtro por vaga de origem (`?vaga=`, chips com contagem e status), "via ‘turno’" em cada cartão, foto, contato e aviso de contas inativas omitidas |
| `/lojista/assinatura` (novo, no menu) | Situação da loja ativa; avisos de inadimplência e renovação cancelada; recursos liberados e bloqueados (regras reais do banco); catálogo de planos (`plans`); situação por loja; assinaturas, histórico de status e pagamentos do próprio lojista. **Sem contratação** |
| `/lojista/motoboys` | Fotos e canais autorizados (Fase 08) e filtros de cidade, bairro e disponibilidade (Fase 05) |
| `/lojista/contatos` | Mantido (histórico do aparelho; ver bloqueio) |

**Estados e erros:** `error.tsx` por área (lojista, motoboy, admin) mantém a navegação, oferece "Tentar novamente" (`retry()`, que busca os dados de novo, API recomendada nesta versão do Next) e muda a mensagem quando está offline. O erro global também passou a usar `retry()`. O `BillingGate` leva à área de assinatura.

**Arquivos novos:**
- `src/features/billing/` (`queries.ts`, `subscription-overview.tsx`);
- `src/features/stores/` (`media-queries.ts`, `media-actions.ts`, `store-media-manager.tsx`);
- `src/lib/utils/image.ts` (preparo de imagem compartilhado com a foto do motoboy);
- `src/components/layout/area-error.tsx`.

**Verificação:**

| Item | Status |
|---|---|
| Typecheck, lint, build | ✅ |
| Rotas novas sem sessão → `/entrar` | ✅ 307 |
| Visual 390 px (emulação mobile) e 1440 px | ✅ assinatura e mídia da loja com dados de EXEMPLO numa página temporária (removida); demo do lojista sem regressão |
| Telas com dados reais e upload real | ⏳ dependem de sessão (credenciais pausadas) |

**Sem commit.**


## Fase 10 — Preparação para lançamento (2026-12-10)

Sem conexão ao Supabase, sem migrations e sem alterações de RLS/permissões.

**Implementado**
- **Landing** (`/`): novas seções "Para quem" (benefícios e CTAs por público, `features/landing/audiences.tsx`) e "Dúvidas" (FAQ só com regras aprovadas, `faq.tsx`); rodapé compartilhado com links de documentos (`site-footer.tsx`); menu com âncoras absolutas (funciona nas páginas institucionais); nota honesta nos planos ("cobrança on-line ainda em preparação; nada é cobrado no cadastro"); metadados próprios.
- **Onboarding**: `features/onboarding/journey.tsx` com indicador de 4 etapas (criar conta → confirmar e-mail → perfil/loja → disponibilidade/plano) usado no cadastro, na tela "Confirme seu e-mail" (com próximas etapas) e em `/bem-vindo` (com dicas por papel). Cadastro dividido em "Seus dados" / "Revisar e aceitar" com orientações. Aceite com links para Termos e Privacidade e versão do documento.
- **Documentos** `/termos`, `/privacidade`, `/cookies`: rascunhos com faixa "Rascunho para revisão jurídica", versão `0.1-rascunho` (`src/config/legal.ts`), marcadores `[A DEFINIR]` em tudo que depende de decisão; conteúdo apenas factual (dados realmente tratados, cookies e localStorage realmente usados).
- **E-mails**: identidade única em `src/lib/email/layout.ts`; modelos de autenticação (confirmação, recuperação, troca de e-mail) gerados em `supabase/templates/*.html` por `node supabase/scripts/build-email-templates.mjs` (links `token_hash`, funcionam em qualquer aparelho) e ligados no `config.jsonc` local; modelos de notificação (nova oportunidade, novo interessado, conta suspensa/reativada) em `src/lib/email/templates.ts`, **sem envio** (provedor pendente). Pré-visualização `/dev/emails` (404 em produção, salvo `DESENROLA_EMAIL_PREVIEW=1`).
- **SEO/PWA**: `metadataBase` + Open Graph/Twitter (`src/config/site.ts`), `app/opengraph-image.tsx`, favicon da marca (`app/favicon.ico` 16/32/48), `sitemap.ts`, `robots.ts` (bloqueia tudo fora de produção; em produção bloqueia áreas logadas, auth, demo e dev), manifest com atalho neutro `/painel`, cabeçalhos de segurança (`nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, sem `X-Powered-By`). Guia `docs/DEPLOY.md` com variáveis, domínio e configuração do Supabase.
- **Google Places**: `src/lib/google/places.ts` (server-only, desligado sem `GOOGLE_PLACES_API_KEY`) + `components/shared/place-photo.tsx` com atribuição obrigatória. Nenhuma tela usa ainda.
- **Pagamentos**: contrato `src/lib/billing/provider.ts` (sem provedor, `getBillingProvider()` = null), webhook `/api/billing/webhook` sempre 501, `docs/PAYMENTS.md` com fluxo, requisitos e bloqueios.
- `.env.example` atualizado; `tsconfig` com `allowImportingTsExtensions` (script de e-mails).

**Testado**: typecheck, lint e build verdes. Visual 390 px e 1440 px: landing, cadastro, documentos, pré-visualização de e-mails e imagem OG. Rotas: `/termos`, `/privacidade`, `/cookies`, `/robots.txt`, `/sitemap.xml`, `/opengraph-image`, `/favicon.ico` → 200; webhook POST → 501; `/dev/emails` → 404 em produção.

**Bloqueios**: revisão jurídica e campos `[A DEFINIR]`; registro do aceite (pendência 12); provedor de e-mail/SMTP; domínio e hospedagem; provedor de pagamento e acesso do servidor às funções `private.*` (pendência 6); coluna `stores.google_place_id` e provedor de mapas (pendência 9). Os modelos de e-mail precisam ser colados no painel do projeto hospedado.

## Correção — Login em produção (Netlify, iPhone) (2026-12-15)

Sintoma: após o login no iPhone, tela "Algo deu errado. Não foi possível carregar esta página." (`app/error.tsx`, o boundary raiz).

**Causa.** O login fazia `redirect()` dentro da Server Action chamada numa transição do cliente. Nesse caso o Next busca a página de destino por uma requisição interna à própria origem (`createRedirectRenderResult` em `next/dist/server/app-render/action-handler.js`) e a transmite junto com a resposta da action; `/painel` ainda redirecionava de novo no meio do streaming. Em hospedagem serverless essa cadeia é frágil, e qualquer falha nela (500, timeout, resposta não-RSC) rejeitava a promessa da action. Sem `error.tsx` nos grupos `(auth)` e `(conta)`, o erro subia até o boundary raiz, sem saída além de "Tentar novamente", que repetia a mesma cadeia. Nada era registrado no servidor. Erros de componentes nos layouts das áreas (sino, resumo da conta, seletor de loja) também iam para o boundary raiz.

**Correção**
- `signInAction` só autentica e devolve `{ ok, redirectTo }`, com o destino final decidido pelo papel no banco (`resolveHomePath` na DAL). O navegador abre o destino com navegação completa (`location.replace`), já com os cookies gravados. Mesmo padrão em `updatePasswordAction`.
- Logout: o botão "Sair" faz POST para o Route Handler `/auth/sair` (303 → `/entrar?aviso=saiu`), que limpa os cookies na mesma resposta e recusa POST de outra origem. A action `signOutAction` foi removida.
- Formulários de autenticação chamam actions por `callSafely`: falha de rede ou do servidor vira aviso no formulário, não tela de erro.
- Telas de erro (`RecoverableError`): tentar novamente, recarregar, voltar ao início, entrar de novo ou sair da conta, mais o código `digest` para o suporte. Novos `error.tsx` em `(auth)` e `(conta)`, e `global-error.tsx`.
- Componentes de layout das áreas degradam sem derrubar a tela (com `unstable_rethrow`).
- Logs no servidor: `src/instrumentation.ts` (`onRequestError`) e `lib/observability/log.ts`, uma linha JSON `desenrola:error` com rota, tipo, digest e erro sanitizado (sem e-mails, JWT, chaves, cookies, telefones ou query string). A DAL não ignora mais erros de consulta do perfil ou do onboarding: registra e lança, em vez de mostrar "Conta indisponível" por engano. O proxy registra falhas de `getClaims()` e segue sem sessão, mantendo as rotas protegidas bloqueadas.

**Testes** (`supabase/tests/login-e2e.mjs`, servidor de produção local + DESENROLA-TESTE): rotas protegidas sem sessão → `/entrar`; logout de outra origem → 403; logout → 303; senha errada → aviso, sem sessão; sanitização dos logs. Typecheck, lint e build verdes. **Login, sessão e logout com conta real: pendentes**, aguardando `E2E_EMAIL`/`E2E_PASSWORD` em `.env.test.local`. Não houve acesso aos logs nem à URL do Netlify.

## Correção — Cadastro em produção (Netlify) (2026-12-15)

Sintoma: "Não foi possível criar a conta. Não conseguimos falar com o servidor agora…" ao clicar em "Criar conta".

**Causa (reproduzida).** Sem `NEXT_PUBLIC_SITE_URL` no ambiente do Netlify, `getSiteUrl()` só conhecia as variáveis da Vercel e **lançava** "Defina NEXT_PUBLIC_SITE_URL…". Isso acontecia ao montar o `emailRedirectTo` da confirmação, **antes** da chamada ao Supabase Auth. A action respondia HTTP 500, e `callSafely` exibia a mensagem de conexão. Nenhum usuário era criado. O login não usa essa função, por isso funcionava. Reenvio de confirmação e "esqueci minha senha" tinham o mesmo defeito.

**Correção**
- A URL pública usa `NEXT_PUBLIC_SITE_URL`; sem ela, a URL do Netlify embutida no build (`next.config` `env`: `CONTEXT=production` → `URL`, demais contextos → `DEPLOY_PRIME_URL`), depois as variáveis do Netlify em execução e, por fim, as da Vercel (`lib/auth/platform-url.ts`). Também vale para metadataBase, sitemap e robots, que caíam em localhost.
- `signUpAction`, `resendConfirmationAction` e `requestPasswordResetAction` nunca lançam. Sem URL, registram `desenrola:error` com a instrução de configuração e devolvem uma mensagem clara. Falhas do Auth que não são do usuário (limite de envio, e-mail não autorizado, erro do gatilho) também são registradas.
- `callSafely` distingue falha de rede e falha do servidor. O log preserva o `digest` (antes era mascarado).
- Duplicidade e cadastro parcial: o e-mail é único no Auth, e o perfil (`profiles`) é criado pelo gatilho na mesma transação do usuário. Se o envio do e-mail falha, o Supabase desfaz a criação (verificado: o login devolve `invalid_credentials`, não `email_not_confirmed`). O perfil profissional é criado em `/bem-vindo`, para onde o painel leva quem não concluiu.

**Testes** (servidor de produção local + DESENROLA-TESTE): build sem URL (antes da correção) → HTTP 500 reproduzido; build simulando o Netlify (`NETLIFY`, `CONTEXT`, `URL` só no build) → action 200; build sem nenhuma URL → 200 com mensagem clara e log; nova tentativa com o mesmo e-mail → mesma resposta, sem erro; e2e de login (anônimo) verde; typecheck, lint e build verdes.

**Bloqueio externo (configuração do Supabase, não do código):** o DESENROLA-TESTE usa o SMTP padrão, que bateu o limite de envio (`over_email_send_rate_limit`, HTTP 429) e só entrega para membros da organização. Com isso, o cadastro com e-mail real não pôde ser concluído de ponta a ponta. Para usuários reais é preciso configurar SMTP próprio (Auth > SMTP) e incluir a URL do Netlify em Auth > URL Configuration (Site URL e Redirect URLs `https://<site>/auth/callback**`).

## Cadastro sem confirmação de e-mail (2026-12-15)

O DESENROLA-TESTE passou a não exigir confirmação de e-mail (`mailer_autoconfirm: true`, conferido pela API pública de settings). Com isso, o `signUp` já devolve uma sessão.

- `signUpAction` detecta a sessão e devolve o destino (`/bem-vindo`, pelo papel no banco); o cliente navega direto, sem a tela "Confirme seu e-mail". O fluxo com confirmação continua funcionando se for reativado. A URL pública só é exigida nesse caso, e a falta dela é registrada.
- E-mail já cadastrado (`user_already_exists`) mostra uma mensagem clara, sem duplicar a conta.
- `saveCourierProfileAction`, `createStoreAction` e `updateStoreAction` deixaram de usar `redirect()` dentro da action: devolvem `redirectTo`, e o cliente faz navegação completa (mesmo motivo do login). As chamadas passam por `callSafely`.
- O selo em `/bem-vindo` passou a dizer "Conta criada" (antes, "E-mail confirmado").
- Os logs ignoram o aborto interno de `fetch()` ao fim da pré-renderização (Cache Components), que não é falha.

**Testes** (servidor de produção local + DESENROLA-TESTE, sem mocks): `supabase/tests/signup-e2e.mjs`, 14/14 (cadastro → sessão → `/bem-vindo` → perfil profissional → páginas do motoboy → `/painel` → mesmo e-mail recusado → logout → bloqueio → login → `/motoboy`); `login-e2e.mjs` anônimo, 8/8; logs limpos; typecheck, lint e build verdes. Ficam no projeto usuários de teste "E2E Cadastro Motoboy" (`desenrola-e2e-motoboy-<timestamp>@mailinator.com`).

## Etapa 2A — Estabilização técnica local (2026-12-15)

Aplicadas localmente apenas as correções P2, P3, P4, P6, P7 e P8 da revisão técnica. Nenhuma migration foi aplicada e o mecanismo de acesso demo não foi executado ou alterado.

- Conexão PostgreSQL da ferramenta demo agora exige validação TLS e hostname/SNI explícito; a CA própria do Supabase pode ser informada em `DESENROLA_DB_CA_FILE` (sem ela, vale a cadeia do Node e a conexão é recusada se não validar). `sslmode` da URL é ignorado para não sobrepor a verificação.
- Seed agora cria/atualiza manifesto local atômico com checkpoints e IDs das contas (incluindo indicação de conta Auth reaproveitada); evita reutilizar perfil existente sem prefixo de demonstração e interrompe retomada se uma conta ou contato ficou com resultado incerto.
- Cabeçalho e mensagens do modo `limpar` especificam que todas as concessões demo são removidas e a chave global desligada; indisponibilidade/procura são alteradas quando credenciais estão disponíveis. Contas, lojas, oportunidades, filas e contatos permanecem. O ajuste por conta usa login sem cadastro, pula (sem abortar) conta ausente ou sem identificação de demonstração e só altera lojas com o prefixo `[Demonstração] `.
- A consulta `my_store_access()` distingue função/migration ausente (`PGRST202`/`42883`) de outras falhas. Função ausente (estado atual do DESENROLA-TESTE, migration demo não aplicada): vale a regra anterior, por assinatura ativa, pois não existe demonstração sem a migration. Outras falhas: registradas no log e exibidas como "Acesso não confirmado", sem inferir assinatura nem demonstração.
- Aviso de política pendente foi restaurado no diálogo administrativo. Mensagens de billing informam indisponibilidade atual do checkout, sem prazo prometido.

**Validação local (revisão de 2026-12-16):** `tsc --noEmit` ✅; `pnpm lint` ✅; `pnpm build` ✅; `node --check supabase/demo/demo.mjs` ✅; PGlite (`pglite-rls.test.mjs`, PGlite em pasta temporária fora do repositório, sem alterar dependências) com a migration demo: 417/0; sem a migration demo (estado aplicado no DESENROLA-TESTE): 396/0. Na primeira passada (2026-12-15) PGlite não estava disponível e o build falhou por rede (Google Fonts). Não foram executados seed, script demo, migration, SQL, acesso Supabase, deploy, commit ou push. Ver `docs/ETAPA-2A-RELATORIO.md`.

## Etapa 2B — Consolidação local (2026-12-16)

Commit local consolidando a Etapa 1 (separação de perfis, revisão de textos) e a Etapa 2A, **sem** o mecanismo de acesso de demonstração, que aguarda decisão (P1/P5):

- Fora do commit, preservados só na cópia de trabalho: `supabase/migrations/20261215000100_demo_access.sql`, `supabase/demo/demo.mjs` e as partes de código que dependem deles — consulta `my_store_access()` e estado "Acesso não confirmado" (P6) em `getMyStores`, selo/prazo "Demonstração" no início e na assinatura do lojista, tipo da RPC em `database.types.ts` e os testes PGlite do acesso demo.
- No commit, `getMyStores` continua com a regra anterior (indicação por assinatura ativa; a decisão real é do banco). Como a RPC não existe no commit, a falha permissiva descrita em P6 não existe nele; a correção de P6 entra junto com o mecanismo demo, se aprovado.
- Entram as correções P7 e P8, a separação de sessão por perfil, a revisão de textos e a remoção do componente sem uso `area-placeholder.tsx`.

## Reformulação da experiência do lojista — etapa 1 (2026-12-16; fechada no commit local `feat: redesign merchant experience`, ver "Fechamento técnico" abaixo)

Área real do lojista com casca e navegação próprias de painel de gestão. A área do motoboy, a demonstração (`/demo/lojista`, que continua em `AppShell` + `navigation.lojista`), autenticação, autorização, RLS e Supabase não foram alterados. Nenhuma migration.

**Estrutura**
- `src/config/lojista-navigation.ts`: 11 itens em 4 grupos (Painel; Estabelecimento: Meu estabelecimento, Mapa e região; Contratação: Buscar motoboys, Minhas oportunidades, Criar oportunidade, Interessados, Histórico e contatos; Conta: Planos e assinatura, Notificações, Configurações). Item ativo pelo prefixo mais longo.
- `src/features/lojista/shell/lojista-shell.tsx`: barra lateral clara agrupada, loja ativa no topo da barra, cabeçalho com seção atual, "Criar oportunidade" e notificações. Celular: barra inferior clara (Início, Buscar, Oportunidades, Interessados, Menu) e menu completo em painel lateral (Esc fecha, rolagem do fundo travada). `src/app/lojista/layout.tsx` usa a nova casca; `RoleGate` mantido.
- `AccountSummary` ganhou `tone="light"` (padrão continua o escuro, usado por motoboy e admin).

**Telas**
- `/lojista` (Início): cabeçalho da loja com situação comercial, avisos derivados do estado real (loja oculta, perfil sem logo/fotos, procurando sem oportunidade aberta), status de procura com os dois estados, resumo da assinatura, indicadores (abertas, fila, encerradas/expiradas, lojas), oportunidades abertas com nº de interessados, últimos interessados, últimos contatos (deste aparelho), atalhos.
- `/lojista/estabelecimento` (nova): identidade, status de procura, região, contatos profissionais (publicado/privado), CNPJ, fotos, oportunidades vinculadas separadas dos dados permanentes e prévia do perfil público com o mesmo cartão que o motoboy vê. Edição reaproveita `/lojista/lojas/[id]/editar` (formulário e gerenciador de mídia existentes).
- `/lojista/regiao` (nova): região da loja e distribuição real de motoboys por bairro na cidade da loja (`search_couriers`, até 4×50 perfis, exige acesso pago no banco), com link para a busca filtrada. Sem mapa: provedor e precisão dependem das decisões 4 e 9; nenhum ponto é estimado.
- `/lojista/configuracoes` (nova): conta (somente leitura), alterar senha (fluxo `/redefinir-senha` existente), lojas da conta, notificações (central; push e preferências indisponíveis, decisão 16), documentos legais (rascunho), sair. Sem exclusão de conta: depende da fila do provedor de pagamento.
- Ajustes: títulos alinhados ao menu (Minhas oportunidades, Criar oportunidade, Histórico e contatos, Planos e assinatura); contatos e interessados deixam claro que contato/interesse não é contratação; planos mostram que têm as mesmas funcionalidades e a equivalência mensal do anual; editar loja volta para Meu estabelecimento; busca de motoboys liga para a distribuição por bairro.
- Componentes novos: `SearchingStatus` (dois estados, `setStoreSearchingAction`), `storeAccess` (situação comercial: assinatura ativa ou sem assinatura), `PublicStoreCard` (extraído sem mudança de marcação de `/motoboy/buscar`, que passou a usá-lo).

**Validação:** `tsc` ✅, `pnpm lint` ✅, `pnpm build` ✅ (16 rotas `/lojista`). Servidor local de produção, sem sessão: todas as rotas novas e antigas do lojista, `/motoboy`, `/motoboy/buscar` e `/admin` → 307 para `/entrar?next=…`; `/demo/lojista`, `/demo/motoboy` e `/entrar` → 200; logout cross-site → 403.

**Validação com sessão real (2026-12-16, autorizada):** conta fictícia de lojista criada no DESENROLA-TESTE (`julwgbkyqgnwybygjpsd`) pelas Server Actions reais.
- Conta: "E2E Lojista Teste", `desenrola-e2e-lojista-<timestamp>@mailinator.com`. A senha está só em `.env.test.local` (ignorado pelo Git), em `E2E_LOJISTA_EMAIL`/`E2E_LOJISTA_PASSWORD`.
- Loja: "Loja Teste E2E Desenrola", Pinheiros, São Paulo/SP, sem contatos e sem CNPJ. **Sem assinatura nem acesso de demonstração.**
- `supabase/tests/lojista-e2e.mjs`: cadastro → loja → todas as telas → edição → procura (liga/desliga e confere persistência) → bloqueios de assinatura → acesso a `/motoboy` e `/admin` → logout → login. Reexecuções reaproveitam a conta. Resultados: 36/36 (com criação) e 33/33 (reaproveitando).
- Responsividade: Chrome headless via CDP, 11 telas × 320/390/768/1440 px. 44/44 sem rolagem horizontal, sem elemento fora da tela e sem tela de erro. Menu do celular abre, trava a rolagem do fundo e fecha com Esc. Capturas conferidas visualmente.
- Corrigido durante o teste: no menu do celular, o rodapé da conta escondia "Notificações" e "Configurações" (agora loja, menu e conta rolam juntos); o "voltar" da edição de loja vai para "Suas lojas" quando a loja editada não é a ativa.
- Observações (comportamento anterior; **ambas corrigidas depois no commit `a68ab20`**): sessão de lojista em `/admin` recebia 200 com a casca estática da administração (só rótulos do menu, sem dados) e o redirecionamento para `/painel?aviso=conta-ativa`; o `BillingGate` mostrava "Trocar de loja" mesmo com uma loja só.

**Não testado com dados (depende de assinatura, que não foi concedida):** resultados da busca de motoboys, distribuição por bairro, criação/edição/encerramento de oportunidade, fila de interessados e pedido de contato. As telas mostram o bloqueio corretamente. O histórico de contatos continua sendo deste aparelho (decisão 15).

**Pendências reais:** mapa (decisões 4 e 9); histórico de contatos entre aparelhos (`contact_events` legível pelo lojista, decisão 15); push/preferências (16); checkout/provedor (6); exclusão de conta pela interface (operação do provedor); filtros de busca adicionais só quando houver dados (hoje: cidade, bairro, disponibilidade).


## Correção — Acesso ao /admin e "Trocar de loja" (2026-12-16, commit local `a68ab20`, sem push)

**Corrigido:**
- `/admin`: o papel (lido do banco) é conferido no servidor antes de renderizar o shell administrativo; o pré-render estático só tem um carregamento neutro (sem menu, links ou dados). Motoboy e lojista recebem 307 já no proxy (`/painel?aviso=conta-ativa&perfil=admin`). Substitui a observação anterior de que o lojista recebia 200 com a casca do admin.
- `BillingGate`: "Trocar de loja" só aparece quando a conta tem mais de uma loja (`storeCount` real, obrigatório em todos os usos).

**Validação (DESENROLA-TESTE `julwgbkyqgnwybygjpsd`, servidor de produção local, sem mocks):**
- tsc, ESLint e build no diretório e no snapshot exato do commit: OK. HTML estático do `/admin` sem rótulos administrativos.
- Lojista (1 loja) em `/admin`, `/admin/motoboys`, `/admin/auditoria`, `/admin/denuncias`: 307 imediato, resposta de 38 bytes, prefetch RSC bloqueado (16/16). Bloqueio comercial com 1 loja sem "Trocar de loja" (11/11). Componente renderizado com 0/1/2/5 lojas (4/4).
- Motoboy (autorizado): conta fictícia "E2E Motoboy Teste" (`desenrola-e2e-motoboy-<timestamp>@mailinator.com`, senha só em `.env.test.local`) criada pelo cadastro normal + perfil profissional (Pinheiros, São Paulo/SP), sem privilégios. Login → `/motoboy`; as 8 telas do motoboy carregam; disponibilidade liga/desliga (terminou indisponível); `/admin/*` e `/lojista/*` → 307 sem conteúdo da área; não consegue selecionar loja de lojista. 49/49 (+3 do cadastro na 1ª execução).
- Várias lojas (autorizado): 2ª loja fictícia "Loja Teste E2E Desenrola 2" (Vila Madalena, São Paulo/SP, sem assinatura) na conta de lojista de teste. "Trocar de loja" aparece nas 4 telas bloqueadas; a troca (`selectStoreAction`) seleciona a loja certa (nome no bloqueio, Interessados e Planos), ida e volta; as duas seguem sem assinatura e ocultas; loja de outra conta é recusada. 26/26. Loja ativa ao final: a original.
- Regressão: `lojista-e2e.mjs` 33/33 com 1 e com 2 lojas; responsividade 44/44 (320/390/768/1440).

**Pendente de homologação:** acesso legítimo de administrador **não testado**. Não há conta admin autorizada, e o login admin não foi simulado. Precisa de uma conta admin criada pelo responsável para confirmar que o painel continua abrindo. Também não foi testada a independência com uma loja paga e outra não, porque nenhuma assinatura foi concedida.

**Dados de teste criados:** 1 motoboy fictício e 1 loja fictícia (acima). Nada foi excluído e nenhuma conta existente foi alterada.

## Fechamento técnico do redesign do lojista (2026-12-16, commit local, sem push)

**Situação:** a reformulação da área do lojista está concluída e consolidada em um commit local próprio (`feat: redesign merchant experience`) na branch `homologacao`. Ela ainda não foi enviada ao GitHub nem publicada no Netlify, e a `main` não mudou. Homologação: aguardando autorização de push para `homologacao`.

**Separação do mecanismo de demonstração:** ficam fora do commit, só na cópia de trabalho, a migration `20261215000100_demo_access.sql`, `supabase/demo/`, a consulta `my_store_access()` e o estado "Acesso não confirmado" (P6) em `getMyStores`, os tipos da RPC, os selos "Demonstração"/"Acesso não confirmado" (assinatura, seletor de loja, Início, Meu estabelecimento, `storeAccess`) e os testes PGlite do acesso demo. No commit, a situação comercial tem só dois estados: assinatura ativa e sem assinatura.

**Revisão funcional (código conferido tela a tela):**
- Casca própria (barra lateral clara agrupada, barra inferior e menu no celular), diferente da do motoboy. A área do motoboy só passou a usar o `PublicStoreCard` extraído, com a mesma marcação.
- Loja ativa: todas as telas leem `getCurrentStore()` (cookie validado contra `list_my_stores`). Dados por loja (oportunidades, fila, mídia, contatos, bloqueio) usam o `id` da loja ativa. Indicadores e configurações de conta mostram totais da conta de forma explícita.
- Loja sem assinatura: aparece como oculta em Início, Meu estabelecimento, Lojas e Planos. A visibilidade real para motoboys é decidida no banco (`public_stores`/RLS), sem mudança.
- Planos: R$ 59,99 mensal e R$ 480,00 anual, mesmas funcionalidades. Checkout identificado como indisponível, sem simular pagamento.
- Textos conferidos contra o que existe: contato com a loja só pelos canais publicados e com registro (`contact_events`), histórico de alterações de oportunidade, alterar senha pelo fluxo existente, mapa indicado como indisponível.
- Corrigido nesta revisão: no Início, o indicador "Oportunidades abertas" dizia "visíveis na região" mesmo com a loja sem assinatura (oculta). Agora diz "ocultas: loja sem assinatura".

**Testes executados sobre o conteúdo exato do commit** (exportado do índice para uma pasta isolada, servidor de produção local, DESENROLA-TESTE, **somente leitura**: nenhuma escrita além de sessões de login):
- `tsc --noEmit` ✅, ESLint ✅, `next build` ✅ (também na cópia de trabalho: tsc ✅, ESLint ✅).
- `supabase/tests/lojista-e2e.mjs` com `E2E_READONLY=1` (modo novo, que pula edição da loja e troca do status de procura): 29/29.
- Isolamento de áreas: lojista em `/admin/*` e `/motoboy/*` → 307 imediato, sem conteúdo da outra área (29/29). Motoboy: login, 8 telas, `/admin/*` e `/lojista/*` bloqueados, sem seleção de loja (47/47).
- Troca entre as duas lojas fictícias: loja certa no bloqueio, em Interessados e em Planos, "Trocar de loja" presente, as duas sem assinatura e ocultas, loja de outra conta recusada (25/25).
- Responsividade: 11 telas × 320/390/768/1440 px, 44/44 sem rolagem horizontal; menu do celular com 11 itens, rolagem travada e fechamento com Esc.

**Pendências de homologação (abertas):**
1. Acesso administrativo com uma conta admin autorizada (nenhuma conta admin foi criada nem simulada).
2. Cenário com uma loja com assinatura e outra sem (nenhuma assinatura foi concedida).

**Limitações conhecidas:** busca de motoboys com resultados, distribuição por bairro, criação/edição de oportunidade, fila de interessados e pedido de contato só foram vistos no estado bloqueado (exigem assinatura). A troca de senha em Configurações não foi executada de ponta a ponta, para não alterar a senha da conta de teste. Não há mapa (decisões 4 e 9). O histórico de contatos vale para o aparelho (decisão 15). Push e preferências estão indisponíveis (16), assim como checkout e provedor (6) e a exclusão de conta pela interface.

## Evolução: mapas, filtros geográficos e ranking anual (2026-12-17)

**Demonstração (sem Supabase, sem login, nada salvo):**
- `/demo/lojista/motoboys`: aba "Mapa (30 km)" com motoboys **disponíveis** em até 30 km da loja (centroide demonstrativo do bairro), avatares no mapa esquemático, lista na mesma ordem (distância crescente), perfil com distância aproximada, bairros atendidos e contato pelos canais autorizados. Indisponíveis, fora do raio e sem coordenada não aparecem, e o resumo informa as duas últimas quantidades. A aba "Por cidade" mantém a busca anterior.
- `/demo/motoboy/buscar`: filtros de estado, cidade e **vários bairros** (lista e mapa), "Limpar filtros", só lojas públicas (assinatura ativa) com oportunidade aberta, selo "Assinante Anual", ranking anual → mensal → distância. A loja sem coordenada aparece na lista com "Sem posição no mapa". O marcador abre o cartão da loja, com as oportunidades abertas e os canais autorizados.
- Dados fictícios em `src/features/demo/map-data.ts`, com "agora" fixo (`DEMO_NOW`).

**Aplicação real:**
- `/motoboy/buscar`: filtro de estado, vários bairros aplicados no servidor (valores limpos), por padrão só lojas com oportunidade aberta (opção para incluir as demais) e "Limpar filtros". Sem mapa, distância, selo nem ranking: dependem do banco.
- Regras puras prontas para o servidor: `src/lib/geo/distance.ts` (haversine, raio de 30 km, distância aproximada), `src/lib/geo/ranking.ts`, `src/lib/geo/neighborhoods.ts` e `src/lib/billing/annual-badge.ts`. O componente `ApproxMap` não usa provedor. `PublicStoreCard` aceita `annual` (a área real não passa esse valor).
- Proposta de banco e provedor: `docs/PROPOSTA-MAPAS-RANKING.md` (**não aplicada**).

**Testes:** tsc ✅, ESLint ✅, build ✅; 18 testes unitários das regras; mapas em Chrome headless 29/29; regressão da demonstração; rotas reais protegidas. Detalhes no relatório da etapa.

## Implementação real: mapas, geolocalização e ranking (2026-12-17; migration aplicada em 2026-12-23)

**Estado:** migration `supabase/proposals/20261217000100_geo_ranking.sql` **aplicada no DESENROLA-TESTE em 2026-12-23**, depois de backup cifrado e ensaio com ROLLBACK, pelo executor controlado (verificações V1–V16). `private.neighborhood_centroids` continua **vazia**: mapa e distâncias só aparecem quando os bairros forem carregados.

- Banco (proposta): centroides de bairro e coordenada comercial em `private`, `opportunity_pickups`, `courier_profiles.served_neighborhoods`, RPCs `search_stores_ranked`, `search_couriers_nearby` (raio ≤ 30 km) e `get_opportunity_address`. Desligamento sem perda de dados, religamento e rollback com arquivamento em `supabase/proposals/rollback/`. Revisão final de segurança (banco compartilhado com a produção): `docs/PROPOSTA-MAPAS-RANKING.md`, §10.
- `/motoboy/buscar`: mapa aproximado e lista sincronizados, selo "Assinante Anual" e ordem anual → mensal → distância, decididos no banco.
- `/lojista/motoboys`: seção "Disponíveis em até 30 km da loja" (mapa, distância, bairros atendidos, contato).
- Detalhe da oportunidade (motoboy): endereço comercial completo e de retirada, só para vaga aberta.
- Lojista: endereço de retirada por oportunidade; endereço comercial (rua, número, complemento, CEP) no cadastro da loja (**funciona já**: colunas existentes).
- Motoboy: editor de bairros atendidos (aparece só depois da migration).
- Testes: PGlite geo 103/103 (inclui desligar/religar e rollback com arquivamento), RLS 418/418 (com a proposta) e 417/417 (sem ela), unitários 20/20, demonstração 29/29 e 35/35, e2e somente leitura 47/47, 29/29 e 24/24; tsc, ESLint e build sem erros.
- Revisão do SQL, exposição de dados, custos, lacunas de cobertura, aplicação e rollback: `docs/PROPOSTA-MAPAS-RANKING.md`.

## Teste gratuito global de 7 dias (2026-12-24; migration aplicada)

**Estado:** migration `20261224000100_free_trial` **aplicada no DESENROLA-TESTE em 2026-12-24**, depois de backup cifrado e ensaio com ROLLBACK, pelo executor controlado (29 verificações; janela de travas ≈ 1 s), com a campanha **desligada**. A ativação da campanha é feita à parte, por autorização específica, e o horário fica registrado em `private.free_trial_campaign.activated_at` e na auditoria (`free_trial.activated`).

- **Banco (proposta `20261224000100_free_trial.sql`):**
  - campanha única em `private.free_trial_campaign`;
  - `store_has_paid_access` = (assinatura **ou** teste) + travas existentes;
  - `search_stores_ranked` passa a listar lojas em teste sem plano nem selo;
  - RPCs `my_store_entitlements` e `admin_store_entitlements`;
  - scripts de ativação, encerramento e down.
- **Interface:** "Teste gratuito até dd/mm/aaaa, hh:mm" no painel, no estabelecimento, em "Planos e assinatura", no seletor de loja e no admin → Estabelecimentos.
- **Testes:**
  - PGlite do teste gratuito 88/88 (janelas, expiração exata, selo anual, todos os caminhos pagos, privilégios, stop, down);
  - RLS 398/398 com a proposta e 418/418 sem ela;
  - geo 103/103;
  - `tsc`, `eslint` e `next build` ✅.
- **Contas fictícias de teste (2026-12-24):** 4 lojistas e 5 motoboys, `teste.*@example.com`, nomes "TESTE …", telefones com DDD 20 (inexistente) e localização SP / "Cidade Teste Desenrola", para não cruzar com usuários reais nas buscas (que exigem UF + cidade exatas). Sem assinatura nem pagamento. Credenciais guardadas fora do repositório.
- **Fora do produto:** a migration de demonstração `20261215000100_demo_access.sql` continua **não aplicada** e não versionada; o código de interface só a usa como alternativa se `my_store_entitlements` não existir (não acontece com esta migration aplicada).
