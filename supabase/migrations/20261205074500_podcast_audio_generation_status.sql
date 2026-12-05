alter table public.podcast_content
  add column if not exists audio_generation_status text not null default 'idle',
  add column if not exists audio_generation_error text,
  add column if not exists audio_generation_updated_at timestamptz;

update public.podcast_content
set audio_generation_status = 'ready',
    audio_generation_error = null,
    audio_generation_updated_at = now()
where coalesce(audio_url, '') <> '';

alter table public.podcast_content
  drop constraint if exists podcast_content_audio_generation_status_check;

alter table public.podcast_content
  add constraint podcast_content_audio_generation_status_check
  check (audio_generation_status in ('idle', 'processing', 'ready', 'failed'));
