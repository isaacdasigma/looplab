/* LoopLab audio engine: live step sequencer, track buses, preview, and offline WAV render. */
(function () {
  'use strict';
  const LL = (window.LL = window.LL || {});
  const B = LL.Instruments;
  const S = LL.Synth;

  function stepsPerBeat(song) { return song.grid === 16 ? 4 : 2; }
  function stepsPerBar(song) { return stepsPerBeat(song) * 4; }
  function totalSteps(song) { return Math.max(1, song.bars) * stepsPerBar(song); }
  function stepDur(song) { return 60 / song.bpm / stepsPerBeat(song); }
  function songDuration(song) { return totalSteps(song) * stepDur(song); }
  function trackGain(vol) { return Math.pow(S.clamp(vol / 100, 0, 1), 1.35) * 0.8; }
  function noteDurationSteps(note) {
    const d = note && note.length > 2 ? Number(note[2]) : 1;
    return isFinite(d) && d > 0 ? d : 1;
  }
  function isAudible(track, song) {
    return !track.muted && (!song.tracks.some(function (t) { return t.solo; }) || !!track.solo);
  }

  function createMaster(ctx) {
    const master = ctx.createGain();
    master.gain.value = 0.82;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    master.connect(comp);
    comp.connect(ctx.destination);
    return master;
  }

  class Engine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.song = null;
      this.buses = new Map();
      this.previewBus = null;
      this.playing = false;
      this.position = 0; // step position while paused or stopped
      this.onEnded = null;
      this._timer = null;
      this._reachedEnd = false;
      this._nextStep = 0;
      this._nextStepTime = 0;
      this._stepDur = 0.1;
      this._totalSteps = 0;
      this._startStep = 0;
      this._startTime = 0;
      this._active = [];
      this._tickCount = 0;
    }

    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) throw new Error('This browser does not support the Web Audio API.');
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.master = createMaster(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        try { this.ctx.resume(); } catch (e) { /* ignore */ }
      }
      return this.ctx;
    }

    setSong(song) {
      this.song = song;
      this.syncBuses();
    }

    // Rebuild effect chains when instruments change, and update volume/mute/solo gates.
    syncBuses() {
      const ctx = this.ctx;
      const song = this.song;
      if (!ctx || !song) return;
      const now = ctx.currentTime;
      const anySolo = song.tracks.some(function (t) { return t.solo; });
      const keep = new Set();
      song.tracks.forEach((track) => {
        keep.add(track.id);
        const inst = B.get(track.inst);
        if (!inst) return;
        let bus = this.buses.get(track.id);
        if (!bus || bus.instId !== track.inst) {
          const old = bus;
          const fx = S.createFxChain(ctx, inst);
          const gate = ctx.createGain();
          gate.gain.value = 0;
          fx.output.connect(gate);
          gate.connect(this.master);
          bus = { instId: track.inst, fx: fx, gate: gate };
          this.buses.set(track.id, bus);
          if (old) {
            const oldGate = old.gate;
            try { oldGate.gain.setTargetAtTime(0, now, 0.01); } catch (e) { /* ignore */ }
            setTimeout(function () { try { oldGate.disconnect(); } catch (e) { /* ignore */ } }, 120);
          }
        }
        const audible = !track.muted && (!anySolo || !!track.solo);
        const target = this.playing && audible ? trackGain(track.vol) : 0;
        bus.gate.gain.setTargetAtTime(target, now, 0.015);
      });
      this.buses.forEach((bus, id) => {
        if (keep.has(id)) return;
        this.buses.delete(id);
        try { bus.gate.gain.setTargetAtTime(0, now, 0.01); } catch (e) { /* ignore */ }
        setTimeout(function () { try { bus.gate.disconnect(); } catch (e) { /* ignore */ } }, 120);
      });
    }

    getPosition() {
      if (!this.playing || !this.ctx) return this.position;
      const elapsed = Math.max(0, this.ctx.currentTime - this._startTime);
      const total = this._totalSteps;
      let pos = this._startStep + elapsed / this._stepDur;
      if (this.song && this.song.loop) return pos % total;
      return Math.min(total, pos);
    }

    play() {
      if (!this.song) return;
      const ctx = this.ensure();
      if (this.playing) return;
      const total = totalSteps(this.song);
      let start = this.position;
      if (!(start >= 0) || start >= total - 0.001) start = 0;
      start = Math.floor(start);
      this.playing = true;
      this._totalSteps = total;
      this._stepDur = stepDur(this.song);
      this._startStep = start;
      this._nextStep = start;
      this._startTime = ctx.currentTime + 0.07;
      this._nextStepTime = this._startTime;
      this._reachedEnd = false;
      this.position = start;
      this._active = [];
      this.syncBuses();
      this._schedule();
      if (this._timer) clearInterval(this._timer);
      this._timer = setInterval(() => this._schedule(), 25);
    }

    _scheduleStep(step, when) {
      const song = this.song;
      if (!song) return;
      const dur = this._stepDur;
      for (let i = 0; i < song.tracks.length; i++) {
        const track = song.tracks[i];
        if (!isAudible(track, song)) continue;
        const inst = B.get(track.inst);
        const bus = this.buses.get(track.id);
        if (!inst || !bus) continue;
        for (let n = 0; n < track.notes.length; n++) {
          const note = track.notes[n];
          if (note[0] !== step) continue;
          const hold = dur * noteDurationSteps(note);
          const voice = S.playNote(this.ctx, bus.fx.input, inst, note[1], when, hold, 1);
          if (voice) {
            const tail = inst.kind === 'drums' ? 1.6 : (inst.amp ? inst.amp.r + (inst.min || 0) + 0.4 : 2);
            this._active.push({ voice: voice, end: when + hold + tail });
          }
        }
      }
    }

    _schedule() {
      if (!this.playing || !this.ctx || !this.song) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const lookahead = typeof document !== 'undefined' && document.hidden ? 0.6 : 0.16;
      if (this._reachedEnd) {
        if (now >= this._nextStepTime + 0.02) this._finish();
        return;
      }
      let guard = 0;
      while (this._nextStepTime < now + lookahead && guard++ < 600) {
        if (this._nextStep >= this._totalSteps) {
          if (this.song.loop) {
            this._nextStep = 0;
          } else {
            this._reachedEnd = true;
            break;
          }
        }
        // If the tab slept and the clock fell far behind, jump to the current spot.
        if (this._nextStepTime < now - 0.3) {
          const skip = Math.ceil((now + 0.04 - this._nextStepTime) / this._stepDur);
          if (skip > 0) {
            this._nextStep = (this._nextStep + skip) % this._totalSteps;
            this._nextStepTime += skip * this._stepDur;
            this._startStep = this._nextStep;
            this._startTime = this._nextStepTime;
          }
          continue;
        }
        if (this._nextStepTime >= now - 0.16) this._scheduleStep(this._nextStep, this._nextStepTime);
        this._nextStep++;
        this._nextStepTime += this._stepDur;
      }
      if (this._reachedEnd && now >= this._nextStepTime + 0.02) { this._finish(); return; }
      if (++this._tickCount % 20 === 0) this._prune(now);
    }

    _prune(now) {
      if (!this._active.length) return;
      this._active = this._active.filter(function (v) { return v.end + 0.4 > now; });
    }

    _silenceVoices(at) {
      const list = this._active;
      this._active = [];
      list.forEach(function (v) { try { v.voice.stop(at); } catch (e) { /* ignore */ } });
    }

    _finish() {
      if (this._timer) { clearInterval(this._timer); this._timer = null; }
      if (this.ctx) this._silenceVoices(this.ctx.currentTime);
      this.playing = false;
      this._reachedEnd = false;
      this.position = 0;
      this.syncBuses();
      if (typeof this.onEnded === 'function') this.onEnded();
    }

    pause() {
      if (!this.playing) return;
      const pos = this.getPosition();
      this.playing = false;
      if (this._timer) { clearInterval(this._timer); this._timer = null; }
      this._reachedEnd = false;
      if (this.ctx) this._silenceVoices(this.ctx.currentTime);
      this.position = (this.song && !this.song.loop && pos >= this._totalSteps) ? 0 : pos;
      this.syncBuses();
    }

    stop() {
      const wasPlaying = this.playing;
      this.playing = false;
      if (this._timer) { clearInterval(this._timer); this._timer = null; }
      this._reachedEnd = false;
      if (this.ctx) this._silenceVoices(this.ctx.currentTime);
      this.position = 0;
      this.stopPreview();
      if (wasPlaying) this.syncBuses();
      else if (this.ctx) this.syncBuses();
    }

    // Called when BPM changes. Restarts from the same step with the new speed.
    refreshTempo() {
      if (!this.playing) return;
      const pos = this.getPosition();
      this.playing = false;
      if (this._timer) { clearInterval(this._timer); this._timer = null; }
      if (this.ctx) this._silenceVoices(this.ctx.currentTime);
      this.position = Math.floor(pos);
      this.syncBuses();
      this.play();
    }

    stopPreview() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (this._activePreview && this._activePreview.length) {
        this._activePreview.forEach(function (v) { try { v.voice.stop(now); } catch (e) { /* ignore */ } });
      }
      this._activePreview = [];
    }

    preview(instId, midi, vol) {
      const ctx = this.ensure();
      const inst = B.get(instId);
      if (!inst) return;
      const now = ctx.currentTime;
      // Stop the last preview note so quick clicks never pile up into noise.
      if (this._activePreview && this._activePreview.length) {
        this._activePreview.forEach(function (v) { try { v.voice.stop(now); } catch (e) { /* ignore */ } });
      }
      this._activePreview = [];
      if (!this.previewBus || this.previewBus.instId !== instId) {
        if (this.previewBus) {
          try { this.previewBus.gain.disconnect(); this.previewBus.fx.input.disconnect(); this.previewBus.fx.output.disconnect(); } catch (e) { /* ignore */ }
        }
        const fx = S.createFxChain(ctx, inst);
        const gain = ctx.createGain();
        gain.gain.value = 0.0001;
        fx.output.connect(gain);
        gain.connect(this.master);
        this.previewBus = { instId: instId, fx: fx, gain: gain };
      }
      const level = Math.max(0.0001, Math.pow(S.clamp((vol == null ? 80 : vol) / 100, 0, 1), 1.2) * 0.82);
      this.previewBus.gain.gain.setTargetAtTime(level, now, 0.01);
      const playInst = inst.kind === 'drums' ? inst : Object.assign({}, inst, { min: Math.min(inst.min || 0, 0.65) });
      const voice = S.playNote(ctx, this.previewBus.fx.input, playInst, midi, now + 0.012, 0.26, 1);
      if (voice) this._activePreview.push({ voice: voice });
    }

    // Render one pass of the song to an AudioBuffer, with a tail for echo and room decay.
    async renderOffline(song, sampleRate) {
      const sr = sampleRate || 44100;
      const totalSec = songDuration(song);
      const tail = 2.2;
      const frames = Math.ceil((totalSec + tail) * sr);
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ctx = new Offline(2, frames, sr);
      const master = createMaster(ctx);
      const anySolo = song.tracks.some(function (t) { return t.solo; });
      const stepD = stepDur(song);
      const total = totalSteps(song);
      const chains = song.tracks.map(function (track) {
        const inst = B.get(track.inst);
        if (!inst) return null;
        const audible = !track.muted && (!anySolo || !!track.solo);
        const fx = S.createFxChain(ctx, inst);
        const g = ctx.createGain();
        g.gain.value = audible ? trackGain(track.vol) : 0;
        fx.output.connect(g);
        g.connect(master);
        return { track: track, inst: inst, fx: fx };
      }).filter(Boolean);

      for (let step = 0; step < total; step++) {
        const when = step * stepD;
        for (let c = 0; c < chains.length; c++) {
          const ch = chains[c];
          if (!ch.track.notes.length) continue;
          if (anySolo && !ch.track.solo) continue;
          if (ch.track.muted) continue;
          for (let n = 0; n < ch.track.notes.length; n++) {
            const note = ch.track.notes[n];
            if (note[0] !== step) continue;
            const hold = stepD * noteDurationSteps(note);
            S.playNote(ctx, ch.fx.input, ch.inst, note[1], when, hold, 1);
          }
        }
      }
      const rendered = await ctx.startRendering();

      // Find the last audible sample, trim empty tail, and gently tame runaway peaks.
      const L = rendered.getChannelData(0);
      const R = rendered.getChannelData(1);
      let last = -1;
      let peak = 0;
      for (let i = rendered.length - 1; i >= 0; i--) {
        const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
        if (a > 0.0007) { last = i; break; }
      }
      const minFrames = Math.min(rendered.length, Math.ceil(totalSec * sr));
      let endFrames = Math.max(minFrames, Math.min(rendered.length, last + Math.ceil(0.09 * sr)));
      for (let i = 0; i < endFrames; i++) {
        const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
        if (a > peak) peak = a;
      }
      // Optional fade for arrangements rendered by the offline engine (seconds).
      const fo = song.fadeOut;
      let fadeStart = NaN, fadeEnd = NaN;
      if (fo && isFinite(fo.startSec) && isFinite(fo.endSec) && Number(fo.endSec) > Number(fo.startSec)) {
        fadeStart = Number(fo.startSec);
        fadeEnd = Number(fo.endSec);
      }
      if (isFinite(fadeEnd)) endFrames = Math.min(endFrames, Math.max(minFrames, Math.ceil(fadeEnd * sr)));
      const gain = peak > 0.95 ? 0.92 / peak : 1;
      const out = ctx.createBuffer(2, endFrames, sr);
      const oL = out.getChannelData(0);
      const oR = out.getChannelData(1);
      let outPeak = 0;
      for (let i = 0; i < endFrames; i++) {
        let g = gain;
        if (isFinite(fadeStart)) {
          const t = i / sr;
          if (t >= fadeEnd) g = 0;
          else if (t > fadeStart) g *= 1 - (t - fadeStart) / (fadeEnd - fadeStart);
        }
        const l = L[i] * g;
        const r = R[i] * g;
        oL[i] = l;
        oR[i] = r;
        const a = Math.max(Math.abs(l), Math.abs(r));
        if (a > outPeak) outPeak = a;
      }
      return { buffer: out, duration: endFrames / sr, peak: outPeak };
    }
  }

  LL.Engine = Engine;
  LL.SongUtil = {
    stepsPerBeat: stepsPerBeat,
    stepsPerBar: stepsPerBar,
    totalSteps: totalSteps,
    stepDur: stepDur,
    songDuration: songDuration,
    isAudible: isAudible,
    trackGain: trackGain
  };
})();
