-- RELIGA o que 20261217000100_geo_ranking.disable.sql desligou (mesmos GRANTs da migration).
begin;
set local lock_timeout = '5s';

grant execute on function
  public.search_couriers_nearby(uuid, double precision, integer),
  public.search_stores_ranked(text, text, text[], boolean, boolean, integer, integer),
  public.get_opportunity_address(uuid)
to authenticated;

grant select, delete on public.opportunity_pickups to authenticated;
grant insert (opportunity_id, pickup_address) on public.opportunity_pickups to authenticated;
grant update (pickup_address) on public.opportunity_pickups to authenticated;
grant insert (served_neighborhoods), update (served_neighborhoods) on public.courier_profiles to authenticated;

commit;
