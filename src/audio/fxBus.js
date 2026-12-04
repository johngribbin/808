// Master Studio FX & DJ Performance Bus
// Stem kills, tempo-synced stereo ping-pong dub delay, algorithmic 80s plate reverb,
// analog tape warmth, bipolar DJ filter, soft limiter, and stereo analyser.

import { getSoftClipCurve } from './drums808.js';

function createReverbImpulse(ctx, seconds = 2.6, decay = 2.8) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      // Slight pre-delay + smooth high-frequency damping for lush 80s plate character
      const raw = (Math.random() * 2 - 1) * env;
      lp = lp * 0.58 + raw * 0.42;
      data[i] = lp * (ch === 0 ? 1 : 0.96);
    }
  }
  return impulse;
}

export function createFxBus(ctx, { withAnalyser = true } = {}) {
  // Per-stem buses for zero-click DJ stem kills!
  const kickBus = ctx.createGain();
  const drumsBus = ctx.createGain();
  const bass303Bus = ctx.createGain();
  const junoBus = ctx.createGain();

  const mixBus = ctx.createGain();
  mixBus.gain.setValueAtTime(0.88, ctx.currentTime);

  kickBus.connect(mixBus);
  drumsBus.connect(mixBus);
  bass303Bus.connect(mixBus);
  junoBus.connect(mixBus);

  // --- Tempo-Synced Stereo Ping-Pong Tape Delay ---
  const delayInput = ctx.createGain();
  const delayL = ctx.createDelay(2.0);
  const delayR = ctx.createDelay(2.0);
  const delayFb = ctx.createGain();
  const delayTone = ctx.createBiquadFilter();
  delayTone.type = 'lowpass';
  delayTone.frequency.setValueAtTime(2800, ctx.currentTime);
  const delayWet = ctx.createGain();

  delayL.delayTime.setValueAtTime(0.35, ctx.currentTime);
  delayR.delayTime.setValueAtTime(0.35, ctx.currentTime);
  delayFb.gain.setValueAtTime(0.38, ctx.currentTime);
  delayWet.gain.setValueAtTime(0.45, ctx.currentTime);

  delayInput.connect(delayL);
  delayL.connect(delayTone);
  delayTone.connect(delayR);
  delayR.connect(delayFb);
  delayFb.connect(delayL);

  if (typeof ctx.createStereoPanner === 'function') {
    const panL = ctx.createStereoPanner();
    const panR = ctx.createStereoPanner();
    panL.pan.setValueAtTime(-0.72, ctx.currentTime);
    panR.pan.setValueAtTime(0.72, ctx.currentTime);
    delayL.connect(panL);
    panL.connect(delayWet);
    delayR.connect(panR);
    panR.connect(delayWet);
  } else {
    delayL.connect(delayWet);
    delayR.connect(delayWet);
  }
  delayWet.connect(mixBus);

  // --- Algorithmic 80s Plate / Hall Reverb ---
  const reverbInput = ctx.createGain();
  const convolver = ctx.createConvolver();
  convolver.buffer = createReverbImpulse(ctx, 2.9, 2.4);
  const reverbHp = ctx.createBiquadFilter();
  reverbHp.type = 'highpass';
  reverbHp.frequency.setValueAtTime(190, ctx.currentTime);
  const reverbWet = ctx.createGain();
  reverbWet.gain.setValueAtTime(0.42, ctx.currentTime);

  reverbInput.connect(convolver);
  convolver.connect(reverbHp);
  reverbHp.connect(reverbWet);
  reverbWet.connect(mixBus);

  // --- Analog Tape Warmth + Vintage Tape Wow/Flutter + Warm High Roll-off ---
  const tapeDrive = ctx.createWaveShaper();
  tapeDrive.curve = getSoftClipCurve(1.15);

  const tapeWarmLp = ctx.createBiquadFilter();
  tapeWarmLp.type = 'lowpass';
  tapeWarmLp.frequency.setValueAtTime(18500, ctx.currentTime);
  tapeWarmLp.Q.setValueAtTime(0.65, ctx.currentTime);

  // Subtle cassette/reel-to-reel wow pitch drift when tapeWarmth > 0.35
  const tapeWowDelay = ctx.createDelay(0.04);
  tapeWowDelay.delayTime.setValueAtTime(0.008, ctx.currentTime);
  const tapeWowLfo = ctx.createOscillator();
  tapeWowLfo.type = 'sine';
  tapeWowLfo.frequency.setValueAtTime(0.44, ctx.currentTime);
  const tapeWowDepth = ctx.createGain();
  tapeWowDepth.gain.setValueAtTime(0.0001, ctx.currentTime);
  tapeWowLfo.connect(tapeWowDepth);
  tapeWowDepth.connect(tapeWowDelay.delayTime);
  tapeWowLfo.start(ctx.currentTime);

  // --- Master Bipolar DJ Filter (LPF < 0, Clean = 0, HPF > 0) ---
  const djLpf = ctx.createBiquadFilter();
  djLpf.type = 'lowpass';
  djLpf.frequency.setValueAtTime(20000, ctx.currentTime);
  djLpf.Q.setValueAtTime(0.7, ctx.currentTime);

  const djHpf = ctx.createBiquadFilter();
  djHpf.type = 'highpass';
  djHpf.frequency.setValueAtTime(20, ctx.currentTime);
  djHpf.Q.setValueAtTime(0.7, ctx.currentTime);

  // --- Master Bus Glue Compressor / Soft Limiter ---
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-10, ctx.currentTime);
  compressor.knee.setValueAtTime(14, ctx.currentTime);
  compressor.ratio.setValueAtTime(4.5, ctx.currentTime);
  compressor.attack.setValueAtTime(0.004, ctx.currentTime);
  compressor.release.setValueAtTime(0.12, ctx.currentTime);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.92, ctx.currentTime);

  let analyser = null;
  let mediaDest = null;
  mixBus.connect(tapeDrive);
  tapeDrive.connect(tapeWarmLp);
  tapeWarmLp.connect(tapeWowDelay);
  tapeWowDelay.connect(djLpf);
  djLpf.connect(djHpf);
  djHpf.connect(compressor);
  compressor.connect(masterGain);

  if (withAnalyser) {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.82;
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);
    if (typeof ctx.createMediaStreamDestination === 'function') {
      mediaDest = ctx.createMediaStreamDestination();
      masterGain.connect(mediaDest);
    }
  } else {
    masterGain.connect(ctx.destination);
  }

  let lastWarmth = 0.15;

  function updateFx(fx, bpm, time = ctx.currentTime, { washActive = false, stemKills = {} } = {}) {
    const beatSec = 60 / Math.max(40, bpm);
    const divMap = { '1/8': 0.5, '3/16': 0.75, '1/4': 1.0, '1/16': 0.25 };
    const mult = divMap[fx.delayDiv] ?? 0.75;
    const dTime = Math.min(1.6, Math.max(0.05, beatSec * mult));

    delayL.delayTime.setTargetAtTime(dTime, time, 0.04);
    delayR.delayTime.setTargetAtTime(dTime * 0.985, time, 0.04);

    const fb = washActive ? 0.84 : Math.min(0.86, fx.delayFeedback ?? 0.42);
    const dWet = washActive ? 0.82 : (fx.delayMix ?? 0.36);
    const rWet = washActive ? 0.88 : (fx.reverbMix ?? 0.34);

    delayFb.gain.setTargetAtTime(fb, time, 0.03);
    delayWet.gain.setTargetAtTime(dWet, time, 0.03);
    reverbWet.gain.setTargetAtTime(rWet, time, 0.03);

    const warmth = fx.tapeWarmth ?? 0.2;
    if (Math.abs(warmth - lastWarmth) > 0.02) {
      tapeDrive.curve = getSoftClipCurve(1.0 + warmth * 2.1);
      lastWarmth = warmth;
    }
    // Warm analog tape high-frequency rolloff + gentle wow pitch warble!
    const tapeCut = warmth > 0.25 ? 19500 * Math.pow(0.24, (warmth - 0.25) / 0.75) : 19500;
    tapeWarmLp.frequency.setTargetAtTime(Math.max(4200, tapeCut), time, 0.04);
    const wowAmt = warmth > 0.3 ? Math.pow((warmth - 0.3) / 0.7, 1.4) * 0.0014 : 0;
    tapeWowDepth.gain.setTargetAtTime(wowAmt, time, 0.06);

    // Bipolar DJ filter (-1..+1)
    const rawFilter = washActive ? Math.max(0.28, fx.djFilter ?? 0) : (fx.djFilter ?? 0);
    const res = 0.7 + (fx.djResonance ?? 0.25) * 11.5;

    if (rawFilter < -0.02) {
      const amt = Math.min(1, Math.abs(rawFilter));
      const freq = 20000 * Math.pow(0.008, amt); // 20kHz -> 160Hz
      djLpf.frequency.setTargetAtTime(freq, time, 0.02);
      djLpf.Q.setTargetAtTime(res, time, 0.02);
      djHpf.frequency.setTargetAtTime(20, time, 0.02);
      djHpf.Q.setTargetAtTime(0.7, time, 0.02);
    } else if (rawFilter > 0.02) {
      const amt = Math.min(1, rawFilter);
      const freq = 24 * Math.pow(210, amt); // 24Hz -> 5040Hz
      djHpf.frequency.setTargetAtTime(freq, time, 0.02);
      djHpf.Q.setTargetAtTime(res, time, 0.02);
      djLpf.frequency.setTargetAtTime(20000, time, 0.02);
      djLpf.Q.setTargetAtTime(0.7, time, 0.02);
    } else {
      djLpf.frequency.setTargetAtTime(20000, time, 0.025);
      djLpf.Q.setTargetAtTime(0.7, time, 0.025);
      djHpf.frequency.setTargetAtTime(20, time, 0.025);
      djHpf.Q.setTargetAtTime(0.7, time, 0.025);
    }

    masterGain.gain.setTargetAtTime(fx.masterVolume ?? 0.9, time, 0.015);

    // Zero-click DJ Stem Kills
    kickBus.gain.setTargetAtTime(stemKills.kick || stemKills.drums ? 0.0001 : 1.0, time, 0.012);
    drumsBus.gain.setTargetAtTime(stemKills.drums ? 0.0001 : 1.0, time, 0.012);
    bass303Bus.gain.setTargetAtTime(stemKills.bass303 ? 0.0001 : 1.0, time, 0.012);
    junoBus.gain.setTargetAtTime(stemKills.juno ? 0.0001 : 1.0, time, 0.012);
  }

  return {
    kickBus,
    drumsBus,
    bass303Bus,
    junoBus,
    delayInput,
    reverbInput,
    analyser,
    mediaDest,
    updateFx
  };
}
