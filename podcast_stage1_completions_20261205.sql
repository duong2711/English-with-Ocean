-- Durable per-learner Podcast Stage 1 completion markers.
-- A row is written only after the lesson confirms all Stage 1 blanks are stored.
create table if not exists public.podcast_stage1_completions (
  user_id uuid not null references auth.users(id) on delete cascade,
  podcast_id bigint not null references public.podcast_content(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, podcast_id)
);

alter table public.podcast_stage1_completions enable row level security;
revoke all on table public.podcast_stage1_completions from anon;
grant select, insert, update on table public.podcast_stage1_completions to authenticated;
revoke delete on table public.podcast_stage1_completions from anon, authenticated;

drop policy if exists podcast_stage1_completions_select_own on public.podcast_stage1_completions;
create policy podcast_stage1_completions_select_own
  on public.podcast_stage1_completions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists podcast_stage1_completions_insert_own on public.podcast_stage1_completions;
create policy podcast_stage1_completions_insert_own
  on public.podcast_stage1_completions for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists podcast_stage1_completions_update_own on public.podcast_stage1_completions;
create policy podcast_stage1_completions_update_own
  on public.podcast_stage1_completions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
