// Pure Web Audio Roland Juno-60 / 106 Poly-Synth & Stereo BBD Chorus (1982-84)
// Lush DCO (Saw + Pulse + Sub) + Warm Resonant LPF + Iconic Dual-LFO Stereo Chorus

import { midiToFreq } from './theory.js';

export function createJuno60(ctx, { dest, delaySend, reverbSend }) {
  // Summing bus for all poly voices -> BBD Stereo Chorus -> Output
  const voiceSum = ctx.createGain();
  voiceSum.gain.setValueAtTime(0.85, ctx.currentTime);

  // Dry path
  const dryGain = ctx.createGain();
  dryGain.gain.setValueAtTime(0.85, ctx.currentTime);

  // Stereo BBD Chorus (Left & Right modulated short delay lines)
  const delayL = ctx.createDelay(0.05);
  const delayR = ctx.createDelay(0.05);
  delayL.delayTime.setValueAtTime(0.0065, ctx.currentTime);
  delayR.delayTime.setValueAtTime(0.0082, ctx.currentTime);

  const lfoL = ctx.createOscillator();
  const lfoR = ctx.createOscillator();
  lfoL.type = 'sine';
  lfoR.type = 'triangle';
  lfoL.frequency.setValueAtTime(0.51, ctx.currentTime);
  lfoR.frequency.setValueAtTime(0.73, ctx.currentTime);

  const lfoDepthL = ctx.createGain();
  const lfoDepthR = ctx.createGain();
  lfoDepthL.gain.setValueAtTime(0.0022, ctx.currentTime);
  lfoDepthR.gain.setValueAtTime(0.0026, ctx.currentTime);

  lfoL.connect(lfoDepthL);
  lfoDepthL.connect(delayL.delayTime);
  lfoR.connect(lfoDepthR);
  lfoDepthR.connect(delayR.delayTime);

  const chorusWetL = ctx.createGain();
  const chorusWetR = ctx.createGain();
  chorusWetL.gain.setValueAtTime(0.52, ctx.currentTime);
  chorusWetR.gain.setValueAtTime(0.52, ctx.currentTime);

  const masterOut = ctx.createGain();
  masterOut.gain.setValueAtTime(0.7, ctx.currentTime);

  const delSend = ctx.createGain();
  delSend.gain.setValueAtTime(0.28, ctx.currentTime);
  const revSend = ctx.createGain();
  revSend.gain.setValueAtTime(0.32, ctx.currentTime);

  voiceSum.connect(dryGain);
  dryGain.connect(masterOut);

  voiceSum.connect(delayL);
  voiceSum.connect(delayR);

  if (typeof ctx.createStereoPanner === 'function') {
    const panL = ctx.createStereoPanner();
    const panR = ctx.createStereoPanner();
    panL.pan.setValueAtTime(-0.85, ctx.currentTime);
    panR.pan.setValueAtTime(0.85, ctx.currentTime);
    delayL.connect(chorusWetL);
    chorusWetL.connect(panL);
    panL.connect(masterOut);

    delayR.connect(chorusWetR);
    chorusWetR.connect(panR);
    panR.connect(masterOut);
  } else {
    delayL.connect(chorusWetL);
    delayR.connect(chorusWetR);
    chorusWetL.connect(masterOut);
    chorusWetR.connect(masterOut);
  }

  masterOut.connect(dest);
  if (delaySend) {
    masterOut.connect(delSend);
    delSend.connect(delaySend);
  }
  if (reverbSend) {
    masterOut.connect(revSend);
    revSend.connect(reverbSend);
  }

  lfoL.start(ctx.currentTime);
  lfoR.start(ctx.currentTime);

  let currentChorus = 2;

  function applyParams(params, time = ctx.currentTime) {
    masterOut.gain.setTargetAtTime((params.volume ?? 0.68) * 0.72, time, 0.02);
    delSend.gain.setTargetAtTime(params.delay ?? 0.28, time, 0.02);
    revSend.gain.setTargetAtTime(params.reverb ?? 0.34, time, 0.02);

    const mode = params.chorus ?? 2; // 0 = OFF, 1 = I (warm), 2 = II (lush wide)
    if (mode !== currentChorus) {
      currentChorus = mode;
      if (mode === 0) {
        chorusWetL.gain.setTargetAtTime(0, time, 0.03);
        chorusWetR.gain.setTargetAtTime(0, time, 0.03);
      } else if (mode === 1) {
        lfoL.frequency.setTargetAtTime(0.45, time, 0.05);
        lfoR.frequency.setTargetAtTime(0.58, time, 0.05);
        lfoDepthL.gain.setTargetAtTime(0.0018, time, 0.04);
        lfoDepthR.gain.setTargetAtTime(0.0021, time, 0.04);
        chorusWetL.gain.setTargetAtTime(0.42, time, 0.03);
        chorusWetR.gain.setTargetAtTime(0.42, time, 0.03);
      } else {
        lfoL.frequency.setTargetAtTime(0.75, time, 0.05);
        lfoR.frequency.setTargetAtTime(1.08, time, 0.05);
        lfoDepthL.gain.setTargetAtTime(0.003, time, 0.04);
        lfoDepthR.gain.setTargetAtTime(0.0034, time, 0.04);
        chorusWetL.gain.setTargetAtTime(0.6, time, 0.03);
        chorusWetR.gain.setTargetAtTime(0.6, time, 0.03);
      }
    }
  }

  /**
   * Trigger one or more polyphonic Juno voices (chord or arp note).
   */
  function triggerNotes({
    midis,
    time,
    duration,
    velocity = 0.8,
    params = {},
    driftOffset = 0
  }) {
    applyParams(params, time);

    const notes = Array.isArray(midis) ? midis : [midis];
    const perVoiceScale = 0.42 / Math.sqrt(Math.max(1, notes.length));

    const attack = 0.005 + Math.pow(params.attack ?? 0.04, 2) * 0.65;
    const decay = 0.06 + (params.decay ?? 0.35) * 0.85;
    const sustain = Math.max(0.05, params.sustain ?? 0.45);
    const release = 0.06 + Math.pow(params.release ?? 0.28, 1.8) * 2.1;

    const rawCut = Math.max(0.05, Math.min(1, (params.cutoff ?? 0.56) + driftOffset));
    const baseCut = 110 * Math.pow(78, rawCut);
    const envAmt = params.envMod ?? 0.45;
    const peakCut = Math.min(14000, baseCut * (1 + envAmt * 5.2));
    const q = 0.6 + (params.resonance ?? 0.25) * 9.0;

    const sawMix = params.sawMix ?? 0.7;
    const pulseMix = params.pulseMix ?? 0.5;
    const subMix = params.subMix ?? 0.35;
    const driftAmt = params.drift ?? 0.25;
    const detuneCents = (params.detune ?? 0.25) * 14 + driftAmt * 10;

    for (const midi of notes) {
      const freq = midiToFreq(midi);
      // Subtle per-voice nostalgic analog pitch drift (Tycho / Boards of Canada warmth)
      const voiceDriftCents = driftAmt > 0.02 ? (Math.random() * 2 - 1) * driftAmt * 14 : 0;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(q, time);
      filter.frequency.setValueAtTime(Math.max(80, baseCut * 0.7), time);
      filter.frequency.linearRampToValueAtTime(peakCut, time + attack + 0.006);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(90, baseCut + (peakCut - baseCut) * sustain * 0.45),
        time + attack + decay
      );

      const vca = ctx.createGain();
      const peakAmp = perVoiceScale * velocity;
      vca.gain.setValueAtTime(0.0001, time);
      vca.gain.linearRampToValueAtTime(peakAmp, time + attack);
      vca.gain.exponentialRampToValueAtTime(Math.max(0.0008, peakAmp * sustain), time + attack + decay);

      const relStart = time + Math.max(attack + 0.02, duration);
      vca.gain.setValueAtTime(Math.max(0.0008, peakAmp * sustain), relStart);
      vca.gain.exponentialRampToValueAtTime(0.0001, relStart + release);

      const stopAt = relStart + release + 0.03;

      if (sawMix > 0.02) {
        const oscSaw = ctx.createOscillator();
        oscSaw.type = 'sawtooth';
        oscSaw.frequency.setValueAtTime(freq, time);
        oscSaw.detune.setValueAtTime(-detuneCents * 0.5 + voiceDriftCents, time);
        if (driftAmt > 0.15) {
          oscSaw.detune.linearRampToValueAtTime(
            -detuneCents * 0.5 + voiceDriftCents + (Math.random() * 2 - 1) * driftAmt * 12,
            relStart + release * 0.5
          );
        }
        const g = ctx.createGain();
        g.gain.setValueAtTime(sawMix, time);
        oscSaw.connect(g);
        g.connect(filter);
        oscSaw.start(time);
        oscSaw.stop(stopAt);
      }

      if (pulseMix > 0.02) {
        const oscPulse = ctx.createOscillator();
        oscPulse.type = 'square';
        oscPulse.frequency.setValueAtTime(freq, time);
        oscPulse.detune.setValueAtTime(detuneCents * 0.65 + voiceDriftCents, time);
        const g = ctx.createGain();
        g.gain.setValueAtTime(pulseMix * 0.7, time);
        oscPulse.connect(g);
        g.connect(filter);
        oscPulse.start(time);
        oscPulse.stop(stopAt);
      }

      if (subMix > 0.02) {
        const oscSub = ctx.createOscillator();
        oscSub.type = 'triangle';
        oscSub.frequency.setValueAtTime(freq * 0.5, time);
        oscSub.detune.setValueAtTime(voiceDriftCents * 0.6, time);
        const g = ctx.createGain();
        g.gain.setValueAtTime(subMix * 0.65, time);
        oscSub.connect(g);
        g.connect(filter);
        oscSub.start(time);
        oscSub.stop(stopAt);
      }

      filter.connect(vca);
      vca.connect(voiceSum);
    }
  }

  function dispose() {
    try {
      lfoL.stop();
      lfoR.stop();
    } catch {}
  }

  return { triggerNotes, applyParams, dispose };
}
