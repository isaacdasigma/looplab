/* LoopLab synth: oscillators, FM, filters, envelopes, effects, and note voices. */
(function () {
  'use strict';
  const LL = (window.LL = window.LL || {});
  const B = LL.Instruments;
  const waveCache = new WeakMap();
  const noiseCache = new WeakMap();
  const impulseCache = new WeakMap();

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function getWave(ctx, name) {
    if (!B.WAVES[name]) return null;
    let cache = waveCache.get(ctx);
    if (!cache) { cache = {}; waveCache.set(ctx, cache); }
    if (cache[name]) return cache[name];
    const harms = B.WAVES[name];
    const real = new Float32Array(harms.length + 1);
    const imag = new Float32Array(harms.length + 1);
    for (let i = 0; i < harms.length; i++) imag[i + 1] = harms[i];
    const pw = ctx.createPeriodicWave(real, imag, { disableNormalization: false });
    cache[name] = pw;
    return pw;
  }

  function setOscWave(ctx, osc, name) {
    const pw = getWave(ctx, name);
    if (pw) osc.setPeriodicWave(pw); else osc.type = name;
  }

  // One 2-second noise buffer per context and color. Generated once, reused by all drum hits.
  function getNoiseBuffer(ctx, color) {
    let cache = noiseCache.get(ctx);
    if (!cache) { cache = {}; noiseCache.set(ctx, cache); }
    if (cache[color]) return cache[color];
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 2);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    if (color === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    } else {
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    cache[color] = buf;
    return buf;
  }

  // Short stereo room impulse, generated from decaying noise. No sample files.
  function getImpulse(ctx, seconds) {
    const size = Math.max(0.3, Math.min(6, Math.round(seconds * 10) / 10));
    let cache = impulseCache.get(ctx);
    if (!cache) { cache = {}; impulseCache.set(ctx, cache); }
    if (cache[size]) return cache[size];
    const sr = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * size));
    const buf = ctx.createBuffer(2, len, sr);
    let seed = 9301;
    const rnd = function () { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const x = i / len;
        d[i] = rnd() * Math.pow(1 - x, 2.6) * (1 - Math.exp(-i / (sr * 0.012)));
      }
    }
    cache[size] = buf;
    return buf;
  }

  // Shared per-track effects. Dry signal always passes; chorus, echo and hall are added to taste.
  function createFxChain(ctx, fx) {
    const input = ctx.createGain();
    const output = ctx.createGain();
    input.connect(output);
    const nodes = [];
    const chorus = (fx && fx.chorus) || 0;
    if (chorus > 0) {
      const wet = ctx.createGain();
      wet.gain.value = 0.62 * chorus;
      wet.connect(output);
      for (let i = 0; i < 2; i++) {
        const d = ctx.createDelay(0.06);
        d.delayTime.value = 0.013 + i * 0.009;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.42 + i * 0.31 + chorus * 0.25;
        const lg = ctx.createGain();
        lg.gain.value = 0.0018 + chorus * 0.0022;
        lfo.connect(lg); lg.connect(d.delayTime);
        if (ctx.createStereoPanner) {
          const pan = ctx.createStereoPanner();
          pan.pan.value = i === 0 ? -0.6 : 0.6;
          input.connect(d); d.connect(pan); pan.connect(wet);
        } else {
          input.connect(d); d.connect(wet);
        }
        lfo.start(0);
        nodes.push(d, lfo, lg);
      }
    }
    const dl = fx && fx.delay;
    if (dl && dl.mix > 0) {
      const d = ctx.createDelay(2.5);
      d.delayTime.value = clamp(dl.time, 0.01, 2.4);
      const fb = ctx.createGain();
      fb.gain.value = clamp(dl.feedback, 0, 0.85);
      const wet = ctx.createGain();
      wet.gain.value = clamp(dl.mix, 0, 0.8);
      input.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(output);
      nodes.push(d, fb, wet);
    }
    const rv = fx && fx.reverb;
    if (rv && rv.mix > 0) {
      const conv = ctx.createConvolver();
      conv.buffer = getImpulse(ctx, rv.size);
      const wet = ctx.createGain();
      wet.gain.value = clamp(rv.mix, 0, 0.9);
      input.connect(conv); conv.connect(wet); wet.connect(output);
      nodes.push(conv, wet);
    }
    return { input: input, output: output, nodes: nodes };
  }

  function envPerc(g, when, peak, attack, decay) {
    const p = Math.max(0.0002, peak);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(p, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay);
    g.gain.setValueAtTime(0, when + attack + decay + 0.015);
  }

  // Synth voice. Returns { stop(at) } or null.
  function playSynth(ctx, dest, inst, midi, when, duration, velocity) {
    const vel = velocity == null ? 1 : velocity;
    const t = when;
    const f0 = B.midiToFreq(midi);
    const os = inst.oscs || [];
    const hasNoise = !!(inst.noise && inst.noise.amount > 0);
    if (!os.length && !hasNoise) return null;

    const a = Math.max(0.0005, inst.amp.a);
    const d = Math.max(0.001, inst.amp.d);
    const s = clamp(inst.amp.s, 0, 1);
    const r = Math.max(0.02, inst.amp.r);
    const noteLen = Math.max(duration, inst.min || 0);
    const peak = inst.gain * 0.72 * vel;

    const amp = ctx.createGain();
    const tA = t + a;
    const tD = tA + d;
    const rStart = Math.max(t + noteLen, tA + 0.004);
    const valAt = function (x) {
      if (x <= tA) return peak * ((x - t) / a);
      if (x <= tD) return peak * (1 - (1 - s) * ((x - tA) / d));
      return peak * s;
    };
    const g = amp.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak, tA);
    if (rStart <= tD) {
      g.linearRampToValueAtTime(Math.max(0.0002, valAt(rStart)), rStart);
    } else {
      g.linearRampToValueAtTime(Math.max(0.0002, peak * s), tD);
      if (rStart > tD + 0.001) g.setValueAtTime(Math.max(0.0002, peak * s), rStart);
    }
    const releaseStart = Math.max(0.0002, valAt(rStart));
    g.setValueAtTime(releaseStart, rStart);
    g.exponentialRampToValueAtTime(0.0001, rStart + r);
    g.setValueAtTime(0, rStart + r + 0.01);
    const endT = rStart + r + 0.03;

    const sources = [];
    let tail = amp;

    // Optional tremolo after the amp envelope.
    if (inst.tremolo && inst.tremolo.depth > 0) {
      const depth = clamp(inst.tremolo.depth, 0, 0.95);
      const tg = ctx.createGain();
      tg.gain.value = 1 - depth / 2;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = inst.tremolo.rate;
      const lg = ctx.createGain();
      lg.gain.value = depth / 2;
      lfo.connect(lg); lg.connect(tg.gain);
      lfo.start(t); lfo.stop(endT + 0.02);
      amp.connect(tg); tg.connect(dest);
      sources.push(lfo);
    } else {
      amp.connect(dest);
    }

    // Main filter with optional envelope sweep and key tracking.
    let inputNode = amp;
    if (inst.filter) {
      const flt = ctx.createBiquadFilter();
      const f = inst.filter;
      const nyq = ctx.sampleRate * 0.45;
      const base = clamp(f.cutoff * Math.pow(2, f.track * ((midi - 60) / 12)), 35, nyq);
      flt.type = f.type;
      flt.Q.value = f.q;
      if (f.env > 0) {
        const top = clamp(base * (1 + f.env), 40, nyq);
        flt.frequency.setValueAtTime(top, t);
        flt.frequency.exponentialRampToValueAtTime(base, t + Math.max(0.01, f.time));
      } else {
        flt.frequency.value = base;
      }
      flt.connect(amp);
      inputNode = flt;
    }

    // Oscillator layers.
    const hasPitchSweep = inst.pitch && Math.abs(inst.pitch.amount) > 0.001;
    const sweepStart = hasPitchSweep ? f0 * Math.pow(2, inst.pitch.amount / 12) : f0;
    const sweepTime = hasPitchSweep ? Math.max(0.008, inst.pitch.time) : 0;

    os.forEach(function (layer, idx) {
      const osc = ctx.createOscillator();
      setOscWave(ctx, osc, layer.wave);
      const baseF = f0 * layer.mult;
      if (hasPitchSweep) {
        osc.frequency.setValueAtTime(sweepStart * layer.mult, t);
        osc.frequency.exponentialRampToValueAtTime(baseF, t + sweepTime);
      } else {
        osc.frequency.setValueAtTime(baseF, t);
      }
      osc.detune.value = layer.cents;

      // FM only on the first layer, so the carrier stays clear while other layers add body.
      if (idx === 0 && inst.fm && inst.fm.index > 0) {
        const mod = ctx.createOscillator();
        setOscWave(ctx, mod, inst.fm.wave);
        mod.frequency.setValueAtTime(baseF * inst.fm.ratio, t);
        const mg = ctx.createGain();
        const depth = Math.max(0.001, baseF * inst.fm.ratio * inst.fm.index);
        mg.gain.setValueAtTime(depth, t);
        mg.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.02, inst.fm.decay));
        mod.connect(mg); mg.connect(osc.frequency);
        mod.start(t); mod.stop(endT);
        sources.push(mod);
      }

      // Vibrato LFO, faded in after a short delay.
      if (inst.vibrato && inst.vibrato.depth > 0 && idx === 0) {
        const vLfo = ctx.createOscillator();
        vLfo.frequency.value = inst.vibrato.rate;
        const vg = ctx.createGain();
        vg.gain.setValueAtTime(0, t);
        vg.gain.linearRampToValueAtTime(inst.vibrato.depth, t + Math.max(0.02, inst.vibrato.delay));
        vLfo.connect(vg); vg.connect(osc.detune);
        vLfo.start(t); vLfo.stop(endT);
        sources.push(vLfo);
      }

      const og = ctx.createGain();
      og.gain.value = layer.gain;
      osc.connect(og); og.connect(inputNode);
      osc.start(t); osc.stop(endT);
      sources.push(osc);
    });

    // Breathy / noisy layer, shaped by the same filter and amp envelope.
    if (hasNoise) {
      const ns = inst.noise;
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx, ns.color);
      src.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = ns.filter;
      nf.frequency.value = ns.freq;
      nf.Q.value = ns.q;
      const ng = ctx.createGain();
      ng.gain.value = ns.amount;
      src.connect(nf); nf.connect(ng); ng.connect(inputNode);
      src.start(t, Math.random() * 1.5); src.stop(endT);
      sources.push(src);
    }

    return {
      stop: function (at) {
        const x = Math.max(at, ctx.currentTime);
        try {
          if (typeof g.cancelAndHoldAtTime === 'function') g.cancelAndHoldAtTime(x);
          else { g.cancelScheduledValues(x); g.setValueAtTime(g.value, x); }
          g.linearRampToValueAtTime(0, x + 0.025);
        } catch (e) { /* already ended */ }
        sources.forEach(function (src) { try { src.stop(x + 0.06); } catch (e) { /* not started or ended */ } });
      }
    };
  }

  function playNote(ctx, dest, inst, midi, when, duration, velocity) {
    if (inst.kind === 'drums') {
      return LL.Drums.play(ctx, dest, inst, midi, when, velocity == null ? 1 : velocity);
    }
    return playSynth(ctx, dest, inst, midi, when, duration, velocity == null ? 1 : velocity);
  }

  LL.Synth = {
    clamp: clamp,
    getWave: getWave,
    getNoiseBuffer: getNoiseBuffer,
    getImpulse: getImpulse,
    createFxChain: createFxChain,
    envPerc: envPerc,
    playSynth: playSynth,
    playNote: playNote
  };
})();
