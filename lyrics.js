(function (scope) {
  'use strict';
  // The file offset is in ms. A positive LRC offset displays each cue earlier.
  // Per-song manual calibration stays outside this parser.
  function parse(raw) {
    if (typeof raw !== 'string') return [];
    const lines = raw.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
    const timestamps = new Map();
    let offset = 0;
    for (const line of lines) {
      let text = line.trim();
      const shift = /^\[offset\s*:\s*([+-]?\d{1,9})\s*\]$/i.exec(text);
      if (shift) {
        offset = Number(shift[1]);
        continue;
      }
      const cues = [];
      let tag;
      while ((tag = /^\[(\d{1,5}):([0-5]?\d)(?:[.:,](\d{1,3}))?\]\s*/.exec(text))) {
        cues.push((Number(tag[1]) * 60 + Number(tag[2])) * 1000 +
          Number((tag[3] || '').padEnd(3, '0')));
        text = text.slice(tag[0].length);
      }
      if (!cues.length) continue;
      // Enhanced LRC has per-word markers. Keep the words, sync by line.
      text = text.replace(/<\d{1,5}:[0-5]?\d(?:[.:,]\d{1,3})?>/g, '').trim();
      if (!text) continue;
      for (const ms of cues) {
        if (!timestamps.has(ms)) timestamps.set(ms, new Set());
        timestamps.get(ms).add(text);
      }
    }
    // Preserve pre-roll times instead of combining several lines at t=0.
    return Array.from(timestamps, ([ms, group]) => ({
      time: (ms - offset) / 1000, lines: Array.from(group)
    })).sort((a, b) => a.time - b.time);
  }

  function at(rows, posSeconds) {
    if (!rows || !Number.isFinite(posSeconds)) return -1;
    let lo = 0, hi = rows.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (rows[mid].time <= posSeconds) lo = mid + 1;
      else hi = mid;
    }
    return lo - 1;
  }

  function decode(bytes) {
    const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (data[0] === 0xff && data[1] === 0xfe) return new TextDecoder('utf-16le').decode(data);
    if (data[0] === 0xfe && data[1] === 0xff) return new TextDecoder('utf-16be').decode(data);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(data); }
    catch { return new TextDecoder('gb18030').decode(data); }
  }

  const api = Object.freeze({ parse, at, decode });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else scope.RILyrics = api;
})(globalThis);
