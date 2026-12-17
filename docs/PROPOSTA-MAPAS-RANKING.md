# Mapas, raio de 30 km, ranking anual e endereço público — implementação real

Status (2026-12-17): **código pronto e migration PREPARADA, NÃO APLICADA.**
Nada foi executado no Supabase. Enquanto a migration não for aplicada, a aplicação real continua
exatamente como antes (sem mapa, sem distância, sem selo, sem endereço público), por queda
automática para o caminho atual. **A integração real só estará concluída depois de aplicar a
migration e validar em homologação (§9).**

- Migration: `supabase/proposals/20261217000100_geo_ranking.sql`
- Desligar / religar / remover: `supabase/proposals/rollback/20261217000100_geo_ranking.{disable,enable,down}.sql`
- Teste com dados sintéticos (PGlite): `supabase/tests/pglite-geo.test.mjs`

## 1. Revisão do rascunho SQL anterior

O rascunho da etapa anterior (seção 4 da versão antiga deste documento) **não estava correto**
para aplicação. Problemas encontrados e como foram resolvidos:

| # | Problema no rascunho | Correção na migration |
|---|---|---|
| 1 | `neighborhood_centroids` em `public` com `SELECT` para `anon`: tabela inteira legível pela API pública, sem necessidade. | Tabela em `private`, sem privilégio para nenhum papel da API; lida só dentro das RPCs `SECURITY DEFINER`. |
| 2 | Faixa de longitude `-74..-34` excluía a costa leste (João Pessoa ≈ -34,8; Recife ≈ -34,9) e Fernando de Noronha (-32,4). | Faixa `-74,1..-28,5` e latitude `-34..5,5` (território brasileiro com folga). Testado. |
| 3 | `served_neighborhoods` só limitava a quantidade: aceitava itens vazios ou enormes. | `CHECK private.valid_neighborhood_list`: até 20 itens, cada um com 2 a 80 caracteres, sem nulos. |
| 4 | Funções novas em `private` recebem `EXECUTE` para `PUBLIC` por padrão (só `public` tem o padrão revogado no projeto). O rascunho não revogava. | `revoke execute … from public, anon, authenticated` explícito em todas; `grant` só no que é necessário. Testado função por função. |
| 5 | `search_couriers_nearby` sem limite de linhas, sem pré-filtro (varredura completa) e sem regra para quem não tem coordenada. | Limite ≤ 100; caixa de pré-filtro por índice `(lat, lng)` e corte exato pela haversine; motoboys sem coordenada só da mesma cidade, sem distância. |
| 6 | Arredondamento a 0,5 km dentro do banco, antes do corte: 30,2 km poderia virar 30,0 e entrar no raio. | O corte usa a distância **sem arredondar**; o arredondamento (0,1 km) é só na saída. Teste de 29,9 km (entra) e 30,1 km (sai). |
| 7 | `search_stores_ranked` não exigia conta ativa, não limitava a quantidade de bairros e não devolvia total para paginação. | Exige perfil ativo (`Sessão inválida`), recusa mais de 10 bairros (`22023`), devolve `total_count`; filtro "procurando" incluído. |
| 8 | Nenhum mecanismo para o endereço comercial público (era pendência 3). | Decidido pelo responsável: `get_opportunity_address`, só para oportunidade **aberta** de loja **pública**. |
| 9 | Coordenada geocodificada ficaria errada se o endereço mudasse. | `private.store_geo` guarda a impressão digital (md5) do endereço; gatilho apaga a coordenada quando rua/número/CEP ou região mudam; gravação com impressão antiga é recusada (`40001`). |
| 10 | Sem limpeza LGPD dos dados novos. | Anonimizar a loja apaga a coordenada e os endereços de retirada (gatilho em `stores.anonymized_at`). Excluir a oportunidade apaga a retirada (`on delete cascade`). |
| 11 | Endereço de retirada exigiria mexer no gatilho `opportunity_guard`. | Tabela separada `opportunity_pickups` com RLS própria; `opportunity_guard` não muda. |

Conferido e mantido: `private.store_active_plan` usa a mesma condição de `store_has_paid_access`
(assinatura `ativa`, `current_period_end > now()`, dono ativo, sem pedido de exclusão).

## 2. Arquitetura final

```
Navegador ──(sem coordenadas, sem plano, sem GPS)──► Server Component / Server Action
                                                     │  src/lib/supabase/geo-rpc.ts (server-only)
                                                     ▼
                                    RPCs SECURITY DEFINER (sessão do usuário, chave pública)
                                    ├─ search_stores_ranked      (motoboy: lojas, selo, ranking)
                                    ├─ search_couriers_nearby    (lojista pago: raio de 30 km)
                                    └─ get_opportunity_address   (motoboy: endereço da vaga aberta)
                                                     │
                       private.neighborhood_centroids · private.store_geo · public.opportunity_pickups
```

- **Posição no mapa:** sempre o **centroide do bairro** (motoboy e loja). Sem GPS, sem
  rastreamento, sem endereço residencial (que não existe no sistema).
- **Distância:** haversine no banco. Busca do lojista: da coordenada do endereço comercial da
  **própria** loja (se geocodificada) ou do centroide do bairro dela. Busca do motoboy: do centroide
  do bairro do **próprio** perfil até o **centroide do bairro** da loja. O endereço geocodificado
  nunca entra na busca do motoboy, para não permitir triangular o endereço de lojas sem oportunidade
  aberta (§10).
- **Ranking e selo:** decididos no banco (`is_annual`), nunca no navegador. Ordem: anual ativa →
  mensal ativa → distância crescente → sem distância por último → nome → id.
- **Sem coordenada:** o item aparece na lista com "Distância indisponível" e "Sem posição no
  mapa", sem marcador. Nada é estimado.
- **Mapa:** componente esquemático `src/components/map/approx-map.tsx` (sem provedor, sem chave,
  sem requisição externa), o mesmo da demonstração.
- **Queda automática:** `geo-rpc.ts` trata "função/coluna/tabela inexistente" (`PGRST202`,
  `PGRST204`, `PGRST205`, `42883`, `42703`, `42P01`) como `unavailable`, e cada tela volta ao
  comportamento atual.

## 3. Arquivos alterados nesta etapa

Banco e testes:
- `supabase/proposals/20261217000100_geo_ranking.sql` (novo): migration.
- `supabase/proposals/rollback/20261217000100_geo_ranking.{disable,enable,down}.sql` (novos):
  desligar sem perda de dados, religar, e remover arquivando os dados.
- `supabase/tests/pglite-geo.test.mjs` (novo): 103 verificações com dados sintéticos.
- `supabase/tests/pglite-rls.test.mjs`: listas fechadas (RPCs, inventário, GRANTs) passam a
  incluir os itens da proposta **só quando o arquivo dela está presente**.

Aplicação:
- `src/lib/supabase/geo-rpc.ts` (novo): chamadas às RPCs/tabela novas com queda automática.
- `src/app/motoboy/buscar/page.tsx` + `src/features/motoboy/store-map-results.tsx` (novo): mapa e
  lista sincronizados, selo, distância e ranking.
- `src/app/lojista/motoboys/page.tsx` + `src/features/lojista/courier-map-results.tsx` (novo):
  seção "Disponíveis em até 30 km da loja" acima da busca por cidade.
- `src/features/opportunities/address-actions.ts`, `address-format.ts`, `opportunity-address.tsx`
  (novos) e `src/features/interests/live-browser.tsx`: endereço da loja e de retirada no detalhe
  da oportunidade aberta (motoboy).
- `src/features/opportunities/pickup-actions.ts`, `pickup-form.tsx` (novos) e
  `src/app/lojista/oportunidades/[id]/page.tsx`: endereço de retirada opcional.
- `src/features/courier/served-neighborhoods-editor.tsx` (novo), `actions.ts`, `queries.ts` e
  `src/app/motoboy/perfil/page.tsx`: bairros atendidos.
- `src/lib/validations/store.ts`, `src/features/stores/store-fields.tsx`,
  `src/features/account/actions.ts`, `src/features/account/queries.ts`,
  `src/app/lojista/lojas/[id]/editar/page.tsx`, `src/app/lojista/estabelecimento/page.tsx`:
  endereço comercial (rua, número, complemento, CEP) no cadastro da loja. **Não depende da
  migration**: as colunas e os GRANTs já existem em `store_private`.
- `src/features/stores/public-store-card.tsx`: só o comentário do selo.

## 4. Migration preparada (não aplicada)

| Objeto | Tipo | Quem acessa |
|---|---|---|
| `private.neighborhood_centroids` | tabela | ninguém pela API; escrita por `private.upsert_neighborhood_centroid` (service_role) |
| `private.store_geo` | tabela | ninguém pela API; escrita por `private.set_store_geocode` (service_role) |
| `public.opportunity_pickups` | tabela | dono da loja (RLS), só com acesso pago e oportunidade aberta para gravar |
| `courier_profiles.served_neighborhoods` | coluna `text[]` | o próprio motoboy grava; lojista pago lê via `search_couriers_nearby` |
| `search_couriers_nearby(store, raio, limite)` | RPC | dono com acesso pago, ou admin |
| `search_stores_ranked(uf, cidade, bairros[], …)` | RPC | qualquer perfil ativo |
| `get_opportunity_address(oportunidade)` | RPC | motoboy ativo (vaga aberta de loja pública), dono, admin |
| `stores_pending_geocode`, `set_store_geocode`, `upsert_neighborhood_centroid` | funções de servidor | só service_role |
| 2 gatilhos (`store_private_geo_invalidate`, `stores_geo_lifecycle`) | gatilhos | — |

A migration não altera nenhuma política, função ou privilégio existente. Depende só das
migrations já aplicadas (testada também sem as outras propostas: 100/100).

## 5. Segurança, RLS e exposição de dados (documentado antes de aplicar)

**Dados que passam a ser expostos** (nada disso é visível hoje):

| Dado | Para quem | Condição |
|---|---|---|
| Endereço comercial da loja (rua, número, complemento, CEP) | motoboy com conta ativa | só ao abrir uma oportunidade **aberta e não expirada** de loja **pública** (acesso pago). Encerrou ou a loja ficou inadimplente → "Oportunidade indisponível". |
| Endereço de retirada | mesmo critério | só se a loja informou |
| Plano anual ativo de outras lojas (selo) | motoboy (e lojista na busca de lojas) | só `true` para anual com assinatura `ativa` e período vigente; mensal, vencida, cancelada ou inadimplente não aparece |
| Centroide do bairro da loja e distância | perfil ativo | posição aproximada; nunca a coordenada do endereço |
| Bairros atendidos, centroide do bairro e distância do motoboy | dono de loja com acesso pago | só motoboys **disponíveis** e ativos, em até 30 km (ou da mesma cidade, sem posição) |
| Coordenada do endereço comercial da **própria** loja | o dono | origem do círculo de 30 km na própria busca |

**Continua sem exposição:** endereço residencial (não existe no sistema), data de nascimento
(só idade, como hoje), telefone/WhatsApp (só `has_phone`/`has_whatsapp`; o número só sai pelo
fluxo de contato atual), CNPJ, dados do dono, coordenada geocodificada de outras lojas.

**Regras verificadas no teste:**
- `anon` não executa nenhuma RPC; tabelas novas sem privilégio para `anon`/`authenticated`
  (exceto `opportunity_pickups`, com RLS).
- Lojista de outra conta: `search_couriers_nearby` da loja alheia → `42501`; não lê nem grava
  retirada alheia; não lê o endereço de oportunidade de outra loja.
- Conta suspensa não executa a busca de lojas.
- Funções de servidor sem `EXECUTE` para `authenticated`.
- O navegador nunca envia plano, coordenada nem raio confiável: o raio é limitado a 30 km no
  banco; o plano é calculado no banco.

**Casos de borda decididos:** assinatura `ativa` com `cancel_at_period_end = true` mantém o selo
até o fim do período pago (é plano efetivamente ativo); a cidade na busca nova é comparada sem
acento e sem maiúsculas, mas por igualdade (a busca antiga aceitava parte do nome).

## 6. Testes e resultados (2026-12-17)

| Suíte | Resultado |
|---|---|
| `pglite-geo.test.mjs` (migrations + todas as propostas, dados sintéticos) | **103/103** |
| `pglite-geo.test.mjs` só com as migrations aplicadas + a proposta geo, desligamento e rollback | **100/100** (os 3 a menos são só as linhas "aplicada" das outras propostas) |
| Controle negativo: migration SEM o GRANT de `valid_neighborhood_list` a `service_role` | falha como esperado (`permission denied for function valid_neighborhood_list`) |
| `pglite-rls.test.mjs` com as propostas (inclui geo) | **418/418** |
| `pglite-rls.test.mjs` com as propostas, sem a geo | **417/417** |
| Unitários puros (distância, ranking, selo, bairros, endereço) | **20/20** |
| Demonstração: mapas (CDP, inclui 320 px) | **29/29** |
| Demonstração: regressão geral | **35/35** |
| E2E somente leitura em DESENROLA-TESTE (migration não aplicada → queda automática): motoboy / áreas do lojista / busca de lojas | **47/47 · 29/29 · 24/24** |
| `tsc`, ESLint, `next build` | sem erros |

Cobertos no PGlite: 29,9 km dentro e 30,1 km fora; vários bairros; anual antes de mensal e
distância dentro de cada grupo; assinatura vencida, inadimplente ou inexistente sem selo e fora
da lista; endereço comercial visível na oportunidade aberta e bloqueado na encerrada; nenhuma
coluna de endereço residencial ou nascimento nas saídas; lojas e motoboys sem coordenada; acesso
cruzado entre contas; anonimização; rollback com dados.

**Não testado ainda (depende da migration aplicada):** as telas reais com mapa contra o banco de
homologação, e a responsividade dessas telas com dados reais. O layout usa a mesma grade
(`minmax(0,1fr)`) validada a 320 px na demonstração.

## 7. Dependências e custos

- **Nenhuma dependência nova, nenhuma chave, nenhum serviço contratado.** Custo atual: zero.
- Mapa esquemático próprio (sem tiles). Opções com ruas, se aprovadas no futuro:

| Opção | Chave | Custo | Observação |
|---|---|---|---|
| MapLibre + OpenFreeMap | Não | Zero | "as-is", sem SLA; nova dependência (`maplibre-gl`, ~800 KB) |
| Leaflet + `tile.openstreetmap.org` | Não | Zero | A política da OSMF proíbe uso pesado: app de produção usando o servidor padrão conta como uso pesado. **Não recomendado.** |
| Google Maps JavaScript | Sim | Pago acima da faixa gratuita mensal | — |

- Coordenadas: IBGE (Malha de Bairros, Censo 2022) é gratuito; Nominatim público aceita no máximo
  1 requisição/s, desencoraja lote e exige cache e identificação — serve para geocodificar o
  endereço comercial **aos poucos**, nunca em massa.

## 8. Lacunas de cobertura geográfica

- **A tabela de centroides nasce vazia.** Sem importação, nenhum marcador aparece e todas as
  distâncias ficam "indisponíveis"; listas, filtros, selo e ranking anual → mensal funcionam.
- IBGE só cobre bairros **oficialmente instituídos**. A cidade de São Paulo (organizada em
  distritos) e muitas outras ficam sem cobertura nessa fonte.
- Nomes de bairro digitados livremente: só casam com o centroide quando a forma normalizada é igual
  (sem acento e sem maiúsculas). "Jd. Paulista" ≠ "Jardim Paulista".
- Geocodificação do endereço comercial: o banco está pronto (fila `stores_pending_geocode`, gravação
  com impressão digital), mas **não existe worker**. `private` não é exposto pela API, e um worker
  precisaria de uma credencial de servidor nova (decisão pendente). Até lá, a loja usa o centroide
  do bairro.
- Importação de centroides: operação administrativa única, preparada fora do app e executada por
  `private.upsert_neighborhood_centroid` (service_role), registrando a fonte (`ibge_censo_2022`,
  `osm` ou `manual_admin`). Não foi feita.

## 9. Aplicação e rollback

**Pré-requisitos:** autorização específica; somente o projeto DESENROLA-TESTE
(`julwgbkyqgnwybygjpsd`), que é **compartilhado com a produção**; horário de pouco uso.

1. **Backup lógico dirigido** (feito por quem tem a senha do banco; nunca pedida em mensagem):
   `pg_dump` (ou `supabase db dump`) do esquema completo e dos dados de `public.stores`,
   `public.store_private`, `public.courier_profiles` e `public.opportunities`, guardado fora do
   repositório (contém dados pessoais). Conferir que o arquivo abre (`pg_restore --list`).
   Confirmar também, no painel, se existe backup diário ou PITR, sabendo que **restaurar o banco
   inteiro apagaria escritas da produção** feitas depois do backup (ver §10).
2. Aplicar **só** este arquivo, **numa transação**: `supabase db push` (cada migration já roda em
   transação) depois de mover o arquivo para `supabase/migrations/`, ou, no SQL Editor, o conteúdo
   entre `begin;` e `commit;`. O arquivo define `lock_timeout = 5s` e `statement_timeout = 120s`:
   se a produção estiver segurando bloqueios, a migration desiste e desfaz tudo.
3. Conferir: as 3 RPCs existem; `anon` não executa nenhuma; tabelas novas com RLS ligada; uma
   edição normal de loja e de perfil de motoboy continua funcionando.
4. Regenerar `src/lib/supabase/database.types.ts` e trocar o `rpc`/`from` sem tipo de
   `geo-rpc.ts` pelos tipados (o comportamento não muda).
5. Validar em homologação, em leitura: busca de lojas (mapa, selo, ordem), raio do lojista,
   endereço no detalhe da vaga, retirada e bairros atendidos com as contas de teste.
6. Importar centroides de um conjunto pequeno e conhecido de bairros e validar as distâncias.

**Reversão, do menos ao mais drástico** (todos transacionais e testados com dados):
1. **Desligar sem perda de dados:** `supabase/proposals/rollback/20261217000100_geo_ranking.disable.sql`
   revoga o acesso às 3 RPCs, à tabela de retiradas e à gravação de bairros atendidos. A aplicação
   trata "permission denied" como recurso indisponível e volta ao comportamento anterior. Estrutura
   e dados ficam. Religar: `…enable.sql`.
2. **Remover a estrutura:** `…down.sql` primeiro **arquiva** bairros atendidos, retiradas,
   coordenadas e centroides em `geo_rollback_archive` (retrato com data e hora, sem acesso pela API)
   e depois remove funções, gatilhos, tabelas e a coluna. O catálogo de `public`/`private` volta
   exatamente ao estado anterior. Idempotente. Apagar o arquivo é decisão separada (contém endereços).
3. **Código:** reverter o commit. Sem o código novo, a migration não é usada pela aplicação.

A ordem entre código e banco não importa: o código funciona com ou sem a migration.

## 10. Revisão final de segurança (banco compartilhado com a produção)

**10.1 Impacto sobre funções e escritas existentes**
- Nenhuma função, política ou GRANT existente é alterado. A suíte de RLS atual passa inteira com a
  migration (418/418) e sem ela (417/417).
- A migration **mexe em tabelas usadas pela produção**:
  - `courier_profiles`: coluna nova com padrão `'{}'`, sem reescrever a tabela, e um CHECK.
  - `stores` e `store_private`: um gatilho `AFTER` em cada.
  - `opportunities`: referenciada por chave estrangeira.

  Os bloqueios são curtos e limitados por `lock_timeout`.
- **Achado e corrigido:** o CHECK roda com os privilégios de quem grava. Sem um GRANT a
  `service_role`, qualquer escrita do servidor em `courier_profiles` passaria a falhar
  (`permission denied for function valid_neighborhood_list`). Isso importa porque não sabemos se a
  proposta 12 (`service_role` sem DML) está aplicada. Comprovado por controle negativo e corrigido.
- Os gatilhos são `SECURITY DEFINER` com `search_path` vazio e só apagam dados derivados
  (coordenada e retiradas). Testados em criação, edição e anonimização de loja.
- **Código publicado antes da migration:** só o cadastro de endereço comercial (rua, número,
  complemento, CEP) passa a gravar em colunas que já existem e já tinham GRANT. Nada mais muda
  para a produção, que é publicada a partir da `main`.

**10.2 Backup restaurável**
- **Não verificado daqui**: não tenho acesso ao painel e não devo acessar o banco. Confirmar no
  painel se há backup diário ou PITR e de quando é o último.
- Num banco compartilhado, **restaurar o projeto inteiro não é um rollback aceitável**: descartaria
  cadastros, pagamentos e oportunidades da produção feitos depois do backup. O caminho de reversão
  são os scripts da §9. O backup lógico dirigido (passo 1) serve para recuperar tabela por tabela.

**10.3 Rollback sem perda desnecessária de dados**
- Primeira resposta: **desligar** (nenhum dado apagado). Remoção só se for preciso, e ela arquiva
  antes de remover. Os dados existentes antes da migration nunca são tocados por nenhum dos
  scripts (testado: lojas, oportunidades e perfis preservados).

**10.4 Exposição das novas funções**
- As 3 RPCs são `SECURITY DEFINER`, com `search_path` vazio e sem `EXECUTE` para `anon`. As
  funções de `private` não são expostas pela API. Tabelas novas: sem acesso, exceto
  `opportunity_pickups` (RLS: só o dono).
- **Achado e corrigido:** a busca de lojas calculava a distância até o endereço geocodificado.
  Trocando o próprio bairro e repetindo a busca, um motoboy poderia triangular o endereço de
  **lojas sem oportunidade aberta** (endereço não público). Agora a distância é de centroide a
  centroide. Teste dedicado.
- **Riscos residuais, aceitos pela regra aprovada:**
  - Qualquer motoboy ativo pode listar o endereço comercial de **todas** as lojas com oportunidade
    aberta, chamando a RPC para cada vaga pública. Não há limite de taxa.
  - Lojistas também veem o selo anual de concorrentes.
  - MEI que usa a casa como endereço comercial passaria a expor a casa: o formulário avisa que o
    endereço aparece no detalhe das vagas abertas, e o campo é opcional.
- **Texto livre em bairros atendidos:** permite digitar um telefone, contornando o registro de
  contato. É o mesmo risco que já existe em nome de exibição e habilidades. Sem bloqueio no banco
  (a validação por classe de caracteres depende da configuração regional do servidor). Fica
  para moderação.
