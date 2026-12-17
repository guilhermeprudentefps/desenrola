-- DESLIGAMENTO SEM PERDA DE DADOS da proposta 20261217000100_geo_ranking. NÃO APLICADO.
-- Primeira resposta a qualquer problema depois de aplicar a migration: corta o acesso dos
-- usuários às RPCs e à tabela nova, mas mantém estrutura e dados. A aplicação reconhece
-- "permission denied" como recurso indisponível e volta ao comportamento anterior (sem mapa,
-- sem selo, sem endereço). Religar: 20261217000100_geo_ranking.enable.sql.
-- Os gatilhos de integridade/LGPD continuam ativos (só apagam dados derivados).

begin;
set local lock_timeout = '5s';

revoke execute on function
  public.search_couriers_nearby(uuid, double precision, integer),
  public.search_stores_ranked(text, text, text[], boolean, boolean, integer, integer),
  public.get_opportunity_address(uuid)
from authenticated;

revoke select, insert, update, delete on public.opportunity_pickups from authenticated;
revoke insert (served_neighborhoods), update (served_neighborhoods) on public.courier_profiles from authenticated;

commit;
