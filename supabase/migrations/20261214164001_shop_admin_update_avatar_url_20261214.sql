create or replace function public.shop_admin_update_avatar_url(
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
begin
  if v_uid is distinct from 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid then
    raise exception 'ADMIN_ONLY';
  end if;

  if p_item_id is null or pg_catalog.length(pg_catalog.btrim(p_item_id)) = 0 then
    raise exception 'ITEM_REQUIRED';
  end if;

  if pg_catalog.length(v_asset_url) > 1200
     or v_asset_url !~* '^https://[^[:space:]]+\.(gif|webp|apng|png|svg)([?#][^[:space:]]*)?$' then
    raise exception 'INVALID_AVATAR_URL';
  end if;

  update public.shop_catalog
     set asset_url = v_asset_url
   where item_id = p_item_id
     and category = 'animated_avatar'
     and slot_key = 'animated_avatar'
   returning name into v_name;

  if not found then
    raise exception 'AVATAR_NOT_FOUND';
  end if;

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'item_id', p_item_id,
    'name', v_name,
    'asset_url', v_asset_url
  );
end;
$function$;

revoke all on function public.shop_admin_update_avatar_url(text, text) from public;
revoke all on function public.shop_admin_update_avatar_url(text, text) from anon;
grant execute on function public.shop_admin_update_avatar_url(text, text) to authenticated;
