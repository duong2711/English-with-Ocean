/* Film cue normalizer: merges too-short dialogue cues so cues are evenly sized.
   Pure logic, shared by the browser and zero-dependency Node tests.
   It NEVER splits a cue (that would need invented timestamps); over-long cues
   are only reported so a teacher can re-time them by hand. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LDDFilmNormalize = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    minWords: 5,       // shorter than this is "too short"
    minSeconds: 1.5,
    maxWords: 22,      // a merge may never exceed this
    maxSeconds: 9,
    maxGapSeconds: 1.2,
    longWords: 30,     // reported as "too long" (needs manual re-timing)
    longSeconds: 14
  };

  const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  const BLANK = /\{([^{}]+)\}/g;

  function plainText(text) {
    return String(text || '').replace(/\{([^{}]*)\}/g, '$1');
  }
  function countWords(text) {
    return (plainText(text).match(WORD) || []).length;
  }
  function blankCount(text) {
    return (String(text || '').match(BLANK) || []).length;
  }
  function focusOf(cue) {
    if (Array.isArray(cue?.translation_focus)) return cue.translation_focus;
    if (typeof cue?.translation_focus === 'string' && cue.translation_focus.trim())
      return [cue.translation_focus];
    return [];
  }
  function duration(cue) {
    return Number(cue?.end) - Number(cue?.start);
  }

  function isShort(cue, opt) {
    return countWords(cue.text) < opt.minWords || duration(cue) < opt.minSeconds;
  }

  function canJoin(a, b, opt) {
    const gap = Number(b.start) - Number(a.end);
    if (!Number.isFinite(gap) || gap > opt.maxGapSeconds) return false;
    const words = countWords(a.text) + countWords(b.text);
    const seconds = Math.max(Number(a.end), Number(b.end)) - Number(a.start);
    return words <= opt.maxWords && seconds <= opt.maxSeconds;
  }

  function merge(a, b) {
    const joined = { ...a };
    joined.start = Math.min(Number(a.start), Number(b.start));
    joined.end = Math.max(Number(a.end), Number(b.end));
    joined.text = [String(a.text || '').trim(), String(b.text || '').trim()]
      .filter(Boolean).join(' ');
    const vi = [String(a.translation_vi || '').trim(), String(b.translation_vi || '').trim()]
      .filter(Boolean).join(' ');
    if (vi) joined.translation_vi = vi; else delete joined.translation_vi;

    // Keep bold Vietnamese phrases only while every blank still has its phrase.
    const fa = focusOf(a), fb = focusOf(b);
    const ba = blankCount(a.text), bb = blankCount(b.text);
    if (ba + bb === 0) delete joined.translation_focus;
    else if (fa.length === ba && fb.length === bb) joined.translation_focus = [...fa, ...fb];
    else delete joined.translation_focus; // realigned later by the AI aligner
    return joined;
  }

  // Returns { segments, merges, tooLong, before, after }.
  // merges[i] = original (0-based) cue indices that were combined into one cue.
  function plan(segments, options = {}) {
    const opt = { ...DEFAULTS, ...options };
    const list = Array.isArray(segments) ? segments : [];
    const out = [];
    const groups = [];
    list.forEach((cue, index) => {
      const last = out[out.length - 1];
      if (last && (isShort(last, opt) || isShort(cue, opt)) && canJoin(last, cue, opt)) {
        out[out.length - 1] = merge(last, cue);
        groups[groups.length - 1].push(index);
      } else {
        out.push({ ...cue });
        groups.push([index]);
      }
    });
    const merges = groups.filter(g => g.length > 1);
    const tooLong = [];
    out.forEach((cue, index) => {
      if (countWords(cue.text) > opt.longWords || duration(cue) > opt.longSeconds)
        tooLong.push(index);
    });
    return { segments: out, merges, tooLong, before: list.length, after: out.length, groups };
  }

  function analyze(segments, options = {}) {
    const opt = { ...DEFAULTS, ...options };
    const list = Array.isArray(segments) ? segments : [];
    const stats = { total: list.length, short: 0, long: 0, noBlank: 0, noFocus: 0 };
    list.forEach(cue => {
      if (isShort(cue, opt)) stats.short++;
      if (countWords(cue.text) > opt.longWords || duration(cue) > opt.longSeconds) stats.long++;
      const blanks = blankCount(cue.text);
      if (!blanks) stats.noBlank++;
      else if (focusOf(cue).length !== blanks) stats.noFocus++;
    });
    return stats;
  }

  // ---- Splitting over-long cues at sentence boundaries ----
  // Real timestamps do not exist inside a cue, so the new boundaries are
  // ESTIMATED from word counts. Only cues whose English and Vietnamese have the
  // same number of sentences are split; everything else is left untouched.
  const ABBREV = /(?:^|\s)(?:mr|mrs|ms|dr|st|jr|sr|vs|etc|no|prof|mt)\.$/i;
  function sentencesOf(text) {
    const source = String(text || '').trim();
    const parts = [];
    const re = /[.!?…]+["'”’)\]}]*\s+(?=\S)/g;
    let last = 0, m;
    while ((m = re.exec(source))) {
      const end = m.index + m[0].trimEnd().length;
      const piece = source.slice(last, end);
      if (ABBREV.test(piece)) continue;
      parts.push(piece.trim());
      last = m.index + m[0].length;
    }
    parts.push(source.slice(last).trim());
    return parts.filter(Boolean);
  }

  // Contiguous partition of weights into k groups minimising the largest group.
  function partition(weights, k) {
    const n = weights.length;
    const pre = [0];
    weights.forEach(w => pre.push(pre[pre.length - 1] + w));
    const INF = Infinity;
    const best = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(INF));
    const cut = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(0));
    best[0][0] = 0;
    for (let g = 1; g <= k; g++) {
      for (let i = g; i <= n; i++) {
        for (let j = g - 1; j < i; j++) {
          const cost = Math.max(best[g - 1][j], pre[i] - pre[j]);
          if (cost < best[g][i]) { best[g][i] = cost; cut[g][i] = j; }
        }
      }
    }
    const groups = [];
    let i = n;
    for (let g = k; g >= 1; g--) { const j = cut[g][i]; groups.unshift([j, i]); i = j; }
    return groups;
  }

  // ---- Speaker markers ----
  // A line break between speakers is stored as " /- " on a single line.
  const MARK_SPLIT = /\s*(?:^|\s)\/-(?:\s|$)\s*/;
  function speakerParts(text) {
    return String(text || '').split(MARK_SPLIT).map(part => part.trim()).filter(Boolean);
  }
  // Sentence units; a unit that begins a new speaker carries mark=true.
  function unitsOf(text) {
    const units = [];
    speakerParts(text).forEach(part => {
      sentencesOf(part).forEach((sentence, i) => units.push({ text: sentence, mark: i === 0 && units.length > 0 }));
    });
    return units;
  }
  function speakerUnits(text) {
    return speakerParts(text).map((part, i) => ({ text: part, mark: i > 0 }));
  }
  function joinUnits(units) {
    return units.map((u, i) => (i > 0 && u.mark ? '/- ' : '') + u.text).join(' ');
  }
  function sentenceCount(text) {
    return unitsOf(text).length;
  }

  // ---- "Làm lại hội thoại": collapse line breaks and merge cues without retiming ----
  // Line breaks become " /- " (speaker change) or a space (wrapped line).
  // Dynamic programming may merge existing cues, but never creates new timing
  // boundaries. Long cues remain intact with their original start/end values.
  const REDIALOGUE = {
    minWords: 15, minSentences: 2, maxWords: 30, maxSeconds: 13, hardWords: 40, hardSeconds: 16,
    maxGapSeconds: 3, maxGroup: 8, targetWords: 20
  };
  const DASH_RE = /^[-\u2013\u2014]+\s*/;
  function endsSentence(line) {
    return /[.!?\u2026]+["'\u201d\u2019)\]]*$/.test(String(line || '').trim());
  }
  function linesOf(text) {
    return String(text || '').split(/\r\n|\r|\n/).map(raw => ({
      dash: DASH_RE.test(raw.trim()),
      text: raw.trim().replace(DASH_RE, '').trim()
    })).filter(line => line.text);
  }
  // Boundary i sits between line i and line i+1.
  function boundariesOf(lines) {
    return lines.slice(1).map((line, i) => line.dash || endsSentence(lines[i].text));
  }
  function joinLines(lines, boundaries) {
    return lines.map((line, i) => i === 0 ? line.text : (boundaries[i - 1] ? ' /- ' : ' ') + line.text).join('');
  }
  function collapseCue(cue) {
    const en = linesOf(cue?.text);
    const vi = linesOf(cue?.translation_vi);
    const enBounds = boundariesOf(en);
    const viBounds = vi.length === en.length ? enBounds : boundariesOf(vi);
    const out = { ...cue };
    const text = en.length ? joinLines(en, enBounds) : String(cue?.text || '').trim();
    if (en.length) out.text = text;
    if (vi.length) out.translation_vi = joinLines(vi, viBounds);
    return { cue: out, dash: Boolean(en[0]?.dash) };
  }
  // Index-preserving: only removes line breaks.
  function collapseLines(segments) {
    let changed = 0;
    const out = (Array.isArray(segments) ? segments : []).map(cue => {
      const { cue: next } = collapseCue(cue);
      if (next.text !== cue.text || next.translation_vi !== cue.translation_vi) changed++;
      return next;
    });
    return { segments: out, changed };
  }

  function satisfies(text, opt) {
    return countWords(text) >= opt.minWords || sentenceCount(text) >= opt.minSentences;
  }
  function joinPair(a, b, dashB) {
    const sep = dashB ? ' /- ' : ' ';
    const join = (x, y) => {
      const l = String(x || '').trim(), r = String(y || '').trim();
      return l && r ? l + sep + r : l || r;
    };
    const merged = merge(a, b);
    merged.text = join(a.text, b.text);
    const vi = join(a.translation_vi, b.translation_vi);
    if (vi) merged.translation_vi = vi; else delete merged.translation_vi;
    return merged;
  }
  function groupText(items, from, to) {
    let text = '';
    for (let k = from; k < to; k++) {
      const part = String(items[k].cue.text || '').trim();
      if (!part) continue;
      text = text ? text + (items[k].dash ? ' /- ' : ' ') + part : part;
    }
    return text;
  }

  function rebalance(segments, options = {}) {
    const opt = { ...REDIALOGUE, ...options };
    const list = Array.isArray(segments) ? segments : [];
    const items = list.map(cue => collapseCue(cue));
    const n = items.length;
    let collapsed = 0;
    list.forEach((cue, i) => {
      if (items[i].cue.text !== cue.text || items[i].cue.translation_vi !== cue.translation_vi) collapsed++;
    });
    const best = new Array(n + 1).fill(Infinity);
    const from = new Array(n + 1).fill(0);
    best[0] = 0;
    for (let i = 1; i <= n; i++) {
      for (let size = 1; size <= Math.min(opt.maxGroup, i); size++) {
        const j = i - size;
        if (best[j] === Infinity) continue;
        let gapPenalty = 0;
        let gapsOk = true;
        for (let k = j + 1; k < i && gapsOk; k++) {
          const gap = Number(items[k].cue.start) - Number(items[k - 1].cue.end);
          if (!Number.isFinite(gap)) gapsOk = false;
          else if (gap > opt.maxGapSeconds) gapPenalty += 30; // only worth it to rescue a too-short cue
        }
        if (!gapsOk) continue;
        const text = groupText(items, j, i);
        const words = countWords(text);
        let start = Infinity, end = -Infinity;
        for (let k = j; k < i; k++) {
          start = Math.min(start, Number(items[k].cue.start));
          end = Math.max(end, Number(items[k].cue.end));
        }
        const hardOver = words > opt.hardWords || end - start > opt.hardSeconds;
        const softOver = words > opt.maxWords || end - start > opt.maxSeconds;
        if (size > 1 && hardOver) continue;
        // A group a little over the soft limit is retained as one cue.
        // The source transcript has no trustworthy inner timestamps to split it.
        let cost = Math.pow(words - opt.targetWords, 2) / 10 + 6 * (size - 1) + gapPenalty + (softOver ? 20 : 0);
        if (!satisfies(text, opt)) cost += 500;
        if (hardOver) cost += 200;
        if (best[j] + cost < best[i]) { best[i] = best[j] + cost; from[i] = j; }
      }
    }
    const ranges = [];
    for (let i = n; i > 0; i = from[i]) ranges.unshift([from[i], i]);
    const merged = [];
    const groups = [];
    ranges.forEach(([a, b]) => {
      let cue = items[a].cue;
      const group = [a];
      for (let k = a + 1; k < b; k++) { cue = joinPair(cue, items[k].cue, items[k].dash); group.push(k); }
      merged.push(cue);
      groups.push(group);
    });
    const segmentsOut = merged;
    const mergeGroups = groups.filter(group => group.length > 1);
    const changes = [];
    if (mergeGroups.length) changes.push(mergeGroups[0][0]);
    const short = [], tooLong = [];
    segmentsOut.forEach((cue, index) => {
      if (!satisfies(cue.text, opt)) short.push(index);
      if (countWords(cue.text) > opt.hardWords || duration(cue) > opt.hardSeconds) tooLong.push(index);
    });
    return {
      segments: segmentsOut, merges: mergeGroups, groups,
      short, tooLong, collapsed,
      firstChange: changes.length ? Math.min(...changes) : Infinity,
      before: list.length, after: segmentsOut.length
    };
  }


  // Original Whisper cue-boundary guard. It validates every published cue
  // against the uploaded source windows, allowing the known 700 ms end pad.
  // It does not require non-overlapping cues and never rewrites timestamps.
  const SOURCE_BOUNDARY_DEFAULTS = {
    startLeadSeconds: 0.75,
    startLateSeconds: 0.10,
    endToleranceSeconds: 0.75
  };

  function sourceBoundaryMatch(value, sourceCues, field, options) {
    const time = Number(value);
    if (!Number.isFinite(time)) return false;
    return sourceCues.some(source => {
      const boundary = Number(source?.[field]);
      if (!Number.isFinite(boundary)) return false;
      const delta = time - boundary;
      if (field === 'start') {
        return delta >= -options.startLeadSeconds - 1e-6 &&
          delta <= options.startLateSeconds + 1e-6;
      }
      return Math.abs(delta) <= options.endToleranceSeconds + 1e-6;
    });
  }

  function checkSourceBoundaries(segments, sourceCues, options = {}) {
    const opt = { ...SOURCE_BOUNDARY_DEFAULTS, ...options };
    const list = Array.isArray(segments) ? segments : [];
    const source = Array.isArray(sourceCues) ? sourceCues : [];
    if (!source.length) return {
      ok: false, checked: list.length, invalidStarts: [], invalidEnds: [],
      error: 'Không có cue timestamp gốc để đối chiếu.'
    };
    const invalidStarts = [], invalidEnds = [];
    list.forEach((cue, index) => {
      if (!sourceBoundaryMatch(cue?.start, source, 'start', opt))
        invalidStarts.push({ index, value: cue?.start });
      if (!sourceBoundaryMatch(cue?.end, source, 'end', opt))
        invalidEnds.push({ index, value: cue?.end });
    });
    return {
      ok: invalidStarts.length === 0 && invalidEnds.length === 0,
      checked: list.length, invalidStarts, invalidEnds
    };
  }

  // Repair an already-split script by merging consecutive cues until every
  // remaining start/end belongs to an original source cue boundary. Existing
  // end padding and overlaps are retained verbatim; no timestamp is generated.
  function reconcileSourceBoundaries(segments, sourceCues, options = {}) {
    const opt = { ...SOURCE_BOUNDARY_DEFAULTS, ...options };
    const list = Array.isArray(segments) ? segments : [];
    const source = Array.isArray(sourceCues) ? sourceCues : [];
    if (!list.length || !source.length) {
      const check = checkSourceBoundaries(list, source, opt);
      return { segments: list.map(cue => ({ ...cue })), groups: [], merges: [],
        before: list.length, after: list.length, check };
    }
    const items = list.map(cue => collapseCue(cue));
    const groups = [];
    let from = 0;
    for (let i = 1; i < items.length; i++) {
      const previous = items[i - 1].cue;
      const next = items[i].cue;
      const isOriginalBoundary =
        sourceBoundaryMatch(previous?.end, source, 'end', opt) &&
        sourceBoundaryMatch(next?.start, source, 'start', opt);
      if (isOriginalBoundary) {
        groups.push([from, i]);
        from = i;
      }
    }
    if (items.length) groups.push([from, items.length]);
    const merged = [], mergedGroups = [];
    for (const [a, b] of groups) {
      let cue = items[a].cue;
      const indexes = [a];
      for (let i = a + 1; i < b; i++) {
        cue = joinPair(cue, items[i].cue, items[i].dash);
        indexes.push(i);
      }
      merged.push(cue);
      if (indexes.length > 1) mergedGroups.push(indexes);
    }
    const check = checkSourceBoundaries(merged, source, opt);
    return {
      segments: merged, groups, merges: mergedGroups,
      before: list.length, after: merged.length, check
    };
  }

  return {
    DEFAULTS, REDIALOGUE, plan, analyze, countWords, blankCount, sentencesOf,
    unitsOf, sentenceCount, satisfies, collapseCue, collapseLines, rebalance,
    SOURCE_BOUNDARY_DEFAULTS, checkSourceBoundaries, reconcileSourceBoundaries
  };
});
