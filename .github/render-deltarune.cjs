/* Temporary job: render Deltarune-ish with LoopLab's own offline renderer in headless Chromium. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = process.cwd();
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wav': 'audio/wav',
  '.mid': 'audio/midi'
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

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.LL && window.LL.Engine && window.LL.Wav && window.LL.MIDI, null, { timeout: 20000 });

  const result = await page.evaluate(async () => {
    const LEAD = [
      [74,77,81,84,81,77,74,77],
      [74,77,82,86,82,77,74,77],
      [72,77,81,84,81,77,72,77],
      [76,79,84,88,84,79,76,79],
      [74,77,81,84,81,77,74,77],
      [74,77,82,86,82,77,74,77],
      [72,77,81,84,81,77,72,77],
      [76,79,84,88,86,84,82,81]
    ];
    const CHORDS = [
      [62,65,69,72], [58,62,65,69], [65,69,72], [60,64,67,72],
      [62,65,69,72], [58,62,65,69], [65,69,72], [60,64,67,72]
    ];
    const BASS = [
      [38,38,38,38,38,38,36,38], [34,34,34,34,34,34,33,34],
      [41,41,41,41,41,41,40,41], [36,36,36,36,36,36,35,36],
      [38,38,38,38,38,38,36,38], [34,34,34,34,34,34,33,34],
      [41,41,41,41,41,41,40,41], [36,36,36,36,36,36,35,36]
    ];
    const BELL = [86,86,84,88,86,86,84,88];
    const KICK = 36, SNARE = 38, HAT = 42;
    const MIX = { lead: 72, chords: 48, bass: 57, drums: 60, bellLow: 22, bellHigh: 32, leadOct: 32 };
    function sortNotes(notes) { return notes.sort((a, b) => a[0] - b[0] || a[1] - b[1]); }
    function leadNotes(offset) {
      const out = [];
      LEAD.forEach((bar, b) => bar.forEach((m, c) => out.push([offset + b * 8 + c, m])));
      return sortNotes(out);
    }
    function chordNotes(offset) {
      const out = [];
      CHORDS.forEach((ch, b) => { [0, 4].forEach(cell => ch.forEach(m => out.push([offset + b * 8 + cell, m]))); });
      return sortNotes(out);
    }
    function bassNotes(offset) {
      const out = [];
      BASS.forEach((bar, b) => bar.forEach((m, c) => out.push([offset + b * 8 + c, m])));
      return sortNotes(out);
    }
    function drumNotes(offset) {
      const out = [];
      for (let b = 0; b < 8; b++) {
        out.push([offset + b * 8 + 0, KICK], [offset + b * 8 + 4, KICK]);
        out.push([offset + b * 8 + 2, SNARE], [offset + b * 8 + 6, SNARE]);
        for (let c = 0; c < 8; c++) out.push([offset + b * 8 + c, HAT]);
      }
      out.push([offset + 7 * 8 + 7, SNARE]);
      return sortNotes(out);
    }
    function bellNotes(offset) { return BELL.map((m, b) => [offset + b * 8, m]); }

    // 16 bars: bars 9-16 repeat bars 1-8, with a louder bell and an octave-up lead doubling.
    const render = {
      name: 'Deltarune-ish', bpm: 160, bars: 16, grid: 8, loop: false,
      tracks: [
        { id: 'render-lead', inst: 'lead-sunny-square', base: 72, vol: MIX.lead, muted: false, solo: false, label: 'Lead', notes: sortNotes([...leadNotes(0), ...leadNotes(64)]) },
        { id: 'render-chords', inst: 'ep-tine', base: 60, vol: MIX.chords, muted: false, solo: false, label: 'Chords', notes: sortNotes([...chordNotes(0), ...chordNotes(64)]) },
        { id: 'render-bass', inst: 'synth-bass-round', base: 36, vol: MIX.bass, muted: false, solo: false, label: 'Bass', notes: sortNotes([...bassNotes(0), ...bassNotes(64)]) },
        { id: 'render-drums', inst: 'kit-studio', base: 36, vol: MIX.drums, muted: false, solo: false, label: 'Drums', notes: sortNotes([...drumNotes(0), ...drumNotes(64)]) },
        { id: 'render-bell-a', inst: 'glockenspiel-sparkle', base: 84, vol: MIX.bellLow, muted: false, solo: false, label: 'Bell', notes: bellNotes(0) },
        { id: 'render-bell-b', inst: 'glockenspiel-sparkle', base: 84, vol: MIX.bellHigh, muted: false, solo: false, label: 'Bell (bars 9-16)', notes: bellNotes(64) },
        { id: 'render-lead-oct', inst: 'lead-sunny-square', base: 84, vol: MIX.leadOct, muted: false, solo: false, label: 'Lead Octave', notes: sortNotes(leadNotes(64).map(([s, m]) => [s, m + 12])) }
      ]
    };

    // Same offline renderer and WAV encoder that Export WAV uses.
    const engine = new LL.Engine();
    const res = await engine.renderOffline(render, 44100);
    const wav = LL.Wav.encode(res.buffer);
    const midi = LL.MIDI.write(render);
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
        wavBytes: wav.length, midiBytes: midi.length, midiOk: info.ok, tracks: info.tracks, notes: info.noteOn
      }
    };
  });

  await browser.close();
  server.close();
  if (errors.length) { console.error('Page errors:', errors); process.exit(1); }

  const s = result.stats;
  console.log('Rendered', JSON.stringify(s));
  if (!(s.wavBytes > 4000000 && s.peak > 0.1 && s.peak < 0.95 && s.clip === 0 && s.midiOk && s.notes === 650)) {
    throw new Error('Render checks failed');
  }
  fs.mkdirSync(path.join(root, 'songs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'songs', 'deltarune-ish.wav'), Buffer.from(result.wav, 'base64'));
  fs.writeFileSync(path.join(root, 'songs', 'deltarune-ish.mid'), Buffer.from(result.midi, 'base64'));
  console.log('Wrote songs/deltarune-ish.wav and songs/deltarune-ish.mid');
})().catch(err => { console.error(err); process.exit(1); });
