/* LoopLab drums: 20 synthesized drum sounds x 4 kit tunings. No drum samples. */
(function () {
  'use strict';
  const LL = (window.LL = window.LL || {});
  const B = LL.Instruments;

  // Each kit starts from these values and overrides groups of them below.
  const BASE = {
    kick: [155, 48, 0.085, 0.36, 0.78, 0.28, 'triangle'],
    snareTone: 185, snareToneDecay: 0.09, snareToneGain: 0.42, snareNoiseDecay: 0.19, snareNoiseGain: 0.6, snareHp: 1500, snareColor: 'white',
    rimFreq: 1650, rimDecay: 0.028, rimGain: 0.42,
    clapFreq: 1100, clapQ: 1.1, clapDecay: 0.17, clapGain: 0.55,
    snare2Tone: 235, snare2ToneDecay: 0.06, snare2ToneGain: 0.3, snare2NoiseDecay: 0.14, snare2NoiseGain: 0.62, snare2Hp: 2200,
    hatFreq: 7600, hatQ: 0.8, hatClosed: 0.05, hatPedal: 0.03, hatOpen: 0.3, hatGain: 0.34, hatColor: 'white', hatMetal: 0,
    toms: [[82, 58, 0.38], [112, 76, 0.34], [142, 96, 0.3], [175, 120, 0.26], [220, 148, 0.22]], tomGain: 0.62, tomWave: 'sine',
    crashFreq: 5200, crashDecay: 1.1, crashGain: 0.38, crashColor: 'white',
    crash2Freq: 4300, crash2Decay: 1.3, crash2Gain: 0.36, crash2Color: 'pink',
    rideFreq: 6500, rideDecay: 0.55, rideGain: 0.32, ridePing: 0.16,
    bellDecay: 0.42, bellGain: 0.34,
    cowbell: [560, 845, 0.16, 0.34],
    tamb: [6500, 0.16, 0.32],
    shaker: [5200, 1.6, 0.07, 0.012, 0.28]
  };

  const TUNE = {
    acoustic: Object.assign({}, BASE),
    electronic: Object.assign({}, BASE, {
      kick: [180, 42, 0.06, 0.75, 0.95, 0.1, 'sine'],
      snareTone: 190, snareToneDecay: 0.12, snareToneGain: 0.36, snareNoiseDecay: 0.24, snareNoiseGain: 0.62, snareHp: 1300, snareColor: 'white',
      rimFreq: 1800, rimDecay: 0.02, rimGain: 0.32,
      clapFreq: 950, clapQ: 1.4, clapDecay: 0.28, clapGain: 0.62,
      snare2Tone: 260, snare2ToneDecay: 0.08, snare2ToneGain: 0.3, snare2NoiseDecay: 0.2, snare2NoiseGain: 0.66, snare2Hp: 1800,
      hatFreq: 8600, hatQ: 1.2, hatClosed: 0.035, hatPedal: 0.02, hatOpen: 0.34, hatGain: 0.32, hatColor: 'white', hatMetal: 0.14,
      toms: [[65, 45, 0.5], [85, 58, 0.44], [110, 75, 0.38], [140, 95, 0.32], [175, 120, 0.28]], tomGain: 0.72, tomWave: 'sine',
      crashFreq: 6400, crashDecay: 0.9, crashGain: 0.3, crashColor: 'white',
      crash2Freq: 5200, crash2Decay: 1.1, crash2Gain: 0.3, crash2Color: 'pink',
      rideFreq: 7800, rideDecay: 0.45, rideGain: 0.27, ridePing: 0.22,
      bellDecay: 0.35, bellGain: 0.3,
      cowbell: [540, 800, 0.22, 0.36],
      tamb: [7500, 0.12, 0.3],
      shaker: [6800, 1.2, 0.055, 0.008, 0.26]
    }),
    lofi: Object.assign({}, BASE, {
      kick: [120, 52, 0.1, 0.28, 0.7, 0.16, 'sine'],
      snareTone: 165, snareToneDecay: 0.07, snareToneGain: 0.4, snareNoiseDecay: 0.14, snareNoiseGain: 0.52, snareHp: 950, snareColor: 'pink',
      rimFreq: 1400, rimDecay: 0.03, rimGain: 0.36,
      clapFreq: 900, clapQ: 0.8, clapDecay: 0.13, clapGain: 0.45,
      snare2Tone: 205, snare2ToneDecay: 0.05, snare2ToneGain: 0.28, snare2NoiseDecay: 0.11, snare2NoiseGain: 0.52, snare2Hp: 1500,
      hatFreq: 6200, hatQ: 0.6, hatClosed: 0.055, hatPedal: 0.035, hatOpen: 0.22, hatGain: 0.24, hatColor: 'pink',
      toms: [[72, 52, 0.32], [98, 70, 0.29], [125, 88, 0.26], [155, 108, 0.23], [195, 135, 0.2]], tomGain: 0.56, tomWave: 'triangle',
      crashFreq: 4300, crashDecay: 0.8, crashGain: 0.28, crashColor: 'pink',
      crash2Freq: 3600, crash2Decay: 1.0, crash2Gain: 0.26, crash2Color: 'pink',
      rideFreq: 5200, rideDecay: 0.4, rideGain: 0.24, ridePing: 0.1,
      bellDecay: 0.3, bellGain: 0.24,
      cowbell: [500, 760, 0.14, 0.28],
      tamb: [5200, 0.14, 0.22],
      shaker: [4200, 1.2, 0.08, 0.014, 0.2]
    }),
    arcade: Object.assign({}, BASE, {
      kick: [240, 52, 0.11, 0.24, 0.7, 0.35, 'square'],
      snareTone: 220, snareToneDecay: 0.05, snareToneGain: 0.34, snareNoiseDecay: 0.1, snareNoiseGain: 0.52, snareHp: 1800, snareColor: 'white',
      rimFreq: 2200, rimDecay: 0.018, rimGain: 0.38,
      clapFreq: 1400, clapQ: 2.0, clapDecay: 0.09, clapGain: 0.48,
      snare2Tone: 300, snare2ToneDecay: 0.04, snare2ToneGain: 0.3, snare2NoiseDecay: 0.07, snare2NoiseGain: 0.56, snare2Hp: 3000,
      hatFreq: 9000, hatQ: 2.5, hatClosed: 0.03, hatPedal: 0.018, hatOpen: 0.18, hatGain: 0.3, hatColor: 'white', hatMetal: 0.08,
      toms: [[95, 45, 0.26], [130, 64, 0.24], [170, 86, 0.22], [215, 112, 0.2], [280, 150, 0.17]], tomGain: 0.58, tomWave: 'square',
      crashFreq: 7600, crashDecay: 0.65, crashGain: 0.3, crashColor: 'white',
      crash2Freq: 6800, crash2Decay: 0.85, crash2Gain: 0.3, crash2Color: 'white',
      rideFreq: 9000, rideDecay: 0.3, rideGain: 0.24, ridePing: 0.28,
      bellDecay: 0.24, bellGain: 0.28,
      cowbell: [620, 930, 0.1, 0.3],
      tamb: [8200, 0.09, 0.26],
      shaker: [7600, 2.2, 0.035, 0.006, 0.24]
    })
  };

  function noiseHit(ctx, dest, when, peak, attack, decay, type, freq, q, color) {
    const src = ctx.createBufferSource();
    src.buffer = LL.Synth.getNoiseBuffer(ctx, color || 'white');
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    LL.Synth.envPerc(g, when, peak, attack, decay);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(when, Math.random() * 1.5);
    src.stop(when + attack + decay + 0.06);
    return src;
  }

  function toneHit(ctx, dest, when, wave, f0, f1, glide, peak, attack, decay, filterFreq) {
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, when);
    if (f1 && glide > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(10, f1), when + glide);
    const g = ctx.createGain();
    LL.Synth.envPerc(g, when, peak, attack, decay);
    if (filterFreq) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = filterFreq; f.Q.value = 0.8;
      osc.connect(f); f.connect(g); g.connect(dest);
    } else {
      osc.connect(g); g.connect(dest);
    }
    osc.start(when); osc.stop(when + attack + decay + 0.06);
    return osc;
  }

  function play(ctx, dest, inst, midi, when, vel) {
    const row = B.drumRowByMidi(midi);
    if (row < 0) return null;
    const key = B.DRUM_ROWS[row].key;
    const t = TUNE[inst.drumStyle] || TUNE.acoustic;
    const w = when;
    const v = vel == null ? 1 : vel;
    const S = LL.Synth;

    if (key === 'kick') {
      const k = t.kick;
      toneHit(ctx, dest, w, k[6], k[0], k[1], k[2], k[4] * v, 0.001, k[3]);
      if (k[5] > 0) noiseHit(ctx, dest, w, k[5] * 0.55 * v, 0.001, 0.018, 'highpass', 1600, 0.7, 'white');
      return null;
    }
    if (key === 'snare' || key === 'snare2') {
      const second = key === 'snare2';
      const tf = second ? t.snare2Tone : t.snareTone;
      const td = second ? t.snare2ToneDecay : t.snareToneDecay;
      const tg = second ? t.snare2ToneGain : t.snareToneGain;
      const nd = second ? t.snare2NoiseDecay : t.snareNoiseDecay;
      const ng = second ? t.snare2NoiseGain : t.snareNoiseGain;
      const hp = second ? t.snare2Hp : t.snareHp;
      toneHit(ctx, dest, w, 'triangle', tf * 1.35, tf * 0.82, 0.045, tg * v, 0.001, td);
      noiseHit(ctx, dest, w, ng * 0.66 * v, 0.001, nd, 'highpass', hp, 0.7, t.snareColor);
      noiseHit(ctx, dest, w, ng * 0.22 * v, 0.001, nd * 0.65, 'bandpass', hp * 1.8, 0.9, 'white');
      return null;
    }
    if (key === 'rim') {
      toneHit(ctx, dest, w, 'triangle', t.rimFreq * 1.25, t.rimFreq, 0.004, t.rimGain * 0.7 * v, 0.001, t.rimDecay, t.rimFreq * 2.5);
      noiseHit(ctx, dest, w, t.rimGain * 0.32 * v, 0.001, t.rimDecay * 0.6, 'highpass', 2400, 0.8, 'white');
      return null;
    }
    if (key === 'clap') {
      const src = ctx.createBufferSource();
      src.buffer = S.getNoiseBuffer(ctx, 'white');
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = t.clapFreq; f.Q.value = t.clapQ;
      const g = ctx.createGain();
      const peak = t.clapGain * 0.62 * v;
      const gap = 0.011;
      g.gain.setValueAtTime(0, w);
      for (let i = 0; i < 3; i++) {
        const x = w + i * gap;
        g.gain.setValueAtTime(peak * (0.65 + i * 0.1), x);
        g.gain.exponentialRampToValueAtTime(peak * 0.12, x + gap * 0.85);
      }
      const tail = w + gap * 3;
      g.gain.setValueAtTime(peak, tail);
      g.gain.exponentialRampToValueAtTime(0.0001, tail + t.clapDecay);
      g.gain.setValueAtTime(0, tail + t.clapDecay + 0.015);
      src.connect(f); f.connect(g); g.connect(dest);
      src.start(w, Math.random()); src.stop(tail + t.clapDecay + 0.06);
      noiseHit(ctx, dest, w, peak * 0.2, 0.001, t.clapDecay * 0.5, 'highpass', 3200, 0.7, 'white');
      return null;
    }
    if (key === 'hatClosed' || key === 'hatPedal' || key === 'hatOpen') {
      const decay = key === 'hatClosed' ? t.hatClosed : key === 'hatPedal' ? t.hatPedal : t.hatOpen;
      const g = key === 'hatPedal' ? t.hatGain * 0.8 : t.hatGain;
      noiseHit(ctx, dest, w, g * 0.62 * v, 0.001, decay, 'highpass', t.hatFreq, t.hatQ, t.hatColor);
      if (t.hatMetal > 0) {
        const bg = ctx.createGain();
        S.envPerc(bg, w, t.hatMetal * v, 0.001, decay);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass'; hp.frequency.value = t.hatFreq; hp.Q.value = 0.8;
        [5200, 6800].forEach(function (fq) {
          const o = ctx.createOscillator();
          o.type = 'square'; o.frequency.value = fq;
          o.connect(hp); o.start(w); o.stop(w + decay + 0.08);
        });
        hp.connect(bg); bg.connect(dest);
      }
      return null;
    }
    const tomKeys = ['tomFloor', 'tomLow', 'tomMidLow', 'tomMidHigh', 'tomHigh'];
    const tomIdx = tomKeys.indexOf(key);
    if (tomIdx >= 0) {
      const tm = t.toms[tomIdx];
      toneHit(ctx, dest, w, t.tomWave, tm[0], tm[1], tm[2] * 0.55, t.tomGain * v, 0.001, tm[2], Math.max(900, tm[0] * 10));
      noiseHit(ctx, dest, w, 0.1 * v, 0.001, 0.018, 'highpass', 3000, 0.7, 'white');
      return null;
    }
    if (key === 'crash' || key === 'crash2') {
      const second = key === 'crash2';
      const fq = second ? t.crash2Freq : t.crashFreq;
      const dec = second ? t.crash2Decay : t.crashDecay;
      const g = second ? t.crash2Gain : t.crashGain;
      const col = second ? t.crash2Color : t.crashColor;
      noiseHit(ctx, dest, w, g * 0.58 * v, 0.003, dec, 'highpass', fq, 0.7, col);
      noiseHit(ctx, dest, w, g * 0.26 * v, 0.003, dec * 0.8, 'bandpass', fq * 1.35, 0.9, 'white');
      return null;
    }
    if (key === 'ride') {
      noiseHit(ctx, dest, w, t.rideGain * 0.5 * v, 0.002, t.rideDecay, 'highpass', t.rideFreq, 0.9, 'white');
      toneHit(ctx, dest, w, 'sine', 3900, 3900, 0, t.ridePing * 0.5 * v, 0.001, 0.09);
      toneHit(ctx, dest, w, 'sine', 6100, 6100, 0, t.ridePing * 0.3 * v, 0.001, 0.07);
      return null;
    }
    if (key === 'rideBell') {
      toneHit(ctx, dest, w, 'sine', 790, 790, 0, t.bellGain * 0.52 * v, 0.001, t.bellDecay);
      toneHit(ctx, dest, w, 'triangle', 1180, 1180, 0, t.bellGain * 0.32 * v, 0.001, t.bellDecay * 0.8);
      toneHit(ctx, dest, w, 'sine', 1620, 1620, 0, t.bellGain * 0.18 * v, 0.001, t.bellDecay * 0.6);
      noiseHit(ctx, dest, w, t.bellGain * 0.2 * v, 0.001, t.bellDecay * 0.8, 'highpass', 6000, 1.0, 'white');
      return null;
    }
    if (key === 'cowbell') {
      const c = t.cowbell;
      const g = ctx.createGain();
      S.envPerc(g, w, c[3] * 0.55 * v, 0.001, c[2]);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = (c[0] + c[1]) * 0.75; f.Q.value = 1.3;
      [c[0], c[1]].forEach(function (fq) {
        const o = ctx.createOscillator();
        o.type = 'square'; o.frequency.value = fq;
        const og = ctx.createGain(); og.gain.value = 0.5;
        o.connect(og); og.connect(f); o.start(w); o.stop(w + c[2] + 0.08);
      });
      f.connect(g); g.connect(dest);
      return null;
    }
    if (key === 'tambourine') {
      const c = t.tamb;
      const g = ctx.createGain();
      const peak = c[2] * 0.55 * v;
      g.gain.setValueAtTime(0.0001, w);
      g.gain.linearRampToValueAtTime(peak, w + 0.004);
      g.gain.exponentialRampToValueAtTime(peak * 0.25, w + 0.03);
      g.gain.linearRampToValueAtTime(peak * 0.8, w + 0.048);
      g.gain.exponentialRampToValueAtTime(0.0001, w + 0.048 + c[1]);
      g.gain.setValueAtTime(0, w + 0.05 + c[1] + 0.015);
      const src = ctx.createBufferSource(); src.buffer = S.getNoiseBuffer(ctx, 'white'); src.loop = true;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = c[0]; hp.Q.value = 0.9;
      src.connect(hp); hp.connect(g); g.connect(dest);
      src.start(w, Math.random()); src.stop(w + c[1] + 0.12);
      noiseHit(ctx, dest, w, peak * 0.5, 0.002, c[1] * 0.6, 'bandpass', c[0] * 1.35, 1.4, 'white');
      return null;
    }
    if (key === 'shaker') {
      const c = t.shaker;
      noiseHit(ctx, dest, w, c[4] * 0.62 * v, c[3], c[2], 'bandpass', c[0], c[1], 'white');
      return null;
    }
    return null;
  }

  LL.Drums = { play: play, TUNE: TUNE };
})();
