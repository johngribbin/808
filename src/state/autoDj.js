// Pure Auto-DJ transition planner & ping-pong playlist runner (no Svelte/Web Audio imports)

export const PARTY_VIBE_IDS = [
  'golden_hour',
  'coastline',
  'hawkins_lab',
  'poly_dub',
  'planet_rock',
  'acid_1988'
];

/**
 * Order presets by BPM ascending and return a ping-pong route so consecutive
 * vibes are always close in tempo (never jumping 128 -> 88).
 */
export function orderPlaylist(presets, allowedIds = PARTY_VIBE_IDS) {
  const filtered = allowedIds
    ? presets.filter((p) => allowedIds.includes(p.id))
    : [...presets];
  const sorted = [...filtered].sort((a, b) => (a.bpm ?? 100) - (b.bpm ?? 100));
  if (sorted.length <= 2) return sorted.map((p) => p.id);
  const up = sorted.map((p) => p.id);
  const down = sorted.slice(1, -1).reverse().map((p) => p.id);
  return [...up, ...down];
}

/**
 * Plan a phrase-aligned DJ transition from `fromPreset` to `toPreset`.
 * Returns an array of per-bar automation steps:
 *   { barOffset, phase: 'outro'|'intro', bpm, djFilter, reverbBoost, kills: { juno, bass303 }, swap }
 *
 * Invariants:
 *  - |step[i].bpm - step[i-1].bpm| <= maxBpmStep (default 2 BPM/bar)
 *  - On the swap bar, both `juno` and `bass303` are muted (drums-only bridge -> zero key clash)
 *  - On the final bar, `djFilter === 0`, `reverbBoost === 0`, both stems unmuted, and `bpm === toPreset.bpm`
 */
export function planTransition(
  fromPreset,
  toPreset,
  { outroBars = 8, introBars = 8, maxBpmStep = 2 } = {}
) {
  const fromBpm = Number(fromPreset?.bpm ?? 100);
  const toBpm = Number(toPreset?.bpm ?? 100);
  const bpmDiff = Math.abs(toBpm - fromBpm);

  // Ensure enough bars so BPM never slews faster than maxBpmStep per bar
  const minBarsForBpm = Math.ceil(bpmDiff / maxBpmStep);
  let actualOutro = Math.max(2, outroBars);
  let actualIntro = Math.max(3, introBars);
  if (actualOutro + actualIntro < minBarsForBpm) {
    const extra = minBarsForBpm - (actualOutro + actualIntro);
    actualOutro += Math.ceil(extra / 2);
    actualIntro += Math.floor(extra / 2);
  }

  const totalBars = actualOutro + actualIntro;
  const steps = [];
  let prevBpm = fromBpm;

  for (let i = 0; i < totalBars; i++) {
    const isOutro = i < actualOutro;
    const remaining = totalBars - i;
    const rawDelta = (toBpm - prevBpm) / remaining;
    const clampedDelta = Math.max(-maxBpmStep, Math.min(maxBpmStep, rawDelta));
    const nextBpm = i === totalBars - 1 ? toBpm : Number((prevBpm + clampedDelta).toFixed(2));
    prevBpm = nextBpm;

    if (isOutro) {
      const t = (i + 1) / actualOutro; // 1/outro .. 1
      const junoOffAt = Math.floor(actualOutro * 0.5);
      const bassOffAt = Math.max(1, actualOutro - 2);
      const isLastOutro = i === actualOutro - 1;
      steps.push({
        barOffset: i,
        phase: 'outro',
        bpm: nextBpm,
        djFilter: Number((-0.56 * t).toFixed(3)),
        reverbBoost: Number((0.22 * t).toFixed(3)),
        kills: {
          juno: isLastOutro || i >= junoOffAt,
          bass303: isLastOutro || i >= bassOffAt
        },
        swap: false
      });
    } else {
      const j = i - actualOutro; // 0 .. actualIntro - 1
      const isSwap = j === 0;
      const isLast = j === actualIntro - 1;
      const openT = actualIntro > 1 ? j / (actualIntro - 1) : 1; // 0 .. 1

      steps.push({
        barOffset: i,
        phase: 'intro',
        bpm: nextBpm,
        djFilter: isLast ? 0 : Number((-0.52 * (1 - openT)).toFixed(3)),
        reverbBoost: isLast ? 0 : Number((0.18 * (1 - openT)).toFixed(3)),
        kills: {
          juno: isSwap || j < 2,
          bass303: isSwap
        },
        swap: isSwap
      });
    }
  }

  return steps;
}

export class AutoDj {
  constructor({
    presets,
    allowedIds = PARTY_VIBE_IDS,
    initialPresetId = 'coastline',
    phraseBars = 8,
    switchEveryMinutes = 3.5
  }) {
    this.presets = presets;
    this.presetMap = new Map(presets.map((p) => [p.id, p]));
    this.route = orderPlaylist(presets, allowedIds);
    this.phraseBars = phraseBars;
    this.switchEveryMinutes = switchEveryMinutes;
    this.enabled = true;

    const startIdx = this.route.indexOf(initialPresetId);
    this.routeIndex = startIdx >= 0 ? startIdx : 0;
    this.currentPresetId = this.route[this.routeIndex] || initialPresetId;
    this.nextPresetId = this.route[(this.routeIndex + 1) % this.route.length] || this.currentPresetId;

    this.phase = 'idle'; // 'idle' | 'waiting_phrase' | 'mixing'
    this.barsInCurrentVibe = 0;
    this.targetPresetId = null;
    this.pendingShort = false;
    this.plan = [];
    this.planIndex = -1;
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    if (this.enabled && this.phase === 'idle') {
      this.barsInCurrentVibe = 0;
      this._syncNextFromCurrent();
    }
  }

  setSwitchEvery(minutes) {
    this.switchEveryMinutes = Math.max(0.5, Math.min(12, Number(minutes) || 3.5));
  }

  syncCurrentPreset(presetId) {
    this.currentPresetId = presetId;
    const idx = this.route.indexOf(presetId);
    if (idx >= 0) this.routeIndex = idx;
    this._syncNextFromCurrent();
  }

  _syncNextFromCurrent() {
    if (this.route.length === 0) return;
    this.nextPresetId = this.route[(this.routeIndex + 1) % this.route.length];
  }

  barsBeforeSwitch(bpm = 100) {
    const safeBpm = Math.max(60, Math.min(200, bpm));
    const barSec = (60 / safeBpm) * 4;
    const rawBars = (this.switchEveryMinutes * 60) / barSec;
    const phrases = Math.max(2, Math.round(rawBars / this.phraseBars));
    return phrases * this.phraseBars;
  }

  /**
   * Queue a DJ mix to `presetId` (used by Manual Vibe Map drags or forced switches).
   */
  queue(presetId, { short = true } = {}) {
    if (!this.presetMap.has(presetId)) return false;
    if (presetId === this.currentPresetId && this.phase === 'idle') return false;
    if (presetId === this.targetPresetId && this.phase !== 'idle') return false;

    this.targetPresetId = presetId;
    this.nextPresetId = presetId;
    this.pendingShort = !!short;
    this.phase = 'waiting_phrase';
    this.plan = [];
    this.planIndex = -1;
    return true;
  }

  cancel() {
    this.phase = 'idle';
    this.targetPresetId = null;
    this.plan = [];
    this.planIndex = -1;
    this.barsInCurrentVibe = 0;
    this._syncNextFromCurrent();
    return {
      djFilter: 0,
      reverbBoost: 0,
      kills: { juno: false, bass303: false }
    };
  }

  /**
   * Called on every bar boundary from App.svelte.
   * Returns { phase, step, swapToPresetId, currentPresetId, nextPresetId, targetPresetId, progress, holdProgress }
   */
  onBar(barCount, currentState = {}) {
    const bpm = currentState.bpm ?? this.presetMap.get(this.currentPresetId)?.bpm ?? 100;
    const targetBars = this.barsBeforeSwitch(bpm);

    // 1. In Auto idle, count bars until it's time to transition
    if (this.phase === 'idle' && this.enabled && this.route.length > 1) {
      this.barsInCurrentVibe += 1;
      if (this.barsInCurrentVibe >= targetBars) {
        const nextIdx = (this.routeIndex + 1) % this.route.length;
        this.targetPresetId = this.route[nextIdx];
        this.nextPresetId = this.targetPresetId;
        this.pendingShort = false;
        this.phase = 'waiting_phrase';
      }
    }

    // 2. Wait for the next phrase boundary to start the mix cleanly
    if (this.phase === 'waiting_phrase') {
      const boundary = this.pendingShort ? 4 : this.phraseBars;
      if (barCount % boundary === 0) {
        const fromPreset = {
          ...(this.presetMap.get(this.currentPresetId) || { bpm }),
          bpm
        };
        const toPreset = this.presetMap.get(this.targetPresetId);
        if (!toPreset) {
          this.phase = 'idle';
          return this.getStatus(bpm);
        }
        this.plan = planTransition(fromPreset, toPreset, {
          outroBars: this.pendingShort ? 4 : 8,
          introBars: this.pendingShort ? 4 : 8
        });
        this.planIndex = 0;
        this.phase = 'mixing';
        return this._emitCurrentStep(bpm);
      }
      return this.getStatus(bpm);
    }

    // 3. Advance active mix
    if (this.phase === 'mixing') {
      this.planIndex += 1;
      if (this.planIndex < this.plan.length) {
        return this._emitCurrentStep(bpm);
      }
      // Finished mix
      this.phase = 'idle';
      this.barsInCurrentVibe = 0;
      this.targetPresetId = null;
      this.plan = [];
      this.planIndex = -1;
      this._syncNextFromCurrent();
      return this.getStatus(bpm);
    }

    return this.getStatus(bpm);
  }

  _emitCurrentStep(bpm) {
    const step = this.plan[this.planIndex];
    let swapToPresetId = null;
    if (step?.swap && this.targetPresetId) {
      swapToPresetId = this.targetPresetId;
      this.currentPresetId = this.targetPresetId;
      const idx = this.route.indexOf(this.targetPresetId);
      if (idx >= 0) this.routeIndex = idx;
    }
    const progress = this.plan.length > 0 ? (this.planIndex + 1) / this.plan.length : 0;
    const isFinal = this.planIndex === this.plan.length - 1;
    const status = {
      phase: this.phase,
      step,
      swapToPresetId,
      currentPresetId: this.currentPresetId,
      nextPresetId: this.targetPresetId || this.nextPresetId,
      targetPresetId: this.targetPresetId,
      progress,
      holdProgress: 1
    };
    if (isFinal) {
      this.phase = 'idle';
      this.barsInCurrentVibe = 0;
      this.targetPresetId = null;
      this.plan = [];
      this.planIndex = -1;
      this._syncNextFromCurrent();
    }
    return status;
  }

  getStatus(bpm = 100) {
    const targetBars = this.barsBeforeSwitch(bpm);
    const holdProgress =
      this.phase === 'idle'
        ? Math.min(1, this.barsInCurrentVibe / Math.max(1, targetBars))
        : 1;
    const progress =
      this.phase === 'mixing' && this.plan.length > 0
        ? (this.planIndex + 1) / this.plan.length
        : 0;
    return {
      phase: this.phase,
      step: null,
      swapToPresetId: null,
      currentPresetId: this.currentPresetId,
      nextPresetId: this.targetPresetId || this.nextPresetId,
      targetPresetId: this.targetPresetId,
      progress,
      holdProgress
    };
  }
}
