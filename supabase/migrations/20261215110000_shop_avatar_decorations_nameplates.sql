-- Add two independent cosmetic slots without changing existing shop inventory.
alter table public.shop_catalog
  drop constraint if exists shop_catalog_category_check;
alter table public.shop_catalog
  add constraint shop_catalog_category_check
  check (category = any (array[
    'web_skin'::text,
    'animated_avatar'::text,
    'name_frame'::text,
    'avatar_decoration'::text,
    'nameplate'::text
  ]));

alter table public.shop_catalog
  drop constraint if exists shop_catalog_slot_key_check;
alter table public.shop_catalog
  add constraint shop_catalog_slot_key_check
  check (slot_key = any (array[
    'web_skin'::text,
    'animated_avatar'::text,
    'name_frame'::text,
    'avatar_decoration'::text,
    'nameplate'::text
  ]));

alter table public.student_shop_equipped
  drop constraint if exists student_shop_equipped_slot_key_check;
alter table public.student_shop_equipped
  add constraint student_shop_equipped_slot_key_check
  check (slot_key = any (array[
    'web_skin'::text,
    'animated_avatar'::text,
    'name_frame'::text,
    'avatar_decoration'::text,
    'nameplate'::text
  ]));

create or replace function public.shop_unequip_item(p_slot_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  if p_slot_key not in (
    'web_skin',
    'animated_avatar',
    'name_frame',
    'avatar_decoration',
    'nameplate'
  ) then
    raise exception 'INVALID_SLOT';
  end if;

  delete from public.student_shop_equipped
  where user_id = v_uid and slot_key = p_slot_key;

  return jsonb_build_object('ok', true, 'slot_key', p_slot_key);
end;
$function$;

revoke all on function public.shop_unequip_item(text) from public;
revoke all on function public.shop_unequip_item(text) from anon;
grant execute on function public.shop_unequip_item(text) to authenticated;

create or replace function public.shop_admin_add_cosmetic(
  p_item_id text,
  p_category text,
  p_name text,
  p_description text,
  p_asset_url text,
  p_price integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_item_id text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_item_id, '')));
  v_category text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_category, '')));
  v_name text := pg_catalog.btrim(coalesce(p_name, ''));
  v_description text := pg_catalog.btrim(coalesce(p_description, ''));
  v_asset_url text := pg_catalog.btrim(coalesce(p_asset_url, ''));
  v_next_order integer;
begin
  if v_uid is distinct from 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid then
    raise exception 'ADMIN_ONLY';
  end if;

  if v_category not in ('avatar_decoration', 'nameplate') then
    raise exception 'INVALID_COSMETIC_CATEGORY';
  end if;

  if v_item_id !~ '^cosmetic-(avatar-decoration|nameplate)-[a-z0-9-]{2,44}$' then
    raise exception 'INVALID_ITEM_ID';
  end if;

  if pg_catalog.length(v_name) < 2 or pg_catalog.length(v_name) > 48 then
    raise exception 'INVALID_COSMETIC_NAME';
  end if;

  if p_price is null or p_price < 1 or p_price > 5000 then
    raise exception 'INVALID_ITEM_PRICE';
  end if;

  if pg_catalog.length(v_description) > 180 then
    raise exception 'COSMETIC_DESCRIPTION_TOO_LONG';
  end if;

  if pg_catalog.length(v_asset_url) > 1200
     or v_asset_url !~* '^https://[^[:space:]]+[.](gif|webp|apng|png|svg|jpe?g|webm|mp4)([?#][^[:space:]]*)?$' then
    raise exception 'INVALID_COSMETIC_URL';
  end if;

  if exists (
    select 1 from public.shop_catalog c where c.item_id = v_item_id
  ) then
    raise exception 'ITEM_ID_EXISTS';
  end if;

  select coalesce(max(c.sort_order), 0) + 1
    into v_next_order
  from public.shop_catalog c;

  insert into public.shop_catalog (
    item_id, category, slot_key, name, description, price, rarity,
    asset_url, web_skin_key, animation_key, frame_key, is_active, sort_order
  )
  values (
    v_item_id, v_category, v_category, v_name, v_description, p_price, 'epic',
    v_asset_url, null, null, null, true, v_next_order
  );

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'item_id', v_item_id,
    'category', v_category,
    'name', v_name,
    'price', p_price,
    'asset_url', v_asset_url
  );
end;
$function$;

revoke all on function public.shop_admin_add_cosmetic(text, text, text, text, text, integer) from public;
revoke all on function public.shop_admin_add_cosmetic(text, text, text, text, text, integer) from anon;
grant execute on function public.shop_admin_add_cosmetic(text, text, text, text, text, integer) to authenticated;

create or replace function public.shop_admin_update_cosmetic_asset(
  p_item_id text,
  p_asset_url text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_asset_url text := pg_catalog.btrim(coalesce(p_asset_url, ''));
  v_name text;
  v_category text;
begin
  if v_uid is distinct from 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid then
    raise exception 'ADMIN_ONLY';
  end if;

  if p_item_id is null or pg_catalog.length(pg_catalog.btrim(p_item_id)) = 0 then
    raise exception 'ITEM_REQUIRED';
  end if;

  if pg_catalog.length(v_asset_url) > 1200
     or v_asset_url !~* '^https://[^[:space:]]+[.](gif|webp|apng|png|svg|jpe?g|webm|mp4)([?#][^[:space:]]*)?$' then
    raise exception 'INVALID_COSMETIC_URL';
  end if;

  update public.shop_catalog
     set asset_url = v_asset_url
   where item_id = p_item_id
     and category in ('animated_avatar', 'avatar_decoration', 'nameplate')
     and slot_key = category
   returning name, category into v_name, v_category;

  if not found then
    raise exception 'COSMETIC_NOT_FOUND';
  end if;

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'item_id', p_item_id,
    'category', v_category,
    'name', v_name,
    'asset_url', v_asset_url
  );
end;
$function$;

revoke all on function public.shop_admin_update_cosmetic_asset(text, text) from public;
revoke all on function public.shop_admin_update_cosmetic_asset(text, text) from anon;
grant execute on function public.shop_admin_update_cosmetic_asset(text, text) to authenticated;

comment on function public.shop_admin_add_cosmetic(text, text, text, text, text, integer) is
  'Admin-only catalog insertion for Avatar Decorations and Nameplates. URLs are HTTPS asset links.';
comment on function public.shop_admin_update_cosmetic_asset(text, text) is
  'Admin-only asset URL updater for animated avatars, Avatar Decorations and Nameplates.';
