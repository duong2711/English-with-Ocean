-- Add optional YouTube video and companion resource support to Podcast lessons.
-- Run once on the production Supabase project if the columns are not present yet.

alter table public.podcast_content
    add column if not exists video_url text,
    add column if not exists resource_url text;

comment on column public.podcast_content.video_url is
    'Optional embedded YouTube video URL; separate from direct audio_url.';

comment on column public.podcast_content.resource_url is
    'Optional companion learning resource URL.';
