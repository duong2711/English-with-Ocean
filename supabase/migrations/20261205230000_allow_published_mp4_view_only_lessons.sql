-- Let published MP4 lessons without a transcript remain watchable by students.
-- They use the native video controls and do not require a caption script.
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
                    '\\{[^{}]+\\}',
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
        or provider in ('fsonline', 'mp4')
      )
    order by created_at desc
    limit 150
  ) m;

  return v_lessons;
end;
$function$;