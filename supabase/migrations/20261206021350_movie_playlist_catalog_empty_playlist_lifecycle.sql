-- First-class playlist catalog with safe empty-only deletion.
-- Videos still store playlist_name for simple grouping and backwards compatibility.

create table if not exists public.movie_playlists (
  name text primary key
    check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

insert into public.movie_playlists (name)
select distinct btrim(playlist_name)
from public.movie_lessons
where playlist_name is not null
  and char_length(btrim(playlist_name)) between 1 and 80
on conflict (name) do nothing;

with legacy_episodes as (
  select
    id,
    coalesce(
      (regexp_match(
        lower(title),
        '(^|[^[:alnum:]])(episode|ep)[[:space:]]*#?[[:space:]]*([0-9]+)'
      ))[3]::integer,
      (regexp_match(
        lower(title),
        's1[[:space:]]*e(p)?[[:space:]]*([0-9]+)'
      ))[2]::integer
    ) as episode_number
  from public.movie_lessons
  where lower(title) ~ 'fresh[[:space:]]+off[[:space:]]+(the[[:space:]]+)?boat'
    and (
      lower(title) ~ 'season[[:space:]]*1'
      or lower(title) ~ 's1'
    )
)
insert into public.movie_playlists (name)
select 'Fresh Off the Boat · Season 1'
from legacy_episodes
where episode_number between 1 and 100
limit 1
on conflict (name) do nothing;

with legacy_episodes as (
  select
    id,
    coalesce(
      (regexp_match(
        lower(title),
        '(^|[^[:alnum:]])(episode|ep)[[:space:]]*#?[[:space:]]*([0-9]+)'
      ))[3]::integer,
      (regexp_match(
        lower(title),
        's1[[:space:]]*e(p)?[[:space:]]*([0-9]+)'
      ))[2]::integer
    ) as episode_number
  from public.movie_lessons
  where lower(title) ~ 'fresh[[:space:]]+off[[:space:]]+(the[[:space:]]+)?boat'
    and (
      lower(title) ~ 'season[[:space:]]*1'
      or lower(title) ~ 's1'
    )
)
update public.movie_lessons as lesson
set
  playlist_name = 'Fresh Off the Boat · Season 1',
  playlist_position = legacy_episodes.episode_number
from legacy_episodes
where lesson.id = legacy_episodes.id
  and legacy_episodes.episode_number between 1 and 100;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'movie_lessons_playlist_name_fkey'
      and conrelid = 'public.movie_lessons'::regclass
  ) then
    alter table public.movie_lessons
      add constraint movie_lessons_playlist_name_fkey
      foreign key (playlist_name)
      references public.movie_playlists(name)
      on delete restrict;
  end if;
end
$$;

create index if not exists movie_lessons_playlist_name_idx
  on public.movie_lessons (playlist_name)
  where playlist_name is not null;

alter table public.movie_playlists enable row level security;

grant select, insert, delete on public.movie_playlists to authenticated;
grant all on public.movie_playlists to service_role;

drop policy if exists movie_playlists_teacher_select on public.movie_playlists;
create policy movie_playlists_teacher_select
  on public.movie_playlists
  for select
  to authenticated
  using ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');

drop policy if exists movie_playlists_teacher_insert on public.movie_playlists;
create policy movie_playlists_teacher_insert
  on public.movie_playlists
  for insert
  to authenticated
  with check ((select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com');

drop policy if exists movie_playlists_teacher_delete_empty on public.movie_playlists;
create policy movie_playlists_teacher_delete_empty
  on public.movie_playlists
  for delete
  to authenticated
  using (
    (select auth.jwt() ->> 'email') = 'lddbaiu@gmail.com'
    and not exists (
      select 1
      from public.movie_lessons as lesson
      where lesson.playlist_name = movie_playlists.name
    )
  );
