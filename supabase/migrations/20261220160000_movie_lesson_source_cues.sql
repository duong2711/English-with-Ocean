-- Keep original Whisper cue boundaries for Fresh Off the Boat lesson scripts.
-- Source reference rows are private to the authenticated teacher.
create table if not exists public.movie_lesson_source_cues (
  lesson_id bigint primary key references public.movie_lessons(id) on delete cascade,
  source_file_name text not null,
  source_cues jsonb not null,
  source_cue_count integer not null check (source_cue_count > 0),
  imported_at timestamptz not null default now(),
  constraint movie_lesson_source_cues_array check (jsonb_typeof(source_cues) = 'array')
);

alter table public.movie_lesson_source_cues enable row level security;
revoke all on public.movie_lesson_source_cues from anon, authenticated;
grant select on public.movie_lesson_source_cues to authenticated;

drop policy if exists "Teacher can read original Whisper cue boundaries" on public.movie_lesson_source_cues;
create policy "Teacher can read original Whisper cue boundaries"
on public.movie_lesson_source_cues
for select
to authenticated
using (lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'lddbaiu@gmail.com');
