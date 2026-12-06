create or replace function public.movie_cloze_segment_has_progress(
  p_movie_id bigint,
  p_segment_index integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_email text;
  v_has_progress boolean;
begin
  if auth.uid() is null then
    raise exception 'Login required';
  end if;

  select lower(coalesce(u.email, ''))
    into v_email
  from auth.users u
  where u.id = auth.uid();

  if coalesce(v_email, '') <> 'lddbaiu@gmail.com' then
    raise exception 'Teacher access required';
  end if;

  if p_movie_id is null or p_movie_id <= 0 or
     p_segment_index is null or p_segment_index < 0 then
    raise exception 'Invalid movie segment';
  end if;

  select exists (
    select 1
    from public.movie_cloze_progress p
    where p.movie_id = p_movie_id
      and p.segment_index = p_segment_index
  ) into v_has_progress;

  return v_has_progress;
end;
$function$;

revoke all on function public.movie_cloze_segment_has_progress(bigint, integer) from public;
grant execute on function public.movie_cloze_segment_has_progress(bigint, integer) to authenticated;
