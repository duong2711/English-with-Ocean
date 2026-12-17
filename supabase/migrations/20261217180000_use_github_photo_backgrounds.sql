-- Replace the placeholder Background Skin artwork with real photographic
-- wallpapers served from a pinned GitHub source revision.
-- Keep item IDs, ownership, equipment slots and point prices unchanged.
do $$
declare
  v_updated integer;
begin
  update public.shop_catalog as catalog
     set name = replacement.name,
         description = replacement.description,
         asset_url = replacement.asset_url
    from (values
    ('background-skin-galaxy-dream', 'Pedra Azul Galaxy', 'Dải Ngân Hà trên Pedra Azul · EduardoMSNeves · CC BY-SA 4.0', 'https://raw.githubusercontent.com/vesaaa/cleanviddatv/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/files/sky-pedra.webp'),
    ('background-skin-neon-city', 'Earth Lights', 'Ánh đèn châu Âu nhìn từ quỹ đạo · NASA · Public domain', 'https://raw.githubusercontent.com/vesaaa/cleanviddatv/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/files/earth-europe.webp'),
    ('background-skin-mystic-forest', 'Mossy Forest', 'Rừng rêu Lierneux, Bỉ · Trougnouf · CC BY 4.0', 'https://raw.githubusercontent.com/vesaaa/cleanviddatv/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/files/nc-mossy-forest.webp'),
    ('background-skin-aurora-night', 'Milky Way Lake', 'Dải Ngân Hà trên hồ · Kristian Pikner · CC BY-SA 4.0', 'https://raw.githubusercontent.com/vesaaa/cleanviddatv/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/files/sky-linnutee.webp'),
    ('background-skin-sakura-moon', 'Autumn Reflection', 'Hồ Loch Tummel mùa thu · Eric Kilby · CC BY-SA 4.0', 'https://raw.githubusercontent.com/vesaaa/cleanviddatv/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/files/nc-loch-tummel.webp'),
    ('background-skin-ocean-depth', 'Nosy Iranja Beach', 'Bãi biển Nosy Iranja, Madagascar · Diego Delso · CC BY-SA 4.0', 'https://raw.githubusercontent.com/vesaaa/cleanviddatv/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/files/beach-nosy.webp'),
    ('background-skin-cozy-library', 'Khao Sok Mist', 'Hồ Cheow Lan, Khao Sok · Vyacheslav Argenberg · CC BY 4.0', 'https://raw.githubusercontent.com/vesaaa/cleanviddatv/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/files/nc-khao-sok.webp'),
    ('background-skin-sky-islands', 'Kuang Si Falls', 'Thác Kuang Si, Lào · Basile Morin · CC BY-SA 4.0', 'https://raw.githubusercontent.com/vesaaa/cleanviddatv/f3e1234bf462dd59c4481950d863f6a7070d2fec/wallpapers/files/nc-kuang-si.webp')
    ) as replacement(item_id, name, description, asset_url)
   where catalog.item_id = replacement.item_id
     and catalog.category = 'background_skin'
     and catalog.slot_key = 'background_skin';

  get diagnostics v_updated = row_count;
  if v_updated <> 8 then
    raise exception 'Expected to refresh 8 GitHub photo Background Skins, updated %', v_updated;
  end if;
end;
$$;
