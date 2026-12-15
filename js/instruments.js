/* LoopLab instrument bank: core helpers and shared data.
   Every sound is synthesized in the browser with the Web Audio API. No samples. */
(function () {
  'use strict';
  const LL = (window.LL = window.LL || {});

  // Extra periodic waves. Each number is the strength of one harmonic (1st, 2nd, 3rd...).
  const WAVES = {
    organ: [1, 0.75, 0.55, 0.4, 0.3, 0.22, 0.16, 0.1, 0.08, 0.05],
    hollow: [1, 0, 0.42, 0, 0.25, 0, 0.14, 0, 0.08],
    nasal: [1, 0.72, 0.5, 0.2, 0.32, 0.18, 0.1, 0.06],
    vox: [1, 0.5, 0.22, 0.46, 0.32, 0.12, 0.2, 0.1, 0.08],
    glass: [1, 0.36, 0.3, 0.14, 0.2, 0.08, 0.12, 0.04, 0.06],
    brass: [0.8, 1, 0.9, 0.72, 0.55, 0.42, 0.3, 0.22, 0.15, 0.1, 0.07],
    buzz: [1, 0.9, 0.8, 0.7, 0.55, 0.45, 0.35, 0.25, 0.18, 0.12, 0.09, 0.06],
    reed: [0.55, 1, 0.65, 0.48, 0.28, 0.2, 0.14, 0.08, 0.05]
  };

  // Picker groups, in display order. code is a small monogram tile, color is its tint.
  const FAMILIES = [
    { name: 'Pianos', code: 'Pn', color: '#ffd166', program: 0, base: 48 },
    { name: 'Keys', code: 'Ky', color: '#ffb347', program: 4, base: 48 },
    { name: 'Organs', code: 'Or', color: '#ff8a5b', program: 16, base: 48 },
    { name: 'Guitars', code: 'Gt', color: '#ff6b6b', program: 24, base: 45 },
    { name: 'Basses', code: 'Bs', color: '#f06595', program: 33, base: 36 },
    { name: 'Strings', code: 'St', color: '#cc5de8', program: 48, base: 48 },
    { name: 'Brass', code: 'Br', color: '#b197fc', program: 61, base: 48 },
    { name: 'Reeds', code: 'Rd', color: '#748ffc', program: 65, base: 48 },
    { name: 'Flutes', code: 'Fl', color: '#4dabf7', program: 73, base: 60 },
    { name: 'Synth Lead', code: 'Ld', color: '#38d9a9', program: 80, base: 60 },
    { name: 'Synth Pad', code: 'Pd', color: '#20c997', program: 89, base: 48 },
    { name: 'Synth Pluck', code: 'Pl', color: '#94d82d', program: 84, base: 60 },
    { name: 'Synth Bass', code: 'Sb', color: '#c0eb75', program: 38, base: 36 },
    { name: 'Bells & Mallets', code: 'Bl', color: '#66d9e8', program: 9, base: 60 },
    { name: 'Ethnic & Plucked', code: 'Et', color: '#ffa94d', program: 107, base: 48 },
    { name: 'Percussion', code: 'Pc', color: '#e599f7', program: 115, base: 48 },
    { name: 'Drums', code: 'Dr', color: '#ff8787', program: 0, base: 36 },
    { name: 'SFX', code: 'Fx', color: '#63e6be', program: 127, base: 60 }
  ];

  // 20 drum sounds, listed from the bottom grid row (row 0) to the top row.
  // MIDI numbers follow General MIDI drum notes so exported MIDI files map well in a DAW.
  const DRUM_ROWS = [
    { key: 'kick', midi: 36, label: 'Kick' },
    { key: 'snare', midi: 38, label: 'Snare' },
    { key: 'rim', midi: 37, label: 'Rim' },
    { key: 'clap', midi: 39, label: 'Clap' },
    { key: 'snare2', midi: 40, label: 'Snare 2' },
    { key: 'hatClosed', midi: 42, label: 'Closed Hat' },
    { key: 'hatPedal', midi: 44, label: 'Pedal Hat' },
    { key: 'hatOpen', midi: 46, label: 'Open Hat' },
    { key: 'tomFloor', midi: 41, label: 'Floor Tom' },
    { key: 'tomLow', midi: 45, label: 'Low Tom' },
    { key: 'tomMidLow', midi: 47, label: 'Low-Mid Tom' },
    { key: 'tomMidHigh', midi: 48, label: 'Hi-Mid Tom' },
    { key: 'tomHigh', midi: 50, label: 'High Tom' },
    { key: 'crash', midi: 49, label: 'Crash' },
    { key: 'crash2', midi: 57, label: 'Crash 2' },
    { key: 'ride', midi: 51, label: 'Ride' },
    { key: 'rideBell', midi: 53, label: 'Ride Bell' },
    { key: 'cowbell', midi: 56, label: 'Cowbell' },
    { key: 'tambourine', midi: 54, label: 'Tambourine' },
    { key: 'shaker', midi: 70, label: 'Shaker' }
  ];

  const FOUR_KITS = ['Studio Drum Kit', 'Neon 808 Kit', 'Dusty Lo-Fi Kit', 'Arcade Drum Kit'];

  const TYPE = { lp: 'lowpass', hp: 'highpass', bp: 'bandpass', notch: 'notch' };
  const familyByName = {};
  FAMILIES.forEach((f) => { familyByName[f.name] = f; });

  function normalize(family, id, name, blurb, s) {
    const fam = familyByName[family];
    if (!fam) throw new Error('Unknown family: ' + family);
    const oscs = (s.os || []).map((a) => ({ wave: a[0], mult: a[1], cents: a[2], gain: a[3] }));
    const flt = s.flt || ['lp', 8000, 0.7, 1, 0.2, 0.4];
    return {
      kind: 'synth',
      id: id,
      name: name,
      family: family,
      familyCode: fam.code,
      color: fam.color,
      blurb: blurb,
      base: s.base != null ? s.base : fam.base,
      program: s.program != null ? s.program : fam.program,
      gain: s.gain != null ? s.gain : 0.8,
      min: s.min != null ? s.min : 0,
      oscs: oscs,
      fm: s.fm ? { ratio: s.fm[0], index: s.fm[1], decay: s.fm[2], wave: s.fm[3] || 'sine' } : null,
      filter: { type: TYPE[flt[0]] || 'lowpass', cutoff: flt[1], q: flt[2], env: flt[3], time: flt[4], track: flt[5] },
      amp: { a: s.amp[0], d: s.amp[1], s: s.amp[2], r: s.amp[3] },
      vibrato: s.vib ? { rate: s.vib[0], depth: s.vib[1], delay: s.vib[2] } : null,
      tremolo: s.trem ? { rate: s.trem[0], depth: s.trem[1] } : null,
      pitch: s.pit ? { amount: s.pit[0], time: s.pit[1] } : null,
      noise: s.ns ? { amount: s.ns.amt, color: s.ns.color || 'white', decay: s.ns.decay || 0, filter: s.ns.flt || 'highpass', freq: s.ns.freq || 2000, q: s.ns.q || 0.7 } : null,
      chorus: s.ch || 0,
      delay: s.dl ? { time: s.dl[0], feedback: s.dl[1], mix: s.dl[2] } : null,
      reverb: s.rv ? { size: s.rv[0], mix: s.rv[1] } : null
    };
  }

  // Small synth DSL used by the bank files:
  //   os:   [[wave, frequencyMultiple, detuneCents, gain], ...]
  //   fm:   [ratio, index, decaySeconds, waveform]
  //   flt:  [type lp|hp|bp, cutoffHz, Q, envelopeAmount, envelopeTimeSec, keyTrack]
  //   amp:  [attack, decay, sustain, release] in seconds and 0..1
  //   vib:  [rateHz, depthCents, delaySec]       trem: [rateHz, depth]
  //   pit:  [semitonesOffsetAtStart, timeToBaseSec]
  //   ns:   {amt, color, decay, flt, freq, q}    ch: chorus 0..1
  //   dl:   [timeSec, feedback, mix]             rv: [sizeSec, mix]
  //   gain, min, base, program are optional overrides.
  const instruments = [];
  const byId = {};

  function add(family, list) {
    list.forEach((row) => {
      const inst = normalize(family, row[0], row[1], row[2], row[3]);
      if (byId[inst.id]) throw new Error('Duplicate instrument id: ' + inst.id);
      instruments.push(inst);
      byId[inst.id] = inst;
    });
  }

  // Drum kits are real picker entries. Each kit plays all 20 sounds in DRUM_ROWS.
  function addDrumKits() {
    const fam = familyByName.Drums;
    [
      { id: 'kit-studio', name: 'Studio Drum Kit', style: 'acoustic', blurb: 'Warm acoustic kit with a punchy kick and a lively room.' },
      { id: 'kit-808', name: 'Neon 808 Kit', style: 'electronic', blurb: 'Deep sub kick, snappy claps and crisp electronic hats.' },
      { id: 'kit-lofi', name: 'Dusty Lo-Fi Kit', style: 'lofi', blurb: 'Soft, filtered drums with a cozy tape-room feel.' },
      { id: 'kit-arcade', name: 'Arcade Drum Kit', style: 'arcade', blurb: 'Bright 8-bit hits for chiptune and game-style songs.' }
    ].forEach((k) => {
      const inst = {
        kind: 'drums',
        id: k.id,
        name: k.name,
        family: 'Drums',
        familyCode: fam.code,
        color: fam.color,
        blurb: k.blurb,
        base: 36,
        program: 0,
        gain: 0.9,
        min: 0,
        drumStyle: k.style,
        oscs: [],
        fm: null,
        filter: null,
        amp: null,
        vibrato: null,
        tremolo: null,
        pitch: null,
        noise: null,
        chorus: 0,
        delay: null,
        reverb: null
      };
      instruments.push(inst);
      byId[inst.id] = inst;
    });
  }

  function signature(inst) {
    // Only sound-shaping values. Name, family and MIDI program do not count.
    return JSON.stringify({
      kind: inst.kind,
      style: inst.drumStyle || null,
      oscs: inst.oscs,
      fm: inst.fm,
      filter: inst.filter,
      amp: inst.amp,
      vibrato: inst.vibrato,
      tremolo: inst.tremolo,
      pitch: inst.pitch,
      noise: inst.noise,
      chorus: inst.chorus,
      delay: inst.delay,
      reverb: inst.reverb,
      gain: inst.gain,
      min: inst.min
    });
  }

  function midiToFreq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function midiToName(midi) {
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    return names[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
  }
  function drumByKey(key) { return DRUM_ROWS.find((r) => r.key === key); }
  function drumRowByMidi(midi) { return DRUM_ROWS.findIndex((r) => r.midi === midi); }

  LL.Instruments = {
    WAVES: WAVES,
    FAMILIES: FAMILIES,
    DRUM_ROWS: DRUM_ROWS,
    FOUR_KITS: FOUR_KITS,
    add: add,
    addDrumKits: addDrumKits,
    all: function () { return instruments; },
    get: function (id) { return byId[id] || null; },
    byId: byId,
    signature: signature,
    midiToFreq: midiToFreq,
    midiToName: midiToName,
    drumByKey: drumByKey,
    drumRowByMidi: drumRowByMidi,
    get count() { return instruments.length; }
  };
})();
