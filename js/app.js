/* LoopLab app core: shared state, storage, autosave, transport helpers. */
(function () {
  'use strict';
  const LL = window.LL;
  const B = LL.Instruments;
  const U = LL.SongUtil;
  const Songs = LL.Songs;
  const AUTO_KEY = 'looplab.autosave.v1';
  const SAVED_KEY = 'looplab.songs.v1';

  const App = (LL.App = {
    song: null,
    engine: null,
    saved: [],
    busy: false,
    colW: 24,
    isNarrow: false,
    scrollLeft: 0,
    lastManualScroll: 0,
    rafId: 0,
    autosaveTimer: null,
    autosaveFlashTimer: null,
    toastTimer: null,
    tempoTimer: null,
    resizeTimer: null,
    confirmAction: null,
    pendingDeleteId: null,
    pendingDeleteTimer: null,
    pendingSavedRender: false,
    lastFocus: null,
    picker: { mode: 'track', trackId: null, family: 'All', query: '', cards: [], sections: [], active: null },
    _lastTimeStr: '',
    _lastBar: 0,

    $(id) { return document.getElementById(id); },

    clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); },

    formatTime(sec) {
      const s = Math.max(0, sec);
      const m = Math.floor(s / 60);
      const rem = s - m * 60;
      return m + ':' + (rem < 10 ? '0' : '') + rem.toFixed(1);
    },

    formatBytes(n) {
      if (n < 1024) return n + ' B';
      if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
      return (n / (1024 * 1024)).toFixed(1) + ' MB';
    },

    safeFileName(name) {
      let s = String(name || '').trim().replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
      return s.slice(0, 48) || 'looplab-song';
    },

    /* ---------- Browser storage ---------- */
    readSaved() {
      try {
        const raw = JSON.parse(window.localStorage.getItem(SAVED_KEY) || '[]');
        if (!Array.isArray(raw)) return [];
        const out = [];
        raw.forEach(function (item) {
          const n = Songs.normalizeSong(item);
          if (!n) return;
          n.savedId = (typeof item.savedId === 'string' && item.savedId) ? item.savedId : n.id;
          n.updatedAt = Number(item.updatedAt) || Date.now();
          n.isDemo = false;
          out.push(n);
        });
        return out;
      } catch (e) { return []; }
    },

    writeSaved() {
      try {
        window.localStorage.setItem(SAVED_KEY, JSON.stringify(this.saved));
        return true;
      } catch (e) { return false; }
    },

    readAutosave() {
      try {
        const raw = window.localStorage.getItem(AUTO_KEY);
        if (!raw) return null;
        return Songs.normalizeSong(JSON.parse(raw));
      } catch (e) { return null; }
    },

    writeAutosave() {
      try { window.localStorage.setItem(AUTO_KEY, JSON.stringify(this.song)); } catch (e) { /* storage may be blocked or full */ }
    },

    scheduleAutosave() {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = setTimeout(() => {
        this.writeAutosave();
        this.flashAutosave();
      }, 240);
    },

    flashAutosave() {
      const el = this.el && this.el.autosaveNote;
      if (!el) return;
      el.textContent = 'Saved just now';
      el.classList.add('is-flash');
      clearTimeout(this.autosaveFlashTimer);
      this.autosaveFlashTimer = setTimeout(function () {
        el.textContent = 'Autosaves here';
        el.classList.remove('is-flash');
      }, 1300);
    },

    persistSaved() {
      const ok = this.writeSaved();
      if (!ok) this.toast('Browser storage is full or blocked. The song could not be saved.');
      this.updateCounts();
      return ok;
    },

    updateCounts() {
      if (this.el) {
        this.el.instrumentBadge.textContent = B.count + ' instruments';
        this.el.heroInstCount.textContent = String(B.count);
        this.el.savedCount.textContent = String(this.saved.length);
      }
    },

    /* ---------- UI sync ---------- */
    updateRangeFill(input) {
      const min = Number(input.min || 0), max = Number(input.max || 100), val = Number(input.value);
      const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
      input.style.setProperty('--fill', pct.toFixed(1) + '%');
    },

    syncSongFields() {
      const song = this.song, d = this.dom;
      d.songName.value = song.name;
      d.tempoSlider.value = String(song.bpm);
      this.updateRangeFill(d.tempoSlider);
      d.tempoOut.textContent = song.bpm + ' BPM';
      d.barsOut.textContent = String(song.bars);
      d.barsMinus.disabled = song.bars <= Songs.MIN_BARS;
      d.barsPlus.disabled = song.bars >= Songs.MAX_BARS;
      [d.grid8, d.grid16].forEach(function (btn) {
        const on = Number(btn.dataset.grid) === song.grid;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      d.loopBtn.classList.toggle('is-on', !!song.loop);
      d.loopBtn.setAttribute('aria-pressed', song.loop ? 'true' : 'false');
      d.timeTotal.textContent = this.formatTime(U.songDuration(song));
      d.barTotal.textContent = String(song.bars);
      this._lastTimeStr = '';
    },

    updateReadout(pos) {
      const song = this.song, d = this.dom;
      if (!song || !d) return;
      const total = U.totalSteps(song);
      const p = this.clamp(pos, 0, total);
      const timeStr = this.formatTime(p * U.stepDur(song));
      if (timeStr !== this._lastTimeStr) { d.timeNow.textContent = timeStr; this._lastTimeStr = timeStr; }
      const bar = Math.min(song.bars, Math.floor(p / U.stepsPerBar(song)) + 1);
      if (bar !== this._lastBar) { d.barNow.textContent = 'Bar ' + bar; this._lastBar = bar; }
    },

    syncTransportUI() {
      const eng = this.engine, d = this.dom;
      if (!eng || !d) return;
      const playing = eng.playing;
      d.playBtn.classList.toggle('is-playing', playing);
      d.playBtn.setAttribute('aria-label', playing ? 'Pause (Space)' : 'Play (Space)');
      d.playLabel.textContent = playing ? 'Pause' : 'Play';
      d.playIcon.innerHTML = playing
        ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
        : '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
      let state = 'Ready';
      if (playing) state = 'Playing';
      else if (eng.position > 0.02) state = 'Paused';
      d.playState.textContent = state;
      this.setPlayhead(playing ? eng.getPosition() : eng.position);
    },

    setPlayhead(pos) {
      const x = pos * this.colW;
      const heads = this.el.tracks.querySelectorAll('.playhead');
      const t = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
      for (let i = 0; i < heads.length; i++) heads[i].style.transform = t;
      this.updateReadout(pos);
    },

    /* ---------- Playhead animation & scrolling ---------- */
    cancelRaf() {
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }
    },

    startRaf() {
      this.cancelRaf();
      const tick = () => {
        if (!this.engine.playing) { this.rafId = 0; return; }
        const pos = this.engine.getPosition();
        this.setPlayhead(pos);
        this.autoScrollFor(pos);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    },

    setScroll(x) {
      const el = this.el.tracks;
      if (!el) return;
      const sc = el.querySelector('.roll-scroll');
      if (!sc) return;
      const max = Math.max(0, sc.scrollWidth - sc.clientWidth);
      const v = this.clamp(x, 0, max);
      this.scrollLeft = v;
      el.querySelectorAll('.roll-scroll').forEach(function (s) { s.scrollLeft = v; });
    },

    onTrackScroll(e) {
      const sc = e.target;
      if (!sc || !sc.classList || !sc.classList.contains('roll-scroll')) return;
      if (Math.abs(sc.scrollLeft - this.scrollLeft) < 1) return;
      this.scrollLeft = sc.scrollLeft;
      this.lastManualScroll = performance.now();
      this.el.tracks.querySelectorAll('.roll-scroll').forEach(function (s) { if (s !== sc) s.scrollLeft = sc.scrollLeft; });
    },

    autoScrollFor(pos) {
      const sc = this.el.tracks.querySelector('.roll-scroll');
      if (!sc || sc.scrollWidth <= sc.clientWidth + 4) return;
      if (performance.now() - this.lastManualScroll < 1500) return;
      const px = pos * this.colW;
      const left = sc.scrollLeft, right = left + sc.clientWidth;
      let target = null;
      if (px < left + 6) target = Math.max(0, px - 20);
      else if (px > right - 28) target = Math.min(sc.scrollWidth - sc.clientWidth, px - sc.clientWidth * 0.28);
      if (target !== null) this.setScroll(target);
    },

    /* ---------- Transport actions ---------- */
    togglePlay() {
      if (!this.song) return;
      const eng = this.engine;
      if (eng.playing) {
        eng.pause();
        this.cancelRaf();
        this.syncTransportUI();
        return;
      }
      let started = false;
      try {
        eng.ensure();
        eng.play();
        started = eng.playing;
      } catch (err) {
        this.toast(err && err.message ? err.message : 'Audio could not start in this browser.');
        return;
      }
      if (!started) { this.toast('Audio could not start. Try clicking Play again.'); return; }
      if (!this.song.tracks.some(function (t) { return t.notes.length > 0; })) {
        this.toast('No notes yet. Click a square on a track to add one.');
      }
      this.lastManualScroll = 0;
      this.syncTransportUI();
      this.startRaf();
    },

    stopPlayback() {
      this.engine.stop();
      this.cancelRaf();
      this.syncTransportUI();
    },

    toggleLoop() {
      if (!this.song) return;
      const eng = this.engine;
      const wasPlaying = eng.playing;
      if (wasPlaying) eng.pause();
      this.song.loop = !this.song.loop;
      this.syncSongFields();
      this.scheduleAutosave();
      if (wasPlaying) {
        eng.play();
        this.startRaf();
      }
      this.syncTransportUI();
      this.toast(this.song.loop ? 'Loop is on. The song will repeat.' : 'Loop is off. The song will stop at the end.');
    },

    setTempoFromSlider(value) {
      const bpm = this.clamp(Math.round(Number(value) || 120), 40, 240);
      if (bpm === this.song.bpm) return;
      this.song.bpm = bpm;
      this.dom.tempoOut.textContent = bpm + ' BPM';
      this.updateRangeFill(this.dom.tempoSlider);
      this.dom.timeTotal.textContent = this.formatTime(U.songDuration(this.song));
      this._lastTimeStr = '';
      this.updateReadout(this.engine.playing ? this.engine.getPosition() : this.engine.position);
      this.scheduleAutosave();
      if (this.engine.playing) {
        clearTimeout(this.tempoTimer);
        this.tempoTimer = setTimeout(() => {
          if (this.engine.playing) this.engine.refreshTempo();
        }, 110);
      }
    },

    applySongState(resetScroll) {
      if (resetScroll) this.scrollLeft = 0;
      this.engine.setSong(this.song);
      this.syncSongFields();
      this.renderTracks();
      this.syncTransportUI();
      this.scheduleAutosave();
    },

    changeBars(delta) {
      const song = this.song;
      const nb = this.clamp(song.bars + delta, Songs.MIN_BARS, Songs.MAX_BARS);
      if (nb === song.bars) return;
      if (this.engine.playing) this.stopPlayback();
      const newTotal = nb * U.stepsPerBar(song);
      let dropped = 0;
      song.tracks.forEach(function (t) {
        const keep = t.notes.filter(function (n) { return n[0] < newTotal; });
        dropped += t.notes.length - keep.length;
        t.notes = keep;
      });
      song.bars = nb;
      this.applySongState(false);
      if (dropped > 0) {
        this.toast(dropped + (dropped === 1 ? ' note was' : ' notes were') + ' past the new end, so ' + (dropped === 1 ? 'it was' : 'they were') + ' removed.');
      }
    },

    changeGrid(grid) {
      const song = this.song;
      if (!song || (grid !== 8 && grid !== 16) || grid === song.grid) return;
      if (this.engine.playing) this.stopPlayback();
      const oldSpb = U.stepsPerBeat(song);
      const newSpb = grid === 16 ? 4 : 2;
      song.grid = grid;
      const newTotal = U.totalSteps(song);
      let moved = 0, lost = 0;
      song.tracks.forEach(function (t) {
        const seen = new Set();
        const next = [];
        t.notes.forEach(function (n) {
          let ns = Math.round(n[0] * newSpb / oldSpb);
          if (ns >= newTotal) { lost++; return; }
          if (ns !== n[0]) moved++;
          const key = ns + ':' + n[1];
          if (seen.has(key)) { lost++; return; }
          seen.add(key);
          next.push([ns, n[1]]);
        });
        t.notes = next;
      });
      this.applySongState(true);
      let msg = 'Grid is now ' + (grid === 16 ? '1/16' : '1/8') + ' notes.';
      if (lost > 0) msg += ' ' + lost + (lost === 1 ? ' note was' : ' notes were') + ' removed where notes overlapped.';
      else if (moved > 0) msg += ' Your notes moved onto the new grid.';
      this.toast(msg);
    },

    toast(msg) {
      const el = this.el && this.el.toast;
      if (!el) return;
      el.textContent = msg;
      el.classList.add('is-show');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 3000);
    }
  });
})();
