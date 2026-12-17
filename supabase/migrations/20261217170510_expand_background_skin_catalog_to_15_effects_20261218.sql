with current_effects(item_id, name, description) as (
  values
    ('background-skin-galaxy-dream', 'Galaxy Dream', 'Các vì sao phát sáng tạo thành quỹ đạo trên nền vũ trụ.'),
    ('background-skin-sakura-moon', 'Sakura Moon', 'Những dải sáng hồng tím uốn lượn dịu như ánh trăng hoa anh đào.'),
    ('background-skin-neon-city', 'Neon City', 'Lưới neon xanh tím với các hạt sáng lao theo đường phối cảnh.'),
    ('background-skin-mystic-forest', 'Mystic Forest', 'Các đường địa hình xanh rêu chuyển động như bản đồ khu rừng.'),
    ('background-skin-ocean-depth', 'Ocean Depth', 'Những đường sóng xanh ngọc uốn lượn trong đại dương sâu.'),
    ('background-skin-cozy-library', 'Cozy Library', 'Các quả cầu sáng màu hổ phách trôi chậm trên nền ấm.'),
    ('background-skin-sky-islands', 'Sky Islands', 'Những tia sáng xanh trời dịu chuyển động qua nền đêm.'),
    ('background-skin-aurora-night', 'Aurora Night', 'Những con sóng cực quang xanh tím trôi trên nền đêm.')
)
update public.shop_catalog as catalog
set name = effects.name,
    description = effects.description,
    asset_url = null
from current_effects as effects
where catalog.item_id = effects.item_id
  and catalog.category = 'background_skin'
  and catalog.slot_key = 'background_skin';

with seed(sort_order, item_id, name, description, rarity) as (
  values
    (1, 'background-skin-digital-glitch', 'Digital Glitch', 'Ký tự số và biểu tượng neon nhấp nháy trên nền tối.', 'epic'),
    (2, 'background-skin-digital-rain', 'Digital Rain', 'Dòng ký tự Matrix xanh lá rơi liên tục.', 'epic'),
    (3, 'background-skin-fluid-morph', 'Fluid Morph', 'Các mảng màu xanh ngọc biến hình mềm mại.', 'rare'),
    (4, 'background-skin-glow-swirl', 'Glow Swirl', 'Hạt sáng vàng xanh xoáy thành dải như đom đóm.', 'rare'),
    (5, 'background-skin-gradient-slats', 'Gradient Slats', 'Dải màu đại dương trôi qua các thanh kính.', 'rare'),
    (6, 'background-skin-hexagon-wave', 'Hexagon Wave', 'Lưới lục giác xanh ngọc chuyển động theo sóng.', 'rare'),
    (7, 'background-skin-smoke-ring', 'Smoke Ring', 'Vòng sáng cực quang tỏa khói xanh tím.', 'epic')
)
insert into public.shop_catalog (
  item_id, category, slot_key, name, description, price, rarity,
  asset_url, web_skin_key, animation_key, frame_key, is_active, sort_order
)
select
  seed.item_id,
  'background_skin',
  'background_skin',
  seed.name,
  seed.description,
  150,
  seed.rarity,
  null,
  null,
  null,
  null,
  true,
  (select coalesce(max(c.sort_order), 0) from public.shop_catalog c) + seed.sort_order
from seed
on conflict (item_id) do nothing;
