// Curated 1980-84 Full-Band Presets (808 + TB-303 + Juno-60 + Patterns A/B/C/D)
// Plus Musical Groove/Acid/Arp Generators & Live EVOLVE Mutator

import { DRUM_VOICES } from '../audio/drums808.js';

export function defaultDrumParams() {
  return {
    bd: { level: 0.92, tune: 0.36, decay: 0.62, tone: 0.35, pan: 0, reverb: 0.0, delay: 0.0, mute: false, solo: false, probability: 1 },
    sd: { level: 0.82, tune: 0.5, decay: 0.45, tone: 0.62, pan: 0, reverb: 0.22, delay: 0.05, mute: false, solo: false, probability: 1 },
    cp: { level: 0.76, tune: 0.5, decay: 0.48, tone: 0.55, pan: 0.08, reverb: 0.28, delay: 0.14, mute: false, solo: false, probability: 1 },
    ch: { level: 0.66, tune: 0.52, decay: 0.34, tone: 0.58, pan: -0.18, reverb: 0.06, delay: 0.06, mute: false, solo: false, probability: 1 },
    oh: { level: 0.62, tune: 0.52, decay: 0.52, tone: 0.58, pan: 0.2, reverb: 0.12, delay: 0.08, mute: false, solo: false, probability: 1 },
    cy: { level: 0.46, tune: 0.5, decay: 0.6, tone: 0.55, pan: -0.32, reverb: 0.32, delay: 0.18, mute: false, solo: false, probability: 1 },
    cb: { level: 0.62, tune: 0.5, decay: 0.45, tone: 0.5, pan: 0.26, reverb: 0.16, delay: 0.2, mute: false, solo: false, probability: 1 },
    rs: { level: 0.68, tune: 0.52, decay: 0.4, tone: 0.55, pan: -0.24, reverb: 0.14, delay: 0.24, mute: false, solo: false, probability: 1 },
    lt: { level: 0.78, tune: 0.42, decay: 0.52, tone: 0.42, pan: -0.35, reverb: 0.18, delay: 0.12, mute: false, solo: false, probability: 1 },
    ht: { level: 0.74, tune: 0.55, decay: 0.46, tone: 0.45, pan: 0.35, reverb: 0.2, delay: 0.16, mute: false, solo: false, probability: 1 }
  };
}

export function defaultTB303Params() {
  return {
    waveform: 'sawtooth',
    tuning: 0,
    cutoff: 0.38,
    resonance: 0.62,
    envMod: 0.66,
    decay: 0.44,
    accent: 0.72,
    drive: 0.38,
    volume: 0.74,
    delay: 0.24,
    reverb: 0.08,
    mute: false
  };
}

export function defaultJunoParams() {
  return {
    sawMix: 0.72,
    pulseMix: 0.5,
    subMix: 0.36,
    detune: 0.26,
    drift: 0.25,
    cutoff: 0.54,
    resonance: 0.28,
    envMod: 0.48,
    attack: 0.04,
    decay: 0.38,
    sustain: 0.46,
    release: 0.32,
    chorus: 2, // 0 = OFF, 1 = I, 2 = II
    chordMode: 'triad',
    arpMode: 'up', // 'off' | 'up' | 'down' | 'updown' | 'random'
    arpRate: '1/16', // '1/16' | '1/8'
    arpOctaves: 2,
    arpGate: 0.72,
    liveChord: false,
    volume: 0.64,
    delay: 0.3,
    reverb: 0.36,
    mute: false
  };
}

export function defaultFxParams() {
  return {
    delayDiv: '3/16',
    delayFeedback: 0.42,
    delayMix: 0.34,
    reverbMix: 0.32,
    tapeWarmth: 0.22,
    djFilter: 0,
    djResonance: 0.28,
    masterVolume: 0.9
  };
}

// Parse compact string like "X..x..X...x.X..." -> [2,0,0,1,...]
function p(str) {
  const out = [];
  for (let i = 0; i < 16; i++) {
    const ch = str[i] || '.';
    out.push(ch === 'X' ? 2 : ch === 'x' ? 1 : 0);
  }
  return out;
}

export function createEmptyPattern() {
  const drums = {};
  const drumLengths = {};
  for (const v of DRUM_VOICES) {
    drums[v.id] = Array(16).fill(0);
    drumLengths[v.id] = 16;
  }
  return {
    drums,
    drumLengths,
    tb303Length: 16,
    tb303: Array.from({ length: 16 }, () => ({ active: false, degree: 0, oct: 0, accent: false, slide: false })),
    junoLength: 16,
    juno: Array.from({ length: 16 }, () => ({ active: false, degree: 0, oct: 0, chord: 'triad', len: 4, accent: false }))
  };
}

export function clonePattern(pat) {
  return JSON.parse(JSON.stringify(pat));
}

function make303(entries) {
  const arr = Array.from({ length: 16 }, () => ({ active: false, degree: 0, oct: 0, accent: false, slide: false }));
  for (const [step, degree, oct = 0, accent = false, slide = false] of entries) {
    if (step >= 0 && step < 16) {
      arr[step] = { active: true, degree, oct, accent, slide };
    }
  }
  return arr;
}

function makeJuno(entries) {
  const arr = Array.from({ length: 16 }, () => ({ active: false, degree: 0, oct: 0, chord: 'triad', len: 4, accent: false }));
  for (const [step, degree, oct = 0, chord = 'triad', len = 4, accent = false] of entries) {
    if (step >= 0 && step < 16) {
      arr[step] = { active: true, degree, oct, chord, len, accent };
    }
  }
  return arr;
}

function buildPreset({
  id,
  name,
  artist,
  tag,
  bpm,
  swing = 0.08,
  rootNote = 0,
  scale = 'minor',
  drumOverrides = {},
  tb303Overrides = {},
  junoOverrides = {},
  fxOverrides = {},
  patternA,
  patternB,
  songChain = ['A', 'A', 'B', 'B']
}) {
  const drumParams = defaultDrumParams();
  for (const [k, v] of Object.entries(drumOverrides)) {
    drumParams[k] = { ...drumParams[k], ...v };
  }
  const A = createEmptyPattern();
  Object.assign(A.drums, patternA.drums || {});
  if (patternA.drumLengths) Object.assign(A.drumLengths, patternA.drumLengths);
  if (patternA.tb303) A.tb303 = patternA.tb303;
  if (patternA.tb303Length) A.tb303Length = patternA.tb303Length;
  if (patternA.juno) A.juno = patternA.juno;
  if (patternA.junoLength) A.junoLength = patternA.junoLength;

  const B = patternB ? clonePattern(A) : clonePattern(A);
  if (patternB) {
    if (patternB.drums) Object.assign(B.drums, patternB.drums);
    if (patternB.drumLengths) Object.assign(B.drumLengths, patternB.drumLengths);
    if (patternB.tb303) B.tb303 = patternB.tb303;
    if (patternB.tb303Length) B.tb303Length = patternB.tb303Length;
    if (patternB.juno) B.juno = patternB.juno;
    if (patternB.junoLength) B.junoLength = patternB.junoLength;
  }

  const C = clonePattern(A);
  // Pattern C defaults to a DJ breakdown (no kick)
  C.drums.bd = Array(16).fill(0);
  const D = clonePattern(B);

  return {
    id,
    name,
    artist,
    tag,
    bpm,
    swing,
    rootNote,
    scale,
    drumParams,
    tb303Params: { ...defaultTB303Params(), ...tb303Overrides },
    junoParams: { ...defaultJunoParams(), ...junoOverrides },
    fx: { ...defaultFxParams(), ...fxOverrides },
    patterns: { A, B, C, D },
    songChain
  };
}

export const PRESETS = [
  buildPreset({
    id: 'coastline',
    name: 'Coastline',
    artist: 'Tycho Sunset',
    tag: 'TYCHO',
    bpm: 96,
    swing: 0.1,
    rootNote: 2, // D Major
    scale: 'major',
    drumOverrides: {
      bd: { level: 0.84, tune: 0.34, decay: 0.54, tone: 0.18, reverb: 0.12 },
      sd: { level: 0.66, tune: 0.44, decay: 0.48, tone: 0.38, reverb: 0.52, delay: 0.12 },
      cp: { level: 0.42, tone: 0.32, reverb: 0.55, delay: 0.22 },
      ch: { level: 0.38, tune: 0.46, decay: 0.26, tone: 0.25, reverb: 0.22, delay: 0.14, probability: 0.9 },
      oh: { level: 0.34, tune: 0.46, decay: 0.42, tone: 0.26, reverb: 0.32 },
      rs: { level: 0.48, tune: 0.44, tone: 0.35, reverb: 0.42, delay: 0.46 },
      lt: { level: 0.58, tune: 0.38, decay: 0.6, tone: 0.24, reverb: 0.44, delay: 0.22 },
      ht: { level: 0.52, tune: 0.48, decay: 0.54, tone: 0.24, reverb: 0.44, delay: 0.26 }
    },
    tb303Overrides: {
      waveform: 'triangle',
      cutoff: 0.34,
      resonance: 0.14,
      envMod: 0.26,
      decay: 0.78,
      accent: 0.25,
      drive: 0.08,
      volume: 0.82,
      delay: 0.18,
      reverb: 0.18
    },
    junoOverrides: {
      sawMix: 0.62,
      pulseMix: 0.36,
      subMix: 0.52,
      detune: 0.42,
      drift: 0.62,
      cutoff: 0.44,
      resonance: 0.18,
      envMod: 0.34,
      attack: 0.32,
      decay: 0.55,
      sustain: 0.68,
      release: 0.72,
      chorus: 2,
      chordMode: 'add9',
      arpMode: 'updown',
      arpRate: '1/8',
      arpOctaves: 2,
      arpGate: 0.88,
      volume: 0.76,
      delay: 0.54,
      reverb: 0.66
    },
    fxOverrides: {
      delayDiv: '3/16',
      delayFeedback: 0.52,
      delayMix: 0.48,
      reverbMix: 0.56,
      tapeWarmth: 0.62
    },
    patternA: {
      drums: {
        bd: p('X.....x...X.....'),
        sd: p('....X.......X...'),
        ch: p('x.x.x.xxx.x.x.x.'),
        oh: p('..............x.'),
        rs: p('..x.......x.....'),
        lt: p('.............x..')
      },
      drumLengths: {
        ch: 15,
        rs: 12
      },
      // Warm Moog-style melodic bass gliding I -> IV -> vi -> V
      tb303: make303([
        [0, 0, 0, true, false],
        [4, 0, 0, false, true],
        [6, 3, 0, false, true],
        [8, 5, -1, true, false],
        [12, 4, -1, false, true],
        [14, 2, 0, false, true]
      ]),
      // Golden sunlit D Add9 -> G Maj9 -> Bm7 -> Asus2
      juno: makeJuno([
        [0, 0, 0, 'add9', 6, true],
        [6, 3, 0, 'maj9', 4, false],
        [10, 5, -1, 'seventh', 4, false],
        [14, 4, -1, 'sus2', 4, false]
      ])
    },
    patternB: {
      drums: {
        bd: p('X..x..x...X..x..'),
        sd: p('....X.......X..x'),
        cp: p('....x.......x...'),
        ch: p('x.xxx.xxx.xxx.xx'),
        oh: p('......x.......x.'),
        rs: p('..x....x..x.....'),
        ht: p('...........x....'),
        lt: p('.............x.x')
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [2, 2, 0, false, true],
        [4, 3, 0, false, false],
        [6, 4, 0, true, true],
        [8, 5, -1, true, false],
        [10, 4, -1, false, true],
        [12, 3, 0, false, false],
        [14, 2, 0, false, true]
      ]),
      juno: makeJuno([
        [0, 3, 0, 'maj9', 6, true],
        [6, 4, 0, 'sus2', 4, false],
        [10, 0, 0, 'add9', 6, true]
      ])
    }
  }),

  buildPreset({
    id: 'golden_hour',
    name: 'Golden Hour',
    artist: 'Boards / Chillwave',
    tag: 'CHILLWAVE',
    bpm: 88,
    swing: 0.14,
    rootNote: 5, // F Lydian
    scale: 'lydian',
    drumOverrides: {
      bd: { level: 0.82, tune: 0.28, decay: 0.62, tone: 0.14, reverb: 0.16 },
      sd: { level: 0.62, tune: 0.38, decay: 0.56, tone: 0.32, reverb: 0.58, delay: 0.18 },
      cp: { level: 0.45, tone: 0.28, reverb: 0.62, delay: 0.28 },
      ch: { level: 0.34, tune: 0.42, decay: 0.24, tone: 0.2, reverb: 0.26, delay: 0.2, probability: 0.82 },
      rs: { level: 0.44, tune: 0.4, tone: 0.28, reverb: 0.48, delay: 0.56 },
      lt: { level: 0.55, tune: 0.34, decay: 0.68, tone: 0.2, reverb: 0.5, delay: 0.28 }
    },
    tb303Overrides: {
      waveform: 'triangle',
      cutoff: 0.28,
      resonance: 0.12,
      envMod: 0.22,
      decay: 0.86,
      accent: 0.2,
      drive: 0.06,
      volume: 0.8,
      delay: 0.22,
      reverb: 0.24
    },
    junoOverrides: {
      sawMix: 0.55,
      pulseMix: 0.42,
      subMix: 0.58,
      detune: 0.48,
      drift: 0.76,
      cutoff: 0.38,
      resonance: 0.22,
      envMod: 0.32,
      attack: 0.46,
      decay: 0.65,
      sustain: 0.72,
      release: 0.84,
      chorus: 2,
      chordMode: 'maj9',
      arpMode: 'off',
      arpRate: '1/4',
      arpOctaves: 2,
      arpGate: 0.92,
      volume: 0.78,
      delay: 0.58,
      reverb: 0.74
    },
    fxOverrides: {
      delayDiv: '3/16',
      delayFeedback: 0.58,
      delayMix: 0.52,
      reverbMix: 0.64,
      tapeWarmth: 0.74
    },
    patternA: {
      drums: {
        bd: p('X.........x.....'),
        sd: p('........X.......'),
        cp: p('........x.......'),
        ch: p('x.x.x.x.x.x.x.x.'),
        rs: p('....x.......x...'),
        lt: p('......x.......x.')
      },
      drumLengths: {
        ch: 15,
        rs: 11,
        lt: 9
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [8, 1, 0, false, true],
        [12, 4, -1, false, true]
      ]),
      juno: makeJuno([
        [0, 0, 0, 'maj9', 8, true],
        [8, 1, 0, 'sus2', 4, false],
        [12, 2, 0, 'add9', 4, false]
      ])
    },
    patternB: {
      drums: {
        bd: p('X.....x...x.....'),
        sd: p('........X.....x.'),
        cp: p('........X.......'),
        ch: p('x.xxx.x.x.xxx.x.'),
        oh: p('..............x.'),
        rs: p('..x.x.......x...')
      },
      juno: makeJuno([
        [0, 3, 0, 'add9', 6, true],
        [6, 1, 0, 'maj9', 6, false],
        [12, 0, 0, 'sus2', 4, true]
      ])
    }
  }),

  buildPreset({
    id: 'planet_rock',
    name: 'Planet Rock',
    artist: 'Afrika Bambaataa',
    tag: 'ELECTRO',
    bpm: 127,
    swing: 0.06,
    rootNote: 5, // F Minor
    scale: 'minor',
    drumOverrides: {
      bd: { decay: 0.68, tune: 0.38 },
      cb: { level: 0.72, delay: 0.22 },
      cp: { level: 0.78, reverb: 0.34 }
    },
    tb303Overrides: {
      waveform: 'sawtooth',
      cutoff: 0.42,
      resonance: 0.56,
      envMod: 0.65,
      drive: 0.32
    },
    junoOverrides: {
      arpMode: 'up',
      arpRate: '1/16',
      arpOctaves: 2,
      cutoff: 0.58,
      chorus: 2,
      chordMode: 'triad'
    },
    patternA: {
      drums: {
        bd: p('X.....X.........'),
        sd: p('....X.......X...'),
        cp: p('....x.......X..x'),
        cb: p('X.x.x.Xx.x.XX.x.'),
        ch: p('x.xxx.xxx.xxxxxx'),
        oh: p('..............x.'),
        rs: p('..x.......x.....')
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [3, 0, 0, false, false],
        [6, 0, 1, true, true],
        [8, -2, 0, false, false],
        [10, 0, 0, false, false],
        [12, 3, 0, true, false],
        [14, 2, 0, false, true]
      ]),
      juno: makeJuno([
        [0, 0, 0, 'triad', 8, true],
        [8, 5, 0, 'triad', 4, false],
        [12, 3, 0, 'sus2', 4, false]
      ])
    },
    patternB: {
      drums: {
        bd: p('X.....X...x...x.'),
        sd: p('....X.......X.x.'),
        cp: p('....X.......X..x'),
        cb: p('X.x.x.Xx.x.XX.xx'),
        ch: p('xxxxxxxxxxxxxxxx'),
        oh: p('..x.......x...x.'),
        ht: p('.............x..'),
        lt: p('..............Xx')
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [2, 0, 1, false, true],
        [4, 3, 0, false, false],
        [6, 4, 0, true, false],
        [8, 5, 0, false, true],
        [10, 4, 0, false, false],
        [12, 3, 0, true, false],
        [14, 2, 0, true, true]
      ])
    }
  }),

  buildPreset({
    id: 'acid_1988',
    name: 'Acid 1988',
    artist: 'Chicago Warehouse',
    tag: 'ACID',
    bpm: 128,
    swing: 0.14,
    rootNote: 4, // E Minor
    scale: 'phrygian',
    drumOverrides: {
      bd: { decay: 0.56, tune: 0.42, tone: 0.5 },
      ch: { level: 0.72, decay: 0.3 },
      oh: { level: 0.68, decay: 0.48 },
      cp: { level: 0.82, reverb: 0.38 }
    },
    tb303Overrides: {
      waveform: 'sawtooth',
      cutoff: 0.32,
      resonance: 0.84,
      envMod: 0.88,
      decay: 0.48,
      accent: 0.9,
      drive: 0.62,
      volume: 0.84,
      delay: 0.32
    },
    junoOverrides: {
      arpMode: 'off',
      cutoff: 0.44,
      resonance: 0.42,
      chorus: 2,
      chordMode: 'seventh',
      reverb: 0.45,
      delay: 0.38
    },
    patternA: {
      drums: {
        bd: p('X...X...X...X...'),
        sd: p('....x.......x...'),
        cp: p('....X.......X...'),
        ch: p('xx.xxx.xxx.xxx.x'),
        oh: p('..X...X...X...X.'),
        rs: p('...x..x....x....')
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [1, 0, 1, false, true],
        [2, 0, 0, false, false],
        [3, 1, 0, true, true],
        [5, 0, 0, false, false],
        [6, 4, 0, true, false],
        [7, 3, 1, false, true],
        [8, 0, 0, true, false],
        [10, 0, 1, true, true],
        [11, 2, 0, false, false],
        [13, 1, 0, true, true],
        [14, 0, 0, false, false],
        [15, 4, 0, true, true]
      ]),
      juno: makeJuno([
        [0, 0, 0, 'seventh', 3, true],
        [6, 1, 0, 'seventh', 2, false],
        [12, 4, 0, 'triad', 3, true]
      ])
    },
    patternB: {
      drums: {
        bd: p('X...X...X...X.x.'),
        cp: p('....X.....x.X..x'),
        ch: p('xxxxxxxxxxxxxxxx'),
        oh: p('..X...X...X...X.'),
        cy: p('X...............')
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [1, 4, 0, false, true],
        [2, 0, 1, true, false],
        [4, 1, 1, true, true],
        [6, 0, 1, false, false],
        [7, 4, 0, true, true],
        [8, 0, 0, false, false],
        [9, 2, 0, true, false],
        [11, 3, 0, false, true],
        [12, 4, 0, true, false],
        [14, 1, 1, true, true],
        [15, 0, 1, true, true]
      ])
    }
  }),

  buildPreset({
    id: 'hawkins_lab',
    name: 'Hawkins Lab',
    artist: '1983 Synthwave',
    tag: 'ARP / 80s',
    bpm: 112,
    swing: 0.04,
    rootNote: 0, // C Minor
    scale: 'minor',
    drumOverrides: {
      bd: { decay: 0.72, tune: 0.32, reverb: 0.08 },
      sd: { decay: 0.56, tone: 0.7, reverb: 0.44 },
      lt: { decay: 0.68, reverb: 0.35 },
      ht: { decay: 0.62, reverb: 0.35 }
    },
    tb303Overrides: {
      waveform: 'sawtooth',
      cutoff: 0.3,
      resonance: 0.32,
      envMod: 0.45,
      decay: 0.65,
      drive: 0.25,
      volume: 0.72
    },
    junoOverrides: {
      arpMode: 'updown',
      arpRate: '1/16',
      arpOctaves: 2,
      arpGate: 0.68,
      cutoff: 0.56,
      resonance: 0.36,
      envMod: 0.58,
      chorus: 2,
      chordMode: 'seventh',
      volume: 0.76,
      delay: 0.42,
      reverb: 0.48
    },
    fxOverrides: {
      delayDiv: '3/16',
      delayFeedback: 0.48,
      delayMix: 0.42,
      reverbMix: 0.46
    },
    patternA: {
      drums: {
        bd: p('X.......X.x.....'),
        sd: p('....X.......X...'),
        ch: p('x.x.x.x.x.x.x.x.'),
        lt: p('.............x.X'),
        ht: p('............x...')
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [4, 0, 0, false, false],
        [8, 5, -1, true, false],
        [12, 4, -1, false, true]
      ]),
      juno: makeJuno([
        [0, 0, 0, 'seventh', 8, true],
        [8, 5, -1, 'triad', 4, false],
        [12, 4, -1, 'sus2', 4, false]
      ])
    },
    patternB: {
      drums: {
        bd: p('X..x....X.x...x.'),
        sd: p('....X.......X...'),
        cp: p('....x.......X...'),
        ch: p('xxxxxxxxxxxxxxxx'),
        oh: p('......x.......x.'),
        ht: p('...........x....'),
        lt: p('............x.XX')
      },
      juno: makeJuno([
        [0, 2, 0, 'seventh', 8, true],
        [8, 3, 0, 'triad', 4, false],
        [12, 4, 0, 'seventh', 4, true]
      ])
    }
  }),

  buildPreset({
    id: 'poly_dub',
    name: 'Evolving Poly',
    artist: 'Live DJ Experimental',
    tag: 'POLYMETRIC',
    bpm: 124,
    swing: 0.16,
    rootNote: 9, // A Dorian
    scale: 'dorian',
    drumOverrides: {
      bd: { decay: 0.62, tune: 0.34 },
      rs: { delay: 0.46, reverb: 0.3 },
      cb: { delay: 0.42, reverb: 0.25 },
      lt: { delay: 0.32, reverb: 0.28 }
    },
    tb303Overrides: {
      waveform: 'square',
      cutoff: 0.36,
      resonance: 0.72,
      envMod: 0.74,
      drive: 0.44,
      delay: 0.38
    },
    junoOverrides: {
      arpMode: 'random',
      arpRate: '1/16',
      arpOctaves: 2,
      arpGate: 0.6,
      cutoff: 0.5,
      resonance: 0.44,
      chorus: 2,
      delay: 0.45,
      reverb: 0.5
    },
    fxOverrides: {
      delayDiv: '3/16',
      delayFeedback: 0.55,
      delayMix: 0.46,
      reverbMix: 0.42
    },
    patternA: {
      drums: {
        bd: p('X...X...X...X...'),
        cp: p('....X.......x...'),
        ch: p('x.xx.xx.xx.xx.x.'),
        oh: p('..x...x...x.....'),
        rs: p('x..x..x....x....'),
        cb: p('..x...x..x......'),
        lt: p('.....x....x.....')
      },
      // True polymetric lengths: every loop shifts organically!
      drumLengths: {
        bd: 16,
        cp: 16,
        ch: 15,
        oh: 12,
        rs: 11,
        cb: 7,
        lt: 9
      },
      tb303Length: 13,
      tb303: make303([
        [0, 0, 0, true, false],
        [2, 2, 0, false, true],
        [5, 4, 0, true, false],
        [7, 0, 1, false, true],
        [10, 5, 0, true, false],
        [11, 3, 0, false, true]
      ]),
      junoLength: 12,
      juno: makeJuno([
        [0, 0, 0, 'seventh', 6, true],
        [6, 3, 0, 'sus2', 6, false]
      ])
    },
    patternB: {
      drums: {
        bd: p('X...X..xX...X...'),
        sd: p('....X.......X...'),
        cp: p('....X.....x.X...'),
        ch: p('x.xxxxxxxx.xxxx.'),
        oh: p('..X...x...X...x.')
      },
      drumLengths: {
        bd: 16,
        sd: 16,
        cp: 16,
        ch: 13,
        oh: 14,
        rs: 9,
        cb: 7,
        lt: 11
      }
    }
  }),

  buildPreset({
    id: 'trans_europe',
    name: 'Trans-Europe',
    artist: 'Kraftwerk',
    tag: 'MOTORIK',
    bpm: 102,
    swing: 0.0,
    rootNote: 9, // A Minor
    scale: 'minor',
    tb303Overrides: {
      waveform: 'square',
      cutoff: 0.45,
      resonance: 0.44,
      envMod: 0.55,
      decay: 0.4,
      drive: 0.2
    },
    junoOverrides: {
      arpMode: 'up',
      arpRate: '1/8',
      arpOctaves: 2,
      cutoff: 0.62,
      chorus: 1,
      chordMode: 'triad'
    },
    patternA: {
      drums: {
        bd: p('Xx......X.x.....'),
        sd: p('....X.......X...'),
        ch: p('x.xxx..xx.xxx..x'),
        rs: p('..x.......x.....')
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [2, 0, 1, false, false],
        [4, 0, 0, false, false],
        [6, 0, 1, false, false],
        [8, 5, -1, true, false],
        [10, 5, 0, false, false],
        [12, 4, -1, true, false],
        [14, 4, 0, false, true]
      ]),
      juno: makeJuno([
        [0, 0, 0, 'triad', 8, true],
        [8, 5, -1, 'triad', 4, false],
        [12, 4, -1, 'triad', 4, false]
      ])
    }
  }),

  buildPreset({
    id: 'jam_on_it',
    name: 'Jam On It',
    artist: 'Newcleus',
    tag: 'FUNK 808',
    bpm: 116,
    swing: 0.1,
    rootNote: 0, // C Minor Pentatonic
    scale: 'pentMinor',
    drumOverrides: {
      cb: { level: 0.7 },
      rs: { level: 0.75 },
      cp: { level: 0.8 }
    },
    tb303Overrides: {
      waveform: 'sawtooth',
      cutoff: 0.48,
      resonance: 0.6,
      envMod: 0.7,
      drive: 0.36
    },
    junoOverrides: {
      arpMode: 'off',
      cutoff: 0.64,
      chorus: 2,
      chordMode: 'seventh'
    },
    patternA: {
      drums: {
        bd: p('X.....x.Xx...x..'),
        sd: p('....X.......X...'),
        cp: p('....X.......X..x'),
        cb: p('X...X...........'),
        oh: p('.x.x.xxx.xx...x.'),
        ch: p('x.x.x...x..xxx.x'),
        rs: p('..x...x...x...x.')
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [3, 0, 0, false, false],
        [6, 2, 0, true, false],
        [8, 3, 0, true, true],
        [10, 2, 0, false, false],
        [12, 1, 0, true, false],
        [14, 0, 0, false, true]
      ]),
      juno: makeJuno([
        [0, 0, 0, 'seventh', 3, true],
        [6, 2, 0, 'triad', 2, false],
        [10, 3, 0, 'seventh', 3, true]
      ])
    }
  }),

  buildPreset({
    id: 'miami_808',
    name: 'Miami Sub',
    artist: '808 Bass',
    tag: 'SUB BOOM',
    bpm: 132,
    swing: 0.12,
    rootNote: 7, // G Minor
    scale: 'pentMinor',
    drumOverrides: {
      bd: { level: 0.98, decay: 0.92, tune: 0.24, tone: 0.42 },
      sd: { level: 0.84, tone: 0.72 },
      cp: { level: 0.84, reverb: 0.3 },
      ch: { level: 0.72, decay: 0.25 }
    },
    tb303Overrides: {
      waveform: 'square',
      cutoff: 0.34,
      resonance: 0.58,
      envMod: 0.62,
      drive: 0.4,
      mute: true
    },
    junoOverrides: {
      arpMode: 'down',
      arpRate: '1/16',
      arpOctaves: 2,
      cutoff: 0.52,
      chorus: 2,
      chordMode: 'triad',
      reverb: 0.42
    },
    patternA: {
      drums: {
        bd: p('X.....X...X.....'),
        sd: p('....X.......X...'),
        cp: p('....X.......X...'),
        ch: p('xxXxxxXxxxXxxxXx'),
        oh: p('..............X.'),
        cb: p('..x...x...x..x..')
      },
      tb303: make303([
        [0, 0, 0, true, false],
        [6, 0, 1, true, true],
        [10, 3, 0, false, false],
        [14, 2, 0, true, true]
      ]),
      juno: makeJuno([
        [0, 0, 0, 'triad', 8, true],
        [8, 3, 0, 'sus2', 8, false]
      ])
    }
  }),

  buildPreset({
    id: 'init',
    name: 'Init Blank',
    artist: 'Start Fresh',
    tag: 'CLEAN',
    bpm: 124,
    swing: 0.08,
    rootNote: 0,
    scale: 'minor',
    patternA: {}
  })
];

// --- Musical Procedural Generators & Live EVOLVE Mutator ---

export function generate808Groove(style = 'electro') {
  const drums = {};
  for (const v of DRUM_VOICES) drums[v.id] = Array(16).fill(0);

  if (style === 'acid' || style === 'techno') {
    for (let i = 0; i < 16; i += 4) drums.bd[i] = 2;
    if (Math.random() > 0.5) drums.bd[14] = 1;
  } else {
    drums.bd[0] = 2;
    drums.bd[6] = Math.random() > 0.3 ? 2 : 0;
    drums.bd[10] = Math.random() > 0.35 ? 1 : 2;
    if (Math.random() > 0.5) drums.bd[3] = 1;
  }

  drums.sd[4] = 2;
  drums.sd[12] = 2;
  if (Math.random() > 0.5) drums.sd[15] = 1;

  drums.cp[4] = Math.random() > 0.3 ? 2 : 0;
  drums.cp[12] = 2;
  if (Math.random() > 0.5) drums.cp[14] = 1;

  for (let i = 0; i < 16; i++) {
    if (i % 2 === 0) drums.ch[i] = Math.random() > 0.15 ? 1 : 0;
    else if (Math.random() > 0.55) drums.ch[i] = Math.random() > 0.7 ? 2 : 1;
  }

  for (const idx of [2, 6, 10, 14]) {
    if (Math.random() > 0.5) {
      drums.oh[idx] = 1;
      drums.ch[idx] = 0;
    }
  }

  // Spicy percussion
  for (let i = 0; i < 16; i++) {
    if (Math.random() > 0.82) drums.rs[i] = 1;
    if (Math.random() > 0.85) drums.cb[i] = Math.random() > 0.6 ? 2 : 1;
    if (i >= 11 && Math.random() > 0.75) drums.lt[i] = 1;
    if (i >= 10 && Math.random() > 0.78) drums.ht[i] = 1;
  }
  return drums;
}

export function generate303AcidLine(density = 0.68) {
  const degrees = [0, 0, 0, 2, 3, 4, 5, 1];
  return Array.from({ length: 16 }, (_, i) => {
    const active = i === 0 ? true : Math.random() < density;
    const degree = i === 0 ? 0 : degrees[Math.floor(Math.random() * degrees.length)];
    const oct = active && Math.random() < 0.28 ? 1 : 0;
    const accent = active && (i === 0 || Math.random() < 0.34);
    const slide = active && Math.random() < 0.3;
    return { active, degree, oct, accent, slide };
  });
}

export function generateJunoProgression() {
  const roots = [0, 3, 4, 5, 2];
  const chords = ['triad', 'seventh', 'sus2'];
  const arr = Array.from({ length: 16 }, () => ({
    active: false,
    degree: 0,
    oct: 0,
    chord: 'triad',
    len: 4,
    accent: false
  }));
  const hits = [0, 8, 12];
  for (const step of hits) {
    arr[step] = {
      active: true,
      degree: step === 0 ? 0 : roots[Math.floor(Math.random() * roots.length)],
      oct: 0,
      chord: chords[Math.floor(Math.random() * chords.length)],
      len: step === 0 ? 8 : 4,
      accent: step === 0
    };
  }
  return arr;
}

/**
 * Musical Live EVOLVE mutator — subtly evolves unlocked parts so a DJ groove
 * stays alive for minutes without losing its core dancefloor pocket!
 */
export function evolvePatternInPlace(pattern, { amount = 0.5, lockKick = true, lock303 = false, lockJuno = false } = {}) {
  const intensity = Math.max(0.05, Math.min(1, amount));
  const hasCowbell = (pattern.drums.cb || []).some((v) => v > 0);

  // 1. Evolve 808 percussion (always respecting Kick lock, and keeping chill presets cowbell-free!)
  const basePerc = hasCowbell
    ? ['ch', 'oh', 'rs', 'cb', 'cp', 'lt', 'ht']
    : ['ch', 'oh', 'rs', 'cp', 'lt', 'ht'];
  const percVoices = lockKick ? basePerc : ['bd', 'sd', ...basePerc];

  const drumOps = Math.max(1, Math.round(intensity * 3));
  for (let k = 0; k < drumOps; k++) {
    const v = percVoices[Math.floor(Math.random() * percVoices.length)];
    const len = pattern.drumLengths?.[v] ?? 16;
    const step = Math.floor(Math.random() * len);
    // Avoid deleting step 0 kick or step 4/12 backbeat completely
    if (v === 'bd' && step === 0) continue;
    const cur = pattern.drums[v][step];
    if (cur === 0) {
      pattern.drums[v][step] = Math.random() < 0.25 ? 2 : 1;
    } else if (Math.random() < 0.55) {
      pattern.drums[v][step] = 0;
    } else {
      pattern.drums[v][step] = cur === 1 ? 2 : 1;
    }
  }

  // 2. Evolve 1-2 TB-303 steps musically (pitch, octave, slide, or accent)
  if (!lock303 && Math.random() < 0.45 + intensity * 0.45) {
    const len303 = pattern.tb303Length ?? 16;
    const idx = Math.floor(Math.random() * len303);
    const cell = pattern.tb303[idx];
    const roll = Math.random();
    if (roll < 0.35) {
      cell.active = idx === 0 ? true : !cell.active;
    } else if (roll < 0.65) {
      const pool = [0, 0, 2, 3, 4, 5];
      cell.degree = pool[Math.floor(Math.random() * pool.length)];
    } else if (roll < 0.82) {
      cell.slide = !cell.slide;
    } else {
      cell.accent = !cell.accent;
      cell.oct = Math.random() < 0.3 ? 1 : 0;
    }
  }

  // 3. Subtly evolve Juno chord voicing / octave
  if (!lockJuno && Math.random() < 0.35 + intensity * 0.4) {
    const activeSteps = pattern.juno
      .map((s, i) => ({ s, i }))
      .filter((x) => x.s.active);
    if (activeSteps.length > 0) {
      const pick = activeSteps[Math.floor(Math.random() * activeSteps.length)].s;
      const choices = [0, 2, 3, 4, 5];
      if (Math.random() < 0.5) {
        pick.degree = choices[Math.floor(Math.random() * choices.length)];
      } else {
        const chords = ['triad', 'seventh', 'sus2'];
        pick.chord = chords[Math.floor(Math.random() * chords.length)];
      }
    }
  }
}
