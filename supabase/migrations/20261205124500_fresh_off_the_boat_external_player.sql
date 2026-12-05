-- Allow one narrowly scoped, sandboxed external player as view-only content.
-- This provider has no public playback-time API, so it must not be used for
-- timestamp-synchronized exercises until a compatible player/script is available.

alter table public.movie_lessons
  drop constraint if exists movie_lessons_provider_check;

alter table public.movie_lessons
  add constraint movie_lessons_provider_check
  check (
    provider = any (array['youtube'::text, 'facebook'::text, 'mp4'::text, 'fsonline'::text])
    and (
      provider <> 'fsonline'
      or (
        video_url like 'https://player.fsonline.app/players.php?h=%'
        and length(split_part(video_url, '?h=', 2)) >= 24
        and position('&' in split_part(video_url, '?h=', 2)) = 0
      )
    )
  );

create or replace function public.movie_list_lessons()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_lessons jsonb;
  v_is_teacher boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Login required';
  end if;

  select exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and lower(u.email) = 'lddbaiu@gmail.com'
  ) into v_is_teacher;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', m.id,
        'title', m.title,
        'video_url', m.video_url,
        'provider', m.provider,
        'thumbnail_url', m.thumbnail_url,
        'playlist_name', m.playlist_name,
        'playlist_position', m.playlist_position,
        'segments', (
          select coalesce(
            pg_catalog.jsonb_agg(
              pg_catalog.jsonb_set(
                s.value,
                '{text}',
                pg_catalog.to_jsonb(
                  pg_catalog.regexp_replace(
                    s.value ->> 'text',
                    '\{[^{}]+\}',
                    '{_____}',
                    'g'
                  )
                )
              )
              order by s.ordinality
            ),
            '[]'::jsonb
          )
          from pg_catalog.jsonb_array_elements(m.segments)
            with ordinality as s(value, ordinality)
        )
      )
      order by m.created_at desc
    ),
    '[]'::jsonb
  )
  into v_lessons
  from (
    select *
    from public.movie_lessons
    where published
      and (
        v_is_teacher
        or jsonb_array_length(segments) > 0
        or provider = 'fsonline'
      )
    order by created_at desc
    limit 150
  ) m;

  return v_lessons;
end;
$function$;

insert into public.movie_lessons (
  title,
  video_url,
  provider,
  thumbnail_url,
  segments,
  published,
  created_by
)
select
  'Fresh off the boat ep 1 season 1',
  'https://player.fsonline.app/players.php?h=d04xdksxRG5GTXZpRTRqMXpQVnJHOHJVWVV1Zml4Y3Y3SllNelB1SzJOVVlXMG9va2FuRWNmSlhUNjBuZG9hR3BvVG1ycitmb3FSN0R3TktNUlMyazJSM1E1ST0=',
  'fsonline',
  'https://image.tmdb.org/t/p/w1280/iuZSSXsX1tcmWhT6fkm5zNZCHqX.jpg',
  '[]'::jsonb,
  true,
  u.id
from auth.users u
where lower(u.email) = 'lddbaiu@gmail.com'
  and not exists (
    select 1
    from public.movie_lessons m
    where lower(m.title) = lower('Fresh off the boat ep 1 season 1')
  );
