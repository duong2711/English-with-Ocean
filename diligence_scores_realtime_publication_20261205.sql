-- Publish only the learner leaderboard score table for cross-device live refresh.
-- Existing SELECT privileges and RLS policies continue to constrain visible rows.
do $migration$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'diligence_scores'
  ) then
    alter publication supabase_realtime add table public.diligence_scores;
  end if;
end;
$migration$;
