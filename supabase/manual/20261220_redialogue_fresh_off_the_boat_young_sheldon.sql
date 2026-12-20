-- =====================================================================
-- "Làm lại hội thoại" cho Fresh Off the Boat + Young Sheldon (chạy 1 lần)
-- Dán toàn bộ file này vào Supabase → SQL Editor → Run.
--
-- Việc script làm (không dùng AI):
--   1. Sao lưu script cũ vào bảng movie_lessons_backup_20261220.
--   2. KHÔNG sửa timestamp: giữ nguyên mốc thời gian gốc (khi gộp chỉ lấy mốc đầu–cuối của các câu gốc).
--   3. Thay mọi xuống dòng bằng "/- " (đổi người nói) trong câu thoại + bản dịch.
--   4. Gộp đoạn ngắn để mỗi đoạn có >= 2 câu HOẶC >= 15 từ (đoạn dài giữ nguyên, không chia).
--   5. Giữ ô trống {từ} + nghĩa Việt in đậm (translation_focus) khi còn hợp lệ.
-- Đoạn nào chưa có ô trống sẽ được báo ở bảng kết quả cuối; bấm nút
-- "Làm lại hội thoại…" trong trình soạn phim để AI đục nốt đúng những đoạn đó.
-- Phim đang có bản nháp (draft_segments) bị bỏ qua.
-- Khôi phục nếu cần: xem phần cuối file.
-- =====================================================================

create or replace function public.ldd_rd_words(t text) returns int
language sql immutable as $$
  select count(*)::int from regexp_matches(
    regexp_replace(coalesce(t, ''), '\{([^{}]*)\}', '\1', 'g'),
    '[^[:space:][:punct:]]+(?:[''’][^[:space:][:punct:]]+)*', 'g');
$$;

create or replace function public.ldd_rd_blanks(t text) returns int
language sql immutable as $$
  select count(*)::int from regexp_matches(coalesce(t, ''), '\{[^{}]+\}', 'g');
$$;

create or replace function public.ldd_rd_ends_sentence(t text) returns boolean
language sql immutable as $$
  select btrim(coalesce(t, '')) ~ '[.!?…]+["''”’)\]]*$';
$$;

-- Sentences of a single-speaker string (abbreviation aware).
create or replace function public.ldd_rd_sentences(src text) returns text[]
language plpgsql immutable as $$
declare
  rest text := btrim(coalesce(src, ''));
  acc text := '';
  res text[] := '{}';
  m text[];
begin
  loop
    m := regexp_match(rest, '^(.*?[.!?…]+["''”’)\]}]*)(\s+)(?=\S)');
    exit when m is null;
    acc := acc || m[1];
    rest := substr(rest, length(m[1]) + length(m[2]) + 1);
    if acc ~* '(^|\s)(mr|mrs|ms|dr|st|jr|sr|vs|etc|no|prof|mt)\.$' then
      acc := acc || m[2];
    else
      res := res || btrim(acc);
      acc := '';
    end if;
  end loop;
  acc := btrim(acc || rest);
  if acc <> '' then res := res || acc; end if;
  return res;
end $$;

-- Units: [{"t": text, "m": bool}], m = starts a new speaker (marked "/- ").
create or replace function public.ldd_rd_units(src text) returns jsonb
language plpgsql immutable as $$
declare
  parts text[];
  part text;
  s text;
  i int;
  res jsonb := '[]'::jsonb;
begin
  parts := regexp_split_to_array(btrim(coalesce(src, '')), '\s+/-\s+');
  foreach part in array parts loop
    part := btrim(part);
    continue when part = '';
    i := 0;
    foreach s in array public.ldd_rd_sentences(part) loop
      res := res || jsonb_build_array(jsonb_build_object('t', s, 'm', (i = 0 and jsonb_array_length(res) > 0)));
      i := i + 1;
    end loop;
  end loop;
  return res;
end $$;

create or replace function public.ldd_rd_speaker_units(src text) returns jsonb
language plpgsql immutable as $$
declare
  parts text[];
  part text;
  res jsonb := '[]'::jsonb;
begin
  parts := regexp_split_to_array(btrim(coalesce(src, '')), '\s+/-\s+');
  foreach part in array parts loop
    part := btrim(part);
    continue when part = '';
    res := res || jsonb_build_array(jsonb_build_object('t', part, 'm', jsonb_array_length(res) > 0));
  end loop;
  return res;
end $$;

create or replace function public.ldd_rd_join_units(u jsonb, from_i int, to_i int) returns text
language plpgsql immutable as $$
declare out text := ''; i int;
begin
  for i in from_i .. to_i - 1 loop
    if i > from_i and (u -> i ->> 'm')::boolean then out := out || ' /- ' || (u -> i ->> 't');
    elsif i > from_i then out := out || ' ' || (u -> i ->> 't');
    else out := out || (u -> i ->> 't');
    end if;
  end loop;
  return out;
end $$;

create or replace function public.ldd_rd_satisfies(t text) returns boolean
language sql immutable as $$
  select public.ldd_rd_words(t) >= 15 or jsonb_array_length(public.ldd_rd_units(t)) >= 2;
$$;

-- Lines of a text: [{"d": starts with dash, "t": text without dash}]
create or replace function public.ldd_rd_lines(src text) returns jsonb
language plpgsql immutable as $$
declare
  raw text;
  clean text;
  res jsonb := '[]'::jsonb;
begin
  foreach raw in array regexp_split_to_array(coalesce(src, ''), E'\r\n|\r|\n') loop
    raw := btrim(raw);
    clean := btrim(regexp_replace(raw, '^[-–—]+\s*', ''));
    continue when clean = '';
    res := res || jsonb_build_array(jsonb_build_object('d', raw ~ '^[-–—]', 't', clean));
  end loop;
  return res;
end $$;

create or replace function public.ldd_rd_bounds(lines jsonb) returns boolean[]
language plpgsql immutable as $$
declare res boolean[] := '{}'; i int;
begin
  for i in 1 .. jsonb_array_length(lines) - 1 loop
    res := res || ((lines -> i ->> 'd')::boolean or public.ldd_rd_ends_sentence(lines -> (i - 1) ->> 't'));
  end loop;
  return res;
end $$;

create or replace function public.ldd_rd_join_lines(lines jsonb, b boolean[]) returns text
language plpgsql immutable as $$
declare out text := ''; i int;
begin
  for i in 0 .. jsonb_array_length(lines) - 1 loop
    if i = 0 then out := lines -> 0 ->> 't';
    elsif b[i] then out := out || ' /- ' || (lines -> i ->> 't');
    else out := out || ' ' || (lines -> i ->> 't');
    end if;
  end loop;
  return out;
end $$;

-- Returns {"text","vi","dash"}
create or replace function public.ldd_rd_collapse(en text, vi text) returns jsonb
language plpgsql immutable as $$
declare
  el jsonb := public.ldd_rd_lines(en);
  vl jsonb := public.ldd_rd_lines(vi);
  eb boolean[] := public.ldd_rd_bounds(el);
  vb boolean[];
  out_en text := btrim(coalesce(en, ''));
  out_vi text := vi;
begin
  if jsonb_array_length(vl) = jsonb_array_length(el) then vb := eb; else vb := public.ldd_rd_bounds(vl); end if;
  if jsonb_array_length(el) > 0 then out_en := public.ldd_rd_join_lines(el, eb); end if;
  if jsonb_array_length(vl) > 0 then out_vi := public.ldd_rd_join_lines(vl, vb); end if;
  return jsonb_build_object('text', out_en, 'vi', out_vi,
    'dash', coalesce((el -> 0 ->> 'd')::boolean, false));
end $$;

-- Contiguous partition of weights into k groups minimising the largest group.
-- Returns the k+1 cut positions [0, c1, ..., n].
create or replace function public.ldd_rd_partition(w int[], k int) returns int[]
language plpgsql immutable as $$
declare
  n int := coalesce(array_length(w, 1), 0);
  pre int[] := array[0];
  best numeric[];
  cut int[];
  g int; i int; j int;
  cost numeric;
  w1 int := n + 1;
  res int[] := '{}';
begin
  for i in 1 .. n loop pre := pre || (pre[i] + w[i]); end loop;
  best := array_fill(1e12::numeric, array[(k + 1) * w1]);
  cut := array_fill(0, array[(k + 1) * w1]);
  best[0 * w1 + 0 + 1] := 0;
  for g in 1 .. k loop
    for i in g .. n loop
      for j in g - 1 .. i - 1 loop
        cost := greatest(best[(g - 1) * w1 + j + 1], pre[i + 1] - pre[j + 1]);
        if cost < best[g * w1 + i + 1] then
          best[g * w1 + i + 1] := cost;
          cut[g * w1 + i + 1] := j;
        end if;
      end loop;
    end loop;
  end loop;
  i := n;
  res := array[n];
  for g in reverse k .. 1 loop
    j := cut[g * w1 + i + 1];
    res := j || res;
    i := j;
  end loop;
  return res;
end $$;

create or replace function public.ldd_rd_focus(c jsonb) returns jsonb
language sql immutable as $$
  select case when jsonb_typeof(c -> 'translation_focus') = 'array' then c -> 'translation_focus' else '[]'::jsonb end;
$$;

-- Align English and Vietnamese sentence units (Gale-Church style, by length) when
-- they were cut differently. Returns beads [{ea,eb,va,vb}] or null.
create or replace function public.ldd_rd_align(en jsonb, vu jsonb) returns jsonb
language plpgsql immutable as $$
declare
  n int := jsonb_array_length(en);
  m int := jsonb_array_length(vu);
  le numeric[] := array[0]; lv numeric[] := array[0];
  i int; j int; di int; dj int; a numeric; b numeric; r numeric; c numeric; pen numeric; w1 int := m + 1;
  cost numeric[]; bk int[];
  beads jsonb := '[]'::jsonb;
  inf constant numeric := 1e15;
begin
  if n < 2 or m < 2 then return null; end if;
  for i in 0 .. n - 1 loop le := le || (le[i + 1] + length(en -> i ->> 't')); end loop;
  for j in 0 .. m - 1 loop lv := lv || (lv[j + 1] + length(vu -> j ->> 't')); end loop;
  r := lv[m + 1] / greatest(le[n + 1], 1);
  cost := array_fill(inf, array[(n + 1) * w1]);
  bk := array_fill(0, array[(n + 1) * w1]);
  cost[1] := 0;
  for i in 0 .. n loop
    for j in 0 .. m loop
      continue when cost[i * w1 + j + 1] >= inf;
      for di in 1 .. 3 loop
        for dj in 1 .. 3 loop
          continue when i + di > n or j + dj > m;
          continue when di > 1 and dj > 1 and not (di = 2 and dj = 2);
          pen := case when di = 1 and dj = 1 then 0
                      when di + dj = 3 then 3
                      when di = 2 and dj = 2 then 5
                      else 6 end;
          a := le[i + di + 1] - le[i + 1];
          b := lv[j + dj + 1] - lv[j + 1];
          c := cost[i * w1 + j + 1] + pen + power(b - r * a, 2) / (a + 10);
          if c < cost[(i + di) * w1 + j + dj + 1] then
            cost[(i + di) * w1 + j + dj + 1] := c;
            bk[(i + di) * w1 + j + dj + 1] := di * 10 + dj;
          end if;
        end loop;
      end loop;
    end loop;
  end loop;
  if cost[n * w1 + m + 1] >= inf then return null; end if;
  i := n; j := m;
  while i > 0 or j > 0 loop
    di := bk[i * w1 + j + 1] / 10; dj := bk[i * w1 + j + 1] % 10;
    beads := jsonb_build_array(jsonb_build_object('ea', i - di, 'eb', i, 'va', j - dj, 'vb', j)) || beads;
    i := i - di; j := j - dj;
  end loop;
  return beads;
end $$;

-- Split one over-long cue at sentence/speaker boundaries. Returns jsonb array of pieces or null.
create or replace function public.ldd_rd_split_cue(c jsonb) returns jsonb
language plpgsql immutable as $$
declare
  txt text := coalesce(c ->> 'text', '');
  vi text := coalesce(c ->> 'translation_vi', '');
  words int := public.ldd_rd_words(txt);
  s numeric := (c ->> 'start')::numeric;
  e numeric := (c ->> 'end')::numeric;
  secs numeric := e - s;
  en jsonb; vu jsonb; en2 jsonb; vu2 jsonb; beads jsonb; bd jsonb;
  counts int[] := '{}';
  i int; k int; wanted int; total int := 0; before int := 0;
  cuts int[]; ok boolean;
  focus jsonb := public.ldd_rd_focus(c);
  used int := 0;
  pieces jsonb := '[]'::jsonb;
  piece jsonb;
  pw int; pt text; bc int; g int; ps numeric; pe numeric;
begin
  if not (words > 30 or secs > 13) then return null; end if;
  en := public.ldd_rd_units(txt);
  vu := public.ldd_rd_units(vi);
  if jsonb_array_length(en) < 2 or jsonb_array_length(vu) <> jsonb_array_length(en) then
    en2 := public.ldd_rd_speaker_units(txt);
    vu2 := public.ldd_rd_speaker_units(vi);
    if jsonb_array_length(en2) >= 2 and jsonb_array_length(vu2) = jsonb_array_length(en2) then
      en := en2; vu := vu2;
    else
      beads := public.ldd_rd_align(en, vu);
      if beads is null or jsonb_array_length(beads) < 2 then return null; end if;
      en2 := '[]'::jsonb; vu2 := '[]'::jsonb;
      for bd in select x from jsonb_array_elements(beads) x loop
        en2 := en2 || jsonb_build_array(jsonb_build_object(
          't', public.ldd_rd_join_units(en, (bd ->> 'ea')::int, (bd ->> 'eb')::int),
          'm', (en -> (bd ->> 'ea')::int ->> 'm')::boolean));
        vu2 := vu2 || jsonb_build_array(jsonb_build_object(
          't', public.ldd_rd_join_units(vu, (bd ->> 'va')::int, (bd ->> 'vb')::int),
          'm', (en -> (bd ->> 'ea')::int ->> 'm')::boolean));
      end loop;
      en := en2; vu := vu2;
    end if;
  end if;
  if jsonb_array_length(en) < 2 or jsonb_array_length(vu) <> jsonb_array_length(en) then return null; end if;
  for i in 0 .. jsonb_array_length(en) - 1 loop
    counts := counts || public.ldd_rd_words(en -> i ->> 't');
    if counts[i + 1] = 0 then return null; end if;
    total := total + counts[i + 1];
  end loop;
  wanted := greatest(2, ceil(words / 20.0)::int, ceil(secs / 8.0)::int);
  cuts := null;
  for k in reverse least(jsonb_array_length(en), wanted) .. 2 loop
    cuts := public.ldd_rd_partition(counts, k);
    ok := true;
    for g in 1 .. k loop
      pw := 0;
      for i in cuts[g] + 1 .. cuts[g + 1] loop pw := pw + counts[i]; end loop;
      if not (pw >= 15 or (cuts[g + 1] - cuts[g]) >= 2) then ok := false; end if;
    end loop;
    exit when ok;
    cuts := null;
  end loop;
  if cuts is null then return null; end if;
  k := array_length(cuts, 1) - 1;
  for g in 1 .. k loop
    pt := public.ldd_rd_join_units(en, cuts[g], cuts[g + 1]);
    pw := 0;
    for i in cuts[g] + 1 .. cuts[g + 1] loop pw := pw + counts[i]; end loop;
    piece := c || jsonb_build_object('text', pt, 'translation_vi', public.ldd_rd_join_units(vu, cuts[g], cuts[g + 1]));
    ps := case when g = 1 then s else round(s + (e - s) * before / total, 3) end;
    before := before + pw;
    pe := case when g = k then e else round(s + (e - s) * before / total, 3) end;
    piece := piece || jsonb_build_object('start', ps, 'end', pe);
    bc := public.ldd_rd_blanks(pt);
    if bc > 0 then
      piece := piece || jsonb_build_object('translation_focus',
        (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
          select x from jsonb_array_elements(focus) with ordinality t(x, o)
          where o > used and o <= used + bc order by o) q));
      used := used + bc;
    else
      piece := piece - 'translation_focus';
    end if;
    pieces := pieces || jsonb_build_array(piece);
  end loop;
  if public.ldd_rd_blanks(txt) > 0 and used <> jsonb_array_length(focus) then return null; end if;
  return pieces;
end $$;

-- Merge two cues (b follows a). dashb = b starts a new speaker.
create or replace function public.ldd_rd_merge(a jsonb, b jsonb, dashb boolean) returns jsonb
language plpgsql immutable as $$
declare
  sep text := case when dashb then ' /- ' else ' ' end;
  ta text := btrim(coalesce(a ->> 'text', ''));
  tb text := btrim(coalesce(b ->> 'text', ''));
  va text := btrim(coalesce(a ->> 'translation_vi', ''));
  vb text := btrim(coalesce(b ->> 'translation_vi', ''));
  fa jsonb := public.ldd_rd_focus(a);
  fb jsonb := public.ldd_rd_focus(b);
  ba int := public.ldd_rd_blanks(a ->> 'text');
  bb int := public.ldd_rd_blanks(b ->> 'text');
  j jsonb := a;
  jt text; jv text;
begin
  jt := case when ta <> '' and tb <> '' then ta || sep || tb else ta || tb end;
  jv := case when va <> '' and vb <> '' then va || sep || vb else va || vb end;
  j := j || jsonb_build_object('start', least((a ->> 'start')::numeric, (b ->> 'start')::numeric),
                               'end', greatest((a ->> 'end')::numeric, (b ->> 'end')::numeric),
                               'text', jt);
  if jv <> '' then j := j || jsonb_build_object('translation_vi', jv); else j := j - 'translation_vi'; end if;
  if ba + bb = 0 then j := j - 'translation_focus';
  elsif jsonb_array_length(fa) = ba and jsonb_array_length(fb) = bb then j := j || jsonb_build_object('translation_focus', fa || fb);
  else j := j - 'translation_focus';
  end if;
  return j;
end $$;

-- Main: returns {"segments": [...], "short": n, "too_long": n, "no_blank": n}
create or replace function public.ldd_rd_rebalance(segs jsonb, p_repair boolean default false, p_split boolean default false) returns jsonb
language plpgsql immutable as $$
declare
  n int := jsonb_array_length(segs);
  cues jsonb[] := '{}';
  dash boolean[] := '{}';
  col jsonb;
  c jsonb;
  i int; j int; k int; size int;
  inf constant numeric := 1e15;
  best numeric[];
  frm int[];
  gap numeric; gap_pen numeric; gaps_ok boolean;
  gtext text; w int; gs numeric; ge numeric; cost numeric;
  hard_over boolean; soft_over boolean;
  ranges int[][] := '{}';
  merged jsonb[] := '{}';
  cur jsonb;
  out jsonb := '[]'::jsonb;
  pieces jsonb;
  p jsonb;
  short_n int := 0; long_n int := 0; blank_n int := 0;
  pe numeric; cs numeric; ce numeric; ps numeric;
  fcount int; bc int; okfocus boolean; ph text;
  starts_ int[] := '{}';
  ends_ int[] := '{}';
begin
  -- 0) repair overlaps (timing only)
  for i in 0 .. n - 1 loop
    cues := cues || (segs -> i);
  end loop;
  for i in 2 .. (case when p_repair then n else 1 end) loop
    pe := (cues[i - 1] ->> 'end')::numeric; cs := (cues[i] ->> 'start')::numeric; ce := (cues[i] ->> 'end')::numeric;
    ps := (cues[i - 1] ->> 'start')::numeric;
    if cs >= pe - 0.15 then continue; end if;
    if cs >= ps + 0.3 then
      cues[i - 1] := cues[i - 1] || jsonb_build_object('end', cs);
    else
      cues[i] := cues[i] || jsonb_build_object('start', pe, 'end', greatest(ce, pe + 0.5));
    end if;
  end loop;
  -- 1) collapse line breaks
  for i in 1 .. n loop
    c := cues[i];
    col := public.ldd_rd_collapse(c ->> 'text', c ->> 'translation_vi');
    c := c || jsonb_build_object('text', col ->> 'text');
    if col ->> 'vi' is not null then c := c || jsonb_build_object('translation_vi', col ->> 'vi'); end if;
    cues[i] := c;
    dash := dash || (col ->> 'dash')::boolean;
  end loop;
  -- 2) regroup with dynamic programming
  best := array_fill(inf, array[n + 1]);
  frm := array_fill(0, array[n + 1]);
  best[1] := 0;
  for i in 1 .. n loop
    for size in 1 .. least(8, i) loop
      j := i - size;
      continue when best[j + 1] >= inf;
      gap_pen := 0; gaps_ok := true;
      for k in j + 2 .. i loop
        gap := (cues[k] ->> 'start')::numeric - (cues[k - 1] ->> 'end')::numeric;
        if gap is null then gaps_ok := false; exit;
        elsif gap > 3 then gap_pen := gap_pen + 30;
        end if;
      end loop;
      continue when not gaps_ok;
      gtext := ''; gs := 1e12; ge := -1e12;
      for k in j + 1 .. i loop
        if btrim(coalesce(cues[k] ->> 'text', '')) <> '' then
          gtext := case when gtext = '' then btrim(cues[k] ->> 'text')
                        else gtext || case when dash[k] then ' /- ' else ' ' end || btrim(cues[k] ->> 'text') end;
        end if;
        gs := least(gs, (cues[k] ->> 'start')::numeric);
        ge := greatest(ge, (cues[k] ->> 'end')::numeric);
      end loop;
      w := public.ldd_rd_words(gtext);
      hard_over := w > 40 or ge - gs > 16;
      soft_over := w > 30 or ge - gs > 13;
      continue when size > 1 and hard_over;
      cost := power(w - 20, 2) / 10 + 6 * (size - 1) + gap_pen + case when soft_over then 20 else 0 end;
      if not public.ldd_rd_satisfies(gtext) then cost := cost + 500; end if;
      if hard_over then cost := cost + 200; end if;
      if best[j + 1] + cost < best[i + 1] then
        best[i + 1] := best[j + 1] + cost;
        frm[i + 1] := j;
      end if;
    end loop;
  end loop;
  -- rebuild groups (end to start)
  i := n;
  while i > 0 loop
    j := frm[i + 1];
    starts_ := j + 1 || starts_;
    ends_ := i || ends_;
    i := j;
  end loop;
  for g in 1 .. coalesce(array_length(starts_, 1), 0) loop
    cur := cues[starts_[g]];
    for k in starts_[g] + 1 .. ends_[g] loop
      cur := public.ldd_rd_merge(cur, cues[k], dash[k]);
    end loop;
    -- 3) split over-long cues at sentence boundaries
    pieces := case when p_split then public.ldd_rd_split_cue(cur) else null end;
    if pieces is null then out := out || jsonb_build_array(cur);
    else out := out || pieces; end if;
  end loop;
  -- 4) keep blanks only when every blank still has a bold Vietnamese phrase that exists in the translation
  n := jsonb_array_length(out);
  for i in 0 .. n - 1 loop
    p := out -> i;
    bc := public.ldd_rd_blanks(p ->> 'text');
    if bc > 0 then
      okfocus := jsonb_array_length(public.ldd_rd_focus(p)) = bc;
      if okfocus then
        for ph in select jsonb_array_elements_text(public.ldd_rd_focus(p)) loop
          if btrim(ph) = '' or position(ph in coalesce(p ->> 'translation_vi', '')) = 0 then okfocus := false; end if;
        end loop;
      end if;
      if not okfocus then
        p := (p || jsonb_build_object('text', regexp_replace(p ->> 'text', '\{([^{}]*)\}', '\1', 'g'))) - 'translation_focus';
        bc := 0;
      end if;
    end if;
    if bc = 0 then blank_n := blank_n + 1; end if;
    if not public.ldd_rd_satisfies(p ->> 'text') then short_n := short_n + 1; end if;
    if public.ldd_rd_words(p ->> 'text') > 40 then long_n := long_n + 1; end if;
    out := jsonb_set(out, array[i::text], p);
  end loop;
  return jsonb_build_object('segments', out, 'short', short_n, 'too_long', long_n, 'no_blank', blank_n);
end $$;

-- ---------------------------------------------------------------------
-- Chạy cho các phim Fresh Off the Boat + Young Sheldon
-- ---------------------------------------------------------------------
create table if not exists public.movie_lessons_backup_20261220 (
  id bigint, title text, playlist_name text, segments jsonb, backed_up_at timestamptz default now()
);

insert into public.movie_lessons_backup_20261220 (id, title, playlist_name, segments)
select id, title, playlist_name, segments::jsonb
from public.movie_lessons
where (coalesce(playlist_name, '') || ' ' || coalesce(title, '')) ~* 'fresh\s*off\s*(the\s*)?boat|young\s*sheldon'
  and segments is not null and jsonb_typeof(segments::jsonb) = 'array';

create table if not exists public.ldd_redialogue_report (
  id bigint, title text, cues_before int, cues_after int,
  no_blank int, short_cues int, too_long int, note text, run_at timestamptz default now()
);
delete from public.ldd_redialogue_report;

do $$
declare
  r record;
  res jsonb;
  seg jsonb;
  coltype text;
begin
  select data_type into coltype from information_schema.columns
  where table_schema = 'public' and table_name = 'movie_lessons' and column_name = 'segments';
  coltype := coalesce(nullif(coltype, ''), 'jsonb');

  for r in
    select id, title, segments, draft_segments
    from public.movie_lessons
    where (coalesce(playlist_name, '') || ' ' || coalesce(title, '')) ~* 'fresh\s*off\s*(the\s*)?boat|young\s*sheldon'
    order by id
  loop
    begin
      if r.draft_segments is not null and jsonb_typeof(r.draft_segments::jsonb) = 'array'
         and jsonb_array_length(r.draft_segments::jsonb) > 0 then
        insert into public.ldd_redialogue_report (id, title, note)
        values (r.id, r.title, 'BỎ QUA: đang có bản nháp chưa xuất bản (xuất bản hoặc xoá nháp rồi chạy lại)');
        continue;
      end if;
      seg := r.segments::jsonb;
      if seg is null or jsonb_typeof(seg) <> 'array' or jsonb_array_length(seg) = 0 then
        insert into public.ldd_redialogue_report (id, title, note) values (r.id, r.title, 'BỎ QUA: chưa có script');
        continue;
      end if;
      res := public.ldd_rd_rebalance(seg);
      execute 'update public.movie_lessons set segments = $1::' || coltype || ' where id = $2'
        using res -> 'segments', r.id;
      insert into public.ldd_redialogue_report (id, title, cues_before, cues_after, no_blank, short_cues, too_long, note)
      values (r.id, r.title, jsonb_array_length(seg), jsonb_array_length(res -> 'segments'),
        (res ->> 'no_blank')::int, (res ->> 'short')::int, (res ->> 'too_long')::int, 'OK');
    exception when others then
      insert into public.ldd_redialogue_report (id, title, note) values (r.id, r.title, 'LỖI (không đổi): ' || sqlerrm);
    end;
  end loop;
end $$;

-- Dọn hàm tạm
drop function if exists public.ldd_rd_rebalance(jsonb, boolean, boolean);
drop function if exists public.ldd_rd_merge(jsonb, jsonb, boolean);
drop function if exists public.ldd_rd_split_cue(jsonb);
drop function if exists public.ldd_rd_align(jsonb, jsonb);
drop function if exists public.ldd_rd_focus(jsonb);
drop function if exists public.ldd_rd_partition(int[], int);
drop function if exists public.ldd_rd_collapse(text, text);
drop function if exists public.ldd_rd_join_lines(jsonb, boolean[]);
drop function if exists public.ldd_rd_bounds(jsonb);
drop function if exists public.ldd_rd_lines(text);
drop function if exists public.ldd_rd_satisfies(text);
drop function if exists public.ldd_rd_join_units(jsonb, int, int);
drop function if exists public.ldd_rd_speaker_units(text);
drop function if exists public.ldd_rd_units(text);
drop function if exists public.ldd_rd_sentences(text);
drop function if exists public.ldd_rd_ends_sentence(text);
drop function if exists public.ldd_rd_blanks(text);
drop function if exists public.ldd_rd_words(text);

-- KẾT QUẢ (cột no_blank = số đoạn còn thiếu ô trống → bấm nút "Làm lại hội thoại…"
-- trong trình soạn phim để AI đục nốt; short_cues/too_long = đoạn cần sửa tay)
select id, title, note, cues_before, cues_after, no_blank, short_cues, too_long
from public.ldd_redialogue_report order by id;

-- KHÔI PHỤC 1 phim (nếu cần), thay 123 bằng id phim:
-- update public.movie_lessons m set segments = b.segments
-- from (select distinct on (id) * from public.movie_lessons_backup_20261220 where id = 123 order by id, backed_up_at) b
-- where m.id = b.id;
