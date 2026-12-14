-- Purchase transactions are a historical ledger, not a one-purchase-ever lock.
-- A learner may buy the same item_id again after an admin deletes the catalog item
-- (which revokes inventory ownership) and later recreates it.
-- Current ownership remains unique through student_shop_inventory's (user_id, item_id) primary key.
alter table public.student_shop_transactions
  drop constraint if exists student_shop_transactions_once;

-- Retain fast lookups without enforcing uniqueness on the historical ledger.
create index if not exists student_shop_transactions_user_item_idx
  on public.student_shop_transactions (user_id, item_id);

comment on index public.student_shop_transactions_user_item_idx is
  'Non-unique historical purchase lookup. Current ownership uniqueness is enforced by student_shop_inventory(user_id, item_id).';
