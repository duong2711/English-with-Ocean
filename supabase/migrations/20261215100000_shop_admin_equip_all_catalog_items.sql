-- Let the trusted shop administrator equip catalog items without purchasing them.
-- Learners must still own an item before the equip RPC accepts it.
-- Equipped cosmetics reference the catalog item, not the learner inventory row,
-- so an administrator can equip an item without creating fake ownership.
alter table public.student_shop_equipped
  drop constraint if exists student_shop_equipped_owned_item_fkey;

alter table public.student_shop_equipped
  add constraint student_shop_equipped_item_catalog_fkey
  foreign key (item_id)
  references public.shop_catalog(item_id)
  on delete cascade;

comment on constraint student_shop_equipped_item_catalog_fkey
  on public.student_shop_equipped is
  'Equipped items must exist in the catalog; shop_equip_item enforces inventory ownership for learners and allows the trusted administrator to equip any catalog item.';

create or replace function public.shop_equip_item(p_item_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_slot text;
  v_is_admin boolean;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  v_is_admin := v_uid = 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid;

  select c.slot_key
    into v_slot
  from public.shop_catalog c
  where c.item_id = p_item_id
    and (
      v_is_admin
      or exists (
        select 1
        from public.student_shop_inventory i
        where i.user_id = v_uid
          and i.item_id = c.item_id
      )
    );

  if not found then
    if v_is_admin then
      raise exception 'ITEM_NOT_FOUND';
    else
      raise exception 'ITEM_NOT_OWNED';
    end if;
  end if;

  insert into public.student_shop_equipped(user_id, slot_key, item_id, updated_at)
  values (v_uid, v_slot, p_item_id, now())
  on conflict (user_id, slot_key)
  do update set item_id = excluded.item_id, updated_at = now();

  return jsonb_build_object(
    'ok', true,
    'slot_key', v_slot,
    'item_id', p_item_id,
    'admin_free_equip', v_is_admin
  );
end;
$function$;

create or replace function public.shop_admin_manage_item(
  p_item_id text,
  p_action text,
  p_adjustments jsonb default null::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_fit text;
  v_scale numeric;
  v_x numeric;
  v_y numeric;
  v_brightness numeric;
  v_contrast numeric;
  v_saturation numeric;
  v_rotation numeric;
  v_adjustments jsonb;
  v_name text;
  v_active boolean;
  v_deleted_inventory integer := 0;
  v_deleted_equipped integer := 0;
  v_preserved_transactions integer := 0;
begin
  if v_uid is distinct from 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid then
    raise exception 'ADMIN_ONLY';
  end if;

  if p_item_id is null or pg_catalog.length(pg_catalog.btrim(p_item_id)) = 0 then
    raise exception 'ITEM_REQUIRED';
  end if;

  if p_action = 'hide' then
    update public.shop_catalog
       set is_active = false
     where item_id = p_item_id
     returning name, is_active into v_name, v_active;
    if not found then raise exception 'ITEM_NOT_FOUND'; end if;
    return pg_catalog.jsonb_build_object('ok', true, 'item_id', p_item_id, 'name', v_name, 'is_active', v_active);

  elsif p_action = 'restore' then
    update public.shop_catalog
       set is_active = true
     where item_id = p_item_id
     returning name, is_active into v_name, v_active;
    if not found then raise exception 'ITEM_NOT_FOUND'; end if;
    return pg_catalog.jsonb_build_object('ok', true, 'item_id', p_item_id, 'name', v_name, 'is_active', v_active);

  elsif p_action = 'adjust' then
    if p_adjustments is null or pg_catalog.jsonb_typeof(p_adjustments) <> 'object' then
      raise exception 'INVALID_IMAGE_ADJUSTMENTS';
    end if;

    v_fit := coalesce(p_adjustments->>'fit', 'contain');
    v_scale := coalesce((p_adjustments->>'scale')::numeric, 1);
    v_x := coalesce((p_adjustments->>'x')::numeric, 0);
    v_y := coalesce((p_adjustments->>'y')::numeric, 0);
    v_brightness := coalesce((p_adjustments->>'brightness')::numeric, 100);
    v_contrast := coalesce((p_adjustments->>'contrast')::numeric, 100);
    v_saturation := coalesce((p_adjustments->>'saturation')::numeric, 100);
    v_rotation := coalesce((p_adjustments->>'rotation')::numeric, 0);

    if v_fit not in ('cover', 'contain')
       or v_scale < 1 or v_scale > 3
       or v_x < -50 or v_x > 50
       or v_y < -50 or v_y > 50
       or v_brightness < 50 or v_brightness > 150
       or v_contrast < 50 or v_contrast > 150
       or v_saturation < 0 or v_saturation > 200
       or v_rotation < -180 or v_rotation > 180 then
      raise exception 'INVALID_IMAGE_ADJUSTMENTS';
    end if;

    v_adjustments := pg_catalog.jsonb_build_object(
      'fit', v_fit,
      'scale', v_scale,
      'x', v_x,
      'y', v_y,
      'brightness', v_brightness,
      'contrast', v_contrast,
      'saturation', v_saturation,
      'rotation', v_rotation
    );

    update public.shop_catalog
       set image_adjustments = v_adjustments
     where item_id = p_item_id
       and asset_url is not null
     returning name into v_name;
    if not found then raise exception 'ITEM_HAS_NO_IMAGE'; end if;
    return pg_catalog.jsonb_build_object('ok', true, 'item_id', p_item_id, 'name', v_name, 'image_adjustments', v_adjustments);

  elsif p_action = 'delete' then
    select name into v_name
      from public.shop_catalog
     where item_id = p_item_id
     for update;
    if not found then raise exception 'ITEM_NOT_FOUND'; end if;

    select pg_catalog.count(*)::integer
      into v_preserved_transactions
      from public.student_shop_transactions
     where item_id = p_item_id;

    -- The equipped FK now targets the catalog, so explicitly remove equipped rows
    -- before inventory/catalog deletion. This preserves the old delete behavior.
    delete from public.student_shop_equipped
     where item_id = p_item_id;
    get diagnostics v_deleted_equipped = row_count;

    delete from public.student_shop_inventory
     where item_id = p_item_id;
    get diagnostics v_deleted_inventory = row_count;

    delete from public.shop_catalog
     where item_id = p_item_id;
    if not found then raise exception 'ITEM_NOT_FOUND'; end if;

    return pg_catalog.jsonb_build_object(
      'ok', true,
      'item_id', p_item_id,
      'name', v_name,
      'deleted', true,
      'deleted_inventory', v_deleted_inventory,
      'deleted_equipped', v_deleted_equipped,
      'purchase_records_preserved', v_preserved_transactions,
      'points_refunded', false
    );

  else
    raise exception 'INVALID_ITEM_ACTION';
  end if;
end;
$function$;
