/* LoopLab rendering: track cards, piano-roll canvases, picker list, saved songs list. */
(function () {
  'use strict';
  const LL = window.LL;
  const B = LL.Instruments;
  const U = LL.SongUtil;
  const Songs = LL.Songs;
  const App = LL.App;

  function hexA(hex, a) {
    const h = String(hex || '#c6f54a').replace('#', '');
    const v = h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h;
    const n = parseInt(v, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function rr(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function span(cls, text) {
    const s = document.createElement('span');
    if (cls) s.className = cls;
    if (text != null) s.textContent = text;
    return s;
  }

  Object.assign(App, {
    /* ---------- Tracks ---------- */
    renderTracks() {
      if (!this.song || !this.el) return;
      const cont = this.el.tracks;
      const song = this.song;
      cont.innerHTML = '';
      const isNarrow = window.innerWidth <= 720;
      const spb = U.stepsPerBeat(song);
      const spr = U.stepsPerBar(song);
      const total = U.totalSteps(song);

      song.tracks.forEach((track, idx) => {
        const inst = B.get(track.inst);
        if (!inst) return;
        const drums = inst.kind === 'drums';
        const rows = drums ? B.DRUM_ROWS.length : 16;
        const accent = Songs.colorFor(idx);
        const num = idx + 1;
        const card = document.createElement('article');
        card.className = 'track';
        card.dataset.trackId = track.id;
        if (drums) card.dataset.drums = 'true';
        card.style.setProperty('--accent', accent);

        const octHtml = drums ? '' : '<div class="oct-control" role="group" aria-label="Move grid octave">' +
          '<button class="oct-btn oct-down" type="button" title="Move grid down one octave" aria-label="Move notes down one octave">−</button>' +
          '<span class="oct-label"></span>' +
          '<button class="oct-btn oct-up" type="button" title="Move grid up one octave" aria-label="Move notes up one octave">+</button></div>';

        card.innerHTML =
          '<header class="track-head">' +
            '<span class="track-num" aria-hidden="true"></span>' +
            '<button class="inst-btn" type="button" title="Change instrument">' +
              '<span class="inst-badge" aria-hidden="true"></span>' +
              '<span class="inst-text"><span class="inst-name"></span><span class="inst-sub"></span></span>' +
              '<span class="inst-change" aria-hidden="true">Change</span>' +
            '</button>' +
            '<div class="track-controls">' +
              '<button class="chip mute-btn" type="button" title="Mute this track">M</button>' +
              '<button class="chip solo-btn" type="button" title="Solo this track">S</button>' +
              '<label class="vol-control" title="Track volume">' +
                '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>' +
                '<input class="vol-slider range" type="range" min="0" max="100" step="1">' +
                '<output class="vol-out"></output>' +
              '</label>' +
              octHtml +
              '<button class="icon-btn remove-btn" type="button" title="Remove track" aria-label="Remove this track">×</button>' +
            '</div>' +
          '</header>' +
          '<div class="roll-area">' +
            '<div class="roll-labels" aria-hidden="true"></div>' +
            '<div class="roll-scroll">' +
              '<div class="roll-inner">' +
                '<div class="roll-ruler" aria-hidden="true"></div>' +
                '<canvas class="roll-canvas"></canvas>' +
                '<div class="playhead" aria-hidden="true"></div>' +
              '</div>' +
            '</div>' +
          '</div>';

        card.querySelector('.track-num').textContent = String(num);
        const badge = card.querySelector('.inst-badge');
        badge.textContent = inst.familyCode;
        badge.style.background = inst.color;
        badge.style.color = '#071018';
        const instBtn = card.querySelector('.inst-btn');
        instBtn.setAttribute('aria-label', 'Track ' + num + ', ' + inst.name + '. Change instrument.');
        card.querySelector('.inst-name').textContent = inst.name;
        let sub = (track.label ? track.label + ' · ' : '') + inst.family + (drums ? ' · 20 sounds' : '') + ' · click to change';
        if (drums) sub = (track.label ? track.label + ' · ' : '') + 'Drums · 20 drum sounds';
        card.querySelector('.inst-sub').textContent = sub;

        const mute = card.querySelector('.mute-btn');
        mute.setAttribute('aria-label', 'Mute track ' + num);
        mute.setAttribute('aria-pressed', track.muted ? 'true' : 'false');
        mute.title = track.muted ? 'Unmute this track' : 'Mute this track';
        const solo = card.querySelector('.solo-btn');
        solo.setAttribute('aria-label', 'Solo track ' + num);
        solo.setAttribute('aria-pressed', track.solo ? 'true' : 'false');
        solo.title = track.solo ? 'Unsolo this track' : 'Solo this track';

        const vol = card.querySelector('.vol-slider');
        vol.value = String(track.vol);
        vol.setAttribute('aria-label', 'Volume for track ' + num);
        this.updateRangeFill(vol);
        card.querySelector('.vol-out').textContent = String(track.vol);

        const octLabel = card.querySelector('.oct-label');
        if (octLabel) octLabel.textContent = B.midiToName(track.base) + '–' + B.midiToName(track.base + 15);

        const labels = card.querySelector('.roll-labels');
        labels.appendChild(span('label-spacer', ''));
        for (let r = rows - 1; r >= 0; r--) {
          const row = span('row-label', '');
          if (drums) {
            row.textContent = B.DRUM_ROWS[r].label;
            if (r === 0) row.classList.add('is-root');
          } else {
            const midi = track.base + r;
            const pc = ((midi % 12) + 12) % 12;
            if ([1, 3, 6, 8, 10].indexOf(pc) >= 0) row.classList.add('is-black');
            if (pc === 0) row.classList.add('is-root');
            row.textContent = B.midiToName(midi);
          }
          labels.appendChild(row);
        }
        cont.appendChild(card);
      });

      // Pick a column width that fills the card when the song is short, and scrolls when it is long.
      const firstScroll = cont.querySelector('.roll-scroll');
      const avail = firstScroll ? firstScroll.clientWidth : 700;
      const baseColW = isNarrow ? 34 : 24;
      const maxColW = isNarrow ? 42 : 56;
      this.colW = Math.max(baseColW, Math.min(maxColW, Math.floor(avail / total)));
      this.isNarrow = isNarrow;

      const cards = cont.querySelectorAll('.track');
      cards.forEach((card, idx) => {
        const track = song.tracks.find(function (t) { return t.id === card.dataset.trackId; });
        if (!track) return;
        const inst = B.get(track.inst);
        if (!inst) return;
        const drums = inst.kind === 'drums';
        const rows = drums ? B.DRUM_ROWS.length : 16;
        const accent = Songs.colorFor(idx);
        const rowH = parseFloat(window.getComputedStyle(card).getPropertyValue('--row-h')) || (isNarrow ? 23 : 16);
        const cssW = total * App.colW;
        const cssH = rows * rowH;
        const inner = card.querySelector('.roll-inner');
        inner.style.width = cssW + 'px';

        const ruler = card.querySelector('.roll-ruler');
        for (let b = 0; b < song.bars; b++) {
          const mark = span('ruler-bar', 'Bar ' + (b + 1));
          mark.style.left = (b * spr * App.colW) + 'px';
          ruler.appendChild(mark);
        }

        const canvas = card.querySelector('.roll-canvas');
        const dpr = Math.min(window.devicePixelRatio || 1, 2, 4096 / Math.max(1, cssW));
        canvas.width = Math.max(1, Math.round(cssW * dpr));
        canvas.height = Math.max(1, Math.round(cssH * dpr));
        canvas.style.width = cssW + 'px';
        canvas.style.height = cssH + 'px';
        const rangeText = drums ? '20 drum sounds, kick at the bottom' : B.midiToName(track.base) + ' to ' + B.midiToName(track.base + 15);
        canvas.setAttribute('aria-label', 'Note grid for track ' + (idx + 1) + ', ' + inst.name + '. ' + song.bars + ' bars, range ' + rangeText + '. Click a square to add or remove a note.');
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.drawRoll(ctx, track, inst, accent, rows, rowH, this.colW, total);
        canvas.addEventListener('click', (ev) => this.onCanvasClick(ev, track.id));
      });

      this.updateTrackStates();
      this.syncAddButtons();
      this.setScroll(this.scrollLeft);
      this.setPlayhead(this.engine.playing ? this.engine.getPosition() : this.engine.position);
    },

    drawRoll(ctx, track, inst, accent, rows, rowH, colW, total) {
      const song = this.song;
      const W = total * colW;
      const H = rows * rowH;
      const spb = U.stepsPerBeat(song);
      const spr = U.stepsPerBar(song);
      const drums = inst.kind === 'drums';

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#0b1019';
      ctx.fillRect(0, 0, W, H);

      // Row bands: dark rows for sharps, slightly lighter rows for naturals.
      for (let r = 0; r < rows; r++) {
        const y = (rows - 1 - r) * rowH;
        let fill;
        if (drums) {
          fill = r <= 4 ? 'rgba(255,255,255,0.042)' : r <= 7 ? 'rgba(255,255,255,0.026)' : r <= 13 ? 'rgba(255,255,255,0.038)' : 'rgba(255,255,255,0.02)';
        } else {
          const pc = (((track.base + r) % 12) + 12) % 12;
          fill = [1, 3, 6, 8, 10].indexOf(pc) >= 0 ? 'rgba(255,255,255,0.018)' : 'rgba(255,255,255,0.042)';
        }
        ctx.fillStyle = fill;
        ctx.fillRect(0, y, W, rowH);
      }

      // Soft stripes on every second bar.
      for (let b = 1; b < song.bars; b += 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.017)';
        ctx.fillRect(b * spr * colW, 0, spr * colW, H);
      }

      // Thin row and step lines.
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.055)';
      ctx.beginPath();
      for (let r = 0; r <= rows; r++) {
        const y = Math.min(H - 0.5, Math.round(r * rowH) + 0.5);
        ctx.moveTo(0, y); ctx.lineTo(W, y);
      }
      for (let s = 1; s < total; s++) {
        if (s % spb === 0) continue;
        const x = Math.round(s * colW) + 0.5;
        ctx.moveTo(x, 0); ctx.lineTo(x, H);
      }
      ctx.stroke();

      // Beat lines.
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      for (let s = spb; s < total; s += spb) {
        if (s % spr === 0) continue;
        const x = Math.round(s * colW) + 0.5;
        ctx.moveTo(x, 0); ctx.lineTo(x, H);
      }
      ctx.stroke();

      // Bar lines in the track color.
      ctx.strokeStyle = hexA(accent, 0.5);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let s = spr; s < total; s += spr) {
        const x = Math.round(s * colW) + 0.5;
        ctx.moveTo(x, 0); ctx.lineTo(x, H);
      }
      ctx.stroke();

      // Notes.
      const pad = colW >= 28 ? 2 : 1.5;
      for (let i = 0; i < track.notes.length; i++) {
        const step = track.notes[i][0], midi = track.notes[i][1];
        if (step < 0 || step >= total) continue;
        let r;
        if (drums) r = B.drumRowByMidi(midi); else r = midi - track.base;
        if (r < 0 || r >= rows) continue;
        const x = step * colW;
        const y = (rows - 1 - r) * rowH;
        const nw = colW - pad * 2;
        const nh = rowH - pad * 2;
        if (nw < 3 || nh < 3) continue;
        rr(ctx, x + pad, y + pad, nw, nh, Math.min(4, nh / 3));
        ctx.fillStyle = accent;
        ctx.fill();
        // Small top shine so notes feel like soft keys.
        rr(ctx, x + pad + 1.5, y + pad + 1.5, nw - 3, Math.max(1.5, nh * 0.28), Math.min(2, nh / 5));
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fill();
      }
    },

    onCanvasClick(ev, trackId) {
      const song = this.song;
      if (!song) return;
      const track = song.tracks.find(function (t) { return t.id === trackId; });
      if (!track) return;
      const inst = B.get(track.inst);
      if (!inst) return;
      const canvas = ev.currentTarget;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const total = U.totalSteps(song);
      const drums = inst.kind === 'drums';
      const rows = drums ? B.DRUM_ROWS.length : 16;
      const cw = rect.width / total;
      const rh = rect.height / rows;
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      const step = Math.floor(x / cw);
      const rowFromTop = Math.floor(y / rh);
      if (step < 0 || step >= total || rowFromTop < 0 || rowFromTop >= rows) return;
      const row = rows - 1 - rowFromTop;
      const midi = drums ? B.DRUM_ROWS[row].midi : track.base + row;

      let found = -1;
      for (let i = 0; i < track.notes.length; i++) {
        if (track.notes[i][0] === step && track.notes[i][1] === midi) { found = i; break; }
      }
      if (found >= 0) {
        track.notes.splice(found, 1);
      } else {
        track.notes.push([step, midi]);
        this.engine.preview(track.inst, midi, track.vol);
      }

      // Redraw only this one grid.
      const idx = song.tracks.indexOf(track);
      const ctx = canvas.getContext('2d');
      const dpr = canvas.width / rect.width;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.drawRoll(ctx, track, inst, Songs.colorFor(idx), rows, rh, cw, total);
      this.scheduleAutosave();
    },

    updateTrackStates() {
      if (!this.song || !this.el) return;
      const anySolo = this.song.tracks.some(function (t) { return t.solo; });
      this.el.tracks.querySelectorAll('.track').forEach((card) => {
        const track = this.song.tracks.find(function (t) { return t.id === card.dataset.trackId; });
        if (!track) return;
        card.classList.toggle('is-muted', !!track.muted);
        card.classList.toggle('is-solo', !!track.solo);
        card.classList.toggle('is-silenced', anySolo && !track.solo && !track.muted);
      });
    },

    /* ---------- Instrument picker ---------- */
    buildPicker() {
      const chips = this.el.familyChips;
      const list = this.el.pickerList;
      chips.innerHTML = '';
      list.innerHTML = '';
      const all = B.all();
      const cards = [];
      const sections = [];

      const mkChip = (family, label, count, color) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'family-chip';
        chip.dataset.family = family;
        chip.setAttribute('aria-pressed', 'false');
        if (color) {
          const dot = span('family-dot', '');
          dot.style.background = color;
          chip.appendChild(dot);
        }
        chip.appendChild(document.createTextNode(label));
        chip.appendChild(span('chip-count', String(count)));
        chips.appendChild(chip);
      };

      mkChip('All', 'All', all.length, null);
      B.FAMILIES.forEach(function (fam) {
        const items = all.filter(function (i) { return i.family === fam.name; });
        if (!items.length) return;
        mkChip(fam.name, fam.name, items.length, fam.color);

        const sec = document.createElement('section');
        sec.className = 'picker-group';
        sec.dataset.family = fam.name;
        const head = document.createElement('h3');
        head.className = 'picker-group-head';
        const dot = span('family-dot', '');
        dot.style.background = fam.color;
        head.appendChild(dot);
        head.appendChild(document.createTextNode(fam.name));
        head.appendChild(span('group-count', String(items.length)));

        const grid = document.createElement('div');
        grid.className = 'picker-grid';
        const secCards = [];
        items.forEach(function (inst) {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'inst-card';
          card.dataset.instId = inst.id;
          card.title = 'Preview and choose ' + inst.name;
          const badge = span('inst-badge', inst.familyCode);
          badge.style.background = inst.color;
          badge.style.color = '#071018';
          const text = span('card-text', '');
          text.appendChild(span('card-name', inst.name));
          text.appendChild(span('card-blurb', inst.blurb));
          card.appendChild(badge);
          card.appendChild(text);
          card._hay = (inst.name + ' ' + inst.family + ' ' + inst.blurb + ' ' + inst.id.replace(/-/g, ' ')).toLowerCase();
          grid.appendChild(card);
          cards.push(card);
          secCards.push(card);
        });
        sec.appendChild(head);
        sec.appendChild(grid);
        list.appendChild(sec);
        sections.push({ family: fam.name, el: sec, cards: secCards });
      });

      const empty = document.createElement('div');
      empty.className = 'picker-empty';
      empty.hidden = true;
      empty.appendChild(document.createTextNode('No instruments found. Try a simpler word, like “piano”, “bass”, “bell” or “drum”.'));
      list.appendChild(empty);

      this.picker.cards = cards;
      this.picker.sections = sections;
      this.picker.emptyEl = empty;
      this.picker.chipsEl = chips;
    },

    filterPicker() {
      const p = this.picker;
      const q = p.query.trim().toLowerCase();
      const fam = p.family;
      let shown = 0;
      p.sections.forEach(function (sec) {
        const famOk = fam === 'All' || sec.family === fam;
        let count = 0;
        sec.cards.forEach(function (card) {
          const ok = famOk && (!q || card._hay.indexOf(q) >= 0);
          card.hidden = !ok;
          if (ok) count++;
        });
        sec.el.hidden = count === 0;
        if (famOk) shown += count;
      });
      p.chipsEl.querySelectorAll('.family-chip').forEach(function (chip) {
        const on = chip.dataset.family === fam;
        chip.classList.toggle('is-on', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      p.emptyEl.hidden = shown > 0;
      let msg;
      const quoted = p.query.trim();
      if (shown === 0) msg = quoted ? 'No instruments match “' + quoted + '”.' : 'No instruments in this family.';
      else if (fam === 'All' && !q) msg = 'Showing all ' + shown + ' instruments';
      else {
        msg = 'Showing ' + shown + (shown === 1 ? ' instrument' : ' instruments');
        if (fam !== 'All') msg += ' in ' + fam;
        if (quoted) msg += ' for “' + quoted + '”';
      }
      this.el.pickerCount.textContent = msg;
      this.el.pickerList.scrollTop = 0;
      this.el.instSearchClear.hidden = !p.query;
    },

    chooseInstrument(id) {
      const inst = B.get(id);
      if (!inst || !this.song) return;
      const p = this.picker;

      if (p.mode === 'add') {
        if (this.song.tracks.length >= Songs.MAX_TRACKS) {
          this.toast('8 tracks is the limit. Remove a track first.');
          return;
        }
        const track = Songs.mkTrack(inst.id, inst.base, 76, '', []);
        this.song.tracks.push(track);
        this.engine.setSong(this.song);
        this.renderTracks();
        this.syncTransportUI();
        this.scheduleAutosave();
        const midi = inst.kind === 'drums' ? B.drumByKey('snare').midi : inst.base + 7;
        this.engine.preview(inst.id, midi, 80);
        this.closeModal('instrumentModal');
        this.toast('Added ' + inst.name + '. Click squares to add notes.');
        return;
      }

      const track = this.song.tracks.find(function (t) { return t.id === p.trackId; });
      if (!track) { this.closeModal('instrumentModal'); return; }
      const oldInst = B.get(track.inst);
      let cleared = false;
      if (oldInst && oldInst.kind !== inst.kind && track.notes.length) {
        track.notes = [];
        cleared = true;
      }
      if (inst.kind === 'drums') track.base = 36;
      else if (oldInst && oldInst.kind === 'drums') track.base = inst.base;
      track.inst = inst.id;
      this.engine.setSong(this.song);
      this.renderTracks();
      this.syncTransportUI();
      this.scheduleAutosave();
      const midi = inst.kind === 'drums' ? B.drumByKey('snare').midi : track.base + 7;
      this.engine.preview(inst.id, midi, track.vol);
      this.closeModal('instrumentModal');
      this.toast(cleared
        ? 'Track is now ' + inst.name + '. Notes were cleared because drum rows are different.'
        : 'Track is now ' + inst.name + '.');
    },

    /* ---------- Saved songs list ---------- */
    renderSavedList() {
      const box = this.el.savedList;
      box.innerHTML = '';
      this.pendingDeleteId = null;
      clearTimeout(this.pendingDeleteTimer);
      if (!this.saved.length) {
        const empty = document.createElement('div');
        empty.className = 'saved-empty';
        const b = document.createElement('b');
        b.textContent = 'No saved songs yet.';
        empty.appendChild(b);
        empty.appendChild(document.createElement('br'));
        empty.appendChild(document.createTextNode('Type a name in the song bar and press Save to keep a song here.'));
        box.appendChild(empty);
        return;
      }
      const sorted = this.saved.slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
      sorted.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'saved-item';
        const info = document.createElement('div');
        info.className = 'saved-info';
        const nm = document.createElement('div');
        nm.className = 'saved-name';
        nm.textContent = item.name + (item.savedId === this.song.savedId ? '  ·  current' : '');
        const meta = document.createElement('div');
        meta.className = 'saved-meta';
        let day = '';
        try { day = new Date(item.updatedAt || Date.now()).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch (e) { day = ''; }
        meta.textContent = item.bpm + ' BPM · ' + item.bars + ' bars · ' + item.tracks.length + (item.tracks.length === 1 ? ' track' : ' tracks') + (day ? ' · saved ' + day : '');
        info.appendChild(nm);
        info.appendChild(meta);

        const btns = document.createElement('div');
        btns.className = 'saved-buttons';
        const load = document.createElement('button');
        load.type = 'button';
        load.className = 'btn btn-primary-soft';
        load.dataset.action = 'load';
        load.dataset.savedId = item.savedId;
        load.textContent = 'Load';
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn btn-danger';
        del.dataset.action = 'delete';
        del.dataset.savedId = item.savedId;
        del.textContent = 'Delete';
        btns.appendChild(load);
        btns.appendChild(del);
        row.appendChild(info);
        row.appendChild(btns);
        box.appendChild(row);
      });
    }
  });
})();
