-- Cache auth.jwt() once per statement in RLS predicates.
-- The previous form selected (auth.jwt() ->> 'email') inside the subquery,
-- which still triggers the per-row auth initialization-plan advisor.
-- Rewriting to (select auth.jwt()) ->> 'email' preserves the predicates while
-- allowing PostgreSQL to cache the JWT function result for the statement.

begin;

do $$
declare
  r record;
  v_using text;
  v_check text;
  v_statement text;
  v_old constant text := '( SELECT (auth.jwt() ->> ''email''::text))';
  v_new constant text := '( SELECT auth.jwt() AS jwt) ->> ''email''::text';
  v_updated integer := 0;
begin
  for r in
    select
      p.polname,
      n.nspname as schema_name,
      c.relname as table_name,
      pg_get_expr(p.polqual, p.polrelid) as using_expr,
      pg_get_expr(p.polwithcheck, p.polrelid) as check_expr
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and (
        position(v_old in coalesce(pg_get_expr(p.polqual, p.polrelid), '')) > 0
        or position(v_old in coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '')) > 0
      )
    order by c.relname, p.polname
  loop
    v_using := case when r.using_expr is null then null else replace(r.using_expr, v_old, v_new) end;
    v_check := case when r.check_expr is null then null else replace(r.check_expr, v_old, v_new) end;

    v_statement := format(
      'ALTER POLICY %I ON %I.%I',
      r.polname, r.schema_name, r.table_name
    );
    if v_using is not null then
      v_statement := v_statement || format(' USING (%s)', v_using);
    end if;
    if v_check is not null then
      v_statement := v_statement || format(' WITH CHECK (%s)', v_check);
    end if;

    execute v_statement;
    v_updated := v_updated + 1;
  end loop;

  raise notice 'Updated % RLS policies to cache auth.jwt() once per statement', v_updated;
end
$$;

commit;
