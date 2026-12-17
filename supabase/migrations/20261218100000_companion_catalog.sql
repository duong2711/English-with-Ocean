-- Bạn đồng hành (Mèo, Ếch, Sói) bán ở Cửa hàng điểm chăm chỉ, 200 điểm/con.
-- Ô trang bị riêng "companion": thay con cú ở trang chủ, không đụng các ô khác.
begin;

alter table public.shop_catalog
  drop constraint if exists shop_catalog_category_check;
alter table public.shop_catalog
  add constraint shop_catalog_category_check
  check (category = any (array[
    'web_skin'::text,'animated_avatar'::text,'name_frame'::text,
    'avatar_decoration'::text,'nameplate'::text,'background_skin'::text,
    'companion'::text
  ]));

alter table public.shop_catalog
  drop constraint if exists shop_catalog_slot_key_check;
alter table public.shop_catalog
  add constraint shop_catalog_slot_key_check
  check (slot_key = any (array[
    'web_skin'::text,'animated_avatar'::text,'name_frame'::text,
    'avatar_decoration'::text,'nameplate'::text,'background_skin'::text,
    'companion'::text
  ]));

alter table public.student_shop_equipped
  drop constraint if exists student_shop_equipped_slot_key_check;
alter table public.student_shop_equipped
  add constraint student_shop_equipped_slot_key_check
  check (slot_key = any (array[
    'web_skin'::text,'animated_avatar'::text,'name_frame'::text,
    'avatar_decoration'::text,'nameplate'::text,'background_skin'::text,
    'companion'::text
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
  if p_slot_key is null or p_slot_key not in (
    'web_skin','animated_avatar','name_frame',
    'avatar_decoration','nameplate','background_skin','companion'
  ) then
    raise exception 'INVALID_SLOT';
  end if;
  delete from public.student_shop_equipped
  where user_id = v_uid and slot_key = p_slot_key;
  return pg_catalog.jsonb_build_object('ok', true, 'slot_key', p_slot_key);
end;
$function$;

revoke all on function public.shop_unequip_item(text) from public;
revoke all on function public.shop_unequip_item(text) from anon;
grant execute on function public.shop_unequip_item(text) to authenticated;

insert into public.shop_catalog (
  item_id,category,slot_key,name,description,price,rarity,
  asset_url,web_skin_key,animation_key,frame_key,is_active,sort_order
)
select seed.item_id,'companion','companion',seed.name,seed.description,
  200,'epic',null,null,null,null,true,
  coalesce((select max(c.sort_order) from public.shop_catalog c),0)
    + row_number() over (order by seed.sort_order)
from (values
  (1,'companion-cat','Mèo Mochi','Chú mèo cam tinh nghịch: vẫy đuôi, ngoáy tai, mắt nhìn theo con trỏ và cổ vũ em học mỗi ngày.'),
  (2,'companion-frog','Ếch Bống','Chú ếch xanh hay nhảy: phồng má kêu ộp ộp, nhảy mừng khi em hoàn thành việc hôm nay.'),
  (3,'companion-wolf','Sói Luna','Cô sói quàng khăn đỏ: vẫy đuôi, hú lên khi em xong bài và luôn dõi theo em học.')
) as seed(sort_order,item_id,name,description)
on conflict (item_id) do nothing;

commit;
