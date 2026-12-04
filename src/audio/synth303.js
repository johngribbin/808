// Pure Web Audio Roland TB-303 Acid Bass Line Synthesizer (1981)
// Cascaded 24dB/oct resonant lowpass filter + analog overdrive + true slide/accent

import { midiToFreq } from './theory.js';
import { getSoftClipCurve } from './drums808.js';

export function createTB303(ctx, { dest, delaySend, reverbSend }) {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(55, ctx.currentTime);

  // Sub-weight pre-filter drive
  const drive = ctx.createWaveShaper();
  drive.curve = getSoftClipCurve(1.8);
  drive.oversample = '2x';

  // Cascaded dual 12dB lowpass filters -> authentic steep acid squelch
  const lp1 = ctx.createBiquadFilter();
  const lp2 = ctx.createBiquadFilter();
  lp1.type = 'lowpass';
  lp2.type = 'lowpass';
  lp1.frequency.setValueAtTime(400, ctx.currentTime);
  lp2.frequency.setValueAtTime(400, ctx.currentTime);
  lp1.Q.setValueAtTime(4, ctx.currentTime);
  lp2.Q.setValueAtTime(4, ctx.currentTime);

  // High-pass sub-cleanup so resonance never muddies the 808 kick
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(32, ctx.currentTime);

  const vca = ctx.createGain();
  vca.gain.setValueAtTime(0.0001, ctx.currentTime);

  const levelGain = ctx.createGain();
  levelGain.gain.setValueAtTime(0.75, ctx.currentTime);

  const delGain = ctx.createGain();
  delGain.gain.setValueAtTime(0.22, ctx.currentTime);

  const revGain = ctx.createGain();
  revGain.gain.setValueAtTime(0.08, ctx.currentTime);

  osc.connect(lp1);
  lp1.connect(lp2);
  lp2.connect(drive);
  drive.connect(hp);
  hp.connect(vca);
  vca.connect(levelGain);
  levelGain.connect(dest);

  if (delaySend) {
    levelGain.connect(delGain);
    delGain.connect(delaySend);
  }
  if (reverbSend) {
    levelGain.connect(revGain);
    revGain.connect(reverbSend);
  }

  osc.start(ctx.currentTime);

  let lastFreq = 55;
  let lastWave = 'sawtooth';
  let lastDrive = 0.35;

  function applyParams(params, time = ctx.currentTime) {
    const wave =
      params.waveform === 'square'
        ? 'square'
        : params.waveform === 'triangle'
          ? 'triangle'
          : 'sawtooth';
    if (wave !== lastWave) {
      osc.type = wave;
      lastWave = wave;
    }
    const d = params.drive ?? 0.35;
    if (Math.abs(d - lastDrive) > 0.02) {
      drive.curve = getSoftClipCurve(1.0 + d * 6.5);
      lastDrive = d;
    }
    levelGain.gain.setTargetAtTime((params.volume ?? 0.72) * 0.72, time, 0.015);
    delGain.gain.setTargetAtTime(params.delay ?? 0.22, time, 0.02);
    revGain.gain.setTargetAtTime(params.reverb ?? 0.08, time, 0.02);
  }

  function triggerNote({
    midi,
    time,
    stepDur,
    accent = false,
    slide = false,
    params = {},
    driftOffset = 0,
    xyCutoffMod = 0,
    xyResMod = 0
  }) {
    applyParams(params, time);

    const tuneSemis = (params.tuning ?? 0);
    const freq = midiToFreq(midi + tuneSemis);

    // Pitch / Slide (classic TB-303 65ms exponential glide)
    osc.frequency.cancelScheduledValues(time);
    if (slide) {
      osc.frequency.setValueAtTime(lastFreq, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.068);
    } else {
      osc.frequency.setValueAtTime(freq, time);
    }
    lastFreq = freq;

    // Filter Cutoff + Resonance + Env Mod + Drift + Accent
    const rawCut = Math.max(0.02, Math.min(1, (params.cutoff ?? 0.38) + driftOffset + xyCutoffMod));
    const rawRes = Math.max(0, Math.min(1, (params.resonance ?? 0.62) + xyResMod));
    const envMod = params.envMod ?? 0.65;
    const decayParam = params.decay ?? 0.42;
    const accentAmt = params.accent ?? 0.7;

    // Exponential cutoff mapping: 75Hz .. 5200Hz
    const baseCutoff = 75 * Math.pow(68, rawCut);
    const peakMult = 1 + envMod * (accent ? 9.5 + accentAmt * 7 : 6.0);
    const peakCutoff = Math.min(13500, baseCutoff * peakMult);
    const envDecay = accent ? 0.14 + decayParam * 0.14 : 0.09 + decayParam * 0.55;

    // Q mapped for musical squelch without harsh digital blowup
    const q = 0.8 + Math.pow(rawRes, 1.35) * 14.5 + (accent ? accentAmt * 2.5 : 0);

    for (const f of [lp1, lp2]) {
      f.Q.setTargetAtTime(q, time, 0.008);
      f.frequency.cancelScheduledValues(time);
      if (slide) {
        // Legato slide keeps filter moving smoothly without hard re-attack click
        f.frequency.setTargetAtTime(Math.min(12000, peakCutoff * 0.85), time, 0.018);
        f.frequency.exponentialRampToValueAtTime(Math.max(60, baseCutoff), time + envDecay + 0.06);
      } else {
        f.frequency.setValueAtTime(Math.max(60, baseCutoff), time);
        f.frequency.linearRampToValueAtTime(peakCutoff, time + 0.005);
        f.frequency.exponentialRampToValueAtTime(Math.max(60, baseCutoff), time + envDecay);
      }
    }

    // VCA Envelope
    const noteGate = slide ? stepDur * 1.08 : stepDur * (0.52 + decayParam * 0.4);
    const amp = accent ? 0.95 + accentAmt * 0.32 : 0.72;

    vca.gain.cancelScheduledValues(time);
    if (slide) {
      vca.gain.setTargetAtTime(amp, time, 0.012);
    } else {
      vca.gain.setValueAtTime(0.0001, time);
      vca.gain.linearRampToValueAtTime(amp, time + 0.004);
    }
    vca.gain.setTargetAtTime(amp * 0.78, time + 0.02, 0.06);
    vca.gain.setValueAtTime(amp * 0.65, time + noteGate);
    vca.gain.exponentialRampToValueAtTime(0.0001, time + noteGate + (slide ? 0.05 : 0.04));
  }

  function silence(time = ctx.currentTime) {
    try {
      vca.gain.cancelScheduledValues(time);
      vca.gain.setTargetAtTime(0.0001, time, 0.015);
    } catch {}
  }

  function dispose() {
    try {
      osc.stop();
      osc.disconnect();
    } catch {}
  }

  return { triggerNote, applyParams, silence, dispose };
}
