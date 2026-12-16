# Reconciliação técnica e funcional atual — DESENROLA

**Data:** 2026-12-15  
**Fonte funcional:** PDF oficial DESENROLA v2.0 (novembro/2026) e matriz em `docs/AUDITORIA-PDF-DESENROLA.md`.  
**Método:** inspeção estática do código, migrations, propostas, decisões, documentação de progresso, histórico Git e diferenças locais. Não foram executados testes, builds, comandos Supabase ou consultas remotas nesta etapa. Não foi calculado percentual.

## 1. Estado atual do Git

- Branch atual: `main`.
- Último commit local: `259c2a7ecfceac669d8ed50480087580d61fc435` — `feat: cadastro sem confirmação de e-mail segue direto para o perfil`, 2026-12-15 10:42:24 -03:00.
- A ref local de acompanhamento `origin/main` também aponta para `259c2a7`; `HEAD`, `main` e `origin/HEAD` apontam para o mesmo commit. Portanto, a cópia local está alinhada com **a última ref remota conhecida localmente**.
- A tentativa somente leitura de consultar `origin/main` diretamente no GitHub falhou por indisponibilidade de rede (`github.com:443`). Não é possível confirmar se o branch remoto avançou depois do último fetch; não se deve afirmar que o GitHub está atualmente sincronizado.
- Não há evidência de commits locais à frente de `origin/main` entre as refs locais. Há amplo trabalho no working tree, não commitado.

### Alterações locais — preservar

`git status` mostra:

- **Modificados, não preparados (41 caminhos):** `.gitignore`; `src/app/(conta)/painel/page.tsx`; `src/app/(public)/offline/page.tsx`; `src/app/admin/assinaturas/page.tsx`; `src/app/admin/lojistas/[id]/page.tsx`; `src/app/admin/oportunidades/[id]/page.tsx`; `src/app/admin/oportunidades/page.tsx`; `src/app/auth/sair/route.ts`; `src/app/demo/lojista/assinatura/page.tsx`; `src/app/demo/lojista/oportunidades/nova/page.tsx`; `src/app/demo/lojista/oportunidades/page.tsx`; `src/app/demo/motoboy/oportunidades/page.tsx`; `src/app/lojista/assinatura/page.tsx`; `src/app/lojista/contatos/page.tsx`; `src/app/lojista/interessados/page.tsx`; `src/app/lojista/motoboys/[id]/page.tsx`; `src/app/lojista/oportunidades/[id]/page.tsx`; `src/app/lojista/oportunidades/page.tsx`; `src/app/lojista/page.tsx`; `src/app/motoboy/buscar/loading.tsx`; `src/app/motoboy/buscar/page.tsx`; `src/app/motoboy/historico/page.tsx`; `src/app/motoboy/interesses/page.tsx`; `src/app/motoboy/oportunidades/page.tsx`; `src/app/motoboy/page.tsx`; `src/features/account/queries.ts`; `src/features/admin/forms.tsx`; `src/features/billing/subscription-overview.tsx`; `src/features/contacts/contact-actions.tsx`; `src/features/interests/live-browser.tsx`; `src/features/lojista/billing-gate.tsx`; `src/features/lojista/published-list.tsx`; `src/features/notifications/notification-list.tsx`; `src/features/notifications/notifications-page.tsx`; `src/features/opportunities/live-forms.tsx`; `src/features/opportunities/opportunity-editor.tsx`; `src/lib/auth/dal.ts`; `src/lib/auth/routes.ts`; `src/lib/supabase/database.types.ts`; `src/proxy.ts`; `supabase/tests/pglite-rls.test.mjs`.
- **Preparado no índice:** remoção de `src/components/layout/area-placeholder.tsx`. Não estava commitada; permanecerá preparada até decisão do responsável.
- **Não rastreados:** `docs/AUDITORIA-PDF-DESENROLA.md`; `supabase/demo/` (inclui `demo.mjs`); `supabase/migrations/20261215000100_demo_access.sql`.
- **Este relatório:** `docs/RECONCILIACAO-ATUAL.md`, novo e não rastreado.

Nenhuma dessas alterações foi revertida, descartada, preparada ou sobrescrita durante esta reconciliação. Os arquivos dentro de `supabase/demo/` não foram executados.

### Commits recentes da branch

| Commit | Resumo | Relação com a reconciliação |
|---|---|---|
| `259c2a7` | Cadastro sem confirmação de e-mail segue direto ao perfil | HEAD e `origin/main` local; cobre navegação onboarding e adiciona E2E de cadastro/login. |
| `3908650` | Cadastro Netlify sem URL pública e actions de e-mail sem throw | Corrige construção dos links e erros de Auth. |
| `c11bca5` | Login produção sem redirect em Server Action; erros recuperáveis | Corrige navegação de login/logout e recuperação de erro. |
| `b348af9` | Explicita alias de módulos para Vercel | Ajuste de build/configuração. |
| `c250a15` | Alias explícito para Vercel | Ajuste de build/configuração. |
| `29b3314` | Implementa plataforma DESENROLA | Maior entrega de rotas e fluxos descrita no progresso. |
| `79f9489` | Fundação do projeto | Scaffold, stack e estrutura inicial. |

## 2. Confirmação de e-mail e separação de perfis

**Confirmação de e-mail.** `supabase/config.jsonc` declara `auth.email.enable_confirmations: false` (há configuração correspondente para o ambiente local). `src/features/auth/actions.ts` suporta a sessão imediata e mantém caminho alternativo para confirmação quando ela estiver ativada. `docs/PROGRESS.md` registra que, em 2026-12-15, a API pública de settings do projeto **DESENROLA-TESTE** respondeu `mailer_autoconfirm: true`; também informa testes de cadastro/login E2E e que contas de teste permaneceram no projeto. Esse é um registro de consulta anterior, não uma verificação remota executada nesta reconciliação. A ref indicada no histórico é `julwgbkyqgnwybygjpsd`. Não foi consultado outro projeto.

**Papéis.** O modelo implementa um papel por conta (`motoboy`, `lojista` ou `admin`), definido em `profiles.role`; onboarding profissional e criação de loja são condicionais ao papel. `src/lib/auth/dal.ts` exige papel no servidor, layouts protegem áreas, proxy redireciona, RLS/constraints protegem o banco. As alterações locais adicionam mensagem explícita de conta já ativa e tratamento de tentativa de abrir papel diferente, bem como logout para criar outra conta. Isso preserva a separação: uma pessoa que precise de ambos os papéis precisa de contas distintas. Não foi feito teste de autorização nesta etapa.

## 3. Acesso de demonstração e migrations

### Migration local não commitada

`supabase/migrations/20261215000100_demo_access.sql` está **não rastreada e não commitada**. O conteúdo:

- cria setting `demo_access_enabled`, iniciando em `false`;
- cria `private.demo_access_grants` com uma linha por loja, motivo e expiração limitada a 30 dias; sem grants/policies para `anon` ou `authenticated`;
- substitui `private.store_has_paid_access` para aceitar assinatura válida **ou** liberação temporária, preservando outras condições de conta/loja;
- cria `public.my_store_access()` autenticada para o titular ver somente suas lojas e eventual prazo de demonstração.

O desenho limita a liberação a lojas nomeadas e com prazo, mas é uma exceção ao requisito comercial de acesso pago por assinatura. Está descrita como ferramenta de homologação, não assinatura nem pagamento. Não se sabe se a migration foi aplicada remotamente; o estado de migrations no Supabase não foi consultado. Não aplicar até revisar/aprovar e confirmar explicitamente o alvo `DESENROLA-TESTE`.

### Script local de seed

`supabase/demo/demo.mjs` prevê modos `plano`, `migration`, `seed` e `limpar`. O plano mostra quatro motoboys e quatro lojistas fictícios; `seed` cria/reaproveita usuários Auth e dados via sessões comuns, cria lojas, oportunidades, filas e contatos, e depois usa conexão privilegiada para ligar o setting e liberar as lojas fictícias por 30 dias. O script tem verificações de ref e exige confirmação explícita `DESENROLA_DEMO_CONFIRM=julwgbkyqgnwybygjpsd`. O modo `limpar` remove grants, desliga o setting, encerra oportunidades e altera disponibilidade demonstrativa. Nenhum modo foi executado; nenhuma conta, assinatura ou dado foi criado nesta etapa. A existência do código não comprova aprovação operacional, aplicação de schema, nem execução.

### Migrations e propostas existentes

- Migrations base rastreadas até `20261207001100_lifecycle.sql`: 11 arquivos em `supabase/migrations/` cobrem identidade, stores, billing, oportunidades, notificações/contato, moderação, access, storage e lifecycle.
- Migration `20261215000100_demo_access.sql`: a 12ª no diretório, porém local e não rastreada no estado atual.
- Propostas fora do diretório aplicável em `supabase/proposals/`: `20261208000100_service_role_privileges.sql`, `20261208000200_provider_events_truncate_guard.sql`, `20261208000300_worker_queues.sql`. `docs/DECISIONS.md` as mantém em revisão; não são migrations aplicáveis.
- Testes PGlite foram alterados no working tree para reconhecer a migration demo e testar acesso/expiração/isolamento. Os testes não foram executados nesta etapa e a presença de casos no arquivo não prova que passaram.
- Não se conectou ao Supabase, não se aplicou SQL e não se alterou RLS/permissões.

## 4. Estado por experiência

### Motoboy

| Área | Estado atual e evidência |
|---|---|
| Cadastro/onboarding | Rotas `/cadastro/motoboy` e `/bem-vindo`, ações de Auth/perfil. Fluxo sem confirmação suportado pelo commit recente e coberto por teste documentado. Edição local inclui mudanças não commitadas. Aceite legal não fica registrado porque documentos continuam rascunhos. |
| Início | `/motoboy` usa perfil e dados reais; componentes de dashboard demonstrativo estão em `/demo/motoboy`. Há alterações locais de conteúdo/layout. |
| Perfil/edição | `/motoboy/perfil`, `src/features/account/profile-forms.tsx`, `src/features/courier/*`; leitura do próprio perfil e data privada em queries. Foto via Storage. Persistência codificada, sem reexecução de teste aqui. |
| Disponibilidade | `/motoboy/disponibilidade`, `live-availability.tsx` e update servidor. Está ligada ao campo consultado pela RPC de busca. |
| Buscar lojas | `/motoboy/buscar` consulta `public_stores` e mídia real, filtra cidade/bairro e procura status. Lista apenas; não há mapa, distância, detalhe navegável de loja ou contato da loja nesta busca. Vazio/erro/loading parcial. Página alterada localmente. |
| Oportunidades/detalhes | `/motoboy/oportunidades` e `LiveOpportunityBrowser` consultam vagas abertas; detalhe/card e remuneração/modalidade/turno. Filtro de modalidade na UI existe; mapa ausente. Alterações locais. |
| Contato | `request_contact` foi projetada/implementada para lojista→motoboy; fluxo motoboy→loja não foi encontrado como ação persistente. Contato de loja depende de campo público/consentimento por decidir. |
| Interesses | `/motoboy/interesses`, histórico e actions persistem entrada/saída pela fila da loja; notificação é ligada à publicação. Alterações locais em páginas/browser. Homologação/concorrência Supabase pendente. |
| Notificações | Central interna em `/motoboy/notificacoes`, lista/marca leitura. Push, preferências/consentimento e estado de entrega ausentes. Componentes/páginas alterados localmente. |
| Configurações | Não identificada área geral funcional de configurações do motoboy. Preferências de notificação pendentes; privacidade/termos são rotas públicas. |

### Lojista

| Área | Estado atual e evidência |
|---|---|
| Cadastro/onboarding | `/cadastro/lojista`, `/bem-vindo`, criação da primeira loja; Auth sem confirmação está configurado no código e registrado no progresso para DESENROLA-TESTE. A sessão remota não foi conferida agora. |
| Início | `/lojista` apresenta loja ativa, estado de assinatura/acesso, atalhos e dados da loja; lê Supabase. Inclui banner para acesso demo quando existente. Arquivo alterado localmente. |
| Estabelecimentos/edição | `/lojista/lojas`, nova/editar; `list_my_stores`, `store_private`, Storage. Várias lojas suportadas; sem exclusão de loja (decisão pendente de retenção). Mídia persistente no fluxo descrito. |
| Status procurando | Campo `is_searching` editável e exposto pela busca de lojas; persistência no banco, precisa homologar propagação. |
| Busca de motoboys | `/lojista/motoboys` consulta `search_couriers`, cidade/bairro/UF, disponibilidade e paginação, exige acesso pago do banco. Lista apenas; sem distância/mapa. Há mudança local no fluxo. Filtros de habilidade/canal não suportados pela RPC. |
| Perfil do motoboy | `/lojista/motoboys/[id]` usa cartão/detalhes e `request_contact` com canais autorizados. Consulta depende de permissão/acesso pago; rota modificada localmente. |
| Oportunidades | Criar/editar/encerrar/republicar/histórico em `/lojista/oportunidades/*`, Server Actions e migrations. Remuneração obrigatória na validação. Caminho comercial só é exercitável com assinatura ou demo autorizada; expiração sem prazo/cron. Várias telas/forms alterados localmente. |
| Interessados | `/lojista/interessados` consulta fila por loja, exige acesso comercial; lista e fonte de oportunidade. Não estabelece prioridade. Arquivo alterado localmente. |
| Contatos | `/lojista/contatos` apresenta histórico local do dispositivo; evento oficial está em `contact_events`, mas leitura por lojista não está concedida. Métrica para lojista depende da decisão 15. |
| Planos/assinatura | `/lojista/assinatura` mostra catálogo/estado/histórico/pagamentos. Landing `Pricing` exibe os dois preços corretos. `SubscriptionOverview` não oferece compra; arquivo alterado localmente e precisa validar equivalência anual na área autenticada. |
| Pagamentos | Sem checkout/provedor/webhook operacional; `/api/billing/webhook` retorna 501. Eventos/status no banco são infraestrutura, não fluxo de cobrança utilizável. |
| Notificações/configurações | Central interna por lojista; preferências e avisos de cobrança operacionais não encontrados. Não foi identificada área geral de configurações funcional. |

### Administrador

Rotas independentes em `/admin/*`, layout exige `requireRole("admin")`. Evidências em `src/features/admin/{queries,actions,forms,ui}.tsx` e políticas/RPCs das migrations: visão geral; listas/detalhes de motoboys, lojistas, lojas e oportunidades; denúncias; assinaturas/pagamentos; contatos (consulta); auditoria; suspensão de conta e decisão de denúncia. Ações privilegiadas dependem de funções do banco, não da UI.

Gaps: não existe fluxo de login admin separado do Auth comum com papel admin; conta é promovida/criada manualmente segundo decisões. Sessão admin real de teste está pendente no progresso. Admin não consegue encerrar/ocultar oportunidade pela função atual; vínculo de loja/dono não é legível em todos casos; moderação/recuperação aguarda decisão. Indicadores não cobrem todos os cálculos de §20 (receita anual normalizada, status completos, cancelamentos/inadimplência por período). Configurações administrativas funcionais não foram encontradas. Alguns arquivos administrativos estão modificados localmente; nada foi homologado nesta etapa.

## 5. Revisão visual — pranchas PDF p.4 e p.5

- **Identidade:** `src/app/globals.css`, layout Poppins e logo SVG preservam cores/slogan; o próprio `docs/PROGRESS.md` diz que o símbolo D é provisório. Falta o arquivo oficial do logo. A mensagem institucional existe na landing.
- **Navegação:** mockups mostram bottom bar mobile com quatro destinos por perfil. `AppShell` implementa navegação por papel, barra inferior mobile para motoboy/lojista e sidebar desktop; estrutura coerente, mas o conteúdo dos links e estados difere das pranchas. Admin não possui prancha visual equivalente nas páginas 4–5, então só é possível comparar seus requisitos textuais de p.8.
- **Motoboy:** PDF mostra onboarding ilustrado, início com cartões de oportunidades e lojas, lista de oportunidades com tabs/modalidade, detalhe, fila e notificações. A área real tem telas próprias e conteúdo conectado ao banco, mas busca de lojas não abre perfil de loja, não há mapa, contato inverso não aparece, e disponibilidade/perfil são páginas separadas. Cards e linguagem usam design system próprio, não réplica pixel a pixel. Arquivos de início/busca/oportunidades estão no working tree.
- **Lojista:** PDF mostra início, busca com filtros cidade/bairro/distância e lista/mapa, perfil completo e botões WhatsApp/telefone. Área real tem dashboard, filtros cidade/bairro, disponibilidade e perfil/contact actions, mas não mapa/distância. Layout usa os componentes compartilhados e pode diferir em hierarquia, espaçamento e organização. Contatos profissionais da própria loja são configuráveis, porém o fluxo do motoboy contatar loja não foi identificado.
- **Planos:** imagem p.4 apresenta três planos (inclui Clube/fila premium) e valores fictícios, mas texto §7/§18 proíbe. UI da landing tem apenas Mensal R$59,99 e Anual R$480 com equivalência e cobrança anual; esta regra textual deve permanecer. Tela autenticada não destaca equivalência, gap visual/funcional menor.
- **Mobile/desktop:** CSS tem breakpoints e shell mobile/desktop; não foram capturadas telas em viewports nem executada inspeção visual interativa. Consistência responsiva é provável pelo código, não homologada. A auditoria estática não permite afirmar fidelidade visual completa.

## 6. Estado dos requisitos R01–R43

Classificações desta reconciliação:

- **IMPLEMENTADO E VERIFICADO NO CÓDIGO:** fluxo/invariantes encontrados em implementação, incluindo lógica e persistência prevista no código; não significa teste remoto nesta etapa.
- **IMPLEMENTADO, MAS NÃO HOMOLOGADO:** implementação existente, mas falta prova suficiente no ambiente/fluxo alvo.
- **PARCIALMENTE IMPLEMENTADO:** parte do requisito existe e parte está ausente ou incompleta.
- **NÃO IMPLEMENTADO:** não há caminho operacional encontrado.
- **BLOQUEADO POR DECISÃO PENDENTE:** não completar sem decisão indicada no PDF/DECISIONS.
- **DIVERGENTE DO PDF:** implementação ou conteúdo conflita com regra textual normativa.

| ID | Status atual | Evidência e conclusão reconciliada |
|---|---|---|
| R01 | IMPLEMENTADO E VERIFICADO NO CÓDIGO | Landing/produto descreve conexão profissional e não há despacho/marketplace. `src/app/(public)/page.tsx`, `src/config/site.ts`. |
| R02 | PARCIALMENTE IMPLEMENTADO | Busca/perfil/contato lojista→motoboy existem; mapa/distância ausentes e sessão não homologada. Rotas `/lojista/motoboys*`, `request_contact`. |
| R03 | PARCIALMENTE IMPLEMENTADO | Perfil/disponibilidade/buscas/oportunidades existem; mapa, perfil/contato de loja e contato motoboy→loja ausentes. `/motoboy/*`. |
| R04 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Fila por loja e notificação via publicação existem em migrations/features; expiração não opera sem cron e concorrência remota não validada. |
| R05 | PARCIALMENTE IMPLEMENTADO | Dois valores corretos na landing; equivalência anual falta na tela autenticada; cobrança indisponível. `pricing.tsx`, `SubscriptionOverview`. |
| R06 | PARCIALMENTE IMPLEMENTADO | Cores/Poppins/slogan/mensagem existem; logo oficial pendente e símbolo atual provisório. |
| R07 | PARCIALMENTE IMPLEMENTADO | Sistema visual responsivo e demo separada; inspeção de viewports incompleta, mockup de planos conflitante. |
| R08 | IMPLEMENTADO E VERIFICADO NO CÓDIGO | Landing tem opções de motoboy, lojista e login. |
| R09 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Cadastro Auth e onboarding persistente; idade mínima pendente e sessão alvo não revalidada. |
| R10 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Cadastro/primeira loja/edição e mídia implementados; falta homologação de sessão/Storage. |
| R11 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Login/logout/reset/callback existem; alterações de logout estão locais e sem teste atual. |
| R12 | BLOQUEADO POR DECISÃO PENDENTE | Termos/privacidade são rascunhos (pendência 12); aceite com data/versão não é persistido. |
| R13 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | DAL, proxy, `/painel`, papéis distintos; teste cruzado de sessão/RLS não executado. Mudanças locais ampliam aviso de perfil incompatível. |
| R14 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Perfil, edição, dados privados e foto com Storage existem; fluxo real não reexecutado. |
| R15 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Status persiste e RPC de busca consulta campo; falta prova de propagação real em sessão independente. |
| R16 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | `request_contact` protege divulgação por consentimento; perfil público/não publicar vaga própria coerentes no código; requer prova de RLS. |
| R17 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Loja, mídia e status de procura editáveis. Exclusão da loja bloqueada pela pendência 14. |
| R18 | PARCIALMENTE IMPLEMENTADO | Lista pública e oportunidades separadas existem; rota/detalhe público da loja e contato motoboy→loja ausentes. |
| R19 | BLOQUEADO POR DECISÃO PENDENTE | Busca cidade/bairro em listas existe; mapa/distância depende das decisões 4 e 9; requisito de busca regional não está completo. |
| R20 | NÃO IMPLEMENTADO | Não há alternância mapa/lista para busca de motoboys nem busca de lojas/oportunidades do motoboy. |
| R21 | PARCIALMENTE IMPLEMENTADO | Status e estados vazio/erro/loading existem em algumas listas; localização negada depende do mapa; validar cobertura por rota. Endereço residencial não é exposto pelas RPCs vistas. |
| R22 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Form/action/schema e invariantes da oportunidade implementados; publicação real depende de acesso pago e não foi testada aqui. |
| R23 | BLOQUEADO POR DECISÃO PENDENTE | Máquina de estados impede vaga fechada de reabrir; prazo padrão pendente 1 e cron não configurado. |
| R24 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Revisões e histórico/fila codificados; confirmar fluxo e revisão registrada em uso real. |
| R25 | PARCIALMENTE IMPLEMENTADO | Registro oficial e entrega autorizada no sentido lojista→motoboy; histórico do lojista, contato inverso e métricas dependem de pendência 15/privacidade. |
| R26 | BLOQUEADO POR DECISÃO PENDENTE | Consulta de cobrança existe, mas checkout/webhook 501; provedor pendente 6 e política de reembolso/cancelamento pendente 5. |
| R27 | PARCIALMENTE IMPLEMENTADO | Central e notificações internas existem; push, consentimento/preferências, entrega e avisos cobrança faltam (10,16). |
| R28 | PARCIALMENTE IMPLEMENTADO | Rotas legais e exclusão têm base; tela geral de ajuda/configurações não identificada; termos permanecem rascunho. |
| R29 | PARCIALMENTE IMPLEMENTADO | Várias telas de motoboy existem; perfil de loja/mapa/contato inverso faltam; demos não contam como fluxo live. |
| R30 | PARCIALMENTE IMPLEMENTADO | Lojista tem lojas, busca/perfil, oportunidades, interessados e consulta billing; mapa e checkout ausentes. |
| R31 | PARCIALMENTE IMPLEMENTADO | Área admin e consultas/denúncias/auditoria existem; ação de moderação de oportunidade, configurações e homologação admin faltam. |
| R32 | PARCIALMENTE IMPLEMENTADO | Indicadores parciais; receita normalizada, distribuição completa de status e séries de inadimplência/cancelamento faltam. |
| R33 | IMPLEMENTADO E VERIFICADO NO CÓDIGO | Entidades equivalentes existem nas migrations e schema documentado. Migrations remotas não foram conferidas agora. |
| R34 | PARCIALMENTE IMPLEMENTADO | RLS/GRANT/server validation/Auth/Storage/log sanitizado estão no código; maps/push/payments ausentes; backups/HTTPS/abuso/acessibilidade e estado remoto não verificados. |
| R35 | PARCIALMENTE IMPLEMENTADO | Fases registradas, porém mapa, integração comercial, push, homologação e operação continuam abertas. |
| R36 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Papéis e persistência separados por DAL/RLS; falha em testar contas cruzadas neste momento. |
| R37 | NÃO IMPLEMENTADO | Sem mapa, então critério de lista/mapa inclusive vazio falha apesar de lista e empty state presentes. |
| R38 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Validação de remuneração e estado estão codificados; expiração depende de decisão 1 e execução. Caminho pago não testado. |
| R39 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Clique e canal autorizados são registrados para contato lojista→motoboy; falta homologação funcional e métricas. |
| R40 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Unicidade de fila e notificação implementadas/validadas em testes locais documentados; sem teste concorrente Supabase agora. |
| R41 | BLOQUEADO POR DECISÃO PENDENTE | Valores e paridade de recursos declarados; gateway/webhook e falha/cancelamento reais aguardam provedor e decisões comerciais. Mockup de 3 planos é ilustração contraditória; não copiar. |
| R42 | PARCIALMENTE IMPLEMENTADO | Suspensão/denúncia e métricas parciais; moderação de oportunidade e política pendentes. |
| R43 | IMPLEMENTADO, MAS NÃO HOMOLOGADO | Código tem defesa em camadas e PGlite documentado; migrations/alvo remoto, usuários reais e concorrência não revalidados. |

Nenhum requisito recebe o rótulo “DIVERGENTE DO PDF” para código live comprovado: a divergência mais clara está entre a **prancha ilustrativa** de 3 planos premium e as regras textuais normativas de dois planos; o código de preços da landing segue a regra textual. As alterações locais ainda não foram tratadas como estado homologado.

## 7. Decisões pendentes e conflitos

Continuam pendentes conforme PDF §25 e `docs/DECISIONS.md`: prazo de expiração; verificação de identidade; campos de endereço comercial públicos; precisão/localização; reembolso e política comercial de cancelamento; provedor/meios de pagamento; limites/uso justo; moderação, denúncia, bloqueio e recuperação; mapas/geocodificação; push; idade mínima/menores; texto/versão legal; logo oficial; prazos de retenção; métricas de cliques/visualizações; preferências e consentimento. Antes da Fase 11 permanecem conferência de conflito de pagamento, tratamento de eventos retidos e recuperação de resolução.

Decisões do projeto já registradas: republicação como nova oportunidade encadeada; CNPJ opcional/único com formato alfanumérico aceito; dois planos Mensal/Anual com mesmos recursos; motoboy gratuito; fila em ambos sem prioridade; inadimplência sem carência; não renovação no fluxo de exclusão. Não reabrir essas escolhas sem conflito novo demonstrado.

Confirmação de e-mail foi desativada **no ambiente DESENROLA-TESTE**, conforme registro de consulta em `docs/PROGRESS.md`, e está desligada na configuração local. O PDF não exige confirmação especificamente; exige login/cadastro/contato. A desativação reduz etapa de onboarding, mas ambiente remoto atual não foi consultado nesta tarefa.

## 8. Dependências e ordem recomendada

1. Revisar o working tree com o responsável e preservar as mudanças; decidir sobre remoção preparada de `area-placeholder.tsx` e revisar os novos caminhos de sessão/roles.
2. Revisar/aprovar (ou rejeitar) a migration demo e script de seed; confirmar explicitamente alvo e estado em DESENROLA-TESTE antes de qualquer aplicação/seed. O modo seed cria contas e dados fictícios e não deve ser usado sem autorização própria.
3. Aprovar decisões que destravam mapas/localização, expiração, privacidade de contatos/lojas, push, moderação, legais e idade. Sem isso, registrar bloqueios em vez de inventar regra.
4. Implementar mapa/lista e perfil de loja usando provedor/precisão aprovados, para os dois papéis, com estados de erro/localização negada e testes mobile/desktop.
5. Completar expiração e testar oportunidade, fila, notificação, contato e permissões com sessões reais no ambiente autorizado; manter os papéis separados.
6. Escolher provedor e aprovar regras comerciais pendentes; implementar checkout/webhook autenticado e ciclo de assinatura sem confiar no redirect.
7. Completar push/consentimento, métricas admin e moderação conforme decisões; aprovar termos e aceite versionado; fechar segurança, acessibilidade, backup e operação.
8. Executar typecheck/lint/build e testes de fluxo/segurança somente na etapa de implementação/homologação autorizada; nenhum foi executado nesta reconciliação.

## 9. Limites desta fotografia

O relatório anterior `docs/AUDITORIA-PDF-DESENROLA.md` foi usado como índice R01–R43, mas esta reconciliação ajusta estados após ler o working tree e o commit recente. Código local não equivale a código commitado ou aplicado remotamente. O repositório contém alterações staged, unstaged e untracked com potencial impacto em auth, UI, acesso demo e migrations; seu comportamento final não é homogêneo até revisão e testes. Não se consultou GitHub/Supabase por indisponibilidade de rede, não se executou modo demo, não se rodaram testes/builds e não se verificou renderização em dispositivos. Nenhuma alteração foi feita fora deste novo relatório.
