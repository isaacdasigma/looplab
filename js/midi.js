/* LoopLab MIDI writer: Standard MIDI File format 1, written by hand (no libraries). */
(function () {
  'use strict';
  const LL = (window.LL = window.LL || {});
  const B = LL.Instruments;
  const U = LL.SongUtil;
  const PPQ = 480;

  function vlq(value) {
    let v = Math.max(0, Math.round(value));
    const bytes = [v & 0x7f];
    v = Math.floor(v / 128);
    while (v > 0) {
      bytes.unshift((v & 0x7f) | 0x80);
      v = Math.floor(v / 128);
    }
    return bytes;
  }

  function str(s) {
    const out = [];
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0x7f);
    return out;
  }

  function meta(type, data) { return [0xff, type, data.length].concat(data); }

  function chunk(id, bytes) {
    const len = bytes.length;
    const head = str(id).concat([(len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255]);
    const out = new Uint8Array(head.length + len);
    out.set(head, 0);
    out.set(bytes, head.length);
    return out;
  }

  // Events are {tick, order, data}; order puts note-off before note-on at the same tick.
  function buildTrack(name, channel, program, events) {
    const bytes = [];
    if (name) {
      const nb = meta(0x03, str(name));
      bytes.push.apply(bytes, vlq(0)); bytes.push.apply(bytes, nb);
    }
    if (channel !== 9) {
      bytes.push.apply(bytes, vlq(0));
      bytes.push(0xc0 | channel, program & 0x7f);
    }
    const sorted = events.slice().sort(function (a, b) { return a.tick - b.tick || a.order - b.order; });
    let prev = 0;
    for (let i = 0; i < sorted.length; i++) {
      const ev = sorted[i];
      bytes.push.apply(bytes, vlq(ev.tick - prev));
      bytes.push.apply(bytes, ev.data);
      prev = ev.tick;
    }
    bytes.push.apply(bytes, [0x00, 0xff, 0x2f, 0x00]); // End of Track
    return chunk('MTrk', bytes);
  }


  // Returns a Uint8Array with a complete .mid file: format 1, PPQ 480.
  function write(song) {
    const spb = U.stepsPerBeat(song);
    const ticksPerStep = PPQ / spb;
    const usPerQuarter = Math.round(60000000 / song.bpm);
    const tracks = [];

    // Tempo map track (track 0).
    const tempoEvents = [];
    const tempoData = [0xff, 0x58, 0x04, 4, 2, 24, 8]; // 4/4 time, 24 clocks, 8 32nds
    tempoEvents.push({ tick: 0, order: 0, data: tempoData });
    tempoEvents.push({ tick: 0, order: 1, data: [0xff, 0x51, 0x03, (usPerQuarter >> 16) & 255, (usPerQuarter >> 8) & 255, usPerQuarter & 255] });
    tracks.push(buildTrackNoProgram(song.name || 'LoopLab Song', tempoEvents));

    let melodicChannel = 0;
    song.tracks.forEach(function (track) {
      const inst = B.get(track.inst);
      if (!inst) return;
      const isDrum = inst.kind === 'drums';
      if (!isDrum) {
        while (melodicChannel === 9) melodicChannel++;
        if (melodicChannel > 15) melodicChannel = 0;
      }
      const channel = isDrum ? 9 : melodicChannel++;
      if (!isDrum) melodicChannel = melodicChannel % 16;
      const events = [];
      const vel = isDrum ? 108 : 100;
      track.notes.forEach(function (n) {
        const tick = Math.round(n[0] * ticksPerStep);
        const pitch = Math.max(0, Math.min(127, n[1]));
        const hold = n.length > 2 && isFinite(Number(n[2])) && Number(n[2]) > 0 ? Number(n[2]) : 0.92;
        const len = Math.max(1, Math.round(ticksPerStep * hold));
        events.push({ tick: tick, order: 2, data: [0x90 | channel, pitch, vel] });
        events.push({ tick: tick + len, order: 1, data: [0x80 | channel, pitch, 0] });
      });
      const label = (isDrum ? track.label || inst.name : track.label || inst.name) + '';
      tracks.push(buildTrack(label.slice(0, 40), channel, inst.program || 0, events));
    });

    const header = new Uint8Array(14);
    header.set(str('MThd'), 0);
    header[4] = 0; header[5] = 0; header[6] = 0; header[7] = 6;
    header[8] = 0; header[9] = 1; // format 1
    header[10] = (tracks.length >> 8) & 255; header[11] = tracks.length & 255;
    header[12] = (PPQ >> 8) & 255; header[13] = PPQ & 255;

    let total = header.length;
    tracks.forEach(function (t) { total += t.length; });
    const out = new Uint8Array(total);
    let off = 0;
    out.set(header, off); off += header.length;
    tracks.forEach(function (t) { out.set(t, off); off += t.length; });
    return out;
  }

  function buildTrackNoProgram(name, events) {
    const bytes = [];
    const nb = meta(0x03, str(name));
    bytes.push.apply(bytes, vlq(0)); bytes.push.apply(bytes, nb);
    const sorted = events.slice().sort(function (a, b) { return a.tick - b.tick || a.order - b.order; });
    let prev = 0;
    for (let i = 0; i < sorted.length; i++) {
      const ev = sorted[i];
      bytes.push.apply(bytes, vlq(ev.tick - prev));
      bytes.push.apply(bytes, ev.data);
      prev = ev.tick;
    }
    bytes.push.apply(bytes, [0x00, 0xff, 0x2f, 0x00]);
    return chunk('MTrk', bytes);
  }

  // Lightweight parser used by the test page to prove the file is well formed.
  function inspect(bytes) {
    function u32(o) { return ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0; }
    function u16(o) { return (bytes[o] << 8) | bytes[o + 1]; }
    function tag(o) { return String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]); }
    const res = { ok: false, error: null, format: 0, tracks: 0, division: 0, trackLengths: [], tempos: [], noteOn: 0, noteOff: 0 };
    if (bytes.length < 14 + 8) { res.error = 'File too short'; return res; }
    if (tag(0) !== 'MThd') { res.error = 'Missing MThd header'; return res; }
    if (u32(4) !== 6) { res.error = 'Bad header length'; return res; }
    res.format = u16(8);
    res.tracks = u16(10);
    res.division = u16(12);
    let off = 14;
    let count = 0;
    while (off + 8 <= bytes.length) {
      if (tag(off) !== 'MTrk') { res.error = 'Missing MTrk at ' + off; return res; }
      const len = u32(off + 4);
      const end = off + 8 + len;
      if (end > bytes.length) { res.error = 'Track length runs past end of file'; return res; }
      res.trackLengths.push(len);
      if (len < 4 || bytes[end - 4] !== 0x00 || bytes[end - 3] !== 0xff || bytes[end - 2] !== 0x2f || bytes[end - 1] !== 0x00) {
        res.error = 'Track ' + count + ' does not end with a zero-time End of Track meta event';
        return res;
      }
      // Walk events (running status aware) up to the final 00 FF 2F 00 End of Track.
      let p = off + 8;
      let running = 0;
      while (p < end - 4) {
        let delta = 0;
        for (let k = 0; k < 4; k++) {
          const b = bytes[p++];
          delta = (delta << 7) | (b & 0x7f);
          if (!(b & 0x80)) break;
          if (k === 3) { res.error = 'Bad variable length quantity'; return res; }
        }
        if (p >= end) { res.error = 'Truncated event'; return res; }
        let status = bytes[p];
        if (status & 0x80) { p++; if (status < 0xf0) running = status; }
        else status = running;
        if (status === 0xff) {
          const type = bytes[p++];
          let ml = 0;
          for (let k = 0; k < 4; k++) {
            const b = bytes[p++];
            ml = (ml << 7) | (b & 0x7f);
            if (!(b & 0x80)) break;
          }
          if (type === 0x51 && ml === 3) {
            res.tempos.push((bytes[p] << 16) | (bytes[p + 1] << 8) | bytes[p + 2]);
          }
          p += ml;
        } else if (status === 0xf0 || status === 0xf7) {
          let sl = 0;
          for (let k = 0; k < 4; k++) {
            const b = bytes[p++];
            sl = (sl << 7) | (b & 0x7f);
            if (!(b & 0x80)) break;
          }
          p += sl;
        } else {
          const hi = status & 0xf0;
          const needs = (hi === 0xc0 || hi === 0xd0) ? 1 : 2;
          if (hi === 0x90 && bytes[p + 1] > 0) res.noteOn++;
          if (hi === 0x80 || (hi === 0x90 && bytes[p + 1] === 0)) res.noteOff++;
          p += needs;
        }
      }
      if (p !== end - 4) { res.error = 'Track ' + count + ' event walk did not line up with End of Track'; return res; }
      off = end;
      count++;
    }
    if (off !== bytes.length) { res.error = 'Extra bytes after last track'; return res; }
    if (count !== res.tracks) { res.error = 'Track count mismatch'; return res; }
    res.ok = true;
    return res;
  }

  LL.MIDI = { write: write, inspect: inspect, PPQ: PPQ, vlq: vlq };
})();
