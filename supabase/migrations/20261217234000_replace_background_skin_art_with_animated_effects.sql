-- Replace the old photo-oriented Background Skin labels with the matching
-- animated treatments from Niekes/beautiful-backgrounds.
-- Item IDs, asset_url fallbacks, prices, ownership and equipment remain unchanged.
begin;

update public.shop_catalog as catalog
set name = replacement.name,
    description = replacement.description
from (values
  ('background-skin-galaxy-dream', 'Galaxy Dream', 'Vệt sao và quỹ đạo ánh sáng chuyển động trên nền không gian sâu.'),
  ('background-skin-sakura-moon', 'Sakura Moon', 'Dải lụa ánh hồng tím chuyển động chậm, mềm và nhẹ.'),
  ('background-skin-neon-city', 'Neon City', 'Các đường ray neon xanh tím tạo chiều sâu công nghệ.'),
  ('background-skin-mystic-forest', 'Mystic Forest', 'Những đường nét địa hình xanh rêu uốn lượn nhẹ nhàng.'),
  ('background-skin-ocean-depth', 'Ocean Depth', 'Các dải sóng xanh ngọc và lam trôi chậm như dòng nước sâu.'),
  ('background-skin-cozy-library', 'Cozy Library', 'Những quầng sáng hổ phách ấm chuyển động dịu nhẹ.'),
  ('background-skin-sky-islands', 'Sky Islands', 'Các tia sáng xanh trời trôi ngang như nắng xuyên qua mây.'),
  ('background-skin-aurora-night', 'Aurora Night', 'Sóng ánh sáng xanh tím cuộn chậm trên nền đêm.')
) as replacement(item_id, name, description)
where catalog.item_id = replacement.item_id
  and catalog.category = 'background_skin'
  and catalog.slot_key = 'background_skin';

commit;
