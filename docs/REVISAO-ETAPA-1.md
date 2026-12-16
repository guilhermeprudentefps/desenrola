# Revisão técnica das alterações locais — DESENROLA

**Data:** 2026-12-15.  
**Escopo:** revisão estática das alterações staged, unstaged e untracked, confrontadas com PDF v2.0, `docs/AUDITORIA-PDF-DESENROLA.md`, `docs/RECONCILIACAO-ATUAL.md` e `docs/DECISIONS.md`. Nenhum teste, build, deploy, comando Supabase, seed ou consulta remota foi executado. Este relatório não aprova nem aplica alterações.

## Resumo executivo

1. Working tree preservado. A branch é `main`, `HEAD`/`main`/`origin/main` local apontam para `259c2a7ecfceac669d8ed50480087580d61fc435`. Há uma remoção preparada, 41 caminhos modificados fora do índice e quatro grupos não rastreados, além deste relatório novo.
2. A maioria dos diffs UI é terminologia (“vaga” para “oportunidade”, “DESENROLA” para “Desenrola”); não muda regra nem persistência. O diff de sessão separa melhor as experiências de motoboy/lojista: avisa o papel da sessão atual e oferece logout com destino limitado.
3. Risco **alto**: a migration demo cria um caminho de acesso comercial sem assinatura, por setting global + concessão por loja. Está desligado por padrão e a script contém guardas para DESENROLA-TESTE, mas a migration SQL não tem proteção de ambiente. Aplicá-la/ligá-la fora do escopo de homologação permitiria funcionalidades pagas sem assinatura para cada loja concedida.
4. Risco **alto**: o script usa conexão PostgreSQL privilegiada com `ssl: { rejectUnauthorized: false }` (`supabase/demo/demo.mjs:67`), que cifra transporte mas não autentica o certificado do servidor.
5. Risco **médio**: o seed é composto por várias chamadas Auth/API e gravações fora de uma transação única. Falha intermediária deixa contas/dados incompletos; o manifesto só é escrito no final. O modo `limpar` desliga concessões, disponibilidade e procura, mas não fecha/apaga oportunidades, filas, contatos ou contas. O cabeçalho promete encerrar oportunidades, mas isso não ocorre no código.
6. Não há evidência estática de bypass de papéis ou divulgação direta de telefone na ação da migration demo; `my_store_access()` filtra lojas do titular, funções privadas têm `search_path = ''`, e anon/authenticated não recebem acesso à tabela. Ainda é necessário verificar ACL efetiva do `service_role` porque a migration não o revoga explicitamente e os privilégios padrão do Supabase já são uma pendência documentada.
7. O produto continua com lacunas anteriores às alterações: Lista/Mapa ausente, checkout/webhook 501, push e configurações/consentimento incompletos, detalhe/contato da loja pelo motoboy ausente. Não são regressões desses diffs, mas impedem conformidade integral com §§13, 17–19 e 24 do PDF.

## 1. Estado exato do Git

Saída da inspeção inicial `git status --short --branch`: `## main`.

| Estado | Quantidade | Conteúdo |
|---|---:|---|
| Modificados unstaged | 41 caminhos | Relação completa abaixo. |
| Removido staged | 1 caminho | `src/components/layout/area-placeholder.tsx`. |
| Untracked | 4 entradas existentes | `docs/AUDITORIA-PDF-DESENROLA.md`, `docs/RECONCILIACAO-ATUAL.md`, `supabase/demo/` (`demo.mjs`) e `supabase/migrations/20261215000100_demo_access.sql`. |
| Novo para esta entrega | 1 | `docs/REVISAO-ETAPA-1.md`. |

`HEAD`, `main` e a ref local `origin/main` foram verificados pelo mesmo hash acima. Isso prova igualdade das refs locais, não sincronização atual com o GitHub. Nenhuma consulta remota foi feita nesta etapa.

### Inventário dos 41 diffs unstaged

- **Autenticação/roteamento:** `src/app/(conta)/painel/page.tsx`, `src/app/auth/sair/route.ts`, `src/lib/auth/dal.ts`, `src/lib/auth/routes.ts`, `src/proxy.ts`.
- **Lojista:** `src/app/lojista/page.tsx`, `src/app/lojista/assinatura/page.tsx`, `src/app/lojista/contatos/page.tsx`, `src/app/lojista/interessados/page.tsx`, `src/app/lojista/motoboys/[id]/page.tsx`, `src/app/lojista/oportunidades/page.tsx`, `src/app/lojista/oportunidades/[id]/page.tsx`.
- **Motoboy:** `src/app/motoboy/page.tsx`, `src/app/motoboy/buscar/page.tsx`, `src/app/motoboy/buscar/loading.tsx`, `src/app/motoboy/historico/page.tsx`, `src/app/motoboy/interesses/page.tsx`, `src/app/motoboy/oportunidades/page.tsx`.
- **Admin:** `src/app/admin/assinaturas/page.tsx`, `src/app/admin/lojistas/[id]/page.tsx`, `src/app/admin/oportunidades/page.tsx`, `src/app/admin/oportunidades/[id]/page.tsx`, `src/features/admin/forms.tsx`.
- **Demo já existente:** `src/app/demo/lojista/assinatura/page.tsx`, `src/app/demo/lojista/oportunidades/nova/page.tsx`, `src/app/demo/lojista/oportunidades/page.tsx`, `src/app/demo/motoboy/oportunidades/page.tsx`.
- **Features/shared:** `src/features/account/queries.ts`, `src/features/billing/subscription-overview.tsx`, `src/features/contacts/contact-actions.tsx`, `src/features/interests/live-browser.tsx`, `src/features/lojista/billing-gate.tsx`, `src/features/lojista/published-list.tsx`, `src/features/notifications/notification-list.tsx`, `src/features/notifications/notifications-page.tsx`, `src/features/opportunities/live-forms.tsx`, `src/features/opportunities/opportunity-editor.tsx`, `src/app/(public)/offline/page.tsx`.
- **Schema/test/config/types:** `.gitignore`, `src/lib/supabase/database.types.ts`, `supabase/tests/pglite-rls.test.mjs`.

O único diff staged é a remoção de `src/components/layout/area-placeholder.tsx`; `rg` não encontrou referências atuais em `src`, então não há consumidor presente identificado. Mantê-la staged continua sendo uma decisão pendente do responsável, não foi alterada.

## 2. Análise arquivo a arquivo por grupo

### Autenticação, sessão e papéis

- `src/lib/auth/routes.ts`: adiciona `ACTIVE_SESSION_NOTICE`, `activeSessionUrl()`, reconhecimento de papel pretendido no caminho e destinos de logout permitidos.
- `src/proxy.ts`: quando sessão abre cadastro/login ou área apontando para outro perfil, envia para `/painel?aviso=conta-ativa&perfil=...`; usa URL absoluta construída de rota interna e parâmetros controlados.
- `src/lib/auth/dal.ts`: papel incompatível agora redireciona à explicação, em vez de redirecionar silenciosamente.
- `src/app/(conta)/painel/page.tsx`: tela informa conta/e-mail e papel atual; permite ir ao painel próprio ou sair para cadastro/login. Para alternar de pessoa/role é necessária outra conta, consistente com `profiles.role` único e e-mail Auth único. O admin não pode ser selecionado no cadastro.
- `src/app/auth/sair/route.ts`: lê `next` apenas como valor exato de uma allowlist (`/entrar`, `/cadastro`, rotas específicas); valores arbitrários caem em `/entrar`. Isso não abre open redirect.

**Avaliação:** alteração coerente com separação de experiência e sem weakening visível de autorização. A autorização real continua na DAL/banco; o proxy usa metadata só como dica otimista. **Não homologado:** sessão já ativa, tentativa de perfil cruzado, query params manipulados e logout com body vazio; não executamos teste.

### Motoboy

As mudanças em `/motoboy`, `/motoboy/buscar`, loading, histórico, interesses e oportunidades são cópia/terminologia e microcopy, não alteram query, actions, filtros ou banco. Textos usam “oportunidade” e “loja”; a busca ainda é lista e não abre perfil público da loja. A tela inicial preserva sua hierarquia atual, não foi redesenhada. A prancha da p.4 do PDF pede busca de lojas/oportunidades, perfil de loja, mapa/lista, detalhe, contato e fila. Gaps anteriores persistem: mapa/distância, detalhe/contato motoboy→loja e estados de localização negada (§§13, 19, 24).

### Lojista

Mudanças em início, assinatura, contatos, interessados, perfil de motoboy e páginas de oportunidades são terminologia e microcopy, exceto identificação de acesso demo em `/lojista/page.tsx` e `SubscriptionOverview`:

- a tela de início distingue assinatura (badge verde) de demonstração (badge próprio e prazo, com aviso “não é assinatura/nada é cobrado”);
- `getMyStores()` consulta `my_store_access()` para acesso calculado pelo banco e tenta fallback para assinatura se a RPC não estiver disponível;
- componentes de fila, oportunidade, contato e filtro permanecem conectados aos mesmos fluxos preexistentes.

Isso preserva a distinção lojista/motoboy, mas cria dependência direta da migration demo para mostrar o estado de homologação. O fallback de `src/features/account/queries.ts:35–59` é permissivo para disponibilidade do UI: qualquer erro de RPC (não apenas função ausente) causa fallback à inferência por assinatura. As mutations/RLS continuam a barreira, mas a UI pode mostrar estado incorreto sob falha/schema parcial.

### Administração

- Páginas de assinaturas, lojistas e oportunidades mudam vocabulário e mensagens de dependência.
- `src/features/admin/forms.tsx:51–58` remove do diálogo de suspensão o aviso explícito de que critérios de suspensão ainda são pendentes (DECISIONS 8). O campo de motivo permanece obrigatório e a ação/auditoria não muda.
- `/admin/oportunidades/[id]` continua mostrando que a administração não consegue encerrar/ocultar vaga e que a política está pendente; texto revisado não adiciona ação.
- Páginas/admin não alteram queries, RPCs ou grants.

**Risco médio:** tirar o lembrete de critério pendente do controle de suspensão pode levar operador a usar ação existente sem política de decisão/recuperação aprovada. Recomenda-se preservar o aviso no texto operacional até decisão 8, sem alterar a action agora.

### Billing, contatos, interesses, notificações e formulários compartilhados

`src/features/billing/subscription-overview.tsx` acrescenta estado e prazo demo, sem registrar assinatura fictícia. `src/features/contacts/contact-actions.tsx`, `src/features/interests/live-browser.tsx`, `src/features/lojista/published-list.tsx`, `src/features/notifications/*`, `src/features/opportunities/*` alteram mensagem ou rótulo; as Server Actions e validações não mudam neste conjunto. O código mantém contato com divulgação por consentimento para lojista→motoboy. Push/consentimento não são implementados por estes diffs.

**Risco baixo/médio de expectativa:** “será liberada em breve” em `src/features/lojista/billing-gate.tsx:20` e `src/features/billing/subscription-overview.tsx:105` substitui informação factual de integração pendente por promessa temporal sem data. Checkout continua inexistente e webhook 501; não há prazo aprovado no PDF.

### Tipos, configuração e estados

- `.gitignore` ignora `supabase/demo/*.local.json`; `.env*` já era ignorado, cobrindo `.env.demo.local`.
- `src/lib/supabase/database.types.ts` declara retorno da RPC nova `my_store_access`; o tipo não prova que a migration esteja aplicada.
- `src/app/(public)/offline/page.tsx` apenas normaliza a capitalização da marca.
- `src/components/layout/area-placeholder.tsx` está removido no índice e não tem referências encontradas; sem efeito funcional observado no snapshot atual.

## 3. Problemas e riscos encontrados

| ID / severidade | Arquivo e localização | Comportamento atual | Esperado (PDF/decisões) | Impacto | Correção recomendada (sem aplicar nesta etapa) |
|---|---|---|---|---|---|
| P1 — **ALTO** | `supabase/migrations/20261215000100_demo_access.sql:15–28, 33–76` | Setting inicia false e concessão exige loja/prazo ≤30 dias, mas `store_has_paid_access()` passa a aceitar demo como alternativa a assinatura e `store_is_public`/políticas consumidoras podem tornar loja e oportunidades públicas enquanto a flag e grant estiverem ativos. SQL não verifica ambiente nem impede flag em produção. | §18 exige assinatura/ativação real para recursos comerciais; demonstração não deve ser tratada como assinatura. | Aplicada/ligada no ambiente errado, lojas concedidas obtêm busca, publicação/contato/fila sem assinatura e conteúdo fictício pode aparecer publicamente. | Manter sem aplicação. Antes de aprovar, exigir guardrail operacional/DB contra produção, processo de concessão revisto, auditoria/expiração e teste de todas as policies afetadas no ambiente `julwgbkyqgnwybygjpsd`. Aprovação específica do mecanismo demo é necessária. |
| P2 — **ALTO** | `supabase/demo/demo.mjs:53–70` | A conexão privilegiada aceita host Supabase/pooler do ref fixo, mas configura `ssl.rejectUnauthorized: false`. | §22 exige segurança e proteção de credenciais. | Um intermediário capaz de interceptar tráfego pode apresentar certificado não confiável; o script transmite credencial de banco e pode executar SQL como postgres. | Exigir validação TLS com CA/hostname apropriado; revisar rotação/armazenamento da senha e manter sem execução até corrigido. |
| P3 — **MÉDIO** | `supabase/demo/demo.mjs:139–220` | Seed cria/reaproveita contas/perfis/lojas por chamadas sucessivas; concede acesso e grava oportunidades, filas e contato depois. Não há transação única; manifesto com IDs só é gravado no final. | Dados demonstrativos devem ser identificáveis e não contam como usuários reais; script precisa permitir recuperação controlada. | Falha parcial deixa dados remotos órfãos ou incompletos e dificulta inventário/limpeza; contas existentes com o e-mail configurado são reutilizadas/atualizadas. | Pré-gerar manifesto/estado de execução antes das escritas; planejar retomada/rollback explícitos por IDs e confirmar titularidade das contas reusadas. Testar em ambiente isolado antes de aprovar seed. |
| P4 — **MÉDIO** | `supabase/demo/demo.mjs:222–244` (comparar cabeçalho linhas 5–8) | `limpar` apaga todas as concessões demo e desliga flag global; tenta tornar motoboys indisponíveis e lojas não procurando. Não encerra oportunidades nem apaga filas/contatos/contas. O cabeçalho do próprio script diz que encerra oportunidades. | Demos não devem misturar-se a dados operacionais; manutenção deve comunicar exatamente o efeito de cleanup. | A tela pode continuar mostrando oportunidades encerradas? As vagas permanecem no banco, embora lojas percam visibilidade ao desligar grants. Contas e histórico persistem; cleanup não é limpeza completa e a promessa do cabeçalho é falsa. | Corrigir documentação/modo de limpeza em decisão futura. Definir retenção e se dados devem ser preservados ou removidos; não ampliar cleanup por suposição porque exclusão/retention tem decisões pendentes. |
| P5 — **MÉDIO** | `supabase/migrations/20261215000100_demo_access.sql:19–28`; `supabase/tests/pglite-rls.test.mjs:1488–1495` | A migration revoga `PUBLIC`, `anon` e `authenticated`, mas não `service_role`. Os novos testes verificam bloqueio para anon/authenticated e não verificam leitura/escrita de service_role na tabela. O projeto já documenta diferenças reais de ACL/default privileges entre PGlite e Supabase e proposta de privilégio do service_role ainda em revisão. | Arquitetura exige menor privilégio; tabela demo deve ser servidor-only, com permissões explicitamente verificadas. | ACL real pode conceder privilégios herdados ao papel privilegiado; isso não é comprovado pelo PGlite atual. Não há evidência de exposição a usuário comum. | Antes de aprovar, revisar ACL/default privileges para o criador real da tabela e testar explicitamente os quatro papéis no DESENROLA-TESTE; revogar o que não for necessário. Não aplicar agora. |
| P6 — **MÉDIO** | `src/features/account/queries.ts:35–59` | Qualquer falha de `my_store_access()` ativa fallback para status deduzido de `subscriptions`. | UI deve exibir estado atual, sem confundir demo, assinatura e erro de acesso. | Em schema/API parcialmente indisponível a tela pode indicar “pago” por assinatura inferida, embora função autoritativa/RLS negue ação. A mutação continua protegida pelo banco, portanto não é bypass comprovado. | Tratar `PGRST202` (RPC ausente/migration antiga) separadamente de falha geral; mostrar estado de erro/indisponibilidade nos demais códigos, e testar com a migration ausente e presente. |
| P7 — **MÉDIO** | `src/features/admin/forms.tsx:51–58` | Mensagem de suspensão deixou de avisar que critérios de suspensão/recuperação estão pendentes; ação exige motivo. | DECISIONS 8 mantém política pendente; PDF §25 diz não presumir. | Admin pode interpretar ação disponível como política aprovada. | Manter indicação explícita de política pendente até aprovação; não mudar regra/banco nesta fase. |
| P8 — **BAIXO/MÉDIO** | `src/features/lojista/billing-gate.tsx:20`; `src/features/billing/subscription-overview.tsx:105` | Diz que contratação será liberada “em breve”; checkout e webhook permanecem desativados e provedor ainda pendente. | Comunicação factual e decisões comerciais aprovadas antes da cobrança (§§18,25). | Cria expectativa de prazo não aprovado e omite que provedor/política seguem em decisão. | Preferir mensagem factual sem promessa até integração e aprovação. |
| P9 — **MÉDIO, preexistente** | `/motoboy/buscar`, `/lojista/motoboys`, navegação de perfil e schema; PDF p.5 §§13,19; p.11 §24 | Busca continua em lista sem toggle mapa/distância; rota de lojas do motoboy não abre perfil detalhado/contato da loja. | Lista/Mapa para ambos os papéis; perfil/resultados regionais, estados e localização protegida. | Critério obrigatório continua não conforme; não é introduzido por estas alterações locais. | Bloqueado pelas decisões de provedor/precisão de mapas (DECISIONS 4,9); implementar só após aprovação, para ambos perfis. |
| P10 — **MÉDIO, preexistente** | `/lojista/assinatura`, `/api/billing/webhook`, `src/lib/billing/provider.ts`; PDF p.7 §18 | Consulta de cobrança existe; sem checkout e webhook retorna 501. Push também não está implementado. | Cobrança segura por provedor e push com consentimento (§§17–18). | Planos e avisos não são fluxos operacionais; integrações dependem de decisões 6,10,16 e comerciais. | Não simular; aguardar decisões e implementar integração real com webhook autenticado e consentimento. |

Não identifiquei no diff local evidência de alteração em política RLS aplicada, exposição de telefone por leitura direta, criação de plano premium, assinatura fictícia ou fusão de telas dos dois papéis. A migration e os arquivos demo não foram executados; a conclusão sobre permissões efetivas permanece limitada à leitura estática.

## 4. Migrations e testes de demonstração

### `20261215000100_demo_access.sql`

- Estado: arquivo local untracked; não commitado. Não há confirmação de aplicação remota.
- Efeito técnico: tabela privada com grant temporário; função de verificação; alteração da regra de acesso pago; RPC `my_store_access()` para o próprio dono. O tipo TS e a consulta local já foram alterados para usá-la.
- Proteções presentes: chave false inicial; grants por loja; prazo ≤30 dias; RLS enabled; sem ACL para usuários comuns; `SECURITY DEFINER` com `search_path=''`; RPC authenticated apenas e filtro `owner_id=current_profile_id()`; função demo interna sem EXECUTE para anon/authenticated.
- Proteções/dependências ausentes ou não verificadas: bloqueio SQL de ambiente de produção; ACL efetiva de `service_role`/owner e defaults; confirmação remota de versão; revisão da política para lojas/dados públicos enquanto demo liberada. O comentário “nunca ligar em produção” não é uma restrição técnica.
- Resultado: a proposta é uma exceção funcional deliberada ao fluxo comercial, não mera mudança visual. Não deve ser aprovada como alteração neutra sem autorização explícita do mecanismo de acesso gratuito temporário.

### `supabase/demo/demo.mjs`

- Guards: código exige ref literal `julwgbkyqgnwybygjpsd`, valida host do Supabase e DB host/user e exige token `DESENROLA_DEMO_CONFIRM`; credenciais não são impressas. `.env*` está ignorado no Git. O TLS sem verificação de certificado é o risco P2.
- `plano`: só imprime um resumo quando executado, mas mesmo esse modo não foi executado.
- `migration`: aplica SQL com conexão privilegiada em transação e tenta registrar a migration; não foi executado.
- `seed`: cria/reutiliza quatro contas de cada papel com nomes/prefixos demo, dados de perfil, quatro lojas, oportunidades, interesses e dois eventos de contato. Não cria assinatura nem altera tabela `subscriptions`/`payments`, mas ativa concessão demo para quatro lojas. Produz telefone e perfis sintéticos identificados por `DEMO ·`/`[Demonstração]`. Nenhum dado criado nesta revisão.
- `limpar`: desativa acesso global demo, remove todas as concessões da tabela (não só as do manifesto) e tenta desligar disponibilidade/procura. Não apaga Auth/lojas/oportunidades/filas/contatos; cabeçalho é impreciso ao prometer encerrar oportunidades.
- Falha parcial e credenciais: chamada por chamada não é atômica; geração de senha grava em `.env.demo.local`; manifesto é produzido só ao final. Não executar até fechar P2–P4 e aprovar dados/retensão.

### `supabase/tests/pglite-rls.test.mjs`

As mudanças ampliam allowlist de RPC, inventário privado e contagem de funções `SECURITY DEFINER`; adicionam cenário para flag false/true, expiração, acesso por titular, loja pública, ausência de grant global, bloqueio anon/authenticated e não alteração de assinaturas/coberturas. Isso é cobertura útil em PGlite, não homologação. Não foi executado nesta etapa. Faltam verificar `service_role`/ACL herdada da tabela demo e a migration no Supabase real; eventuais falhas no runner não foram determinadas.

## 5. Conformidade e diferenças visuais por perfil

### Motoboy — PDF páginas 4–5, §§10–11,13,19,24

Os diffs alteram texto e labels apenas: início, busca de lojas, histórico, oportunidades e interesses. Não mudam identidade/navegação estrutural nem ações. A experiência permanece separada das rotas do lojista e usa bottom navigation móvel do `AppShell`. Ainda faltam mapa/lista, detalhe do perfil da loja e contato motoboy→loja; distância/localização negada dependem de decisões. Perfil, disponibilidade, detalhes, fila e central são rotas reais, mas dados/ações exigem homologação separada.

### Lojista — PDF páginas 4–5, §§10,12–19,24

Diffs ajustam dashboard, busca de profissional, página de perfil, oportunidades, interessados, contatos e assinatura. Navegação própria de lojista é preservada. A nova mensagem demo deixa explícito que a concessão não é assinatura, mas acesso operacional passa a depender da migration e RPC. Ainda faltam mapa/distância, checkout/webhook e histórico oficial de contato entre dispositivos. A UI de planos deve manter os dois planos normativos; nenhum diff adiciona terceiro plano. A equivalência anual na tela autenticada continua faltando.

### Administrador — PDF p.8 §§19–20 e p.9 §§22–23

Nenhuma mudança amplia permissão/RPC de admin. Mensagens de planos/moderação mudaram; a retirada do aviso de política pendente no controle de suspensão é P7. Permanecem sem ação de moderação de oportunidade, configurações e alguns indicadores completos. O PDF não traz prancha admin nas p.4–5, então comparação visual é limitada aos requisitos textuais.

## 6. Pendências de decisão e dependências

Não assumir valor ou regra para: expiração (1), verificação de identidade (2), dados comerciais públicos (3), precisão de localização (4), reembolso/política comercial (5), provedor/meios de pagamento (6), limites de uso (7), moderação/bloqueio/recuperação (8), provedor de mapas (9), push (10), idade mínima (11), termos/privacidade (12), logo oficial (13), retenção (14), métricas de contato/visualização (15), preferências/consentimento push (16) e decisões adicionais de pagamento da 18. CNPJ opcional/alfanumérico e republicação estão decididos em `docs/DECISIONS.md`.

Dependências técnicas antes de adoção demo: autorização do responsável para a exceção de pagamento; prova de que o alvo é apenas DESENROLA-TESTE (`julwgbkyqgnwybygjpsd`); ACL/default privileges reais; conexão TLS autenticada; estratégia de execução/rollback e inventário; política para persistência/remoção dos dados sintéticos; teste de migração isolado. Nenhuma dessas condições foi executada/verificada remotamente aqui.

## 7. Ordem recomendada

1. Preservar estado atual integral, inclusive remoção staged; não misturar aprovação de relatório com aprovação de código/migration.
2. Resolver P2 TLS e P3/P4 idempotência/manifesto/limpeza; corrigir cabeçalho do script para refletir o que faz.
3. Revisar P1/P5 com responsável de produto/segurança; aprovar ou rejeitar formalmente acesso demo e ACL; manter migration sem aplicar até então.
4. Revisar P6 para diferenciar RPC ausente de falha inesperada; preservar aviso de decisão pendente P7; ajustar promessas P8.
5. Depois de autorização separada, validar migration/testes no ambiente isolado correto; não usar projeto Supabase diferente; só então decidir seed com dados fictícios rastreáveis.
6. Executar testes de login/papéis e fluxos por perfil após revisão dos diffs; depois teste RLS/ACL no Supabase; por último fechar mapas, pagamentos, push e demais decisões do PDF.

## 8. Verificações efetuadas e limites

Efetuados: `git status` antes da análise; `git diff --name-status`, `git diff --cached --name-status`, inventário untracked; revisão de diffs por grupo; leitura da migration demo, script, teste, decisões e trechos das migrations relacionadas; busca de referências a `AreaPlaceholder` e checagem dos hashes locais.

Não efetuados: build, typecheck, lint, qualquer teste, comando que execute `supabase/demo/demo.mjs`, seed, aplicação SQL/migration, conexão/consulta Supabase, GitHub remoto, deploy, commit, push, escrita no índice ou alteração de arquivo de produto. A única escrita desta etapa é este relatório novo.
