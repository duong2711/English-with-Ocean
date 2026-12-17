-- Switch the eight Background Skin catalog rows to the redesigned artwork.
-- Versioned filenames intentionally bypass browser/CDN caches without changing
-- item IDs, ownership, pricing, or equipped inventory.
do $$
declare
  v_updated integer;
begin
  update public.shop_catalog as catalog
  set asset_url = replacement.asset_url
  from (values
    ('background-skin-galaxy-dream', 'background-skins/galaxy-dream-v2.svg'),
    ('background-skin-sakura-moon', 'background-skins/sakura-moon-v2.svg'),
    ('background-skin-neon-city', 'background-skins/neon-city-v2.svg'),
    ('background-skin-mystic-forest', 'background-skins/mystic-forest-v2.svg'),
    ('background-skin-ocean-depth', 'background-skins/ocean-depth-v2.svg'),
    ('background-skin-cozy-library', 'background-skins/cozy-library-v2.svg'),
    ('background-skin-sky-islands', 'background-skins/sky-islands-v2.svg'),
    ('background-skin-aurora-night', 'background-skins/aurora-night-v2.svg')
  ) as replacement(item_id, asset_url)
  where catalog.item_id = replacement.item_id
    and catalog.category = 'background_skin';

  get diagnostics v_updated = row_count;
  if v_updated <> 8 then
    raise exception 'Expected to refresh 8 Background Skin assets, updated %', v_updated;
  end if;
end;
$$;
