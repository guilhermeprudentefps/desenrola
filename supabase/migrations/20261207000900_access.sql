-- =====================================================================
-- 0900 | Acesso: RPCs de leitura, views públicas, privilégios e RLS
-- Segurança na tabela-base (GRANT por coluna + RLS). Views são apenas
-- apresentação (security_invoker), nunca barreira de segurança.
-- RLS já foi habilitada na criação de cada tabela.
-- =====================================================================

-- RPCs de leitura -------------------------------------------------------------
-- Busca de motoboys: funcionalidade PAGA. Nunca devolve data de nascimento.
create function public.search_couriers(
  p_state           text,
  p_city            text,
  p_neighborhood    text default null,
  p_only_available  boolean default false,
  p_limit           integer default 20,
  p_offset          integer default 0
)
returns table (
  user_id uuid, display_name text, age integer, photo_path text, skills text[],
  state text, city text, neighborhood text, is_available boolean,
  availability_changed_at timestamptz, has_phone boolean, has_whatsapp boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (private.viewer_has_paid_access() or private.is_admin()) then
    raise exception 'Assinatura ativa necessária' using errcode = '42501';
  end if;
  return query
    select c.user_id, c.display_name, private.age_years(cp.birth_date), c.photo_path, c.skills,
           c.state, c.city, c.neighborhood, c.is_available, c.availability_changed_at,
           c.show_phone, c.show_whatsapp
    from public.courier_profiles c
    join public.profiles p on p.id = c.user_id and p.status = 'ativo'
    left join public.courier_private cp on cp.user_id = c.user_id
    where c.state = upper(p_state)
      and c.city_key = private.normalize_text(p_city)
      and (p_neighborhood is null or c.neighborhood_key = private.normalize_text(p_neighborhood))
      and (not coalesce(p_only_available, false) or c.is_available)
    order by c.is_available desc, c.availability_changed_at desc, c.user_id
    limit least(greatest(coalesce(p_limit, 20), 1), 50)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create function public.get_courier_card(p_user_id uuid)
returns table (
  user_id uuid, display_name text, age integer, photo_path text, skills text[],
  state text, city text, neighborhood text, is_available boolean,
  availability_changed_at timestamptz, has_phone boolean, has_whatsapp boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (private.viewer_has_paid_access() or private.is_admin() or p_user_id = private.current_profile_id()) then
    raise exception 'Assinatura ativa necessária' using errcode = '42501';
  end if;
  return query
    select c.user_id, c.display_name, private.age_years(cp.birth_date), c.photo_path, c.skills,
           c.state, c.city, c.neighborhood, c.is_available, c.availability_changed_at,
           c.show_phone, c.show_whatsapp
    from public.courier_profiles c
    join public.profiles p on p.id = c.user_id and p.status = 'ativo'
    left join public.courier_private cp on cp.user_id = c.user_id
    where c.user_id = p_user_id;
end;
$$;

-- Lojas do usuário com todas as colunas (inclui excluídas, para regularização/histórico).
create function public.list_my_stores()
returns setof public.stores
language sql
stable
security definer
set search_path = ''
as $$
  select s.* from public.stores s
  where s.owner_id = private.current_profile_id()
  order by s.created_at
$$;

-- Views públicas (colunas explícitas; status inequívoco) -----------------------
create view public.public_stores
with (security_invoker = true) as
  select id, name, description, logo_path, state, city, neighborhood,
         is_searching, show_phone, show_whatsapp, created_at
  from public.stores;

create view public.public_opportunities
with (security_invoker = true) as
  select o.id, o.store_id, o.state, o.city, o.neighborhood, o.modality, o.shift,
         o.remuneration, o.pay_daily, o.pay_per_km, o.description, o.status,
         o.published_at, o.expires_at, o.closed_at, o.republished_from, o.root_opportunity_id,
         case when o.status = 'aberta' and o.expires_at is not null and o.expires_at <= now()
              then 'expirada'::public.opportunity_status else o.status end            as effective_status,
         (o.status = 'aberta' and (o.expires_at is null or o.expires_at > now()))   as is_available
  from public.opportunities o;

-- Privilégios: zera tudo e concede explicitamente ---------------------------
revoke all on all tables in schema public, private from anon, authenticated;
revoke all on all sequences in schema public, private from anon, authenticated;
revoke execute on all functions in schema public, private from public, anon, authenticated;

-- Funções usadas por políticas RLS
grant execute on function private.store_is_public(uuid) to anon, authenticated;
grant execute on function
  private.current_profile_id(),
  private.current_app_role(),
  private.is_admin(),
  private.owns_store(uuid),
  private.store_has_paid_access(uuid),
  private.viewer_has_paid_access(),
  private.has_open_deletion_request(uuid),
  private.normalize_text(text)                -- colunas geradas avaliadas na escrita
to authenticated;

-- RPCs públicas (lista fechada; 1100 acrescenta as de exclusão de conta)
grant execute on function
  public.request_contact(public.contact_target, uuid, public.contact_channel, public.contact_context, uuid, uuid),
  public.close_opportunity(uuid),
  public.request_recovery(uuid),
  public.search_couriers(text, text, text, boolean, integer, integer),
  public.get_courier_card(uuid),
  public.list_my_stores(),
  public.admin_set_account_status(uuid, public.account_status, text),
  public.admin_resolve_report(uuid, public.report_status, text),
  public.admin_resolve_payment_conflict(bigint, public.payment_status, text)
to authenticated;

-- Servidor (service_role) executa as funções internas.
grant execute on all functions in schema private, public to service_role;

-- Tabelas
grant select on public.plans, public.legal_document_versions to anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

grant select on public.courier_profiles to authenticated;
grant insert (user_id, display_name, photo_path, skills, state, city, neighborhood,
              is_available, show_phone, show_whatsapp) on public.courier_profiles to authenticated;
grant update (display_name, photo_path, skills, state, city, neighborhood,
              is_available, show_phone, show_whatsapp) on public.courier_profiles to authenticated;

grant select on public.courier_private to authenticated;
grant insert (user_id, birth_date) on public.courier_private to authenticated;
grant update (birth_date) on public.courier_private to authenticated;

grant select on public.terms_acceptances to authenticated;
grant insert (profile_id, document, version) on public.terms_acceptances to authenticated;

grant select on public.account_deletion_requests to authenticated;  -- RLS: somente admin

-- stores: colunas públicas apenas (owner_id, deleted_at, anonymized_at ficam ocultos; dono usa list_my_stores)
grant select (id, name, description, logo_path, state, city, neighborhood,
              is_searching, show_phone, show_whatsapp, created_at) on public.stores to anon, authenticated;
grant insert (owner_id, name, description, logo_path, state, city, neighborhood,
              is_searching, show_phone, show_whatsapp) on public.stores to authenticated;
grant update (name, description, logo_path, state, city, neighborhood,
              is_searching, show_phone, show_whatsapp) on public.stores to authenticated;

grant select on public.store_private to authenticated;
grant insert (store_id, phone, whatsapp, cnpj, street, street_number, complement, postal_code)
  on public.store_private to authenticated;
grant update (phone, whatsapp, cnpj, street, street_number, complement, postal_code)
  on public.store_private to authenticated;

grant select (id, store_id, storage_path, position) on public.store_photos to anon, authenticated;
grant insert (store_id, storage_path, position) on public.store_photos to authenticated;
grant update (position) on public.store_photos to authenticated;
grant delete on public.store_photos to authenticated;

grant select on public.subscriptions, public.payments, public.subscription_status_history to authenticated;
grant select on public.store_billing_coverage, public.subscription_conflicts, public.provider_action_requests,
  public.payment_conflicts to authenticated; -- RLS: admin

-- opportunities: sem created_by/updated_at
grant select (id, store_id, state, city, neighborhood, modality, shift, remuneration, pay_daily, pay_per_km,
              description, status, published_at, expires_at, closed_at, republished_from, root_opportunity_id)
  on public.opportunities to anon, authenticated;
grant insert (store_id, state, city, neighborhood, modality, shift, remuneration,
              pay_daily, pay_per_km, description, expires_at, republished_from) on public.opportunities to authenticated;
grant update (state, city, neighborhood, modality, shift, remuneration,
              pay_daily, pay_per_km, description, expires_at) on public.opportunities to authenticated;

grant select on public.public_stores, public.public_opportunities to anon, authenticated;

grant select on public.opportunity_revisions to authenticated;

grant select on public.interests to authenticated;
grant insert (store_id, courier_id, source_opportunity_id) on public.interests to authenticated;
grant update (removed_at) on public.interests to authenticated;

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

grant select on public.contact_events to authenticated;  -- RLS: admin

grant select on public.reports to authenticated;
grant insert (target_kind, target_courier_id, target_store_id, target_opportunity_id, reason)
  on public.reports to authenticated;
grant select on public.report_moderation to authenticated;  -- RLS: admin

grant select on public.audit_logs to authenticated;  -- RLS: admin

-- Políticas ---------------------------------------------------------------------
-- Catálogos públicos
create policy plans_select on public.plans for select to anon, authenticated using (is_active);
create policy legal_versions_select on public.legal_document_versions for select to anon, authenticated using (true);

-- profiles (privado)
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select private.current_profile_id()) or (select private.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select private.current_profile_id()) and not private.has_open_deletion_request(id))
  with check (id = (select private.current_profile_id()));

-- account_deletion_requests (titular acompanha via RPC)
create policy deletion_requests_admin on public.account_deletion_requests for select to authenticated
  using ((select private.is_admin()));

-- courier_profiles: dono e admin. Lojistas leem via RPCs pagas.
create policy courier_profiles_select on public.courier_profiles for select to authenticated
  using (user_id = (select private.current_profile_id()) or (select private.is_admin()));
create policy courier_profiles_insert_own on public.courier_profiles for insert to authenticated
  with check (user_id = (select private.current_profile_id()) and (select private.current_app_role()) = 'motoboy');
create policy courier_profiles_update_own on public.courier_profiles for update to authenticated
  using (user_id = (select private.current_profile_id()))
  with check (user_id = (select private.current_profile_id()));

-- courier_private (data de nascimento): dono e admin
create policy courier_private_select on public.courier_private for select to authenticated
  using (user_id = (select private.current_profile_id()) or (select private.is_admin()));
create policy courier_private_insert_own on public.courier_private for insert to authenticated
  with check (user_id = (select private.current_profile_id()));
create policy courier_private_update_own on public.courier_private for update to authenticated
  using (user_id = (select private.current_profile_id()))
  with check (user_id = (select private.current_profile_id()));

-- terms_acceptances
create policy terms_select on public.terms_acceptances for select to authenticated
  using (profile_id = (select private.current_profile_id()) or (select private.is_admin()));
create policy terms_insert_own on public.terms_acceptances for insert to authenticated
  with check (profile_id = (select private.current_profile_id()));

-- stores
create policy stores_select_anon on public.stores for select to anon
  using (private.store_is_public(id));
create policy stores_select on public.stores for select to authenticated
  using (private.store_is_public(id) or owner_id = (select private.current_profile_id()) or (select private.is_admin()));
create policy stores_insert_own on public.stores for insert to authenticated
  with check (
    owner_id = (select private.current_profile_id())
    and (select private.current_app_role()) = 'lojista'
    and not private.has_open_deletion_request(owner_id)
  );
create policy stores_update_own on public.stores for update to authenticated
  using (private.owns_store(id) and not private.has_open_deletion_request(owner_id))
  with check (private.owns_store(id));

-- store_private: dono e admin
create policy store_private_select on public.store_private for select to authenticated
  using (private.owns_store(store_id) or (select private.is_admin()));
create policy store_private_insert_own on public.store_private for insert to authenticated
  with check (private.owns_store(store_id) and not private.has_open_deletion_request((select private.current_profile_id())));
create policy store_private_update_own on public.store_private for update to authenticated
  using (private.owns_store(store_id) and not private.has_open_deletion_request((select private.current_profile_id())))
  with check (private.owns_store(store_id));

-- store_photos
create policy store_photos_select_anon on public.store_photos for select to anon
  using (private.store_is_public(store_id));
create policy store_photos_select on public.store_photos for select to authenticated
  using (private.store_is_public(store_id) or private.owns_store(store_id) or (select private.is_admin()));
create policy store_photos_insert_own on public.store_photos for insert to authenticated
  with check (private.owns_store(store_id) and not private.has_open_deletion_request((select private.current_profile_id())));
create policy store_photos_update_own on public.store_photos for update to authenticated
  using (private.owns_store(store_id) and not private.has_open_deletion_request((select private.current_profile_id())))
  with check (private.owns_store(store_id));
create policy store_photos_delete_own on public.store_photos for delete to authenticated
  using (private.owns_store(store_id) and not private.has_open_deletion_request((select private.current_profile_id())));

-- Cobrança: titular lê o que é seu; dados internos só admin
create policy subscriptions_select on public.subscriptions for select to authenticated
  using (subscriber_id = (select private.current_profile_id()) or (select private.is_admin()));
create policy payments_select on public.payments for select to authenticated
  using (
    (select private.is_admin())
    or exists (select 1 from public.subscriptions s
               where s.id = subscription_id and s.subscriber_id = (select private.current_profile_id()))
  );
create policy subscription_history_select on public.subscription_status_history for select to authenticated
  using (
    (select private.is_admin())
    or exists (select 1 from public.subscriptions s
               where s.id = subscription_id and s.subscriber_id = (select private.current_profile_id()))
  );
create policy coverage_admin on public.store_billing_coverage for select to authenticated using ((select private.is_admin()));
create policy conflicts_admin on public.subscription_conflicts for select to authenticated using ((select private.is_admin()));
create policy provider_actions_admin on public.provider_action_requests for select to authenticated using ((select private.is_admin()));
create policy payment_conflicts_admin on public.payment_conflicts for select to authenticated using ((select private.is_admin()));
-- payment_provider_events e provider_event_applications: sem política e sem grant (somente service_role).

-- opportunities: aberta exibida a terceiros SOMENTE se de fato disponível
create policy opportunities_select_anon on public.opportunities for select to anon
  using (private.store_is_public(store_id) and status = 'aberta' and (expires_at is null or expires_at > now()));
create policy opportunities_select on public.opportunities for select to authenticated
  using (
    (private.store_is_public(store_id) and (status <> 'aberta' or expires_at is null or expires_at > now()))
    or private.owns_store(store_id)
    or (select private.is_admin())
  );
-- Publicar/republicar/editar: dono com acesso pago (sem carência; bloqueado com exclusão em andamento)
create policy opportunities_insert_paid on public.opportunities for insert to authenticated
  with check (private.owns_store(store_id) and private.store_has_paid_access(store_id));
create policy opportunities_update_paid on public.opportunities for update to authenticated
  using (private.owns_store(store_id) and private.store_has_paid_access(store_id))
  with check (private.owns_store(store_id) and private.store_has_paid_access(store_id));

create policy opportunity_revisions_select on public.opportunity_revisions for select to authenticated
  using (
    (select private.is_admin())
    or exists (select 1 from public.opportunities o where o.id = opportunity_id and private.owns_store(o.store_id))
  );

-- interests: fila do lojista exige assinatura válida
create policy interests_select on public.interests for select to authenticated
  using (
    courier_id = (select private.current_profile_id())
    or (private.owns_store(store_id) and private.store_has_paid_access(store_id))
    or (select private.is_admin())
  );
create policy interests_insert_own on public.interests for insert to authenticated
  with check (
    courier_id = (select private.current_profile_id())
    and (select private.current_app_role()) = 'motoboy'
    and private.store_is_public(store_id)
  );
create policy interests_leave_own on public.interests for update to authenticated
  using (courier_id = (select private.current_profile_id()) and removed_at is null)
  with check (courier_id = (select private.current_profile_id()) and removed_at is not null);

-- notifications
create policy notifications_select_own on public.notifications for select to authenticated
  using (recipient_id = (select private.current_profile_id()));
create policy notifications_mark_read_own on public.notifications for update to authenticated
  using (recipient_id = (select private.current_profile_id()))
  with check (recipient_id = (select private.current_profile_id()));

-- contact_events (inserção só via request_contact)
create policy contact_events_admin on public.contact_events for select to authenticated
  using ((select private.is_admin()));

-- reports / moderação / auditoria
create policy reports_select on public.reports for select to authenticated
  using (reporter_id = (select private.current_profile_id()) or (select private.is_admin()));
create policy reports_insert_own on public.reports for insert to authenticated
  with check (reporter_id = (select private.current_profile_id()) and (select private.current_app_role()) is not null);
create policy report_moderation_admin on public.report_moderation for select to authenticated
  using ((select private.is_admin()));
create policy audit_logs_admin on public.audit_logs for select to authenticated
  using ((select private.is_admin()));
