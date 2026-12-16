# LoopLab

**LoopLab** is a free music maker that runs in the browser. Click squares on a grid to write notes, pick from **166 instruments**, and press Play. There is no sign-up, no account, no phone number, no API key, no backend, and no build step.

**Live site:** [https://isaacdasigma.github.io/looplab/](https://isaacdasigma.github.io/looplab/)

The name LoopLab is easy to rename: change the brand text in `index.html` and the title in `tests.html`.

## What it does

- **Piano-roll grids.** Rows are notes, columns are time. Click a square to add a note. Click the same square again to remove it. You hear the note when you add it.
- **Tracks.** Start with 4 tracks (the demo has 5). Add up to 8 tracks, and remove any track as long as one is left. Each track has its own instrument, mute, solo, volume, and grid.
- **Grid and timing.** Choose 1/8 or 1/16 notes, 1 to 8 bars, and a tempo from 40 to 240 BPM. A bright playhead moves across every grid while the song plays.
- **Playback.** Play, Pause, Stop, and Loop. A time readout shows the current time and total length, and the bar counter shows where you are.
- **Instrument picker.** 166 instruments in 18 families. Search by name or description, or filter by family. Every instrument is built from Web Audio oscillators, FM, noise, filters, envelopes, and effects. No sample files are downloaded.
- **Drum kits.** 4 complete kits, each with the same 20 drum rows: kick, snare, rim, clap, snare 2, closed hat, pedal hat, open hat, floor tom, low tom, low-mid tom, hi-mid tom, high tom, crash, crash 2, ride, ride bell, cowbell, tambourine, and shaker.
- **Saving.** Songs save in this browser's `localStorage`. Give a song a name and press **Save** to keep it in **My Songs**. Load or delete saved songs from there. The current song also autosaves and comes back when you reopen the page.
- **Demo song.** "Bouncy D Minor (Demo)" loads on the first visit. It is an original, bouncy D minor loop at 160 BPM with 4 bars, 5 tracks, and 174 notes. Press **+ New Song** to start with 4 blank tracks, or load the demo again from **My Songs**.
- **Export WAV.** The song is rendered offline with the same instruments and effects, then encoded as a 16-bit stereo WAV file. Muted tracks stay silent and solo is respected.
- **Export MIDI.** A Standard MIDI File (format 1, 480 PPQ) is written by hand with no libraries. All tracks are included, drums use channel 10 and General MIDI drum notes, and each track gets a matching General MIDI program number.
- **Help panel.** The **?** button explains adding notes, picking instruments, drums, playing, saving, and exporting in plain words.
- **Phone friendly.** One column, large tap targets, full-screen picker, and horizontally scrolling grids. Octave −/+ buttons help you move a grid lower or higher. Drum tracks use fixed drum rows instead.
- **Keyboard shortcuts.** Press **Space** to play or pause (when you are not typing in a field or pressing a button). Press **Esc** to close a window, or to stop when no window is open. Press **Enter** in the song name field to save.

## Deltarune-ish (featured songs)

LoopLab includes a full D-minor tune built from LoopLab's own instruments: **Sunny Square Lead**, **Tine Electric Piano**, **Roundabout Synth Bass**, **Studio Drum Kit**, and **Sparkle Glockenspiel**. It plays at 160 BPM on the 1/8 grid.

### Deltarune-ish (Full, 2:00)

- [Download the full WAV](https://isaacdasigma.github.io/looplab/songs/deltarune-ish-full.wav): 80 bars, about 121 seconds (120 seconds of music plus a short tail), 16-bit stereo PCM at 44.1 kHz, about 21.3 MB. LoopLab's offline renderer made it with the same instruments and effects as **Export WAV**.
- [Download the full MIDI](https://isaacdasigma.github.io/looplab/songs/deltarune-ish-full.mid): format 1, 12 tracks (tempo plus 11 parts), 2,671 notes, 480 PPQ. The last note ends at 120 seconds.
- **Arrangement:** 1-8 Intro (A chords, bass, quiet hats, bell, soft lead from bar 5), 9-24 A1 (the approved 8-bar loop twice), 25-40 B (Bb | C | Dm | A7, 16 bars), 41-48 Bridge (sustained electric piano chords, no drums or bass, bell on every bar, sparse lead; the instruments add echo and reverb), 49-64 A2 (the loop twice with octave-up lead, full drums and louder bell), 65-72 B2 (octave-up lead, kick on every beat in bars 69-72, snare fill in bar 72), 73-80 Outro (lead plays A melody in bars 73-77, chords only in bars 78-79, held Dm chord with bell in bar 80, fade over bars 79-80 and a short tail).
- **Mix:** the same balance as the short version: lead 72, chords 48, bass 57, drums 60, bell 22 (32 in A2), octave lead 32. Soft intro lead, quiet intro hats, and bridge chords and lead use lower-volume copies of the same five instruments.
- **No full JSON:** LoopLab's editor and song saver support 1 to 8 bars, so the 80-bar arrangement cannot be saved or loaded in the editor. The 8-bar short JSON stays at `songs/deltarune-ish.json`. The full render uses optional per-note lengths (a third number, in steps) and an optional `fadeOut` time range in the offline renderer and MIDI writer; normal 8-bar songs work as before.

### Deltarune-ish (Short)

- [Download the short WAV](https://isaacdasigma.github.io/looplab/songs/deltarune-ish.wav): 16 bars, 25.1 seconds, 16-bit stereo PCM at 44.1 kHz, 4.4 MB.
- [Download the short MIDI](https://isaacdasigma.github.io/looplab/songs/deltarune-ish.mid): format 1, 8 tracks, 650 notes, 480 PPQ.
- [Open the short song data](songs/deltarune-ish.json): 8-bar loop, 5 tracks, 293 notes. Press **Load Short** on the page to edit it in LoopLab.

The short audio and MIDI play the 8-bar loop twice for 16 bars. In bars 9-16 the bell is a little louder and an octave-up lead doubles the melody. The JSON keeps the 8-bar loop so it fits LoopLab's 8-bar editor. A few notes sit just above or below the default 16-row grid because the rows are octave-aligned. The octave −/+ buttons move the view so you can edit them, and every note still plays.

## Instrument count

**166 instruments** in total:

| Family | Count | Family | Count |
|---|---:|---|---:|
| Pianos | 8 | Synth Lead | 10 |
| Keys | 10 | Synth Pad | 10 |
| Organs | 8 | Synth Pluck | 10 |
| Guitars | 10 | Synth Bass | 10 |
| Basses | 10 | Bells & Mallets | 12 |
| Strings | 10 | Ethnic & Plucked | 12 |
| Brass | 8 | Percussion | 8 |
| Reeds | 8 | Drums (kits) | 4 |
| Flutes | 8 | SFX | 10 |

That is **162 pitched/synth voices + 4 drum kits = 166 picker entries**. Each drum kit plays **20 drum sounds**, for **80 kit-specific drum voices** in total. Every one of the 166 entries has a unique sound-parameter set; the self-test page checks this.

## How to use it

1. Open the live site (or open `index.html` locally).
2. Press **Play** to hear the demo. Try the **Tempo** slider, the **Bars** buttons, and the **Grid** buttons.
3. Click any square on a track to add a note. Click the same square to remove it.
4. Click the instrument name on a track to open the picker. Search, pick a family, then click a sound to use it. The sound previews right away.
5. Use **M** to mute, **S** to solo, the slider to set volume, and −/+ to move a groove up or down an octave.
6. Press **+ Add track** to add another instrument track, up to 8.
7. Type a name in the song bar and press **Save**. Open **My Songs** to load, delete, or bring back the demo.
8. Press **Export WAV** or **Export MIDI** to download a file. WAV rendering can take a few seconds on slower laptops.

## Run it locally

You do not need Node, npm, or a build step. Any static file server works:

```bash
python3 -m http.server 8000
# then open http://localhost:8000/
```

Opening `index.html` directly from a file also works in most browsers because all scripts are classic scripts and no files are fetched at runtime.

## Tests

Open **`tests.html`** on the live site or locally. It runs 15 checks automatically and shows PASS or FAIL for each one:

- 120+ instruments exist, in 18 families, including 4 drum kits.
- Every instrument has a unique id, real name, and description.
- All 166 instruments have distinct sound parameters and use many waveforms.
- Required families are filled.
- Drum kits have 20 distinct drum sounds each.
- The demo song is complete, in range, and survives save normalization.
- A blank song has 4 empty tracks.
- The MIDI writer outputs a valid `MThd` header, format 1, 480 PPQ, the right track count, valid chunk lengths, matching note-on/note-off counts, and a 160 BPM tempo event. Variable-length quantities are checked too.
- The WAV encoder writes a valid 16-bit stereo RIFF/WAVE header and non-silent samples.
- The audio graph builds and renders for all 162 synth instruments and all 80 drum voices without errors or NaN samples.
- A track effect chain (chorus + echo + room) builds and renders.
- Timing math is right for 1/8 and 1/16 grids.
- The save normalizer clamps values and drops bad or unknown data safely.
- The full demo song renders offline and encodes to a valid WAV.

The test page checks audio buffers and headers. It cannot listen to speakers, so it does not prove how the sounds feel.

## Lightweight by design

- Plain HTML, CSS, and JavaScript only. No frameworks, no libraries, no sample downloads, no CDN requests, no web fonts.
- All audio is generated with the Web Audio API in code: oscillators, custom periodic waves, FM, noise, filters, envelopes, chorus, delay, and a generated room reverb.
- Drum sounds are synthesized from pitched oscillators and filtered noise. Four kit tunings change the character of all 20 sounds.
- One shared effects chain runs per track, not per note. Voices schedule with a short look-ahead timer. The playhead uses a CSS transform.
- Songs are stored with `localStorage` keys `looplab.autosave.v1` and `looplab.songs.v1`. Nothing leaves the browser.

## Project layout

```
index.html          The music maker
tests.html          Self-test page
css/style.css       Base layout, transport, tracks, grids, responsive rules
css/picker.css      Dialogs, instrument picker, saved songs, help, toast, busy overlay
js/instruments.js   Shared waves, families, 20 drum rows, normalizer, DSL
js/bank-keys.js     Pianos, Keys, Organs, Guitars, Basses
js/bank-band.js     Strings, Brass, Reeds, Flutes
js/bank-synth.js    Synth Lead, Pad, Pluck, Bass
js/bank-world.js    Bells & Mallets, Ethnic & Plucked, Percussion
js/bank-drums.js    SFX and the 4 drum kits
js/synth.js         Synth voices and per-track effects
js/drums.js         Drum synthesis and kit tunings
js/wav.js           WAV (PCM 16-bit stereo) encoder
js/engine.js        Live scheduler, buses, preview, offline render
js/midi.js          Standard MIDI File writer and inspector
js/demo.js          Demo song, blank song, normalizer, track colors
js/app.js           Shared state, storage, transport helpers
js/app-render.js    Track cards, canvas drawing, picker list, saved list
js/app-ui.js        Events, dialogs, saving, exporting, startup
js/tests.js         Self-tests
songs/              Deltarune-ish full and short WAV/MIDI, plus the short LoopLab JSON
```

## Renaming LoopLab

Search for "LoopLab" in `index.html`, `tests.html`, and the page title, then replace it with your name. The browser storage keys can stay the same, so saved songs still load after a rename.

## Source

[github.com/isaacdasigma/looplab](https://github.com/isaacdasigma/looplab)
