/* Temporary job: render Deltarune-ish (Full, 2:00) with LoopLab's own offline renderer in headless Chromium. */
const http = require('http');
const fs = require('fs');
const path = require('path');

function buildRender() {
  const LEAD_A = [
    [74, 77, 81, 84, 81, 77, 74, 77],
    [74, 77, 82, 86, 82, 77, 74, 77],
    [72, 77, 81, 84, 81, 77, 72, 77],
    [76, 79, 84, 88, 84, 79, 76, 79],
    [74, 77, 81, 84, 81, 77, 74, 77],
    [74, 77, 82, 86, 82, 77, 74, 77],
    [72, 77, 81, 84, 81, 77, 72, 77],
    [76, 79, 84, 88, 86, 84, 82, 81]
  ];
  const CHORDS_A = [
    [62, 65, 69, 72], // Dm
    [58, 62, 65, 69], // Bb
    [65, 69, 72],     // F
    [60, 64, 67, 72], // C
    [62, 65, 69, 72],
    [58, 62, 65, 69],
    [65, 69, 72],
    [60, 64, 67, 72]
  ];
  const BASS_A = [
    [38, 38, 38, 38, 38, 38, 36, 38],
    [34, 34, 34, 34, 34, 34, 33, 34],
    [41, 41, 41, 41, 41, 41, 40, 41],
    [36, 36, 36, 36, 36, 36, 35, 36],
    [38, 38, 38, 38, 38, 38, 36, 38],
    [34, 34, 34, 34, 34, 34, 33, 34],
    [41, 41, 41, 41, 41, 41, 40, 41],
    [36, 36, 36, 36, 36, 36, 35, 36]
  ];
  const BELL_A = [86, 86, 84, 88, 86, 86, 84, 88];
  const B_LEAD = [
    [77, 82, 86, 89, 86, 82, 77, 82], // Bb: F5 Bb5 D6 F6 D6 Bb5 F5 Bb5
    [76, 79, 84, 88, 84, 79, 76, 79], // C:  E5 G5 C6 E6 C6 G5 E5 G5
    [77, 81, 86, 89, 86, 81, 77, 81], // Dm: F5 A5 D6 F6 D6 A5 F5 A5
    [76, 79, 85, 88, 85, 79, 76, 79]  // A7: E5 G5 C#6 E6 C#6 G5 E5 G5
  ];
  const B_CHORDS = [
    [58, 62, 65, 69], // Bb: Bb3 D4 F4 A4
    [60, 64, 67, 72], // C:  C4 E4 G4 C5
    [62, 65, 69, 72], // Dm: D4 F4 A4 C5
    [57, 61, 64, 67]  // A7: A3 C#4 E4 G4
  ];
  const B_BASS = [
    [34, 34, 34, 34, 34, 34, 33, 34], // Bb1 x6 A1 Bb1
    [36, 36, 36, 36, 36, 36, 35, 36], // C2 x6 B1 C2
    [38, 38, 38, 38, 38, 38, 36, 38], // D2 x6 C2 D2
    [33, 33, 33, 33, 33, 33, 32, 33]  // A1 x6 G#1 A1
  ];
  const BRIDGE_LEAD = [
    [74, 81], // Dm: D5 then A5
    [77, 84], // Bb: F5 then C6
    [81, 84], // F:  A5 then C6
    [79, 84], // C:  G5 then C6
    [74, 81],
    [77, 84],
    [81, 84],
    [79, 84]
  ];
  const OUTRO_ROOTS = [38, 34, 41, 36, 38]; // D2 Bb1 F2 C2 D2, bars 73-77
  const KICK = 36, SNARE = 38, HAT = 42;
  const MIX = {
    lead: 72, leadIntro: 46, leadBridge: 56, leadOct: 32,
    chords: 48, chordsBridge: 42, bass: 57, drums: 60, hatsIntro: 34,
    bell: 22, bellUp: 32
  };

  const at = (bar, cell) => (bar - 1) * 8 + cell;
  function sortNotes(notes) {
    notes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return notes;
  }
  function mk(id, inst, base, vol, label) {
    return { id, inst, base, vol, muted: false, solo: false, label, notes: [] };
  }
  function addNote(track, bar, cell, midi, dur) {
    const n = [at(bar, cell), midi];
    if (dur != null) n.push(dur);
    track.notes.push(n);
  }
  function addChord(track, bar, chord, cells, dur) {
    cells.forEach((cell) => chord.forEach((m) => addNote(track, bar, cell, m, dur)));
  }
  function addLeadBar(track, bar, pattern, octave) {
    pattern.forEach((m, c) => addNote(track, bar, c, m + (octave || 0)));
  }
  function addGrooveBar(track, bar, opts) {
    opts = opts || {};
    const kicks = opts.kicks || [0, 4];
    const snares = opts.snares || [2, 6];
    const useHats = opts.hats !== false;
    kicks.forEach((c) => addNote(track, bar, c, KICK));
    snares.forEach((c) => addNote(track, bar, c, SNARE));
    if (useHats) for (let c = 0; c < 8; c++) addNote(track, bar, c, HAT);
  }

  const leadIntro = mk('full-lead-intro', 'lead-sunny-square', 72, MIX.leadIntro, 'Lead (intro, soft)');
  const lead = mk('full-lead', 'lead-sunny-square', 72, MIX.lead, 'Lead');
  const leadBridge = mk('full-lead-bridge', 'lead-sunny-square', 72, MIX.leadBridge, 'Lead (bridge)');
  const leadOct = mk('full-lead-octave', 'lead-sunny-square', 84, MIX.leadOct, 'Lead Octave');
  const chords = mk('full-chords', 'ep-tine', 60, MIX.chords, 'Chords');
  const chordsBridge = mk('full-chords-bridge', 'ep-tine', 60, MIX.chordsBridge, 'Chords (bridge)');
  const bass = mk('full-bass', 'synth-bass-round', 36, MIX.bass, 'Bass');
  const drumsIntro = mk('full-drums-intro', 'kit-studio', 36, MIX.hatsIntro, 'Drums (intro hats)');
  const drums = mk('full-drums', 'kit-studio', 36, MIX.drums, 'Drums');
  const bell = mk('full-bell', 'glockenspiel-sparkle', 84, MIX.bell, 'Bell');
  const bellA2 = mk('full-bell-a2', 'glockenspiel-sparkle', 84, MIX.bellUp, 'Bell (A2)');

  // 1-8 Intro: A chords, bass, quiet closed hats, bell on cell 1; soft lead joins in bar 5.
  for (let bar = 1; bar <= 8; bar++) {
    addChord(chords, bar, CHORDS_A[bar - 1], [0, 4]);
    BASS_A[bar - 1].forEach((m, c) => addNote(bass, bar, c, m));
    for (let c = 0; c < 8; c++) addNote(drumsIntro, bar, c, HAT);
    addNote(bell, bar, 0, BELL_A[bar - 1]);
    if (bar >= 5) addLeadBar(leadIntro, bar, LEAD_A[bar - 1]);
  }

  // 9-24 A1: approved 8-bar loop twice, normal volumes.
  // 49-64 A2: same loop twice with octave-up lead, full drums, louder bell.
  [9, 17, 49, 57].forEach((startBar) => {
    const isA2 = startBar >= 49;
    for (let b = 0; b < 8; b++) {
      const bar = startBar + b;
      const p = LEAD_A[b];
      addLeadBar(lead, bar, p);
      if (isA2) addLeadBar(leadOct, bar, p, 12);
      addChord(chords, bar, CHORDS_A[b], [0, 4]);
      BASS_A[b].forEach((m, c) => addNote(bass, bar, c, m));
      if (isA2) addNote(bellA2, bar, 0, BELL_A[b]);
      addGrooveBar(drums, bar, {});
      if (b === 7) addNote(drums, bar, 7, SNARE); // approved extra snare on cell 8 of bar 8
    }
  });
  for (let bar = 9; bar <= 24; bar++) addNote(bell, bar, 0, BELL_A[(bar - 9) % 8]);

  // 25-40 B1: Bb | C | Dm | A7 repeated four times (16 bars).
  for (let bar = 25; bar <= 40; bar++) {
    const k = (bar - 25) % 4;
    addLeadBar(lead, bar, B_LEAD[k]);
    addChord(chords, bar, B_CHORDS[k], [0, 4]);
    B_BASS[k].forEach((m, c) => addNote(bass, bar, c, m));
    addGrooveBar(drums, bar, {});
  }

  // 41-48 Bridge: sustained chords, bell each bar, sparse lead; no drums or bass.
  for (let bar = 41; bar <= 48; bar++) {
    const k = bar - 41;
    addChord(chordsBridge, bar, CHORDS_A[k], [0], 8);
    addNote(bell, bar, 0, BELL_A[k]);
    addNote(leadBridge, bar, 0, BRIDGE_LEAD[k][0], 4);
    addNote(leadBridge, bar, 4, BRIDGE_LEAD[k][1], 4);
  }

  // 65-72 B2: B section once, biggest; octave lead on top, four-on-the-floor in bars 69-72, snare fill bar 72.
  for (let bar = 65; bar <= 72; bar++) {
    const k = (bar - 65) % 4;
    addLeadBar(lead, bar, B_LEAD[k]);
    addLeadBar(leadOct, bar, B_LEAD[k], 12);
    addChord(chords, bar, B_CHORDS[k], [0, 4]);
    B_BASS[k].forEach((m, c) => addNote(bass, bar, c, m));
    if (bar <= 68) {
      addGrooveBar(drums, bar, {});
    } else if (bar <= 71) {
      addGrooveBar(drums, bar, { kicks: [0, 2, 4, 6] });
    } else {
      addGrooveBar(drums, bar, { kicks: [0, 2, 4, 6], snares: [2, 4, 5, 6, 7] });
    }
  }

  // 73-80 Outro: lead plays A melody bars 73-77; drums stop after bar 76; bass holds long roots.
  for (let bar = 73; bar <= 80; bar++) {
    const k = bar - 73;
    if (bar <= 77) {
      addLeadBar(lead, bar, LEAD_A[k]);
      addChord(chords, bar, CHORDS_A[k], [0, 4]);
      addNote(bass, bar, 0, OUTRO_ROOTS[k], 8);
    } else if (bar === 78) {
      addChord(chords, bar, CHORDS_A[1], [0, 4]); // Bb
    } else if (bar === 79) {
      addChord(chords, bar, CHORDS_A[2], [0, 4]); // F
    } else {
      addChord(chords, bar, CHORDS_A[0], [0], 8); // Dm held for bar 80
      addNote(bell, bar, 0, 86); // D6 bell on top
    }
    if (bar <= 76) addGrooveBar(drums, bar, {});
  }

  [leadIntro, lead, leadBridge, leadOct, chords, chordsBridge, bass, drumsIntro, drums, bell, bellA2].forEach((t) => sortNotes(t.notes));

  return {
    name: 'Deltarune-ish (Full, 2:00)',
    bpm: 160,
    bars: 80,
    grid: 8,
    loop: false,
    fadeOut: { startSec: 117, endSec: 121 }, // fade bars 79-80 and the short tail
    tracks: [leadIntro, lead, leadBridge, leadOct, chords, chordsBridge, bass, drumsIntro, drums, bell, bellA2]
  };
}

function scanMidi(buf) {
  if (buf.toString('ascii', 0, 4) !== 'MThd') throw new Error('MIDI missing MThd');
  const format = buf.readUInt16BE(8), ntrks = buf.readUInt16BE(10), ppq = buf.readUInt16BE(12);
  let off = 14, totalOn = 0, totalOff = 0, lastOnTick = 0, lastOffTick = 0;
  const trackList = [];
  for (let ti = 0; ti < ntrks; ti++) {
    if (buf.toString('ascii', off, off + 4) !== 'MTrk') throw new Error('MIDI missing MTrk at ' + off);
    const len = buf.readUInt32BE(off + 4);
    const end = off + 8 + len;
    let p = off + 8, tick = 0, running = 0, nm = '', non = 0;
    while (p < end - 4) {
      let delta = 0, b;
      do { b = buf[p++]; delta = (delta << 7) | (b & 0x7f); } while (b & 0x80);
      tick += delta;
      let st = buf[p];
      if (st & 0x80) { p++; if (st < 0xf0) running = st; } else st = running;
      if (st === 0xff) {
        const type = buf[p++];
        let ml = 0;
        do { b = buf[p++]; ml = (ml << 7) | (b & 0x7f); } while (b & 0x80);
        if (type === 3) nm = buf.toString('ascii', p, p + ml);
        p += ml;
      } else if (st === 0xf0 || st === 0xf7) {
        let ml = 0;
        do { b = buf[p++]; ml = (ml << 7) | (b & 0x7f); } while (b & 0x80);
        p += ml;
      } else {
        const hi = st & 0xf0;
        const needs = (hi === 0xc0 || hi === 0xd0) ? 1 : 2;
        if (hi === 0x90 && buf[p + 1] > 0) { totalOn++; non++; if (tick > lastOnTick) lastOnTick = tick; }
        if (hi === 0x80 || (hi === 0x90 && buf[p + 1] === 0)) { totalOff++; if (tick > lastOffTick) lastOffTick = tick; }
        p += needs;
      }
    }
    trackList.push({ name: nm, notes: non, seconds: +(tick / ppq * 60 / 160).toFixed(4) });
    off = end;
  }
  return {
    format, tracks: ntrks, ppq, totalOn, totalOff,
    lastNoteStartSec: +(lastOnTick / ppq * 60 / 160).toFixed(4),
    lastNoteEndSec: +(lastOffTick / ppq * 60 / 160).toFixed(4),
    trackList
  };
}

async function main() {
  const { chromium } = require('playwright');
  const render = buildRender();
  const expectedNotes = render.tracks.reduce((n, t) => n + t.notes.length, 0);
  if (render.bars !== 80 || expectedNotes !== 2671) throw new Error('Unexpected arrangement: ' + expectedNotes + ' notes');

  const root = process.cwd();
  const mime = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.wav': 'audio/wav', '.mid': 'audio/midi'
  };
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const file = path.join(root, rel);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('Not found'); return;
    }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(600000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.LL && window.LL.Engine && window.LL.Wav && window.LL.MIDI, null, { timeout: 30000 });

  const result = await page.evaluate(async (renderSong) => {
    const engine = new LL.Engine();
    const res = await engine.renderOffline(renderSong, 44100);
    const wav = LL.Wav.encode(res.buffer);
    const midi = LL.MIDI.write(renderSong);
    const info = LL.MIDI.inspect(midi);
    const L = res.buffer.getChannelData(0), R = res.buffer.getChannelData(1);
    let peak = 0, clip = 0, sum = 0;
    for (let i = 0; i < L.length; i++) {
      const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      if (a > peak) peak = a;
      if (a >= 0.9999) clip++;
      sum += L[i] * L[i] + R[i] * R[i];
    }
    function b64(bytes) {
      let s = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      return btoa(s);
    }
    return {
      wav: b64(wav), midi: b64(midi),
      stats: {
        duration: res.duration, peak: peak, rms: Math.sqrt(sum / (2 * L.length)), clip: clip,
        wavBytes: wav.length, midiBytes: midi.length, midiOk: info.ok, midiTracks: info.tracks,
        midiNotes: info.noteOn, midiNoteOff: info.noteOff, midiTempos: info.tempos
      }
    };
  }, render);

  await browser.close();
  server.close();
  if (errors.length) {
    console.error('Page errors:', errors);
    process.exit(1);
  }

  const wavBuf = Buffer.from(result.wav, 'base64');
  const midiBuf = Buffer.from(result.midi, 'base64');
  const stats = result.stats;
  const midiStats = scanMidi(midiBuf);
  const wavHeaderOk = wavBuf.toString('ascii', 0, 4) === 'RIFF' && wavBuf.toString('ascii', 8, 12) === 'WAVE' &&
    wavBuf.readUInt16LE(20) === 1 && wavBuf.readUInt16LE(22) === 2 && wavBuf.readUInt32LE(24) === 44100 &&
    wavBuf.readUInt16LE(34) === 16 && wavBuf.readUInt32LE(40) === wavBuf.length - 44;

  console.log('STATS ' + JSON.stringify({ ...stats, wavHeaderOk, expectedNotes, midi: midiStats }));

  const ok = wavHeaderOk &&
    stats.wavBytes > 20000000 && stats.wavBytes < 23000000 &&
    stats.duration >= 120 && stats.duration <= 122 &&
    stats.peak > 0.1 && stats.peak < 0.99 && stats.clip === 0 &&
    stats.midiOk && stats.midiTracks === 12 && stats.midiNotes === expectedNotes &&
    stats.midiNoteOff === expectedNotes &&
    midiStats.format === 1 && midiStats.tracks === 12 && midiStats.ppq === 480 &&
    midiStats.totalOn === expectedNotes && midiStats.totalOff === expectedNotes &&
    midiStats.lastNoteEndSec >= 119.9 && midiStats.lastNoteEndSec <= 120.1;
  if (!ok) throw new Error('Render checks failed');

  fs.mkdirSync(path.join(root, 'songs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'songs', 'deltarune-ish-full.wav'), wavBuf);
  fs.writeFileSync(path.join(root, 'songs', 'deltarune-ish-full.mid'), midiBuf);
  console.log('Wrote songs/deltarune-ish-full.wav (' + wavBuf.length + ' bytes) and songs/deltarune-ish-full.mid (' + midiBuf.length + ' bytes)');
}

if (require.main === module) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
module.exports = { buildRender, scanMidi };
