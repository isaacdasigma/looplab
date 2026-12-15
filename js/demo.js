/* LoopLab song data: demo tune, blank song, safe song normalizer, track colors. */
(function () {
  'use strict';
  const LL = (window.LL = window.LL || {});
  const B = LL.Instruments;

  const COLORS = ['#c3f53c', '#3dd6d0', '#ff6fa5', '#ffc857', '#a78bfa', '#ff7a59', '#5ab8ff', '#5ee6a8'];
  const MAX_TRACKS = 8;
  const MAX_BARS = 8;
  const MIN_BARS = 1;

  function uid(prefix) {
    return (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function mkTrack(instId, base, vol, label, notes) {
    const inst = B.get(instId);
    return {
      id: uid('trk'),
      inst: instId,
      base: base != null ? base : (inst ? inst.base : 48),
      vol: vol != null ? vol : 75,
      muted: false,
      solo: false,
      label: label || '',
      notes: notes || []
    };
  }

  function dm(key) {
    const row = B.drumByKey(key);
    if (!row) throw new Error('No drum row: ' + key);
    return row.midi;
  }

  function createDemoSong() {
    const lead = [
      [0, 74], [1, 77], [2, 81], [4, 79], [5, 77], [6, 76],
      [8, 74], [9, 77], [10, 82], [12, 81], [13, 79], [14, 77], [15, 74],
      [16, 72], [17, 77], [18, 81], [19, 84], [21, 81], [22, 79], [23, 77],
      [24, 76], [25, 79], [26, 84], [28, 82], [29, 81], [30, 79], [31, 73]
    ];
    const bass = [
      [0, 38], [1, 38], [2, 50], [3, 38], [4, 41], [5, 45], [6, 48], [7, 45],
      [8, 46], [9, 46], [10, 50], [11, 46], [12, 41], [13, 46], [14, 50], [15, 41],
      [16, 41], [17, 41], [18, 48], [19, 41], [20, 45], [21, 48], [22, 41], [23, 43],
      [24, 48], [25, 48], [26, 43], [27, 48], [28, 40], [29, 43], [30, 46], [31, 48]
    ];
    const chords = [
      { at: 1, notes: [50, 53, 57] }, { at: 3, notes: [50, 53, 57] }, { at: 5, notes: [50, 53, 57] }, { at: 7, notes: [50, 53, 57] },
      { at: 9, notes: [46, 50, 53] }, { at: 11, notes: [46, 50, 53] }, { at: 13, notes: [46, 50, 53] }, { at: 15, notes: [46, 50, 53] },
      { at: 17, notes: [53, 57, 60] }, { at: 19, notes: [53, 57, 60] }, { at: 21, notes: [53, 57, 60] }, { at: 23, notes: [53, 57, 60] },
      { at: 25, notes: [48, 52, 55] }, { at: 27, notes: [48, 52, 55] }, { at: 29, notes: [48, 52, 55] }, { at: 31, notes: [48, 52, 55] }
    ];
    const stabs = [];
    chords.forEach(function (c) { c.notes.forEach(function (m) { stabs.push([c.at, m]); }); });
    const padChords = [
      { at: 0, notes: [50, 53, 57] }, { at: 8, notes: [46, 50, 53] },
      { at: 16, notes: [53, 57, 60] }, { at: 24, notes: [48, 52, 55] }
    ];
    const pad = [];
    padChords.forEach(function (c) { c.notes.forEach(function (m) { pad.push([c.at, m]); }); });

    const drums = [];
    function hit(key, step) { drums.push([step, dm(key)]); }
    for (let bar = 0; bar < 4; bar++) {
      const b = bar * 8;
      // Closed hats on every eighth, with open hats for lift in bars 2-4.
      const hatEnd = bar === 3 ? 4 : 7;
      for (let s = 0; s <= hatEnd; s++) hit('hatClosed', b + s);
      if (bar >= 1) hit('hatOpen', b + 7);
      // Kick and snare backbeat.
      hit('kick', b);
      hit('kick', b + 4);
      if (bar === 1) hit('kick', b + 7);
      if (bar === 2) hit('kick', b + 3);
      if (bar < 3) {
        hit('snare', b + 2);
        hit('snare', b + 6);
      } else {
        hit('snare', b + 2);
        hit('hatOpen', b + 4);
        hit('tomMidLow', b + 5);
        hit('tomMidHigh', b + 6);
        hit('tomHigh', b + 7);
      }
      if (bar === 0) hit('crash', b);
      if (bar === 2) hit('crash2', b);
    }

    return {
      id: 'demo-bouncy-d-minor',
      savedId: null,
      isDemo: true,
      name: 'Bouncy D Minor (Demo)',
      bpm: 160,
      bars: 4,
      grid: 8,
      loop: true,
      tracks: [
        mkTrack('lead-sunny-square', 72, 74, 'Lead', lead),
        mkTrack('synth-bass-round', 36, 80, 'Bass', bass),
        mkTrack('ep-tine', 45, 56, 'Keys', stabs),
        mkTrack('pad-warm-cloud', 45, 50, 'Pad', pad),
        mkTrack('kit-studio', 36, 78, 'Drums', drums)
      ]
    };
  }

  function createBlankSong(name) {
    return {
      id: uid('song'),
      savedId: null,
      isDemo: false,
      name: name || 'Untitled Song',
      bpm: 120,
      bars: 4,
      grid: 8,
      loop: true,
      tracks: [
        mkTrack('ep-tine', 48, 74, '', []),
        mkTrack('synth-bass-round', 36, 78, '', []),
        mkTrack('lead-sunny-square', 60, 72, '', []),
        mkTrack('kit-studio', 36, 76, '', [])
      ]
    };
  }

  function clampInt(v, lo, hi, fallback) {
    const n = Math.round(Number(v));
    if (!isFinite(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  }

  // Make any stored/loaded object safe to use, filling gaps with sensible defaults.
  function normalizeSong(raw, opts) {
    opts = opts || {};
    if (!raw || typeof raw !== 'object') return null;
    const song = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid('song'),
      savedId: typeof raw.savedId === 'string' ? raw.savedId : null,
      isDemo: !!raw.isDemo,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 48) : 'Untitled Song',
      bpm: clampInt(raw.bpm, 40, 240, 120),
      bars: clampInt(raw.bars, MIN_BARS, MAX_BARS, 4),
      grid: Number(raw.grid) === 16 ? 16 : 8,
      loop: raw.loop !== false,
      tracks: []
    };
    const U = LL.SongUtil;
    const total = U.totalSteps(song);
    const seenTrackIds = new Set();
    const list = Array.isArray(raw.tracks) ? raw.tracks.slice(0, MAX_TRACKS) : [];
    list.forEach(function (t) {
      if (!t || typeof t !== 'object') return;
      const inst = B.get(t.inst);
      if (!inst) return;
      let id = typeof t.id === 'string' && t.id ? t.id : uid('trk');
      if (seenTrackIds.has(id)) id = uid('trk');
      seenTrackIds.add(id);
      const base = t.base != null && isFinite(Number(t.base)) ? Math.max(12, Math.min(108, Math.round(Number(t.base) / 12) * 12)) : inst.base;
      const seen = new Set();
      const notes = [];
      if (Array.isArray(t.notes)) {
        t.notes.forEach(function (n) {
          if (!Array.isArray(n) || n.length < 2) return;
          const s = Math.round(Number(n[0])), m = Math.round(Number(n[1]));
          if (!isFinite(s) || !isFinite(m) || s < 0 || s >= total || m < 0 || m > 127) return;
          if (inst.kind === 'drums' && B.drumRowByMidi(m) < 0) return;
          const key = s + ':' + m;
          if (seen.has(key)) return;
          seen.add(key);
          notes.push([s, m]);
        });
      }
      song.tracks.push({
        id: id,
        inst: inst.id,
        base: inst.kind === 'drums' ? 36 : base,
        vol: clampInt(t.vol, 0, 100, 75),
        muted: !!t.muted,
        solo: !!t.solo,
        label: typeof t.label === 'string' ? t.label.slice(0, 24) : '',
        notes: notes
      });
    });
    if (!song.tracks.length && !opts.allowEmpty) return null;
    return song;
  }

  function cloneSong(song) {
    return JSON.parse(JSON.stringify(song));
  }

  function colorFor(index) { return COLORS[index % COLORS.length]; }

  LL.Songs = {
    COLORS: COLORS,
    MAX_TRACKS: MAX_TRACKS,
    MAX_BARS: MAX_BARS,
    MIN_BARS: MIN_BARS,
    uid: uid,
    mkTrack: mkTrack,
    dm: dm,
    createDemoSong: createDemoSong,
    createBlankSong: createBlankSong,
    normalizeSong: normalizeSong,
    cloneSong: cloneSong,
    colorFor: colorFor
  };
})();
