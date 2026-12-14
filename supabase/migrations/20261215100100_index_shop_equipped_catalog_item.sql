-- Support the catalog-item foreign key introduced for free admin equipment.
create index if not exists student_shop_equipped_item_catalog_idx
  on public.student_shop_equipped (item_id);
