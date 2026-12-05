// Pure Vibe Map spatial geometry, hysteresis region tracking, macro & note mapping
import { midiToName, scaleDegreeToMidi } from '../audio/theory.js';

export const VIBE_REGIONS = [
  {
    presetId: 'golden_hour',
    name: 'Golden Hour',
    desc: 'lo-fi tape · nostalgic haze',
    color: [255, 198, 54],
    x: 0.16,
    y: 0.66,
    bpm: 88,
    keyLabel: 'F LYD'
  },
  {
    presetId: 'coastline',
    name: 'Coastline',
    desc: 'sunset synths · warm & dreamy',
    color: [255, 116, 44],
    x: 0.24,
    y: 0.34,
    bpm: 96,
    keyLabel: 'D MAJ'
  },
  {
    presetId: 'hawkins_lab',
    name: 'Hawkins Lab',
    desc: '80s cinema arps · mysterious',
    color: [132, 86, 255],
    x: 0.50,
    y: 0.64,
    bpm: 112,
    keyLabel: 'C MIN'
  },
  {
    presetId: 'acid_1988',
    name: 'Acid 1988',
    desc: 'late-night 303 squelch',
    color: [182, 255, 44],
    x: 0.52,
    y: 0.31,
    bpm: 128,
    keyLabel: 'E PHR'
  },
  {
    presetId: 'planet_rock',
    name: 'Planet Rock',
    desc: '808 electro bounce · hands up',
    color: [36, 218, 255],
    x: 0.77,
    y: 0.34,
    bpm: 127,
    keyLabel: 'F MIN'
  },
  {
    presetId: 'poly_dub',
    name: 'Evolving Poly',
    desc: 'hypnotic shifting groove',
    color: [255, 54, 154],
    x: 0.82,
    y: 0.66,
    bpm: 124,
    keyLabel: 'A DOR'
  }
];

export function getRegionById(presetId) {
  return VIBE_REGIONS.find((r) => r.presetId === presetId) || VIBE_REGIONS[1];
}

/**
 * Aspect-corrected distance between two normalized map points.
 */
export function mapDistance(ax, ay, bx, by) {
  return Math.hypot((ax - bx) * 1.45, ay - by);
}

/**
 * Smooth Gaussian weights across all regions for visual color blending.
 */
export function regionWeights(x, y) {
  const ws = VIBE_REGIONS.map((r) => {
    const d = mapDistance(x, y, r.x, r.y);
    return Math.exp((-d * d) / 0.032);
  });
  const sum = ws.reduce((a, b) => a + b, 0) || 1;
  return ws.map((w) => w / sum);
}

export function blendRegionColor(x, y) {
  const w = regionWeights(x, y);
  return [0, 1, 2].map((ch) =>
    Math.round(VIBE_REGIONS.reduce((acc, r, i) => acc + r.color[ch] * w[i], 0))
  );
}

export function nearestRegion(x, y) {
  let best = VIBE_REGIONS[0];
  let bestDist = Infinity;
  for (const r of VIBE_REGIONS) {
    const d = mapDistance(x, y, r.x, r.y);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return { region: best, dist: bestDist };
}

/**
 * Pure hysteresis + hold-time tracker so wiggling on a region border never flaps vibes.
 * A new region must beat the current region by `margin` AND be held for `holdMs`.
 */
export function updateRegionWithHysteresis(
  state,
  x,
  y,
  nowMs,
  { margin = 0.045, holdMs = 1500 } = {}
) {
  const currentId = state?.currentId || VIBE_REGIONS[1].presetId;
  const current = getRegionById(currentId);
  const { region: nearest, dist: nearestDist } = nearestRegion(x, y);
  const currentDist = mapDistance(x, y, current.x, current.y);

  // Still comfortably in current region (or inside hysteresis deadband)
  if (nearest.presetId === currentId || nearestDist + margin >= currentDist) {
    return {
      currentId,
      candidateId: null,
      candidateSince: null,
      changed: false,
      holdProgress: 0
    };
  }

  // New region clearly wins — start or advance hold timer
  if (state?.candidateId !== nearest.presetId || state?.candidateSince == null) {
    return {
      currentId,
      candidateId: nearest.presetId,
      candidateSince: nowMs,
      changed: false,
      holdProgress: 0
    };
  }

  const elapsed = Math.max(0, nowMs - state.candidateSince);
  const holdProgress = Math.min(1, elapsed / Math.max(1, holdMs));

  if (elapsed >= holdMs) {
    return {
      currentId: nearest.presetId,
      candidateId: null,
      candidateSince: null,
      changed: true,
      holdProgress: 1
    };
  }

  return {
    currentId,
    candidateId: nearest.presetId,
    candidateSince: state.candidateSince,
    changed: false,
    holdProgress
  };
}

/**
 * Map orb position to instant musical macros (energy & brightness in 0..1).
 * Up = more energy, right = brighter.
 */
export function macrosAt(x, y) {
  const energy = Math.min(1, Math.max(0, 1 - (y - 0.14) / 0.72));
  const brightness = Math.min(1, Math.max(0, (x - 0.04) / 0.92));
  return {
    energy: Number(energy.toFixed(3)),
    brightness: Number(brightness.toFixed(3))
  };
}

/**
 * Map a tap anywhere on the map to an in-key MIDI note + chord degree.
 * Always locked to (rootNote, scale) — zero wrong notes.
 */
export function noteAt(x, y, rootNote = 2, scale = 'major') {
  const clampedX = Math.min(0.999, Math.max(0, x));
  const clampedY = Math.min(0.999, Math.max(0, y));
  const degree = Math.floor(clampedX * 8); // 0..7 across width
  const octave = clampedY < 0.48 ? 4 : 3; // upper half = higher octave
  const midi = scaleDegreeToMidi(rootNote, scale, degree, octave);
  return {
    degree,
    octave,
    midi,
    name: midiToName(midi)
  };
}
