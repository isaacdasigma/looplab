/* LoopLab UI wiring: startup, events, dialogs, saving, exporting. */
(function () {
  'use strict';
  const LL = window.LL;
  const B = LL.Instruments;
  const U = LL.SongUtil;
  const Songs = LL.Songs;
  const App = LL.App;

  Object.assign(App, {
    init() {
      const $ = (id) => document.getElementById(id);
      this.el = {
        instrumentBadge: $('instrumentBadge'), heroInstCount: $('heroInstCount'), savedCount: $('savedCount'),
        tracks: $('tracks'), toast: $('toast'), autosaveNote: $('autosaveNote'),
        playBtn: $('playBtn'), playIcon: $('playIcon'), playLabel: $('playLabel'), stopBtn: $('stopBtn'), loopBtn: $('loopBtn'),
        tempoSlider: $('tempoSlider'), tempoOut: $('tempoOut'), barsMinus: $('barsMinus'), barsPlus: $('barsPlus'), barsOut: $('barsOut'),
        grid8: $('grid8'), grid16: $('grid16'), timeNow: $('timeNow'), timeTotal: $('timeTotal'), barNow: $('barNow'), barTotal: $('barTotal'), playState: $('playState'),
        songName: $('songName'), newSongBtn: $('newSongBtn'), saveBtn: $('saveBtn'), exportWavBtn: $('exportWavBtn'), exportMidiBtn: $('exportMidiBtn'), loadDeltaruneBtn: $('loadDeltaruneBtn'),
        mySongsBtn: $('mySongsBtn'), helpBtn: $('helpBtn'), addTrackBtn: $('addTrackBtn'), addTrackBtn2: $('addTrackBtn2'),
        instrumentModal: $('instrumentModal'), instModalEyebrow: $('instModalEyebrow'), instModalTitle: $('instModalTitle'),
        instSearch: $('instSearch'), instSearchClear: $('instSearchClear'), familyChips: $('familyChips'), pickerCount: $('pickerCount'), pickerList: $('pickerList'),
        songsModal: $('songsModal'), savedList: $('savedList'), songsSaveBtn: $('songsSaveBtn'), songsDemoBtn: $('songsDemoBtn'),
        helpModal: $('helpModal'), confirmModal: $('confirmModal'), confirmTitle: $('confirmTitle'), confirmText: $('confirmText'),
        confirmCancel: $('confirmCancel'), confirmOk: $('confirmOk'),
        busyOverlay: $('busyOverlay'), busyTitle: $('busyTitle'), busyText: $('busyText')
      };
      this.dom = {
        songName: this.el.songName, tempoSlider: this.el.tempoSlider, tempoOut: this.el.tempoOut, barsOut: this.el.barsOut,
        barsMinus: this.el.barsMinus, barsPlus: this.el.barsPlus, grid8: this.el.grid8, grid16: this.el.grid16, loopBtn: this.el.loopBtn,
        timeNow: this.el.timeNow, timeTotal: this.el.timeTotal, barNow: this.el.barNow, barTotal: this.el.barTotal,
        playState: this.el.playState, playBtn: this.el.playBtn, playIcon: this.el.playIcon, playLabel: this.el.playLabel
      };

      this.engine = new LL.Engine();
      this.engine.onEnded = () => {
        this.cancelRaf();
        this.syncTransportUI();
      };

      this.saved = this.readSaved();
      const restored = this.readAutosave();
      this.song = restored || Songs.createDemoSong();
      this.engine.setSong(this.song);

      this.updateCounts();
      this.buildPicker();
      this.bindEvents();
      this.applySongState(true);
      this.writeAutosave();
      document.documentElement.dataset.ready = '1';
    },

    bindEvents() {
      const el = this.el;

      this.el.playBtn.addEventListener('click', () => this.togglePlay());
      this.el.stopBtn.addEventListener('click', () => this.stopPlayback());
      this.el.loopBtn.addEventListener('click', () => this.toggleLoop());

      this.el.tempoSlider.addEventListener('input', (e) => this.setTempoFromSlider(e.target.value));
      this.el.tempoSlider.addEventListener('change', () => {
        clearTimeout(this.tempoTimer);
        if (this.engine.playing) this.engine.refreshTempo();
      });
      this.el.barsMinus.addEventListener('click', () => this.changeBars(-1));
      this.el.barsPlus.addEventListener('click', () => this.changeBars(1));
      this.el.grid8.addEventListener('click', () => this.changeGrid(8));
      this.el.grid16.addEventListener('click', () => this.changeGrid(16));

      this.el.songName.addEventListener('input', () => {
        this.song.name = this.el.songName.value;
        this.scheduleAutosave();
      });
      this.el.songName.addEventListener('blur', () => {
        if (!this.song.name || !this.song.name.trim()) {
          this.song.name = 'Untitled Song';
          this.el.songName.value = this.song.name;
          this.scheduleAutosave();
        }
      });
      this.el.songName.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); this.el.songName.blur(); this.saveCurrent(); }
      });

      this.el.newSongBtn.addEventListener('click', () => this.askNewSong());
      this.el.saveBtn.addEventListener('click', () => this.saveCurrent());
      this.el.exportWavBtn.addEventListener('click', () => this.exportWav());
      this.el.exportMidiBtn.addEventListener('click', () => this.exportMidi());
      this.el.mySongsBtn.addEventListener('click', () => this.openSongsModal());
      this.el.helpBtn.addEventListener('click', () => this.openModal('helpModal'));
      this.el.addTrackBtn.addEventListener('click', () => this.requestAddTrack());
      this.el.addTrackBtn2.addEventListener('click', () => this.requestAddTrack());

      // Close buttons and backdrop clicks.
      document.querySelectorAll('[data-close]').forEach((btn) => {
        btn.addEventListener('click', () => this.closeModal(btn.dataset.close));
      });
      document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
        backdrop.addEventListener('mousedown', (e) => {
          if (e.target === backdrop && backdrop.id !== 'confirmModal') this.closeModal(backdrop.id);
        });
      });
      this.el.confirmCancel.addEventListener('click', () => this.closeModal('confirmModal'));
      this.el.confirmOk.addEventListener('click', () => {
        const action = this.confirmAction;
        this.closeModal('confirmModal');
        if (typeof action === 'function') action();
      });

      // Instrument picker.
      this.el.instSearch.addEventListener('input', () => {
        this.picker.query = this.el.instSearch.value;
        this.filterPicker();
      });
      this.el.instSearchClear.addEventListener('click', () => {
        this.el.instSearch.value = '';
        this.picker.query = '';
        this.filterPicker();
        this.el.instSearch.focus();
      });
      this.el.familyChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.family-chip');
        if (!chip) return;
        this.picker.family = chip.dataset.family;
        this.filterPicker();
      });
      this.el.pickerList.addEventListener('click', (e) => {
        const card = e.target.closest('.inst-card');
        if (!card) return;
        this.chooseInstrument(card.dataset.instId);
      });

      // Saved songs.
      this.el.songsSaveBtn.addEventListener('click', () => {
        if (this.saveCurrent()) this.renderSavedList();
      });
      this.el.songsDemoBtn.addEventListener('click', () => this.askLoadDemo());
      this.el.loadDeltaruneBtn.addEventListener('click', () => this.askLoadDeltarune());
      this.el.savedList.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (btn) this.onSavedAction(btn);
      });

      // Tracks: clicks (buttons), inputs (volume), scrolling (synced across grids).
      this.el.tracks.addEventListener('click', (e) => this.onTracksClick(e));
      this.el.tracks.addEventListener('input', (e) => this.onTracksInput(e));
      this.el.tracks.addEventListener('scroll', (e) => this.onTrackScroll(e), true);

      document.addEventListener('keydown', (e) => this.onKeyDown(e));
      window.addEventListener('resize', () => {
        clearTimeout(this.resizeTimer);
        this.resizeTimer = setTimeout(() => {
          if (!this.song) return;
          if (document.querySelector('.modal-backdrop:not([hidden])')) return;
          this.renderTracks();
          this.syncTransportUI();
        }, 180);
      });
      window.addEventListener('pagehide', () => { if (this.song) this.writeAutosave(); });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.song) {
          clearTimeout(this.autosaveTimer);
          this.writeAutosave();
        }
      });
    },

    /* ---------- Modals & confirm ---------- */
    openModal(id) {
      const m = document.getElementById(id);
      if (!m || !m.hidden) return;
      const open = document.querySelectorAll('.modal-backdrop:not([hidden])');
      if (open.length === 0) this.lastFocus = document.activeElement;
      m.hidden = false;
      document.body.classList.add('modal-open');
      setTimeout(() => {
        if (m.hidden) return;
        if (id === 'instrumentModal') {
          const narrow = window.innerWidth <= 720;
          const target = narrow ? m.querySelector('.modal-close') : this.el.instSearch;
          if (target) target.focus();
        } else {
          const target = m.querySelector('input:not([type="hidden"]), button, [href]');
          if (target) target.focus();
        }
      }, 30);
    },

    closeModal(id) {
      const m = document.getElementById(id);
      if (!m || m.hidden) return;
      m.hidden = true;
      if (id === 'confirmModal') this.confirmAction = null;
      const stillOpen = document.querySelector('.modal-backdrop:not([hidden])');
      if (!stillOpen) {
        document.body.classList.remove('modal-open');
        const f = this.lastFocus;
        this.lastFocus = null;
        if (f && typeof f.focus === 'function') {
          try { f.focus(); } catch (e) { /* element may be gone */ }
        }
      }
    },

    confirmDialog(opts) {
      this.el.confirmTitle.textContent = opts.title || 'Are you sure?';
      this.el.confirmText.textContent = opts.text || '';
      this.el.confirmOk.textContent = opts.okLabel || 'OK';
      this.el.confirmOk.className = 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary-soft');
      this.confirmAction = opts.onOk || null;
      this.openModal('confirmModal');
      setTimeout(() => { if (!this.el.confirmModal.hidden) this.el.confirmOk.focus(); }, 35);
    },

    onKeyDown(e) {
      if (e.key === 'Escape' || e.key === 'Esc') {
        const open = document.querySelectorAll('.modal-backdrop:not([hidden])');
        if (open.length) {
          e.preventDefault();
          this.closeModal(open[open.length - 1].id);
          return;
        }
        if (!this.busy && this.engine && (this.engine.playing || this.engine.position > 0)) {
          e.preventDefault();
          this.stopPlayback();
        }
        return;
      }
      if (e.code === 'Space' || e.key === ' ') {
        const t = e.target;
        const tag = t && t.tagName ? t.tagName.toUpperCase() : '';
        if (t && (t.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || tag === 'OPTION')) return;
        if (document.querySelector('.modal-backdrop:not([hidden])')) return;
        e.preventDefault();
        if (!this.busy) this.togglePlay();
      }
    },

    /* ---------- Songs ---------- */
    startNewSong() {
      this.engine.stop();
      this.cancelRaf();
      this.song = Songs.createBlankSong('Untitled Song');
      this.engine.setSong(this.song);
      this.applySongState(true);
      this.syncTransportUI();
      this.writeAutosave();
      this.toast('Fresh song ready. Click squares to add notes.');
    },

    askNewSong() {
      const hasNotes = this.song.tracks.some(function (t) { return t.notes.length > 0; });
      let text, danger = false;
      if (hasNotes && !this.song.savedId) {
        text = 'This starts 4 fresh empty tracks and clears the grids. To keep “' + (this.song.name || 'Untitled Song') + '”, cancel and press Save first.';
        danger = true;
      } else if (this.song.savedId) {
        text = 'This starts 4 fresh empty tracks. Songs you already saved in My Songs stay safe.';
      } else {
        text = 'This starts 4 fresh empty tracks so you can write something new.';
      }
      this.confirmDialog({
        title: 'Start a new song?', text: text, okLabel: 'Start new song', danger: danger,
        onOk: () => this.startNewSong()
      });
    },

    loadSongObject(raw, message) {
      const n = Songs.normalizeSong(raw);
      if (!n) { this.toast('That song could not be loaded.'); return false; }
      this.engine.stop();
      this.cancelRaf();
      this.song = n;
      this.engine.setSong(this.song);
      this.applySongState(true);
      this.syncTransportUI();
      this.writeAutosave();
      if (message) this.toast(message);
      return true;
    },

    saveCurrent() {
      if (!this.song) return false;
      let name = String(this.song.name || '').trim();
      if (!name) name = 'Untitled Song';
      this.song.name = name;
      if (this.el.songName.value !== name) this.el.songName.value = name;
      const copy = Songs.cloneSong(this.song);
      let entry = this.saved.find((s) => s.savedId === this.song.savedId);
      if (entry) {
        const keepId = entry.savedId;
        Object.assign(entry, copy);
        entry.savedId = keepId;
        entry.isDemo = false;
        entry.updatedAt = Date.now();
      } else {
        const newId = Songs.uid('saved');
        this.song.savedId = newId;
        this.song.isDemo = false;
        copy.savedId = newId;
        copy.isDemo = false;
        copy.updatedAt = Date.now();
        this.saved.push(copy);
        entry = copy;
      }
      this.song.isDemo = false;
      const ok = this.persistSaved();
      if (ok) {
        this.writeAutosave();
        this.flashAutosave();
        this.toast('Saved “' + name + '” in this browser.');
      }
      return ok;
    },

    openSongsModal() {
      this.writeAutosave();
      this.renderSavedList();
      this.openModal('songsModal');
    },

    onSavedAction(btn) {
      const id = btn.dataset.savedId;
      const item = this.saved.find((s) => s.savedId === id);
      if (!item) return;
      if (btn.dataset.action === 'load') {
        const n = Songs.normalizeSong(item);
        if (!n) { this.toast('That song could not be loaded.'); return; }
        n.savedId = item.savedId;
        n.isDemo = false;
        n.updatedAt = item.updatedAt;
        n.name = item.name;
        this.closeModal('songsModal');
        this.loadSongObject(n, 'Loaded “' + n.name + '”. Press Play.');
        return;
      }
      if (btn.dataset.action === 'delete') {
        if (this.pendingDeleteId === id) {
          clearTimeout(this.pendingDeleteTimer);
          this.pendingDeleteId = null;
          this.saved = this.saved.filter((s) => s.savedId !== id);
          if (this.song.savedId === id) {
            this.song.savedId = null;
            this.scheduleAutosave();
          }
          this.persistSaved();
          this.renderSavedList();
          this.toast('Song deleted.');
        } else {
          this.pendingDeleteId = id;
          btn.classList.add('is-armed');
          btn.textContent = 'Tap again to delete';
          clearTimeout(this.pendingDeleteTimer);
          this.pendingDeleteTimer = setTimeout(() => {
            if (this.pendingDeleteId === id) this.renderSavedList();
          }, 3500);
        }
      }
    },

    askLoadDemo() {
      const run = () => {
        const demo = Songs.createDemoSong();
        this.closeModal('songsModal');
        this.loadSongObject(demo, 'Demo song loaded. Press Play!');
      };
      const hasNotes = this.song.tracks.some(function (t) { return t.notes.length > 0; });
      if (hasNotes && !this.song.isDemo) {
        this.confirmDialog({
          title: 'Load the demo song?',
          text: 'This replaces the song you are working on. Saved songs in My Songs stay safe.',
          okLabel: 'Load demo', danger: true,
          onOk: () => { this.closeModal('songsModal'); run(); }
        });
      } else {
        run();
      }
    },

    askLoadDeltarune() {
      const run = () => this.loadDeltarune();
      const hasNotes = this.song.tracks.some(function (t) { return t.notes.length > 0; });
      if (hasNotes) {
        this.confirmDialog({
          title: 'Load Deltarune-ish?',
          text: 'This replaces the song you are working on. Saved songs in My Songs stay safe.',
          okLabel: 'Load song', danger: true,
          onOk: run
        });
      } else {
        run();
      }
    },

    async loadDeltarune() {
      const btn = this.el.loadDeltaruneBtn;
      if (btn) btn.disabled = true;
      try {
        const res = await fetch('songs/deltarune-ish.json', { cache: 'no-cache' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const raw = await res.json();
        this.loadSongObject(raw, 'Loaded “Deltarune-ish”. Press Play.');
      } catch (err) {
        console.error('Deltarune-ish load failed', err);
        this.toast('Deltarune-ish could not load. Check your connection and try again.');
      } finally {
        if (btn) btn.disabled = false;
      }
    },

    /* ---------- Tracks ---------- */
    requestAddTrack() {
      if (!this.song) return;
      if (this.song.tracks.length >= Songs.MAX_TRACKS) {
        this.toast('8 tracks is the limit. Remove a track first.');
        return;
      }
      this.openPicker('add', null);
    },

    syncAddButtons() {
      if (!this.el || !this.song) return;
      const max = this.song.tracks.length >= Songs.MAX_TRACKS;
      [this.el.addTrackBtn, this.el.addTrackBtn2].forEach(function (btn) {
        if (!btn) return;
        btn.disabled = max;
        btn.title = max ? '8 tracks is the limit' : 'Add a new track';
      });
      this.el.addTrackBtn2.textContent = max ? 'Track limit reached (8 tracks)' : '+ Add another track';
    },

    openPicker(mode, trackId) {
      const p = this.picker;
      p.mode = mode;
      p.trackId = trackId || null;
      p.family = 'All';
      p.query = '';
      this.el.instSearch.value = '';
      this.el.instSearchClear.hidden = true;
      if (mode === 'add') {
        this.el.instModalEyebrow.textContent = 'New track';
        this.el.instModalTitle.textContent = 'Pick an instrument';
      } else {
        const idx = this.song.tracks.findIndex((t) => t.id === trackId);
        const track = this.song.tracks[idx];
        const inst = track ? B.get(track.inst) : null;
        this.el.instModalEyebrow.textContent = 'Track ' + (idx + 1) + ' · ' + (track && track.label ? track.label : (inst ? inst.name : ''));
        this.el.instModalTitle.textContent = 'Change instrument';
      }
      this.filterPicker();
      this.openModal('instrumentModal');
    },

    onTracksClick(e) {
      const card = e.target.closest('.track');
      if (!card) return;
      const track = this.song.tracks.find(function (t) { return t.id === card.dataset.trackId; });
      if (!track) return;
      const t = e.target;
      if (t.closest('.inst-btn')) { this.openPicker('track', track.id); return; }
      if (t.closest('.mute-btn')) {
        track.muted = !track.muted;
        const btn = t.closest('.mute-btn');
        btn.setAttribute('aria-pressed', track.muted ? 'true' : 'false');
        btn.title = track.muted ? 'Unmute this track' : 'Mute this track';
        this.updateTrackStates();
        this.engine.syncBuses();
        this.scheduleAutosave();
        return;
      }
      if (t.closest('.solo-btn')) {
        track.solo = !track.solo;
        const btn = t.closest('.solo-btn');
        btn.setAttribute('aria-pressed', track.solo ? 'true' : 'false');
        btn.title = track.solo ? 'Unsolo this track' : 'Solo this track';
        this.updateTrackStates();
        this.engine.syncBuses();
        this.scheduleAutosave();
        return;
      }
      if (t.closest('.remove-btn')) { this.askRemoveTrack(track.id); return; }
      if (t.closest('.oct-down')) { this.shiftOctave(track.id, -12); return; }
      if (t.closest('.oct-up')) { this.shiftOctave(track.id, 12); return; }
    },

    onTracksInput(e) {
      const slider = e.target.closest('.vol-slider');
      if (!slider) return;
      const card = slider.closest('.track');
      if (!card) return;
      const track = this.song.tracks.find(function (t) { return t.id === card.dataset.trackId; });
      if (!track) return;
      const val = this.clamp(Math.round(Number(slider.value)), 0, 100);
      track.vol = val;
      this.updateRangeFill(slider);
      const out = card.querySelector('.vol-out');
      if (out) out.textContent = String(val);
      this.engine.syncBuses();
      this.scheduleAutosave();
    },

    shiftOctave(trackId, delta) {
      const track = this.song.tracks.find(function (t) { return t.id === trackId; });
      if (!track) return;
      const inst = B.get(track.inst);
      if (!inst || inst.kind === 'drums') return;
      const next = this.clamp(track.base + delta, 12, 108);
      if (next === track.base) {
        this.toast(delta < 0 ? 'That is as low as this grid goes.' : 'That is as high as this grid goes.');
        return;
      }
      track.base = next;
      this.renderTracks();
      this.syncTransportUI();
      this.scheduleAutosave();
      this.toast('Grid moved to ' + B.midiToName(track.base) + ' to ' + B.midiToName(track.base + 15) + '.');
    },

    askRemoveTrack(trackId) {
      const song = this.song;
      if (song.tracks.length <= 1) { this.toast('Keep at least one track.'); return; }
      const track = song.tracks.find(function (t) { return t.id === trackId; });
      if (!track) return;
      const inst = B.get(track.inst);
      const label = track.label || (inst ? inst.name : 'This track');
      if (track.notes.length > 0) {
        this.confirmDialog({
          title: 'Remove this track?',
          text: '“' + label + '” has ' + track.notes.length + (track.notes.length === 1 ? ' note' : ' notes') + '. Removing the track deletes ' + (track.notes.length === 1 ? 'it' : 'them') + '.',
          okLabel: 'Remove track', danger: true,
          onOk: () => this.removeTrack(trackId)
        });
      } else {
        this.removeTrack(trackId);
      }
    },

    removeTrack(trackId) {
      const idx = this.song.tracks.findIndex(function (t) { return t.id === trackId; });
      if (idx < 0) return;
      this.song.tracks.splice(idx, 1);
      this.engine.setSong(this.song);
      this.renderTracks();
      this.syncTransportUI();
      this.scheduleAutosave();
      this.toast('Track removed.');
    },

    /* ---------- Export ---------- */
    downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try { a.remove(); } catch (e) { /* ignore */ }
        URL.revokeObjectURL(url);
      }, 60000);
    },

    async exportWav() {
      if (this.busy) return;
      this.busy = true;
      this.el.busyTitle.textContent = 'Rendering your WAV file...';
      this.el.busyText.textContent = 'This can take a few seconds on slower laptops.';
      this.el.busyOverlay.hidden = false;
      this.el.exportWavBtn.disabled = true;
      await new Promise(function (resolve) { setTimeout(resolve, 50); });
      try {
        const res = await this.engine.renderOffline(this.song, 44100);
        const bytes = LL.Wav.encode(res.buffer);
        const name = this.safeFileName(this.song.name) + '.wav';
        this.downloadBlob(new Blob([bytes], { type: 'audio/wav' }), name);
        this.toast('WAV ready: ' + name + ' (' + this.formatBytes(bytes.length) + ', ' + res.duration.toFixed(1) + ' s). Check your downloads.');
      } catch (err) {
        console.error('WAV export failed', err);
        this.toast('WAV export failed. Try again with fewer tracks or a shorter song.');
      } finally {
        this.busy = false;
        this.el.busyOverlay.hidden = true;
        this.el.exportWavBtn.disabled = false;
      }
    },

    exportMidi() {
      try {
        const bytes = LL.MIDI.write(this.song);
        const check = LL.MIDI.inspect(bytes);
        if (!check.ok) throw new Error(check.error || 'MIDI check failed');
        const name = this.safeFileName(this.song.name) + '.mid';
        this.downloadBlob(new Blob([bytes], { type: 'audio/midi' }), name);
        this.toast('MIDI ready: ' + name + ' (' + this.formatBytes(bytes.length) + ', ' + check.tracks + ' tracks). Check your downloads.');
      } catch (err) {
        console.error('MIDI export failed', err);
        this.toast('MIDI export failed. Please try again.');
      }
    }
  });

  function boot() { App.init(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
