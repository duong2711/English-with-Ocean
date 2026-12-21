-- LDD English: merge duplicate AI-enriched film senses from early backfill runs.
-- Restrict merging to one vocabulary row + normalized dialogue + movie source.
-- Multiple meanings from different film contexts remain untouched.

do $$
declare
  v_row record;
  v_sense record;
  v_merged jsonb;
begin
  for v_row in
    select id, senses
    from public.user_vocabulary
    where source_title ilike 'Phim ảnh:%'
      and jsonb_typeof(senses) = 'array'
  loop
    v_merged := '[]'::jsonb;

    for v_sense in
      select value
      from jsonb_array_elements(v_row.senses) with ordinality as x(value, ord)
      order by ord
    loop
      if coalesce(v_sense.value->>'source_title','') ilike 'Phim ảnh:%'
         and nullif(trim(coalesce(v_sense.value->>'example_en','')),'') is not null then
        v_merged := public.ldd_vocab_merge_movie_sense(v_merged, v_sense.value);
      else
        v_merged := v_merged || jsonb_build_array(v_sense.value);
      end if;
    end loop;

    if v_merged is distinct from v_row.senses then
      update public.user_vocabulary set senses = v_merged where id = v_row.id;
      perform public.ldd_vocab_refresh_legacy(v_row.id);
    end if;
  end loop;
end
$$;
