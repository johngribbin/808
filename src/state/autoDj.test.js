import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoDj, orderPlaylist, planTransition } from './autoDj.js';
import { PRESETS } from './presets.js';

test('orderPlaylist sorts by BPM and ping-pongs without large jumps', () => {
  const route = orderPlaylist(PRESETS);
  assert.equal(route[0], 'golden_hour');
  assert.equal(route[1], 'coastline');
  assert.ok(route.includes('acid_1988'));
  // Ping-pong: 6 vibes -> 6 up + 4 back down = 10 entries
  assert.equal(route.length, 10);

  const byId = new Map(PRESETS.map((p) => [p.id, p]));
  for (let i = 0; i < route.length; i++) {
    const a = byId.get(route[i]);
    const b = byId.get(route[(i + 1) % route.length]);
    assert.ok(
      Math.abs(a.bpm - b.bpm) <= 16,
      `Expected smooth BPM jump between ${a.id} (${a.bpm}) and ${b.id} (${b.bpm})`
    );
  }
});

test('planTransition enforces <= 2 BPM/bar slew, muted synths on swap, and clean filter restore', () => {
  const from = PRESETS.find((p) => p.id === 'golden_hour'); // 88 BPM
  const to = PRESETS.find((p) => p.id === 'acid_1988'); // 128 BPM (40 BPM diff)
  const steps = planTransition(from, to, { outroBars: 8, introBars: 8, maxBpmStep: 2 });

  // Slew check
  let prevBpm = from.bpm;
  for (const s of steps) {
    assert.ok(
      Math.abs(s.bpm - prevBpm) <= 2.001,
      `BPM slew exceeded 2 BPM/bar: ${prevBpm} -> ${s.bpm}`
    );
    prevBpm = s.bpm;
  }

  // Exactly one swap bar, and both synths muted on swap bar
  const swapSteps = steps.filter((s) => s.swap);
  assert.equal(swapSteps.length, 1);
  assert.equal(swapSteps[0].kills.juno, true);
  assert.equal(swapSteps[0].kills.bass303, true);

  // Final bar restores filter, reverbBoost, stems, and reaches exact target BPM
  const last = steps[steps.length - 1];
  assert.equal(last.djFilter, 0);
  assert.equal(last.reverbBoost, 0);
  assert.equal(last.kills.juno, false);
  assert.equal(last.kills.bass303, false);
  assert.equal(last.bpm, to.bpm);
});

test('AutoDj aligns queued transitions to phrase boundaries and completes swap', () => {
  const dj = new AutoDj({
    presets: PRESETS,
    initialPresetId: 'coastline',
    phraseBars: 8,
    switchEveryMinutes: 3
  });
  dj.setEnabled(false); // manual mode
  assert.equal(dj.queue('hawkins_lab', { short: true }), true);
  assert.equal(dj.phase, 'waiting_phrase');

  // Bars 1..3 should stay waiting for 4-bar phrase boundary
  for (let bar = 1; bar <= 3; bar++) {
    const res = dj.onBar(bar, { bpm: 96 });
    assert.equal(res.phase, 'waiting_phrase');
    assert.equal(res.step, null);
  }

  // Bar 4 hits phrase boundary -> starts mixing
  let swapped = false;
  let finalStep = null;
  for (let bar = 4; bar <= 20; bar++) {
    const res = dj.onBar(bar, { bpm: 96 });
    if (res.swapToPresetId) {
      assert.equal(res.swapToPresetId, 'hawkins_lab');
      assert.equal(res.step.kills.juno, true);
      assert.equal(res.step.kills.bass303, true);
      swapped = true;
    }
    if (res.step) finalStep = res.step;
    if (swapped && dj.phase === 'idle') break;
  }

  assert.equal(swapped, true);
  assert.equal(dj.currentPresetId, 'hawkins_lab');
  assert.equal(finalStep.djFilter, 0);
  assert.equal(finalStep.kills.juno, false);
  assert.equal(finalStep.kills.bass303, false);
});
