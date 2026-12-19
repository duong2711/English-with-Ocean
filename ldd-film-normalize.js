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

  return { DEFAULTS, plan, analyze, countWords, blankCount };
});
