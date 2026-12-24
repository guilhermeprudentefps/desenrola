# DECISIONS

Formato: data — decisão — motivo. Pendências de produto ficam na seção final até aprovação.

## Decisões técnicas

- 2026-12-07 — Gerenciador de pacotes: **pnpm** (já usado pelo scaffold, lockfile presente).
- 2026-12-07 — Manter `cacheComponents` e `partialPrefetching` ativos (padrão do scaffold Next 16.5). Consequência: dados por usuário (cookies/sessão) exigem `<Suspense>` ao redor dos componentes dinâmicos.
- 2026-12-07 — Autenticação de rotas via `src/proxy.ts` (convenção do Next 16; `middleware` está depreciado). Implementar na Fase 04.
- 2026-12-07 — Chave pública Supabase usa o nome `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (modelo de chaves publishable/secret do Supabase).
- 2026-12-07 — `SUPABASE_SERVICE_ROLE_KEY` só em módulos com `import "server-only"`; uso restrito a webhooks e tarefas administrativas.
- 2026-12-07 — Sem ORM; banco versionado por migrations SQL em `supabase/migrations/`.
- 2026-12-07 — Variáveis de ambiente validadas sob demanda (não no import), para o build não depender de `.env`.

- 2026-12-07 — Rotas em português: `/entrar`, `/cadastro/motoboy`, `/cadastro/lojista`, `/motoboy/*`, `/lojista/*`, `/admin/*`.
- 2026-12-07 — Tokens de design apenas via `@theme` do Tailwind 4 (sem arquivo de config JS). Classes utilitárias: `bg-brand`, `text-ink`, `bg-ice`, `bg-status` etc.
- 2026-12-07 — Sem lib de classes (clsx/cva): helper `cn` próprio e mapas de variantes.
- 2026-12-07 — Ícones Lucide 1.x: motoboy = `Motorbike`; erro = `CircleExclamationPoint` (nomes mudaram em relação ao 0.x).
- 2026-12-07 — Navegação por papel declarada em `src/config/navigation.ts`; ao implementar uma tela, marcar `ready: true`.
- 2026-12-07 — Com Cache Components, valores instáveis (`new Date()`, `Math.random()`) não podem ser lidos durante o prerender.
- 2026-12-15 — Login e troca de senha NÃO usam `redirect()` dentro da Server Action: a action devolve o destino e o cliente navega com `location.replace` (navegação completa). Logout é POST para o Route Handler `/auth/sair`. Motivo: o redirect em action depende de uma busca interna do Next à própria origem, que falhava em produção (Netlify/iPhone) e levava à tela de erro raiz.
- 2026-12-15 — Erros do servidor são registrados por `instrumentation.ts` (`onRequestError`) e `lib/observability/log.ts`, sempre sanitizados (sem dados pessoais, tokens, cookies ou query string). Componentes de layout chamam `unstable_rethrow` antes de engolir erros.
- 2026-12-15 — URL pública: `NEXT_PUBLIC_SITE_URL` → URL da hospedagem embutida no build (Netlify `URL`/`DEPLOY_PRIME_URL` conforme `CONTEXT`) → Vercel. Nunca do cabeçalho Host. Sem URL, as actions de e-mail devolvem erro claro e registram, sem lançar.

### Banco de dados (Fases 03A e 03A.1)
- 2026-12-07 — Enums PostgreSQL para estados, com valores em português alinhados à spec.
- 2026-12-07 — Dados públicos e privados ficam em tabelas separadas, e as colunas sensíveis também são protegidas por GRANT por coluna.
- 2026-12-07 — FKs compostas `(id, role)` garantem o papel do dono: só motoboys têm `courier_profiles` e `interests`, e só lojistas têm `stores`.
- 2026-12-07 — Região = `state` (UF) + `city` + `neighborhood`. A UF evita ambiguidade entre cidades homônimas (**confirmar**).
- 2026-12-07 — Remuneração é um texto obrigatório, com `pay_daily` e `pay_per_km` numéricos opcionais.
- 2026-12-07 — O WhatsApp do motoboy usa o telefone do cadastro. A publicação é controlada por `show_phone` e `show_whatsapp`, e o padrão é não publicar.
- 2026-12-07 — Fila: sair grava `removed_at`; voltar cria um novo registro, preservando o histórico.
- 2026-12-07 — Validação local das migrations com PGlite, fora do projeto e sem nova dependência.

**03A.1 — decisões aprovadas pelo responsável (2026-12-07):**
- **Identidade:** `profiles.id` é próprio e `auth_user_id` aponta para `auth.users` com `on delete set null`. A autorização usa apenas `current_profile_id()`, que exige conta `ativo`; nunca usa `user_metadata`.
- **Schema `private`:** guarda os helpers, gatilhos e funções de servidor. `public` expõe só tabelas com RLS, 2 views e 11 RPCs (lista fechada, nenhuma para `anon`). Os privilégios padrão estão revogados.
- **Caminhos de arquivo** são validados no banco por CHECK, sempre na pasta do dono e sem `..`.
- **Data de nascimento** é privada (`courier_private`); a idade é calculada e exposta só pelas RPCs.
- **Várias lojas por lojista.** A assinatura pode ser por conta, cobrindo todas as lojas incluindo as futuras, ou por loja. Uma loja tem no máximo 1 cobertura (`store_billing_coverage`), e cobertura parcial nunca é permitida.
- **Conflito de ativação** (sobreposição ou corrida): o subbloco é desfeito, a assinatura fica com `needs_review`, e o conflito e a auditoria são persistidos. A revisão é manual pelo admin; não há resolução automática.
- **Status de assinatura** muda somente por evento autenticado do provedor, com idempotência e proteção contra eventos fora de ordem (`provider_state_at`).
- **CNPJ (2026-12-07):** opcional, mas único quando informado. Garantido por índice único parcial; lojas sem CNPJ não são bloqueadas.
  - **CNPJ alfanumérico aceito (decisão de 2026-12-07).** A Receita Federal iniciou a implantação em julho de 2026 e gerou o primeiro CNPJ alfanumérico em 31/07/2026 (informado na decisão). Base: IN RFB nº 2.119/2022, alterada pela IN RFB nº 2.229/2024. Os dois formatos coexistem.
  - Forma canônica: 14 posições; 12 primeiras alfanuméricas (`0`–`9`, `A`–`Z`, todas as 26 letras, conforme a Receita); 2 últimas numéricas; letras em maiúsculas. Remove-se a pontuação e os espaços externos.
  - Dígitos verificadores pelo algoritmo oficial:
    1. valor de cada caractere = código ASCII − 48 (`0`–`9` → 0–9; `A` = 17 … `Z` = 42);
    2. DV1: pesos 5,4,3,2,9,8,7,6,5,4,3,2 sobre as 12 primeiras posições; DV2: pesos 6,5,4,3,2,9,8,7,6,5,4,3,2 sobre as 12 posições + DV1;
    3. resto = soma mod 11; DV = 0 se o resto for 0 ou 1, senão 11 − resto.
    - Conferido com o exemplo oficial `12.ABC.345/01DE-35` (somas 459 e 424) e com `00.000.000/E08G-12`.
    - Fontes: FAQ "CNPJ alfanumérico" da Receita Federal (pergunta 14, tabela ASCII e exemplo) e documento do Serpro "Cálculo dos dígitos verificadores de CNPJ alfanumérico". O controle de combinações de letras proibidas é interno da Receita (FAQ, pergunta 45) e não é validado aqui.
  - Sequências de 14 caracteres iguais continuam rejeitadas.
- **Ordenação de eventos do provedor (2026-12-07, correção W1 da auditoria):**
  - A idempotência é por (evento, entidade), em `provider_event_applications`.
  - Evento antigo é ignorado.
  - Em empate de `occurred_at`:
    - pagamentos seguem a ordem das transições permitidas: entre estados comparáveis (por exemplo, pendente × confirmado), o resultado é igual em qualquer ordem de chegada;
    - **estados de pagamento não comparáveis** (confirmado × cancelado, estornado × cancelado) **não são decididos automaticamente**: o pagamento fica `em_revisao`, os dois eventos ficam em `payment_conflicts`, a ocorrência vai para a auditoria e só um admin resolve, escolhendo um dos dois estados registrados (`admin_resolve_payment_conflict`), com justificativa;
    - assinaturas com status diferente vão para revisão (`needs_review`), sem escolha silenciosa.
  - Nenhum evento é descartado sem registro.
  - **Pendente:** precedência entre status de assinatura em caso de empate. Hoje vai para revisão manual.
  - **`em_revisao` aprovado (decisão de 2026-12-07)** para os conflitos não ordenáveis `confirmado` × `cancelado` e `estornado` × `cancelado`.
    - `em_revisao` **nunca** concede acesso pago nem é interpretado como pagamento confirmado: o acesso depende só da assinatura `ativa` + cobertura, e nada que decide acesso lê `payments`.
    - A resolução é exclusivamente administrativa, com justificativa obrigatória e auditoria.
  - **Pendências obrigatórias antes da integração de pagamentos (Fase 11):**
    1. procedimento de conferência com o provedor antes de resolver um conflito;
    2. reavaliação e tratamento dos eventos retidos depois da resolução (hoje não são reaplicados);
    3. comportamento de falha e recuperação da resolução administrativa (hoje: transação única, tudo ou nada; um conflito resolvido não pode ser reaberto).
- **Idempotência de eventos (2026-12-07):** a reivindicação pela PK (`claim_provider_event`) acontece antes de qualquer alteração, e há lock consultivo por pagamento. O teste com conexões simultâneas reais é **obrigatório na 03B** (T6b, T6c).
- **Inadimplência sem carência:**
  - o acesso pago e a visibilidade pública caem na hora;
  - a regularização ocorre na mesma assinatura;
  - novo checkout no escopo só depois do encerramento pelo provedor.
- **Visibilidade pública:** uma loja só aparece com status, assinatura e conta válidos, sem suspensão e sem exclusão em andamento. O mesmo vale para as oportunidades, a mídia e a fila.
- **Fila de interesse:** bloqueada sem assinatura válida. **Encerrar uma oportunidade** é permitido sem assinatura.
- **Republicação:** sempre cria uma nova oportunidade ligada à original (`republished_from` e `root_opportunity_id`), e republicações sucessivas são permitidas. Oportunidades encerradas ou expiradas aparecem como indisponíveis e nunca reabrem.
- **Exclusão de conta por anonimização**, com login bloqueado:
  - Ao solicitar: funções pagas bloqueadas, lojas ocultas e checkouts pendentes cancelados.
  - O provedor recebe um pedido de não renovação (`cancel_at_period_end`) pela fila `provider_action_requests`. Não se presume reembolso nem cancelamento imediato.
  - A anonimização só é liberada depois da confirmação autenticada do provedor, quando não restar nenhuma assinatura `ativa`, `inadimplente` ou `pendente`.
  - A anonimização remove o perfil público, a data de nascimento e as notificações operacionais, e preserva os registros exigidos por lei.
- **Retenção:** segue as obrigações legais. Os prazos ficam **nulos** em `private.retention_policies` até uma decisão fundamentada; nenhum prazo foi inventado.
- **Limites de uso** (contato e regularização): existem em `private.app_settings` com valor nulo, ou seja, desligados até uma decisão.

**Substituídas pela 03A.1:** idade armazenada; uma loja por lojista; nenhum acesso anônimo a dados; inadimplência sem decisão; lojas sem assinatura continuarem visíveis; ausência de fluxo de exclusão LGPD.

## Regras comerciais aprovadas (spec v2.0)

- Planos: Mensal R$ 59,99; Anual R$ 480,00, com os mesmos recursos. Exibir "Equivale a R$ 40,00/mês" + "cobrança anual de R$ 480,00". Motoboys são gratuitos.
- Fila de interesse nos dois planos, sem prioridade por ordem de entrada.
- Sem chat interno obrigatório. Um clique de contato não é uma contratação.
- 2026-12-17 — Selo "Assinante Anual" só com plano anual ativo e período vigente (mensal, vencida, cancelada ou inadimplente: sem selo), derivado do estado real no servidor. Ordem das lojas para o motoboy: anual ativa → mensal ativa → distância crescente, igual no mapa e na lista. Sem visualizações, avaliações ou outros critérios.

## Pendentes — NÃO presumir (spec v2.0, §25 + técnicas)

1. Prazo padrão de expiração das oportunidades. A republicação já foi decidida (03A.1).
2. Verificação de identidade do lojista. CNPJ já decidido: opcional, único quando informado, numérico ou alfanumérico (2026-12-07).
3. Quais dados de endereço comercial são públicos. → **Decidido em 2026-12-17 (pedido do responsável): o motoboy com conta ativa vê o endereço comercial completo (rua, número, complemento, CEP) e o endereço de retirada, quando houver, ao abrir uma oportunidade ABERTA de loja pública, sem precisar demonstrar interesse. No mapa e na busca, só a posição aproximada do bairro.** Implementado pela migration `20261217000100_geo_ranking` (aplicada em 2026-12-23).
4. Nível de localização usado para a distância dos motoboys: centroide do bairro? CEP? → **Decidido em 2026-12-17 (pedido do responsável): centroide do bairro cadastrado, sem GPS, sem rastreamento e sem endereço residencial. Raio máximo de 30 km a partir da loja. Sem coordenada confiável, a distância fica indisponível.** A fonte das coordenadas segue pendente com o item 9 (proposta em `docs/PROPOSTA-MAPAS-RANKING.md`).
5. Reembolso e política comercial de cancelamento. Renovação, inadimplência sem carência e não renovação na exclusão já foram decididas.
6. Meios de pagamento e provedor.
7. Limites operacionais de publicação, contato e regularização (uso justo).
8. Política de moderação, denúncias, bloqueio e recuperação de contas.
9. Provedor de mapas e geocodificação. → Parcial (2026-12-17): mapa esquemático próprio, sem provedor, sem chave e sem custo. Fonte dos centroides (IBGE/OSM), worker de geocodificação do endereço comercial e eventual mapa com ruas seguem pendentes (`docs/PROPOSTA-MAPAS-RANKING.md`, §7 e §8).
10. Provedor de push: Web Push nativo (VAPID) ou serviço terceiro.
11. Idade mínima do motoboy e regras para menores (LGPD).
12. Textos e versão inicial dos Termos de Uso e da Política de Privacidade.
13. Arquivo oficial do logotipo (SVG/PNG). O símbolo atual é uma interpretação provisória.
14. Prazos de retenção por categoria (`private.retention_policies`), com fundamento jurídico.
15. Métricas de cliques para o lojista (hoje só o admin lê `contact_events`) e registro de visualizações de perfil (spec §15).
16. Preferências e consentimento de notificações e inscrições push (Fase 10).
17. ~~CNPJ alfanumérico~~ — **decidido em 2026-12-07: aceito** (ver "CNPJ" acima).
18. **Obrigatório antes da Fase 11:** procedimento de conferência com o provedor antes de resolver conflitos de pagamento; reavaliação e tratamento dos eventos retidos após a resolução; comportamento de falha e recuperação da resolução administrativa.

### Lacunas de banco que dependem das pendências acima
| Pendência | Como o schema ficou (flexível) |
|---|---|
| 1. Prazo de expiração | `expires_at` opcional, sem prazo padrão. `expire_due_opportunities()` pronta, sem agendamento (cron na 03B ou depois). |
| 2. Identidade | `store_private.cnpj` opcional e único quando informado (índice único parcial), numérico ou alfanumérico na forma canônica. Sem campos de verificação de identidade. |
| 3. Endereço público | Decidido: exposto só por `get_opportunity_address` (oportunidade aberta, loja pública). Migration aplicada em 2026-12-23. |
| 4. Localização | Sem coordenadas no schema; o mapa da Fase 06 depende disso. |
| 6. Provedor | `provider` em texto, com ids externos. A fila `provider_action_requests` está pronta, mas não há integração. |
| 7. Limites | Chaves em `app_settings` com valor nulo. |
| 11. Idade mínima | Só a regra "data não futura". |
| 14. Retenção | 11 categorias com prazo nulo; nenhum expurgo automático. |

## Fase 03B (2026-12-08)

- **Alvo dos testes:** um projeto separado, `DESENROLA-TESTE`. O projeto `zabplpwxzjcnemubtjqm` não é usado nem vinculado até que sua titularidade e finalidade sejam confirmadas. Nenhuma migration é aplicada e nenhum usuário é criado remotamente sem autorização explícita.
- **Proposta 12 (`supabase/proposals/20261208000100_service_role_privileges.sql`): aprovada conceitualmente; SQL em revisão.** Não está no diretório de migrations aplicáveis.
  - Revoga TRUNCATE, TRIGGER e REFERENCES do `service_role`, nas tabelas existentes e nos privilégios padrão.
  - Não concede DML e não mexe nas funções `SECURITY DEFINER`.
  - Só entra no plano de aplicação depois de aprovada.
- **PGlite fiel ao Supabase real:** o stub reproduz os privilégios padrão observados. Os testes não foram enfraquecidos; a proteção passou a ser provada em duas camadas.
- **Migration 12, PUBLIC (2026-12-08):** a autoverificação falha se privilégios padrão de `postgres` ou tabelas concederem TRUNCATE, TRIGGER ou REFERENCES a PUBLIC. Ela não revoga PUBLIC automaticamente.
- **Migration 12, abrangência (2026-12-08):** a aplicação em DESENROLA-TESTE parou na autoverificação por causa dos privilégios padrão de `postgres` no schema `storage` (TRUNCATE, REFERENCES e TRIGGER para anon, authenticated e service_role), que são do Supabase. Decisão: verificar privilégios padrão só no escopo global e em `public`/`private`, e privilégios de objetos só em `public`/`private`; não alterar `storage` nem outros schemas gerenciados; nada é revogado automaticamente; as demais proteções ficam iguais.
- **Workers (2026-12-08):** nenhum SELECT direto nas filas. Funções controladas em `private`, com reivindicação por prazo e token: proposta 14, **em revisão**.
- **`payment_provider_events` (2026-12-08):** proteção contra TRUNCATE equivalente à de `audit_logs`, inclusive para o dono: proposta 13, **em revisão**. A proposta inclui `ENABLE ALWAYS` também nos gatilhos de `audit_logs`, a confirmar.
- **Propostas ficam em `supabase/proposals/`** até a aprovação. Só depois passam para `supabase/migrations/`.
- **Pendências das propostas:**
  - se a função antiga `complete_provider_action` continua executável pelo `service_role` (permite concluir sem token) ou se o EXECUTE dela é revogado depois da aprovação da proposta 14;
  - política de nova tentativa dos pedidos `falhou` (hoje não voltam à fila);
  - se `mark_deletion_file` também passa a exigir token;
  - qual identificador o provedor exige para cancelar checkout (hoje é entregue `checkout_key` = `idempotency_key`; depende da pendência 6, provedor).
- **Alvo:** o projeto `zabplpwxzjcnemubtjqm` está fora do escopo. O alvo futuro é exclusivamente `DESENROLA-TESTE`, sujeito à confirmação da referência.

## Fase 04B — Autenticação e autorização (2026-12-09)

- **Projeto:** somente DESENROLA-TESTE (ref `julwgbkyqgnwybygjpsd`). O app usa apenas a chave **publishable** (`.env.local`). Nenhuma chave secreta/service role é lida pelo app; o bundle do cliente foi varrido e não contém nenhuma.
- **Fonte da verdade do papel: `public.profiles.role`**, lido com a sessão do usuário (RLS) na DAL `src/lib/auth/dal.ts` (`server-only`). O `user_metadata` (editável pelo próprio usuário) só é usado pelo gatilho `handle_new_user` no cadastro e, no proxy, como dica otimista de redirecionamento.
- **Camadas:** `src/proxy.ts` renova a sessão (`getClaims`) e faz redirecionamentos otimistas (sem sessão → `/entrar?next=`; visitante-only com sessão → `/painel`). A autorização real fica na DAL (`requireRole`, em layout **e** em cada página) e no RLS. Nenhuma migration, política ou grant foi alterado.
- **Sessão sem `use cache`:** a DAL usa só `cache()` do React (deduplicação por requisição), para refletir logout e suspensão imediatamente. Login e logout chamam `revalidatePath("/", "layout")` para descartar telas de outra sessão no cache do navegador.
- **Confirmação de e-mail obrigatória** (configuração do projeto): não há sessão logo após o cadastro. Por isso o cadastro passou a ter 2 etapas (conta + confirmação) e o perfil profissional / a primeira loja são gravados no **primeiro acesso** (`/bem-vindo`), já com sessão e RLS. Nenhum rascunho de perfil vai para o metadata (evita dados pessoais no JWT; a data de nascimento nunca passa pelo Auth).
- **`/painel`** decide o destino pelo papel do banco: motoboy → `/motoboy`, lojista → `/lojista`, admin → `/admin`, cadastro incompleto → `/bem-vindo`, sem perfil ativo → aviso "Conta indisponível".
- **Admin:** não é criável pelo cadastro (o gatilho recusa e desfaz a criação; testado). Contas admin continuam sendo criadas manualmente pelo responsável.
- **Links de e-mail:** `/auth/callback` aceita `?code=` (PKCE, modelo padrão; exige o mesmo navegador) e `?token_hash=&type=` (modelo customizado; funciona em qualquer aparelho). A base dos links vem de `NEXT_PUBLIC_SITE_URL`, nunca do cabeçalho Host. `next` é sanitizado contra open redirect (`safeNextPath`, inclusive `/a/../..//host`).
- **Respostas neutras** em reenvio de confirmação e recuperação de senha (não revelam se o e-mail existe). Logout com `scope: "local"`.
- **Demonstração preservada em `/demo/motoboy` e `/demo/lojista`** (mesmas telas e dados fictícios). `/motoboy`, `/lojista` e `/admin` agora são as áreas reais e protegidas. Em `navigation.ts`, `ready` = tela na demonstração; `live` = tela na área real.
- **Lojas:** criação em duas escritas (`stores` e `store_private`). Se a segunda falhar (ex.: CNPJ já usado), a loja criada é devolvida e a nova tentativa só completa os dados privados, sem duplicar. Sem DELETE concedido, não há rollback pelo app.
- **Termos (pendência 12):** o aceite continua obrigatório na tela, mas **não é gravado** em `terms_acceptances`, porque não existe versão em `legal_document_versions`. Gravar quando os textos e a versão forem aprovados.
- **Tipos do banco** gerados em `src/lib/supabase/database.types.ts` (regenerar após novas migrations).
- **Testes com usuários confirmados:** `supabase/tests/auth-04b.mjs`, parte B, usa a API Admin do Auth com `SUPABASE_SECRET_KEY` em `.env.test.local` (ignorado pelo git). **Depende de o responsável fornecer a chave**; nesta fase ela não foi obtida. Os usuários de teste são fixos e identificáveis (`e2e-04b-*@example.com`) e permanecem no projeto.

## Fase 05 — Persistência e funcionalidades principais (2026-12-10)

- **Bloqueio único:** publicar, republicar, editar oportunidades, buscar motoboys, ver interessados e aparecer para motoboys dependem de `store_has_paid_access`. Esse acesso só nasce do fluxo de cobrança (funções do `service_role` alimentadas pelo provedor). Sem provedor (**pendência 6**), nenhuma loja do DESENROLA-TESTE tem acesso pago, e o caminho pago não pode ser exercitado nem testado. **Decisão necessária:** como liberar acesso pago no ambiente de teste (ex.: assinatura de teste criada por script server-side com a chave secreta, registrando eventos permanentes de cobrança) ou aguardar a integração de pagamentos. Nada foi presumido; as telas mostram o bloqueio de assinatura.
- **Indicação de plano na interface:** calculada a partir das assinaturas do próprio lojista (`subscriptions`, ativa e dentro do período; por loja ou da conta). É só para exibição; quem decide é o RLS.
- **Loja ativa:** cookie `desenrola_loja` (`httpOnly`, `path=/lojista`), sempre revalidado contra `list_my_stores`. Na ausência, vale a primeira loja.
- **Busca de oportunidades do motoboy:** pela view `public_opportunities` (só lojas visíveis e vagas disponíveis), filtrando cidade/bairro sem acento e sem diferenciar maiúsculas no servidor do app (as chaves normalizadas não têm grant ao cliente). A cidade é a do perfil; trocar de cidade = editar a região no perfil.
- **Busca de motoboys:** `search_couriers` com a UF da loja ativa; página de 24; formulário GET.
- **Fila:** "Tenho interesse" grava `interests` com `source_opportunity_id`; sair grava `removed_at` (horário do servidor, pelo gatilho). A ordem exibida ao lojista é a de entrada, mas **sem prioridade** (texto explícito na tela).
- **Notificações:** só internas. Os avisos são gerados pelo gatilho de publicação; o app lista e marca `read_at`. Push continua pendente (10).
- **Fora desta fase:** contato direto (`request_contact`, Fase 08), fotos (Storage), mapas e pagamentos.

## Fase 06A — Painel administrativo (2026-12-10)

- **Acesso:** só pela sessão do admin + RLS `private.is_admin()`, e `requireRole("admin")` em cada página (papel lido do banco). Nenhuma chave de serviço; nenhuma policy ou migration alterada.
- **Ações administrativas:** somente pelas funções do banco (`admin_set_account_status`, `admin_resolve_report`). Elas validam o admin e gravam a auditoria. O app não escreve em `audit_logs`. Suspensão exige motivo, que vai para a auditoria.
- **Bloqueio: encerrar/ocultar oportunidade pelo admin.** Não existe função administrativa para isso. O status só muda pelas funções oficiais, que exigem o dono da loja. Exigiria uma migration nova **e** a política de moderação (**pendência 8**). Tela fica só em consulta, com aviso. Alternativas hoje: tratar a denúncia ou suspender a conta responsável.
- **Bloqueio: dono da loja.** `stores.owner_id` não tem grant de leitura ao cliente, nem para o admin. O painel liga loja ↔ lojista só pela assinatura (`subscriptions.subscriber_id`/`store_id`). Lojas sem assinatura aparecem sem dono. Resolver exigiria um grant de coluna ou uma função admin (migration): **decisão necessária**.
- **Critérios de suspensão e recuperação** seguem pendentes (**8**). O painel só executa a ação, não define regras.
- **Cobrança:** consulta apenas. Resolver conflitos (`admin_resolve_payment_conflict`) e alterar assinaturas ficam para a integração de pagamentos (**6**).
- **Conta admin de teste:** inexistente no DESENROLA-TESTE (admins são criados manualmente). Promover um perfil exige SQL com privilégio. **Aguarda autorização**; o painel ainda não foi exercitado com sessão real.

## Fase 08 — Contato direto (2026-12-10)

- **Única fonte do número:** `request_contact` (security definer). O app não lê `profiles.phone` de terceiros e não guarda nem loga números. Consentimento = `show_whatsapp`/`show_phone` do motoboy, conferido no banco a cada pedido. O WhatsApp usa o mesmo telefone da conta.
- **Registro/auditoria:** o registro de contato é `contact_events` (data/hora, autor, loja, motoboy, canal, contexto), gravado na mesma transação que entrega o número. Não há grant de escrita ao cliente. Não vai para `audit_logs`, que é para ações administrativas e eventos sensíveis de conta e cobrança. O admin consulta pelo painel.
- **Loja de origem:** a loja ativa do lojista (cookie `desenrola_loja`, revalidado). O banco confere `owns_store` e o acesso pago dessa loja.
- **Telefone:** sem "+", trata como nacional e prefixa 55 (`wa.me/55…`, `tel:+55…`).
- **Bloqueio: histórico de contatos do lojista.** `contact_events` só é legível pelo admin (RLS) e não há função de leitura para o lojista. A **pendência 15** (métricas de cliques para o lojista) cobre isso. Liberar exige uma migration, por exemplo uma RPC que devolva os eventos das lojas do próprio lojista, sem números. Isso **não** foi feito. Provisório: histórico local no aparelho (localStorage; quem, loja, canal, contexto, quando; sem números), sinalizado na tela e que pode ser limpo.
- **Bloqueio: limite de contatos.** O limite técnico existe no banco (`contact_rate_limit`, `{"window_seconds","max_events"}`), mas está **sem valor** até a **pendência 7** (uso justo). O app só acrescenta uma trava anti-clique repetido (30 s por loja + motoboy + canal), que não substitui o limite do banco.
- **Fora desta entrega:** contato motoboy → loja (a função já suporta `estabelecimento`), registro de visualizações de perfil (pendência 15) e foto do motoboy (Storage).

## Fase 08 — Experiência do motoboy e PWA (2026-12-10)

- **Bloqueio: aviso "uma loja demonstrou interesse em você".** O banco não gera notificação para contato ou visualização de perfil. O único gatilho é a nova vaga para quem está na fila. O app não pode inserir `notifications` (sem grant) e não deve inventar o evento. Exige migration (gatilho em `contact_events` → `notifications`, novo tipo ou `sistema`) e decisão sobre o que o motoboy pode saber (**pendência 15**).
- **Bloqueio: "lojas que solicitaram contato" para o motoboy.** `contact_events` só é legível pelo admin. Mesmo caminho e mesma **pendência 15**. O painel mostra o bloco como indisponível, sem dados.
- **Push no celular:** segue pendente (**10**, provedor e VAPID). O service worker não trata `push`.
- **Foto:** reduzida no aparelho (640 px, WebP, sem metadados) e enviada direto ao Storage com a sessão. O servidor do app só valida e grava `photo_path` e remove a foto substituída (arquivo do próprio usuário, política existente). Exibição por URL assinada de 1 h; quem vê é decidido pelo Storage. Moderação de fotos segue a **pendência 8**.
- **Cache offline:** só arquivos imutáveis. Nenhuma página ou dado da conta é guardado; sem rede aparece `/offline`, e com `useOffline` a tela aberta ganha o aviso de que pode estar desatualizada. Ações feitas offline são reenviadas pelo Next ao voltar a conexão.
- **Instalação:** `start_url` = `/painel` (encaminha pelo papel do banco). Atalhos do manifest apontam para telas do motoboy.
- **Histórico de oportunidades:** derivado de `interests.source_opportunity_id` e `notifications.opportunity_id`. O status vem sempre da leitura atual; vagas ilegíveis (loja não pública) não são inventadas.

## Fase 09 — Lojista (2026-12-10)

- **Assinatura:** somente leitura do que a RLS permite ao assinante (`subscriptions`, `subscription_status_history`, `payments`) e do catálogo `plans`. Não há contratação, troca nem cancelamento pelo app: dependem do provedor (**pendência 6**). A tela diz isso explicitamente e não simula checkout. A cobertura por loja é a mesma indicação de `getMyStores` (assinatura da loja ou de escopo de conta); quem decide o acesso é `store_has_paid_access`.
- **Logo e fotos da loja:** bucket `store-media`, pasta da loja (política `owns_store_folder`). Caminho validado com o padrão dos CHECKs; `store_photos.position` na primeira posição livre (0–19). Arquivos substituídos ou removidos são apagados pelo dono. Moderação de imagens: **pendência 8**.
- **Interessados por vaga:** a fila é da loja; `source_opportunity_id` só indica por qual vaga o motoboy entrou. O filtro mostra isso sem criar filas por vaga.
- **Bloqueio: filtros de busca por habilidade ou canal.** `search_couriers` não aceita esses parâmetros. Filtrar só a página carregada daria contagens enganosas. Exige mudança na RPC (migration).
- **Bloqueio: histórico oficial de contatos do lojista.** Continua dependendo da **pendência 15** (Fase 08). A tela mantém o histórico do aparelho.
- **Bloqueio: excluir loja.** Não há grant de DELETE nem fluxo de exclusão de loja para o lojista (só exclusão de conta, com retenção). Exige decisão de produto e de retenção (**pendência 14**).


## Fase 10 — Preparação para lançamento (2026-12-10)

- **Documentos legais** são rascunhos (`0.1-rascunho`, `src/config/legal.ts`), sem cláusulas inventadas: o que depende de decisão aparece como `[A DEFINIR]`. Enquanto forem rascunho, o aceite **não** é gravado em `terms_acceptances` (pendência 12 continua aberta).
- **Cookies**: só essenciais (sessão Supabase, `desenrola_loja`, `desenrola_contato_recente`); sem banner de consentimento. Ao adicionar analytics/publicidade, rever a política e criar o banner.
- **E-mails**: fonte única em `src/lib/email/`; os modelos de autenticação usam `token_hash` + `{{ .RedirectTo }}` (exige `/auth/callback**` nas Redirect URLs). Envio de notificações por e-mail **não** ligado: depende da escolha do provedor (nova pendência).
- **Indexação**: `robots.txt` bloqueia tudo fora de produção (`VERCEL_ENV=production` ou `DESENROLA_INDEXAVEL=1`).
- **Google Places**: preparado e desligado; guarda só `place_id`, nunca a foto; atribuição obrigatória; o lojista confirma o local. Precisa de migration (`stores.google_place_id`) — **aguardando aprovação**.
- **Pagamentos**: interface independente de provedor; webhook responde 501. A forma de o servidor chamar `private.begin_checkout`/`record_provider_event`/`apply_*` (funções-ponte só para `service_role` ou conexão Postgres dedicada) é decisão de permissão — **aguardando aprovação**.
- **Novas pendências**: provedor de e-mail/SMTP; hospedagem e domínio.

## Teste gratuito global de 7 dias (aprovado em 2026-12-24; migration aplicada em 2026-12-24)

- **Regra aprovada pelo responsável:** lojistas já cadastrados ganham 7 dias a partir da ativação da campanha. Novos cadastros feitos durante a janela de inscrição (7 dias a partir da ativação) ganham 7 dias a partir do próprio cadastro. O acesso termina sozinho. Vale na homologação **e na produção**, porque as duas usam o mesmo Supabase.
- **"7 dias" = 168 horas exatas**, contadas pelo relógio do banco (ativação com `now()`, cadastro com `profiles.created_at`).
- **Teste não é assinatura:**
  - não cria `subscriptions`, `payments` nem cobertura;
  - **não dá selo nem prioridade anual**: `store_active_plan` continua só com assinatura.

  Preços inalterados: Mensal R$ 59,99 e Anual R$ 480,00.
- **Mantém as travas existentes:** responsável ativo, loja não excluída, sem exclusão em andamento.
- **Implementação:** `supabase/proposals/20261224000100_free_trial.sql`, que nasce com a campanha **desligada**. A ativação (`supabase/proposals/campaign/free_trial.activate.sql`) e o encerramento antecipado (`free_trial.stop.sql`, irreversível) são passos separados e exigem autorização. Detalhes, riscos e testes em `docs/PROPOSTA-TESTE-GRATUITO.md`.
- **Conflito:** `20261215000100_demo_access.sql` (não aplicada) redefine a mesma função `store_has_paid_access`. Não aplicar a demonstração depois do teste gratuito sem reescrevê-la.
