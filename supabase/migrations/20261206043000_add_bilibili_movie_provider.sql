-- Add Bilibili as a supported source for the LDD film library.
-- Store only normalized canonical Bilibili video/episode URLs; short links are
-- expanded by the teacher-only resolve-bilibili-link Edge Function before save.
alter table public.movie_lessons
  drop constraint if exists movie_lessons_provider_check;

alter table public.movie_lessons
  add constraint movie_lessons_provider_check
  check (
    provider = any (array['youtube'::text, 'facebook'::text, 'mp4'::text, 'fsonline'::text, 'bilibili'::text])
    and (
      provider <> 'fsonline'
      or (
        video_url like 'https://player.fsonline.app/players.php?h=%'
        and length(split_part(video_url, '?h=', 2)) >= 24
        and position('&' in split_part(video_url, '?h=', 2)) = 0
      )
    )
    and (
      provider <> 'bilibili'
      or (
        video_url ~ '^https://www[.]bilibili[.]com/video/(BV[0-9A-Za-z]{10}|av[0-9]+)/([?]p=[1-9][0-9]*)?$'
        or video_url ~ '^https://www[.]bilibili[.]com/bangumi/play/ep[0-9]+/$'
      )
    )
  );
