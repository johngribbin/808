import test from 'node:test';
import assert from 'node:assert/strict';
import { SCALES } from '../audio/theory.js';
import {
  VIBE_REGIONS,
  macrosAt,
  noteAt,
  updateRegionWithHysteresis
} from './vibeMap.js';

test('updateRegionWithHysteresis prevents border flapping and requires hold time', () => {
  const coast = VIBE_REGIONS.find((r) => r.presetId === 'coastline');
  const acid = VIBE_REGIONS.find((r) => r.presetId === 'acid_1988');

  let state = { currentId: 'coastline', candidateId: null, candidateSince: null };

  // Slightly past midpoint but within hysteresis margin -> stays coastline, no candidate
  const midX = (coast.x + acid.x) / 2;
  const midY = (coast.y + acid.y) / 2;
  state = updateRegionWithHysteresis(state, midX + 0.005, midY, 1000, { margin: 0.045, holdMs: 1500 });
  assert.equal(state.currentId, 'coastline');
  assert.equal(state.candidateId, null);

  // Move clearly into Acid 1988 -> candidate starts, not yet changed
  state = updateRegionWithHysteresis(state, acid.x, acid.y, 2000, { margin: 0.045, holdMs: 1500 });
  assert.equal(state.currentId, 'coastline');
  assert.equal(state.candidateId, 'acid_1988');
  assert.equal(state.changed, false);

  // Halfway through hold time -> still coastline, progress ~ 0.5
  state = updateRegionWithHysteresis(state, acid.x, acid.y, 2750, { margin: 0.045, holdMs: 1500 });
  assert.equal(state.currentId, 'coastline');
  assert.equal(state.changed, false);
  assert.ok(state.holdProgress > 0.45 && state.holdProgress < 0.55);

  // Past hold time -> switches cleanly!
  state = updateRegionWithHysteresis(state, acid.x, acid.y, 3600, { margin: 0.045, holdMs: 1500 });
  assert.equal(state.currentId, 'acid_1988');
  assert.equal(state.changed, true);
});

test('macrosAt maps position to bounded 0..1 energy and brightness', () => {
  const highBright = macrosAt(0.95, 0.15);
  const lowDark = macrosAt(0.05, 0.85);
  assert.ok(highBright.energy > 0.9 && highBright.brightness > 0.9);
  assert.ok(lowDark.energy < 0.1 && lowDark.brightness < 0.1);
});

test('noteAt always produces notes strictly inside the active key and scale', () => {
  const root = 2; // D
  const scaleKey = 'major';
  const allowedPitchClasses = new Set(
    SCALES[scaleKey].intervals.map((iv) => (root + iv) % 12)
  );

  for (let x = 0; x <= 1; x += 0.07) {
    for (let y = 0; y <= 1; y += 0.25) {
      const n = noteAt(x, y, root, scaleKey);
      assert.ok(
        allowedPitchClasses.has(((n.midi % 12) + 12) % 12),
        `MIDI ${n.midi} (${n.name}) not in D Major`
      );
    }
  }
});
