// Pure Web Audio TR-808 Analog Drum Synthesizer
// 10 authentic circuit-inspired voices, zero audio files, zero dependencies

export const DRUM_VOICES = [
  { id: 'bd', name: 'BD', fullName: 'Bass Drum', color: '#ff3b30', group: 'kick' },
  { id: 'sd', name: 'SD', fullName: 'Snare Drum', color: '#ff5e3a', group: 'drums' },
  { id: 'cp', name: 'CP', fullName: 'Hand Clap', color: '#ff8c1a', group: 'drums' },
  { id: 'ch', name: 'CH', fullName: 'Closed Hat', color: '#ffd426', group: 'drums' },
  { id: 'oh', name: 'OH', fullName: 'Open Hat', color: '#ffe566', group: 'drums' },
  { id: 'cy', name: 'CY', fullName: 'Cymbal', color: '#f5ecd7', group: 'drums' },
  { id: 'cb', name: 'CB', fullName: 'Cowbell', color: '#00e5ff', group: 'drums' },
  { id: 'rs', name: 'RS', fullName: 'Rimshot', color: '#38bdf8', group: 'drums' },
  { id: 'lt', name: 'LT', fullName: 'Low Tom', color: '#a855f7', group: 'drums' },
  { id: 'ht', name: 'HT', fullName: 'High Tom', color: '#ff2e97', group: 'drums' }
];

// Cache shared white-noise buffers & saturation curves per BaseAudioContext
const noiseCache = new WeakMap();
const driveCurveCache = new Map();

function getNoiseBuffer(ctx) {
  let buf = noiseCache.get(ctx);
  if (!buf) {
    const length = Math.floor(ctx.sampleRate * 2.0);
    buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseCache.set(ctx, buf);
  }
  return buf;
}

export function getSoftClipCurve(amount = 2) {
  const key = Math.round(amount * 10);
  if (driveCurveCache.has(key)) return driveCurveCache.get(key);
  const n = 256;
  const curve = new Float32Array(n);
  const k = Math.max(0.5, amount);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  driveCurveCache.set(key, curve);
  return curve;
}

// Exact TR-808 6-oscillator Schmitt-trigger metallic ratios
const METAL_RATIOS = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];

export function createDrum808(ctx, { drumsDest, kickDest, reverbSend, delaySend }) {
  const noiseBuffer = getNoiseBuffer(ctx);
  // Active open-hat gain node for authentic TR-808 hi-hat choke
  let activeOpenHatGain = null;
  let activeOpenHatOscs = [];

  function makeOutputChain(voiceId, params, time, accent) {
    const dest = voiceId === 'bd' ? kickDest : drumsDest;
    const gain = ctx.createGain();
    const vel = (params.level ?? 0.8) * (accent ? 1.32 : 1.0);
    gain.gain.setValueAtTime(Math.max(0.0001, vel), time);

    let last = gain;
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(params.pan || 0) > 0.01) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan)), time);
      last.connect(panner);
      last = panner;
    }

    last.connect(dest);

    // Optional reverb & delay sends
    const revAmt = params.reverb ?? 0;
    if (reverbSend && revAmt > 0.01) {
      const rSend = ctx.createGain();
      rSend.gain.setValueAtTime(revAmt * (accent ? 1.2 : 1.0), time);
      last.connect(rSend);
      rSend.connect(reverbSend);
    }
    const delAmt = params.delay ?? 0;
    if (delaySend && delAmt > 0.01) {
      const dSend = ctx.createGain();
      dSend.gain.setValueAtTime(delAmt, time);
      last.connect(dSend);
      dSend.connect(delaySend);
    }
    return gain;
  }

  function chokeOpenHat(time) {
    if (activeOpenHatGain) {
      try {
        activeOpenHatGain.gain.cancelScheduledValues(time);
        activeOpenHatGain.gain.setValueAtTime(Math.max(0.0001, activeOpenHatGain.gain.value || 0.2), time);
        activeOpenHatGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.012);
        const stopAt = time + 0.018;
        for (const o of activeOpenHatOscs) {
          try { o.stop(stopAt); } catch {}
        }
      } catch {}
      activeOpenHatGain = null;
      activeOpenHatOscs = [];
    }
  }

  function trigger(voiceId, time, params = {}, accent = false) {
    const tune = params.tune ?? 0.5;   // 0..1
    const decay = params.decay ?? 0.5; // 0..1
    const tone = params.tone ?? 0.5;   // 0..1
    const out = makeOutputChain(voiceId, params, time, accent);

    switch (voiceId) {
      case 'bd': {
        // Authentic TR-808 Bass Drum: deep pitch-swept sine + click transient + soft drive
        const baseFreq = 38 + tune * 34; // 38Hz..72Hz (sub boom to punchy electro)
        const dur = 0.18 + decay * 1.15; // up to 1.33s Miami 808 tail!

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * (accent ? 3.8 : 3.2), time);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, time + 0.032);
        osc.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.12);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, time);
        env.gain.linearRampToValueAtTime(1.15, time + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

        // Warm analog saturation
        const shaper = ctx.createWaveShaper();
        shaper.curve = getSoftClipCurve(1.4 + tone * 2.2);

        // Subtle beater click
        const clickOsc = ctx.createOscillator();
        clickOsc.type = 'triangle';
        clickOsc.frequency.setValueAtTime(160 + tone * 240, time);
        clickOsc.frequency.exponentialRampToValueAtTime(45, time + 0.018);
        const clickGain = ctx.createGain();
        clickGain.gain.setValueAtTime(0.25 + tone * 0.45, time);
        clickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.02);

        osc.connect(env);
        env.connect(shaper);
        shaper.connect(out);

        clickOsc.connect(clickGain);
        clickGain.connect(out);

        osc.start(time);
        osc.stop(time + dur + 0.02);
        clickOsc.start(time);
        clickOsc.stop(time + 0.025);
        break;
      }

      case 'sd': {
        // Authentic TR-808 Snare: dual pitched triangle bodies + highpassed snappy noise
        const pitchScale = 0.72 + tune * 0.65;
        const dur = 0.12 + decay * 0.26;

        // Body 1 (lower) & Body 2 (upper)
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'triangle';
        o2.type = 'sine';
        o1.frequency.setValueAtTime(185 * pitchScale, time);
        o1.frequency.exponentialRampToValueAtTime(132 * pitchScale, time + 0.045);
        o2.frequency.setValueAtTime(340 * pitchScale, time);
        o2.frequency.exponentialRampToValueAtTime(240 * pitchScale, time + 0.04);

        const bodyEnv = ctx.createGain();
        bodyEnv.gain.setValueAtTime(0.85, time);
        bodyEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.08 + decay * 0.07);

        o1.connect(bodyEnv);
        o2.connect(bodyEnv);
        bodyEnv.connect(out);

        // Snappy white noise
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(1100 + tone * 1400, time);
        const bp = ctx.createBiquadFilter();
        bp.type = 'peaking';
        bp.frequency.setValueAtTime(2600, time);
        bp.gain.setValueAtTime(4, time);

        const noiseEnv = ctx.createGain();
        const snappy = 0.25 + tone * 0.85;
        noiseEnv.gain.setValueAtTime(snappy, time);
        noiseEnv.gain.exponentialRampToValueAtTime(0.001, time + dur);

        noise.connect(hp);
        hp.connect(bp);
        bp.connect(noiseEnv);
        noiseEnv.connect(out);

        o1.start(time);
        o2.start(time);
        o1.stop(time + 0.18);
        o2.stop(time + 0.18);
        noise.start(time, Math.random() * 0.5);
        noise.stop(time + dur + 0.02);
        break;
      }

      case 'cp': {
        // Authentic TR-808 Hand Clap: 3 staggered micro-bursts + resonant bandpass tail
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(950 + tone * 900, time);
        bp.Q.setValueAtTime(1.4, time);

        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(420, time);

        const env = ctx.createGain();
        const tailDur = 0.14 + decay * 0.28;
        env.gain.setValueAtTime(0.0001, time);
        // 3 sharp clap flams
        const bursts = [0, 0.011, 0.022];
        for (const offset of bursts) {
          env.gain.setValueAtTime(0.95, time + offset);
          env.gain.exponentialRampToValueAtTime(0.18, time + offset + 0.009);
        }
        // Main smeared tail
        env.gain.setValueAtTime(0.85, time + 0.033);
        env.gain.exponentialRampToValueAtTime(0.0008, time + 0.033 + tailDur);

        noise.connect(bp);
        bp.connect(hp);
        hp.connect(env);
        env.connect(out);

        noise.start(time, Math.random() * 0.5);
        noise.stop(time + 0.04 + tailDur + 0.02);
        break;
      }

      case 'ch':
      case 'oh': {
        const isOpen = voiceId === 'oh';
        if (!isOpen) {
          chokeOpenHat(time);
        } else {
          chokeOpenHat(time);
        }

        const ratioScale = 0.78 + tune * 0.52;
        const dur = isOpen ? 0.18 + decay * 0.58 : 0.028 + decay * 0.085;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(8000 + tone * 3200, time);
        bp.Q.setValueAtTime(1.2, time);

        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(6200 + tone * 2000, time);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(isOpen ? 0.55 : 0.65, time + 0.002);
        env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

        bp.connect(hp);
        hp.connect(env);
        env.connect(out);

        const oscs = [];
        for (let i = 0; i < METAL_RATIOS.length; i++) {
          const osc = ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.setValueAtTime(METAL_RATIOS[i] * ratioScale, time);
          osc.connect(bp);
          osc.start(time);
          osc.stop(time + dur + 0.02);
          oscs.push(osc);
        }

        if (isOpen) {
          activeOpenHatGain = env;
          activeOpenHatOscs = oscs;
        }
        break;
      }

      case 'cy': {
        // TR-808 Cymbal: dual-band filtered metallic bank + long shimmer
        const ratioScale = 0.8 + tune * 0.45;
        const dur = 0.45 + decay * 1.25;

        const bp1 = ctx.createBiquadFilter();
        bp1.type = 'bandpass';
        bp1.frequency.setValueAtTime(3400 + tone * 1400, time);
        bp1.Q.setValueAtTime(1.6, time);

        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(5200 + tone * 2600, time);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(0.45, time + 0.004);
        env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

        const mix = ctx.createGain();
        mix.gain.setValueAtTime(0.5, time);
        bp1.connect(env);
        hp.connect(env);
        env.connect(out);

        for (let i = 0; i < METAL_RATIOS.length; i++) {
          const osc = ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.setValueAtTime(METAL_RATIOS[i] * ratioScale, time);
          osc.connect(bp1);
          osc.connect(hp);
          osc.start(time);
          osc.stop(time + dur + 0.03);
        }
        break;
      }

      case 'cb': {
        // Authentic TR-808 Cowbell: 540Hz + 800Hz square oscillators through narrow bandpass
        const pitchScale = 0.78 + tune * 0.48;
        const dur = 0.14 + decay * 0.42;

        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'square';
        o2.type = 'square';
        o1.frequency.setValueAtTime(540 * pitchScale, time);
        o2.frequency.setValueAtTime(800 * pitchScale, time);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime((680 + tone * 320) * pitchScale, time);
        bp.Q.setValueAtTime(2.8, time);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(0.85, time + 0.002);
        env.gain.exponentialRampToValueAtTime(0.32, time + 0.035);
        env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

        o1.connect(bp);
        o2.connect(bp);
        bp.connect(env);
        env.connect(out);

        o1.start(time);
        o2.start(time);
        o1.stop(time + dur + 0.02);
        o2.stop(time + dur + 0.02);
        break;
      }

      case 'rs': {
        // TR-808 Rimshot / Clave: crisp resonant wood/rim knock
        const pitchScale = 0.72 + tune * 0.65;
        const dur = 0.035 + decay * 0.075;

        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'triangle';
        o2.type = 'sine';
        o1.frequency.setValueAtTime(470 * pitchScale, time);
        o1.frequency.exponentialRampToValueAtTime(280 * pitchScale, time + 0.025);
        o2.frequency.setValueAtTime(1750 * pitchScale, time);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime((1200 + tone * 1100) * pitchScale, time);
        bp.Q.setValueAtTime(2.0, time);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.95, time);
        env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

        o1.connect(bp);
        o2.connect(bp);
        bp.connect(env);
        env.connect(out);

        o1.start(time);
        o2.start(time);
        o1.stop(time + dur + 0.015);
        o2.stop(time + dur + 0.015);
        break;
      }

      case 'lt':
      case 'ht': {
        // TR-808 Analog Toms / Congas
        const isHigh = voiceId === 'ht';
        const base = (isHigh ? 165 : 78) * (0.72 + tune * 0.65);
        const dur = 0.14 + decay * 0.38;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * 1.65, time);
        osc.frequency.exponentialRampToValueAtTime(base, time + 0.045);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, time);
        env.gain.linearRampToValueAtTime(0.95, time + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

        const shaper = ctx.createWaveShaper();
        shaper.curve = getSoftClipCurve(1.0 + tone * 1.6);

        osc.connect(env);
        env.connect(shaper);
        shaper.connect(out);

        osc.start(time);
        osc.stop(time + dur + 0.02);
        break;
      }
    }
  }

  return { trigger, chokeOpenHat };
}
