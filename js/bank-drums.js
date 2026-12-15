/* LoopLab bank: SFX and the four drum kits (20 synthesized drum sounds per kit). */
(function () {
  'use strict';
  const B = window.LL.Instruments;

  B.add('SFX', [
    ['laser-zap', 'Laser Zap', 'Classic arcade laser: a fast falling zap.', { os: [['sawtooth', 1, 0, 0.55], ['square', 2, -7, 0.16]], flt: ['bp', 3200, 4.0, 2.5, 0.15, 0.6], amp: [0.001, 0.22, 0.05, 0.08], pit: [36, 0.16], dl: [0.16, 0.38, 0.26], rv: [1.0, 0.14], gain: 0.58, min: 0.04, program: 127 }],
    ['coin-blip', 'Coin Blip', 'Happy little coin pickup for game sounds.', { os: [['square', 1, 0, 0.55], ['square', 2, 3, 0.2]], flt: ['hp', 600, 1.0, 1.0, 0.04, 0.4], amp: [0.001, 0.16, 0.25, 0.06], pit: [19, 0.05], ch: 0.12, dl: [0.1, 0.3, 0.18], rv: [0.8, 0.12], gain: 0.52, min: 0.03, program: 126 }],
    ['jump-spring', 'Spring Jump', 'Bouncy upward spring for platform games.', { os: [['triangle', 1, 0, 0.55], ['square', 2, 5, 0.16]], flt: ['lp', 2600, 1.5, 2.2, 0.06, 0.5], amp: [0.002, 0.18, 0.35, 0.1], pit: [-19, 0.12], ch: 0.16, dl: [0.13, 0.25, 0.16], rv: [0.9, 0.12], gain: 0.62, min: 0.04, program: 124 }],
    ['power-up-rise', 'Power-Up Rise', 'Rising sweep that sounds like a power-up.', { os: [['sawtooth', 1, 0, 0.36], ['square', 2, 7, 0.22]], fm: [1, 0.8, 0.08, 'square'], flt: ['bp', 2200, 2.4, 2.4, 0.1, 0.55], amp: [0.01, 0.28, 0.6, 0.12], pit: [-24, 0.24], vib: [9.0, 25, 0.05], ch: 0.25, dl: [0.17, 0.36, 0.24], rv: [1.2, 0.16], gain: 0.56, min: 0.08, program: 127 }],
    ['teleport-warble', 'Teleport Warble', 'Spacey FM warble for sci-fi blinks.', { os: [['sine', 1, 0, 0.5], ['glass', 2, 5, 0.22]], fm: [1.5, 3.0, 0.4, 'sine'], flt: ['bp', 1800, 2.2, 2.2, 0.15, 0.55], amp: [0.005, 0.34, 0.45, 0.16], pit: [24, 0.2], vib: [11, 40, 0.02], ch: 0.35, dl: [0.22, 0.42, 0.3], rv: [1.8, 0.22], gain: 0.6, min: 0.07, program: 98 }],
    ['explosion-boom', 'Explosion Boom', 'Big noisy boom with a rumbling low end.', { os: [], ns: { amt: 0.9, color: 'pink', decay: 0.55, flt: 'lp', freq: 1800, q: 1.2 }, flt: ['lp', 260, 1.2, 14, 0.45, 0.1], amp: [0.002, 0.65, 0.08, 0.22], dl: [0.24, 0.25, 0.14], rv: [2.4, 0.3], gain: 0.86, min: 0.15, program: 127 }],
    ['wind-sweep', 'Wind Sweep', 'Swooshing wind that rises and disappears.', { os: [['hollow', 0.5, 0, 0.16]], ns: { amt: 0.7, color: 'pink', decay: 0.5, flt: 'bp', freq: 900, q: 2.5 }, flt: ['bp', 900, 2.2, 5.0, 0.6, 0.35], amp: [0.22, 0.15, 0.7, 0.5], pit: [7, 0.45], ch: 0.3, dl: [0.3, 0.35, 0.2], rv: [2.8, 0.34], gain: 0.64, min: 0.3, program: 122 }],
    ['glitch-burst', 'Glitch Burst', 'Broken digital burp with a stuttery buzz.', { os: [['square', 1, -7, 0.36], ['sawtooth', 2, 9, 0.22]], ns: { amt: 0.24, color: 'white', decay: 0.05, flt: 'hp', freq: 2400, q: 0.7 }, flt: ['bp', 2400, 3.0, 3.0, 0.06, 0.6], amp: [0.001, 0.13, 0.2, 0.06], pit: [12, 0.05], trem: [22, 0.8], ch: 0.12, dl: [0.09, 0.45, 0.24], rv: [0.7, 0.1], gain: 0.52, min: 0.035, program: 127 }],
    ['alarm-siren', 'Alarm Siren', 'Urgent rising siren with a fast wobble.', { os: [['square', 1, 0, 0.42], ['sawtooth', 1, 7, 0.26]], flt: ['bp', 1700, 2.6, 2.0, 0.1, 0.5], amp: [0.01, 0.2, 0.7, 0.16], pit: [14, 0.28], vib: [9.5, 60, 0.02], ch: 0.22, dl: [0.2, 0.4, 0.22], rv: [1.4, 0.18], gain: 0.52, min: 0.1, program: 125 }],
    ['sparkle-shimmer', 'Sparkle Shimmer', 'Magical rising sparkle with a long echo.', { os: [['sine', 1, 0, 0.36], ['glass', 2, 5, 0.26], ['glass', 3, -4, 0.16]], fm: [3.5, 1.8, 0.5, 'glass'], flt: ['hp', 1200, 0.8, 1.0, 0.08, 0.55], amp: [0.002, 0.75, 0.04, 0.5], pit: [-12, 0.12], vib: [7.5, 18, 0.08], ch: 0.48, dl: [0.3, 0.46, 0.32], rv: [3.0, 0.36], gain: 0.56, min: 0.09, program: 98 }]
  ]);

  B.addDrumKits();
})();
