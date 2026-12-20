create table if not exists public.ldd_site_settings (
  setting_key text primary key,
  setting_value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint ldd_site_settings_value_object check (jsonb_typeof(setting_value) = 'object')
);

alter table public.ldd_site_settings enable row level security;

grant select on public.ldd_site_settings to anon, authenticated;
grant insert, update on public.ldd_site_settings to authenticated;

drop policy if exists ldd_site_settings_live_sky_read on public.ldd_site_settings;
create policy ldd_site_settings_live_sky_read
  on public.ldd_site_settings
  for select to anon, authenticated
  using (setting_key = 'live_sky_background');

drop policy if exists ldd_site_settings_live_sky_teacher_insert on public.ldd_site_settings;
create policy ldd_site_settings_live_sky_teacher_insert
  on public.ldd_site_settings
  for insert to authenticated
  with check (
    setting_key = 'live_sky_background'
    and auth.uid() = 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid
  );

drop policy if exists ldd_site_settings_live_sky_teacher_update on public.ldd_site_settings;
create policy ldd_site_settings_live_sky_teacher_update
  on public.ldd_site_settings
  for update to authenticated
  using (
    setting_key = 'live_sky_background'
    and auth.uid() = 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid
  )
  with check (
    setting_key = 'live_sky_background'
    and auth.uid() = 'b30200bf-9cb9-4d95-93c7-d710545946cd'::uuid
  );

insert into public.ldd_site_settings (setting_key, setting_value)
values ('live_sky_background', '{"x":50,"y":49,"zoom":1}'::jsonb)
on conflict (setting_key) do nothing;
