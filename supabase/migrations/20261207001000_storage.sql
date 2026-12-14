-- =====================================================================
-- 1000 | Storage: buckets privados; leitura somente de arquivos
-- REFERENCIADOS e VISÍVEIS; escrita somente na pasta do dono.
--   courier-photos/{profile_id}/{uuid}.{jpg|jpeg|png|webp}
--   store-media/{store_id}/{uuid}.{jpg|jpeg|png|webp}
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('courier-photos', 'courier-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('store-media',    'store-media',    false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Foto de motoboy legível por terceiros: é a foto ATUAL de um motoboy ATIVO
-- e quem lê tem acesso pago (mesma regra do perfil).
create function private.courier_photo_readable(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.viewer_has_paid_access()
     and exists (
       select 1 from public.courier_profiles c
       join public.profiles p on p.id = c.user_id and p.status = 'ativo'
       where c.photo_path = p_name
     )
$$;

-- Mídia de loja legível publicamente: logo ou foto cadastrada de loja pública.
create function private.store_media_readable(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.stores s where s.logo_path = p_name and private.store_is_public(s.id))
      or exists (select 1 from public.store_photos f where f.storage_path = p_name and private.store_is_public(f.store_id))
$$;

-- Pasta pertence a uma loja (não excluída) do usuário atual.
create function private.owns_store_folder(p_folder text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_app_role() = 'lojista'
     and exists (
       select 1 from public.stores
       where id::text = p_folder and owner_id = private.current_profile_id() and deleted_at is null
     )
$$;

revoke execute on function private.courier_photo_readable(text), private.store_media_readable(text),
  private.owns_store_folder(text) from public, anon, authenticated;
grant execute on function private.store_media_readable(text) to anon, authenticated;
grant execute on function private.courier_photo_readable(text), private.owns_store_folder(text) to authenticated;
grant execute on function private.courier_photo_readable(text), private.store_media_readable(text),
  private.owns_store_folder(text) to service_role;

-- courier-photos
create policy courier_photos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'courier-photos' and (
      (storage.foldername(name))[1] = (select private.current_profile_id())::text
      or (select private.is_admin())
      or private.courier_photo_readable(name)
    )
  );
create policy courier_photos_insert_own on storage.objects for insert to authenticated
  with check (
    bucket_id = 'courier-photos'
    and (storage.foldername(name))[1] = (select private.current_profile_id())::text
    and (select private.current_app_role()) = 'motoboy'
  );
create policy courier_photos_update_own on storage.objects for update to authenticated
  using (bucket_id = 'courier-photos' and (storage.foldername(name))[1] = (select private.current_profile_id())::text)
  with check (bucket_id = 'courier-photos' and (storage.foldername(name))[1] = (select private.current_profile_id())::text);
create policy courier_photos_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'courier-photos' and (storage.foldername(name))[1] = (select private.current_profile_id())::text);

-- store-media
create policy store_media_select_anon on storage.objects for select to anon
  using (bucket_id = 'store-media' and private.store_media_readable(name));
create policy store_media_select on storage.objects for select to authenticated
  using (
    bucket_id = 'store-media' and (
      private.store_media_readable(name)
      or private.owns_store_folder((storage.foldername(name))[1])
      or (select private.is_admin())
    )
  );
create policy store_media_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'store-media' and private.owns_store_folder((storage.foldername(name))[1])
              and not private.has_open_deletion_request((select private.current_profile_id())));
create policy store_media_update_own on storage.objects for update to authenticated
  using (bucket_id = 'store-media' and private.owns_store_folder((storage.foldername(name))[1])
              and not private.has_open_deletion_request((select private.current_profile_id())))
  with check (bucket_id = 'store-media' and private.owns_store_folder((storage.foldername(name))[1])
              and not private.has_open_deletion_request((select private.current_profile_id())));
create policy store_media_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'store-media' and private.owns_store_folder((storage.foldername(name))[1])
              and not private.has_open_deletion_request((select private.current_profile_id())));
