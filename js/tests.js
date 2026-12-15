/* LoopLab self-tests. Loaded by tests.html. No test framework, no dependencies. */
(function () {
  'use strict';
  const LL = window.LL;
  const B = LL.Instruments;
  const U = LL.SongUtil;
  const Songs = LL.Songs;
  const S = LL.Synth;

  function assert(cond, msg) { if (!cond) throw new Error(msg); }
  function OfflineCtor() {
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!C) throw new Error('OfflineAudioContext is not available in this browser.');
    return C;
  }
  function peakOf(buffer) {
    let peak = 0, bad = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const d = buffer.getChannelData(c);
      for (let i = 0; i < d.length; i += 3) {
        const v = d[i];
        if (!isFinite(v)) bad++; else if (Math.abs(v) > peak) peak = Math.abs(v);
      }
    }
    return { peak: peak, bad: bad };
  }

  const TESTS = [];
  function test(name, fn) { TESTS.push({ name: name, fn: fn }); }

  test('At least 120 instruments exist', function () {
    const count = B.count;
    assert(count >= 120, 'Only ' + count + ' instruments found');
    const fams = B.FAMILIES.filter(function (f) { return B.all().some(function (i) { return i.family === f.name; }); });
    assert(fams.length >= 16, 'Expected at least 16 used families, found ' + fams.length);
    const kits = B.all().filter(function (i) { return i.kind === 'drums'; });
    assert(kits.length === 4, 'Expected 4 drum kits, found ' + kits.length);
    return count + ' instruments across ' + fams.length + ' families, including ' + kits.length + ' drum kits';
  });

  test('Every instrument has a real name, blurb and unique id', function () {
    const ids = new Set();
    B.all().forEach(function (inst) {
      assert(inst.id && !ids.has(inst.id), 'Duplicate or empty id: ' + inst.id);
      ids.add(inst.id);
      assert(inst.name && inst.name.length >= 3, 'Missing name for ' + inst.id);
      assert(inst.blurb && inst.blurb.length >= 8, 'Missing description for ' + inst.id);
      assert(/^[A-Za-z0-9][A-Za-z0-9 '&.()\-]+$/.test(inst.name), 'Odd name: ' + inst.name);
    });
    return ids.size + ' unique ids, all with names and descriptions';
  });

  test('All instruments have distinct sound parameters', function () {
    const seen = new Map();
    const dups = [];
    B.all().forEach(function (inst) {
      const sig = B.signature(inst);
      if (seen.has(sig)) dups.push(seen.get(sig) + ' / ' + inst.id); else seen.set(sig, inst.id);
    });
    assert(dups.length === 0, 'Instruments with identical parameters: ' + dups.join(', '));
    const waves = new Set();
    B.all().forEach(function (inst) { (inst.oscs || []).forEach(function (o) { waves.add(o.wave); }); });
    assert(waves.size >= 10, 'Expected many waveform types, found ' + waves.size);
    return seen.size + ' unique parameter sets; ' + waves.size + ' oscillator waveforms (built-in plus custom)';
  });

  test('Required instrument families are present and filled', function () {
    const required = ['Pianos', 'Keys', 'Organs', 'Guitars', 'Basses', 'Strings', 'Brass', 'Reeds', 'Flutes',
      'Synth Lead', 'Synth Pad', 'Synth Pluck', 'Synth Bass', 'Bells & Mallets', 'Ethnic & Plucked', 'Percussion', 'Drums', 'SFX'];
    const counts = [];
    required.forEach(function (name) {
      const n = B.all().filter(function (i) { return i.family === name; }).length;
      assert(n > 0, 'Family is empty: ' + name);
      counts.push(name + ': ' + n);
    });
    return counts.join(', ');
  });

  test('Drum kits have 20 distinct drum sounds', function () {
    assert(B.DRUM_ROWS.length >= 16, 'Need at least 16 drum rows, found ' + B.DRUM_ROWS.length);
    assert(B.DRUM_ROWS.length === 20, 'Expected 20 drum rows, found ' + B.DRUM_ROWS.length);
    const keys = new Set(B.DRUM_ROWS.map(function (r) { return r.key; }));
    ['kick', 'snare', 'rim', 'clap', 'hatClosed', 'hatPedal', 'hatOpen', 'tomLow', 'tomMidLow', 'tomHigh',
      'crash', 'crash2', 'ride', 'rideBell', 'cowbell', 'tambourine', 'shaker'].forEach(function (k) {
      assert(keys.has(k), 'Missing drum sound: ' + k);
    });
    const mids = new Set(B.DRUM_ROWS.map(function (r) { return r.midi; }));
    assert(mids.size === B.DRUM_ROWS.length, 'Drum MIDI notes must be unique');
    const kits = B.all().filter(function (i) { return i.kind === 'drums'; });
    assert(kits.length === 4, 'Expected 4 kits');
    const styles = new Set(kits.map(function (k) { return k.drumStyle; }));
    assert(styles.size === 4, 'Drum kit styles must differ');
    return B.DRUM_ROWS.length + ' drum sounds x ' + kits.length + ' kits = ' + (B.DRUM_ROWS.length * kits.length) + ' kit-specific drum voices';
  });

  test('Demo song loads ready to play', function () {
    const song = Songs.createDemoSong();
    assert(song.bpm === 160, 'Demo tempo should be 160 BPM');
    assert(song.bars === 4, 'Demo should be 4 bars');
    assert(song.grid === 8, 'Demo should use an eighth-note grid');
    assert(song.loop === true, 'Demo should loop');
    assert(song.tracks.length >= 4, 'Demo needs at least 4 tracks');
    const total = U.totalSteps(song);
    let notes = 0, drumNotes = 0;
    song.tracks.forEach(function (t) {
      const inst = B.get(t.inst);
      assert(inst, 'Unknown instrument in demo: ' + t.inst);
      t.notes.forEach(function (n) {
        notes++;
        assert(n[0] >= 0 && n[0] < total, 'Demo note step out of range');
        if (inst.kind === 'drums') {
          assert(B.drumRowByMidi(n[1]) >= 0, 'Demo drum note has no row');
          drumNotes++;
        } else {
          assert(n[1] >= t.base && n[1] <= t.base + 15, 'Demo note outside its 16-row grid');
        }
      });
    });
    assert(notes >= 60, 'Expected a full demo, found only ' + notes + ' notes');
    assert(drumNotes >= 20, 'Demo should include a real drum part');
    assert(Math.abs(U.songDuration(song) - 6) < 0.001, '4 bars at 160 BPM should last 6 seconds');
    const norm = Songs.normalizeSong(JSON.parse(JSON.stringify(song)));
    assert(norm && norm.tracks.length === song.tracks.length, 'Demo failed save normalization');
    let count = 0; norm.tracks.forEach(function (t) { count += t.notes.length; });
    assert(count === notes, 'Normalizer dropped demo notes');
    return song.tracks.length + ' tracks, ' + notes + ' notes, ' + U.songDuration(song).toFixed(1) + ' s loop at ' + song.bpm + ' BPM';
  });

  test('Blank song has fresh empty tracks', function () {
    const song = Songs.createBlankSong();
    assert(song.tracks.length >= 4, 'Blank song needs at least 4 tracks');
    assert(song.bpm === 120, 'Blank song tempo should be 120');
    let notes = 0;
    song.tracks.forEach(function (t) {
      assert(B.get(t.inst), 'Blank song has an unknown instrument');
      notes += t.notes.length;
      assert(t.inst !== 'kit-arcade', 'Blank song should start with the default studio kit');
    });
    assert(notes === 0, 'Blank song should have no notes');
    return song.tracks.length + ' empty tracks, ' + song.bpm + ' BPM, ' + song.bars + ' bars';
  });

  test('MIDI writer: variable length, header, lengths and note counts', function () {
    const vlq = LL.MIDI.vlq;
    assert(String(vlq(0)) === '0', 'VLQ 0 failed');
    assert(String(vlq(127)) === '127', 'VLQ 127 failed');
    assert(String(vlq(128)) === '129,0', 'VLQ 128 failed');
    assert(String(vlq(16383)) === '255,127', 'VLQ 16383 failed');
    const song = Songs.createDemoSong();
    const bytes = LL.MIDI.write(song);
    const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    assert(tag === 'MThd', 'Missing MThd header');
    const hlen = (bytes[4] << 24) | (bytes[5] << 16) | (bytes[6] << 8) | bytes[7];
    assert(hlen === 6, 'Header length must be 6, found ' + hlen);
    const format = (bytes[8] << 8) | bytes[9];
    const ntrks = (bytes[10] << 8) | bytes[11];
    const division = (bytes[12] << 8) | bytes[13];
    assert(format === 1, 'Expected format 1, found ' + format);
    assert(ntrks === song.tracks.length + 1, 'Expected ' + (song.tracks.length + 1) + ' tracks, found ' + ntrks);
    assert(division === 480, 'Expected 480 PPQ, found ' + division);
    const info = LL.MIDI.inspect(bytes);
    assert(info.ok, 'MIDI inspect failed: ' + info.error);
    assert(info.trackLengths.length === ntrks, 'Track chunk count mismatch');
    let expectedLen = 14;
    info.trackLengths.forEach(function (l) { expectedLen += 8 + l; });
    assert(expectedLen === bytes.length, 'File length does not match header + chunks');
    let totalNotes = 0;
    song.tracks.forEach(function (t) { totalNotes += t.notes.length; });
    assert(info.noteOn === totalNotes, 'Note-on count ' + info.noteOn + ' != notes ' + totalNotes);
    assert(info.noteOff === totalNotes, 'Note-off count ' + info.noteOff + ' != notes ' + totalNotes);
    assert(info.tempos.length === 1 && info.tempos[0] === 375000, 'Tempo event should be 375000 microseconds (160 BPM), got ' + info.tempos[0]);
    return bytes.length + ' bytes, ' + ntrks + ' tracks, ' + info.noteOn + ' notes, 480 PPQ, ' + info.tempos[0] + ' us/quarter';
  });

  test('MIDI writer handles blank songs and 16th-note grids', function () {
    const blank = Songs.createBlankSong();
    const b1 = LL.MIDI.write(blank);
    const i1 = LL.MIDI.inspect(b1);
    assert(i1.ok, 'Blank song MIDI is invalid: ' + i1.error);
    assert(i1.noteOn === 0 && i1.noteOff === 0, 'Blank song should have no notes');
    assert(i1.tracks === blank.tracks.length + 1, 'Blank song track count wrong');
    const fast = Songs.createBlankSong();
    fast.grid = 16; fast.bpm = 240; fast.bars = 2;
    fast.tracks[0].notes = [[0, 60], [1, 62], [7, 64], [15, 65], [31, 67]];
    const b2 = LL.MIDI.write(fast);
    const i2 = LL.MIDI.inspect(b2);
    assert(i2.ok, '16th-note MIDI is invalid: ' + i2.error);
    assert(i2.noteOn === 5 && i2.noteOff === 5, '16th-note MIDI note counts wrong');
    assert(i2.tempos[0] === 250000, '240 BPM should be 250000 us/quarter');
    return 'Blank: ' + b1.length + ' bytes; 16th-note test: ' + b2.length + ' bytes with 5 notes';
  });

  test('WAV encoder writes a valid 16-bit stereo header', function () {
    const sr = 44100, len = 100;
    const L = new Float32Array(len), R = new Float32Array(len);
    for (let i = 0; i < len; i++) { L[i] = Math.sin(i / 5) * 0.5; R[i] = -L[i] * 0.5; }
    const mock = { numberOfChannels: 2, length: len, sampleRate: sr, getChannelData: function (c) { return c === 0 ? L : R; } };
    const bytes = LL.Wav.encode(mock);
    const tagAt = function (o) { return String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]); };
    const u32 = function (o) { return (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0; };
    const u16 = function (o) { return bytes[o] | (bytes[o + 1] << 8); };
    assert(tagAt(0) === 'RIFF', 'Missing RIFF tag');
    assert(tagAt(8) === 'WAVE', 'Missing WAVE tag');
    assert(tagAt(12) === 'fmt ', 'Missing fmt chunk');
    assert(tagAt(36) === 'data', 'Missing data chunk');
    assert(u32(4) === 36 + len * 4, 'RIFF size wrong');
    assert(u16(20) === 1, 'Audio format must be PCM (1)');
    assert(u16(22) === 2, 'Must be stereo');
    assert(u32(24) === sr, 'Sample rate wrong');
    assert(u32(28) === sr * 4, 'Byte rate wrong');
    assert(u16(32) === 4, 'Block align wrong');
    assert(u16(34) === 16, 'Bits per sample must be 16');
    assert(u32(40) === len * 4, 'Data size wrong');
    assert(bytes.length === 44 + len * 4, 'File length wrong');
    let nonzero = 0;
    for (let i = 44; i < bytes.length; i += 2) { const v = bytes[i] | (bytes[i + 1] << 8); if (v !== 0) nonzero++; }
    assert(nonzero > 50, 'Encoded samples are silent');
    return bytes.length + ' bytes, PCM 16-bit stereo at ' + sr + ' Hz, non-silent samples';
  });

  test('Audio graph builds for all 166 instruments and all 80 drum voices', async function () {
    const sr = 22050;
    const OC = OfflineCtor();
    const ctx = new OC(2, Math.ceil(sr * 2.0), sr);
    const master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    const all = B.all();
    let t = 0.01, synths = 0, drums = 0;
    const spacing = 0.004;
    for (let i = 0; i < all.length; i++) {
      const inst = all[i];
      if (inst.kind === 'drums') {
        for (let r = 0; r < B.DRUM_ROWS.length; r++) {
          try { S.playNote(ctx, master, inst, B.DRUM_ROWS[r].midi, t, 0.05, 0.9); }
          catch (e) { throw new Error('Drum graph failed: ' + inst.id + ' / ' + B.DRUM_ROWS[r].key + ': ' + e.message); }
          drums++;
          t += spacing * 0.5;
        }
      } else {
        const midi = Math.max(24, Math.min(96, inst.base + 7));
        try { S.playNote(ctx, master, inst, midi, t, 0.05, 0.8); }
        catch (e) { throw new Error('Synth graph failed: ' + inst.id + ': ' + e.message); }
        synths++;
        t += spacing;
      }
    }
    const rendered = await ctx.startRendering();
    const p = peakOf(rendered);
    assert(p.bad === 0, 'Audio contains NaN or Infinity samples');
    assert(p.peak > 0.01, 'Rendered graph is silent (peak ' + p.peak + ')');
    return synths + ' synth graphs + ' + drums + ' drum voices built without errors; rendered peak ' + p.peak.toFixed(3) + ', no bad samples';
  });

  test('Per-track effects build and render (chorus, echo, room)', async function () {
    const sr = 22050;
    const OC = OfflineCtor();
    const ctx = new OC(2, Math.ceil(sr * 1.1), sr);
    const fx = S.createFxChain(ctx, { chorus: 0.6, delay: { time: 0.14, feedback: 0.3, mix: 0.25 }, reverb: { size: 0.7, mix: 0.3 } });
    fx.output.connect(ctx.destination);
    S.playNote(ctx, fx.input, B.get('pad-warm-cloud'), 57, 0.01, 0.25, 1);
    S.playNote(ctx, fx.input, B.get('kit-808'), B.drumByKey('kick').midi, 0.01, 0.2, 1);
    const rendered = await ctx.startRendering();
    const p = peakOf(rendered);
    assert(p.bad === 0, 'Effect chain produced bad samples');
    assert(p.peak > 0.005, 'Effect chain output is silent');
    return 'Chorus + echo + room impulse rendered; peak ' + p.peak.toFixed(3);
  });

  test('Song timing math is right for eighth and sixteenth grids', function () {
    const song = { bpm: 160, bars: 4, grid: 8 };
    assert(U.stepsPerBeat(song) === 2, 'Eighth grid needs 2 steps per beat');
    assert(U.stepsPerBar(song) === 8, 'Eighth grid needs 8 steps per bar');
    assert(U.totalSteps(song) === 32, '4 bars of eighths should be 32 steps');
    assert(Math.abs(U.stepDur(song) - 0.1875) < 1e-9, 'Eighth step at 160 BPM must be 0.1875 s');
    assert(Math.abs(U.songDuration(song) - 6) < 1e-9, '4 bars at 160 BPM must be 6 s');
    const s16 = { bpm: 120, bars: 2, grid: 16 };
    assert(U.totalSteps(s16) === 32, '2 bars of sixteenths should be 32 steps');
    assert(Math.abs(U.stepDur(s16) - 0.125) < 1e-9, 'Sixteenth step at 120 BPM must be 0.125 s');
    assert(Math.abs(U.songDuration(s16) - 4) < 1e-9, '2 bars at 120 BPM must be 4 s');
    return '8th: 0.1875 s/step at 160 BPM; 16th: 0.125 s/step at 120 BPM';
  });

  test('Full demo song renders offline and encodes to WAV', async function () {
    const song = Songs.createDemoSong();
    const engine = new LL.Engine();
    const res = await engine.renderOffline(song, 22050);
    const p = peakOf(res.buffer);
    assert(p.bad === 0, 'Demo render has bad samples');
    assert(res.peak > 0.02, 'Demo render is too quiet or silent (peak ' + res.peak + ')');
    assert(res.duration >= 5.9, 'Demo render is shorter than the song (' + res.duration + ' s)');
    const bytes = LL.Wav.encode(res.buffer);
    const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    assert(tag === 'RIFF', 'WAV header missing');
    const dataLen = bytes[40] | (bytes[41] << 8) | (bytes[42] << 16) | (bytes[43] << 24);
    assert(dataLen === res.buffer.length * 4, 'WAV data length does not match rendered frames');
    assert(bytes.length === 44 + dataLen, 'WAV file length mismatch');
    return 'Rendered ' + res.duration.toFixed(2) + ' s at 22.05 kHz; peak after trim ' + res.peak.toFixed(3) + '; WAV ' + bytes.length + ' bytes valid';
  });

  test('Save normalizer keeps good data and drops bad data safely', function () {
    const raw = {
      name: '  Test Song  ', bpm: 999, bars: 99, grid: 16, loop: false,
      tracks: [
        { id: 'a', inst: 'concert-grand', base: 61, vol: 400, muted: true, solo: false, notes: [[0, 60], [0, 60], [200, 72], [0, 200], ['x', 1], [1, 62]] },
        { id: 'a', inst: 'kit-studio', base: 48, vol: -5, notes: [[0, 36], [1, 36], [2, 99], [3, 38]] },
        { id: 'c', inst: 'not-a-real-instrument', notes: [[0, 60]] },
        'bad track'
      ]
    };
    const n = Songs.normalizeSong(raw);
    assert(n, 'Normalizer rejected a usable song');
    assert(n.name === 'Test Song', 'Name was not trimmed');
    assert(n.bpm === 240 && n.bars === 8, 'BPM and bars were not clamped (got ' + n.bpm + ', ' + n.bars + ')');
    assert(n.grid === 16 && n.loop === false, 'Grid or loop flag lost');
    assert(n.tracks.length === 2, 'Expected 2 valid tracks, found ' + n.tracks.length);
    assert(n.tracks[0].id !== n.tracks[1].id, 'Duplicate track ids were not replaced');
    assert(n.tracks[0].base === 60, 'Base should snap to the nearest octave, got ' + n.tracks[0].base);
    assert(n.tracks[0].vol === 100 && n.tracks[1].vol === 0, 'Volume was not clamped to 0..100');
    assert(n.tracks[0].notes.length === 2, 'Invalid, out-of-range, duplicate and past-the-end notes must be dropped');
    let drumNotes = 0;
    n.tracks[1].notes.forEach(function (x) { if (B.drumRowByMidi(x[1]) >= 0) drumNotes++; else throw new Error('Bad drum note survived: ' + x[1]); });
    assert(drumNotes === 3, 'Drum notes should be validated against kit rows (kept ' + drumNotes + ')');
    assert(Songs.normalizeSong(null) === null && Songs.normalizeSong({ tracks: [] }) === null, 'Empty or null songs must be rejected');
    return 'Clamped values, dropped bad tracks and notes, kept ' + (n.tracks[0].notes.length + n.tracks[1].notes.length) + ' valid notes';
  });

  /* ---------- Tiny test page runner ---------- */
  function renderRow(r) {
    const row = document.createElement('div');
    row.className = 'test-row ' + (r.ok ? 'pass' : 'fail');
    const badge = document.createElement('span');
    badge.className = 'test-badge';
    badge.textContent = r.ok ? 'PASS' : 'FAIL';
    const body = document.createElement('div');
    body.className = 'test-body';
    const name = document.createElement('div');
    name.className = 'test-name';
    name.textContent = r.name;
    const detail = document.createElement('div');
    detail.className = 'test-detail';
    detail.textContent = r.detail;
    body.appendChild(name); body.appendChild(detail);
    const ms = document.createElement('span');
    ms.className = 'test-ms';
    ms.textContent = r.ms != null ? Math.round(r.ms) + ' ms' : '…';
    row.appendChild(badge); row.appendChild(body); row.appendChild(ms);
    return row;
  }

  async function runAll() {
    const listEl = document.getElementById('testList');
    const banner = document.getElementById('testBanner');
    const counts = document.getElementById('testCounts');
    const rerun = document.getElementById('rerunTests');
    if (rerun) rerun.disabled = true;
    listEl.innerHTML = '';
    banner.className = 'test-banner running';
    banner.textContent = 'Running tests…';
    counts.textContent = TESTS.length + ' checks queued';
    document.documentElement.dataset.tests = 'running';
    window.__testsDone = false;
    const results = [];
    const started = performance.now();
    for (let i = 0; i < TESTS.length; i++) {
      const t = TESTS[i];
      // Give the browser a moment to paint the progress line between checks.
      await new Promise(function (r) { setTimeout(r, 0); });
      const t0 = performance.now();
      let row;
      try {
        const detail = await t.fn();
        row = { name: t.name, ok: true, detail: detail || 'Passed', ms: performance.now() - t0 };
      } catch (err) {
        row = { name: t.name, ok: false, detail: (err && err.message) ? err.message : String(err), ms: performance.now() - t0 };
      }
      results.push(row);
      listEl.appendChild(renderRow(row));
      const passed = results.filter(function (r) { return r.ok; }).length;
      counts.textContent = passed + ' passed · ' + (results.length - passed) + ' failed · ' + results.length + ' / ' + TESTS.length + ' done';
      banner.textContent = 'Running tests… ' + (i + 1) + ' of ' + TESTS.length;
    }
    const passed = results.filter(function (r) { return r.ok; }).length;
    const failed = results.length - passed;
    const totalMs = performance.now() - started;
    banner.className = 'test-banner ' + (failed ? 'has-failures' : 'all-pass');
    banner.textContent = failed ? (failed + (failed === 1 ? ' test failed' : ' tests failed') + ' — see details below') : 'All ' + passed + ' tests passed!';
    counts.textContent = passed + ' passed · ' + failed + ' failed · ' + Math.round(totalMs) + ' ms total';
    document.documentElement.dataset.tests = failed ? 'failed' : 'passed';
    window.__testResults = { ok: failed === 0, passed: passed, failed: failed, total: results.length, ms: totalMs, results: results };
    window.__testsDone = true;
    if (rerun) rerun.disabled = false;
  }

  window.LL_TESTS = { tests: TESTS, runAll: runAll };
  function boot() {
    const rerun = document.getElementById('rerunTests');
    if (rerun) rerun.addEventListener('click', runAll);
    runAll();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
