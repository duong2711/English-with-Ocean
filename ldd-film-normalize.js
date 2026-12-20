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

  // ---- Overlap repair (timing only, never changes the number of cues) ----
  // Caption sources often let a cue's end run into the next cue's start. The
  // strict timing check rejects that, so the film could never be normalized.
  // The next cue's real start is the better end for the current one.
  function repairOverlaps(segments, tolerance = 0.15, minSeconds = 0.3) {
    const out = (Array.isArray(segments) ? segments : []).map(cue => ({ ...cue }));
    let fixed = 0;
    for (let i = 1; i < out.length; i++) {
      const prev = out[i - 1], cur = out[i];
      const pe = Number(prev.end), cs = Number(cur.start), ce = Number(cur.end);
      if (![pe, cs, ce, Number(prev.start)].every(Number.isFinite)) continue;
      if (cs >= pe - tolerance) continue;
      if (cs >= Number(prev.start) + minSeconds) {
        prev.end = cs;
      } else {
        cur.start = pe;
        cur.end = Math.max(ce, pe + 0.5);
      }
      fixed++;
    }
    return { segments: out, fixed };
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

  function splitCue(cue, opt) {
    const words = countWords(cue.text);
    const seconds = duration(cue);
    const tooLong = words > opt.splitWords || seconds > opt.splitSeconds;
    if (!tooLong) return null;
    let en = unitsOf(cue.text);
    let vi = unitsOf(cue.translation_vi);
    if (en.length < 2 || vi.length !== en.length) {
      en = speakerUnits(cue.text);
      vi = speakerUnits(cue.translation_vi);
    }
    if (en.length < 2 || vi.length !== en.length) return null;
    const counts = en.map(u => countWords(u.text));
    if (counts.some(c => c === 0)) return null;
    const wanted = Math.max(2, Math.ceil(words / opt.targetWords), Math.ceil(seconds / opt.targetSeconds));
    const pieceOk = ([from, to]) => !opt.requirePieces ||
      counts.slice(from, to).reduce((a, b) => a + b, 0) >= opt.minWords || (to - from) >= opt.minSentences;
    let groups = null;
    for (let k = Math.min(en.length, wanted); k >= 2; k--) {
      const candidate = partition(counts, k);
      if (candidate.every(pieceOk)) { groups = candidate; break; }
    }
    if (!groups) return null;
    const total = counts.reduce((a, b) => a + b, 0);
    const start = Number(cue.start), end = Number(cue.end);
    const focus = focusOf(cue);
    let usedFocus = 0;
    let before = 0;
    const pieces = groups.map(([from, to], gi) => {
      const text = joinUnits(en.slice(from, to));
      const words = counts.slice(from, to).reduce((a, b) => a + b, 0);
      const piece = { ...cue, text, translation_vi: joinUnits(vi.slice(from, to)) };
      piece.start = gi === 0 ? start : +(start + (end - start) * before / total).toFixed(3);
      before += words;
      piece.end = gi === groups.length - 1 ? end : +(start + (end - start) * before / total).toFixed(3);
      const blanks = blankCount(text);
      if (blanks) {
        piece.translation_focus = focus.slice(usedFocus, usedFocus + blanks);
        usedFocus += blanks;
      } else delete piece.translation_focus;
      return piece;
    });
    if (blankCount(cue.text) && usedFocus !== focus.length) return null;
    return pieces;
  }

  // Returns { segments, splits, unsplit }. splits[i] = [originalIndex, pieces].
  function splitLong(segments, options = {}) {
    const opt = { splitWords: 26, splitSeconds: 12, targetWords: 16, targetSeconds: 7, minWords: 15, minSentences: 2, requirePieces: false, ...options };
    const out = [];
    const splits = [];
    const unsplit = [];
    (Array.isArray(segments) ? segments : []).forEach((cue, index) => {
      const pieces = splitCue(cue, opt);
      if (pieces) { splits.push([index, pieces.length]); out.push(...pieces); return; }
      if (countWords(cue.text) > opt.splitWords || duration(cue) > opt.splitSeconds) unsplit.push(index);
      out.push({ ...cue });
    });
    return { segments: out, splits, unsplit };
  }

  // ---- "Làm lại hội thoại": one line per cue, balanced cue sizes ----
  // 1) line breaks inside a cue become " /- " (next speaker) or a space (wrapped line);
  // 2) cues are regrouped (dynamic programming) so every cue has at least
  //    minSentences sentences OR minWords words and none is much longer than maxWords;
  // 3) cues that are still too long are split at sentence / speaker boundaries.
  const REDIALOGUE = {
    minWords: 15, minSentences: 2, maxWords: 30, maxSeconds: 13, hardWords: 40, hardSeconds: 16,
    maxGapSeconds: 3, maxGroup: 8, targetWords: 20, splitWords: 30, splitSeconds: 13, targetSeconds: 8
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
        // A group a little over the soft limit is acceptable: it is split again
        // at sentence / speaker boundaries below whenever that is possible.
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
    const splitResult = splitLong(merged, {
      splitWords: opt.splitWords, splitSeconds: opt.splitSeconds,
      targetWords: opt.targetWords, targetSeconds: opt.targetSeconds,
      minWords: opt.minWords, minSentences: opt.minSentences, requirePieces: true
    });
    const segmentsOut = splitResult.segments;
    const mergeGroups = groups.filter(g => g.length > 1);
    const changes = [];
    if (mergeGroups.length) changes.push(mergeGroups[0][0]);
    if (splitResult.splits.length) changes.push(groups[splitResult.splits[0][0]][0]);
    const short = [], tooLong = [];
    segmentsOut.forEach((cue, index) => {
      if (!satisfies(cue.text, opt)) short.push(index);
      if (countWords(cue.text) > opt.hardWords) tooLong.push(index);
    });
    return {
      segments: segmentsOut, merges: mergeGroups, groups, splits: splitResult.splits,
      splitPieces: splitResult.splits.reduce((sum, [, pieces]) => sum + pieces - 1, 0),
      short, tooLong, collapsed,
      firstChange: changes.length ? Math.min(...changes) : Infinity,
      before: list.length, after: segmentsOut.length
    };
  }

  return {
    DEFAULTS, REDIALOGUE, plan, analyze, countWords, blankCount, repairOverlaps, splitLong, sentencesOf,
    unitsOf, sentenceCount, satisfies, collapseCue, collapseLines, rebalance
  };
});
