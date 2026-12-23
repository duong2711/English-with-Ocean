-- Applied via Supabase MCP on 2026-12-22.
alter table public.ldd_redialogue_report enable row level security;
alter table public.ldd_redialogue_report2 enable row level security;
alter table public.movie_lessons_backup_20261220 enable row level security;
revoke execute on function public.ldd_movie_vocab_auto_enqueue from anon, public;
revoke execute on function public.movie_cloze_segment_has_progress from anon, public;
do $$ declare r record; begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname like 'ldd\_rd\_%' and p.proconfig is null loop
    execute format('alter function %s set search_path = public, pg_temp', r.sig);
  end loop; end $$;
