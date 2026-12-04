// Lookahead Web Audio Scheduler, Polymetric Engine, EVOLVE Live Drift & Offline WAV Renderer

import { createDrum808, DRUM_VOICES } from './drums808.js';
import { createTB303 } from './synth303.js';
import { createJuno60 } from './synthJuno.js';
import { createFxBus } from './fxBus.js';
import { buildScaleChord, scaleDegreeToMidi } from './theory.js';
import { encodeWav } from './wavEncoder.js';

const LOOKAHEAD_MS = 22;
const SCHEDULE_AHEAD_SEC = 0.11;

export class StudioEngine {
  constructor(getState, callbacks = {}) {
    this.getState = getState;
    this.callbacks = callbacks;

    this.ctx = null;
    this.fx = null;
    this.drums = null;
    this.tb303 = null;
    this.juno = null;

    this.isPlaying = false;
    this.timerId = null;
    this.rafId = null;

    this.nextNoteTime = 0;
    this.globalStep = 0;
    this.barCount = 0;
    this.songIndex = 0;
    this.arpIndex = 0;

    // Scheduled visual step queue for crisp 60fps LED sync
    this.visualQueue = [];
    this.currentVisualStep = -1;
    this.currentPolySteps = {};

    // Live DJ Performance state (read at audio scheduling time — zero latency)
    this.perf = {
      fill: false,
      roll16: false,
      roll32: false,
      wash: false,
      halfTime: false,
      nudgeBpm: 0,
      xyActive: false,
      xyX: 0.5,
      xyY: 0.3,
      xyTarget: 'master', // 'master' | 'tb303' | 'juno'
      stemKills: { kick: false, drums: false, bass303: false, juno: false }
    };

    // Last latched roll step
    this.rollAnchorStep = 0;
    this.lastChordMidis = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.fx = createFxBus(this.ctx, { withAnalyser: true });
      this.drums = createDrum808(this.ctx, {
        drumsDest: this.fx.drumsBus,
        kickDest: this.fx.kickBus,
        reverbSend: this.fx.reverbInput,
        delaySend: this.fx.delayInput
      });
      this.tb303 = createTB303(this.ctx, {
        dest: this.fx.bass303Bus,
        delaySend: this.fx.delayInput,
        reverbSend: this.fx.reverbInput
      });
      this.juno = createJuno60(this.ctx, {
        dest: this.fx.junoBus,
        delaySend: this.fx.delayInput,
        reverbSend: this.fx.reverbInput
      });
      this.syncFx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  getAnalyser() {
    return this.fx ? this.fx.analyser : null;
  }

  getAudioStream() {
    this.ensureContext();
    return this.fx?.mediaDest?.stream || null;
  }

  syncFx() {
    if (!this.ctx || !this.fx) return;
    const st = this.getState();
    const effectiveFx = { ...st.fx };
    if (this.perf.xyActive && this.perf.xyTarget === 'master') {
      effectiveFx.djFilter = (this.perf.xyX - 0.5) * 2;
      effectiveFx.djResonance = this.perf.xyY;
    }
    this.fx.updateFx(effectiveFx, st.bpm + this.perf.nudgeBpm, this.ctx.currentTime, {
      washActive: this.perf.wash,
      stemKills: this.perf.stemKills
    });
    if (this.tb303) this.tb303.applyParams(st.tb303Params, this.ctx.currentTime);
    if (this.juno) this.juno.applyParams(st.junoParams, this.ctx.currentTime);
  }

  setPerf(key, value) {
    if (key === 'roll16' || key === 'roll32') {
      if (value && !this.perf[key]) {
        this.rollAnchorStep = Math.max(0, this.currentVisualStep);
      }
    }
    this.perf[key] = value;
    this.syncFx();
  }

  setStemKill(stem, killed) {
    this.perf.stemKills[stem] = killed;
    this.syncFx();
  }

  start() {
    this.ensureContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.globalStep = 0;
    this.barCount = 0;
    this.songIndex = 0;
    this.arpIndex = 0;
    this.visualQueue = [];
    this.nextNoteTime = this.ctx.currentTime + 0.04;
    this.syncFx();

    this.timerId = setInterval(() => this._scheduler(), LOOKAHEAD_MS);
    this._startVisualLoop();
  }

  stop(reset = true) {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.tb303 && this.ctx) {
      this.tb303.silence(this.ctx.currentTime);
    }
    this.visualQueue = [];
    if (reset) {
      this.globalStep = 0;
      this.barCount = 0;
      this.songIndex = 0;
      this.currentVisualStep = -1;
      this.currentPolySteps = {};
      this.callbacks.onVisualStep?.(-1, {}, 0, 0);
    }
  }

  // Audition single drum pad immediately
  auditionDrum(voiceId, accent = false) {
    const ctx = this.ensureContext();
    const st = this.getState();
    const voiceParams = st.drumParams[voiceId] || {};
    this.drums.trigger(voiceId, ctx.currentTime + 0.005, voiceParams, accent);
  }

  // Live play Juno note/chord (from QWERTY, Touch Keyboard, Easy Vibe Chords, or Web MIDI)
  playLiveJuno(midi, velocity = 0.85, duration = 0.55, degree = null) {
    const ctx = this.ensureContext();
    const st = this.getState();
    let midis = [midi];
    if (st.junoParams.liveChord) {
      if (degree !== null && degree !== undefined) {
        midis = buildScaleChord(st.rootNote, st.scale, degree, st.junoParams.chordMode, 3);
      } else {
        midis = [midi, midi + 4, midi + 7, midi + 11];
      }
    }
    this.juno.triggerNotes({
      midis,
      time: ctx.currentTime + 0.004,
      duration,
      velocity,
      params: st.junoParams
    });
  }

  // Live play TB-303 note
  playLive303(midi, accent = false, slide = false) {
    const ctx = this.ensureContext();
    const st = this.getState();
    const stepDur = 60 / st.bpm / 4;
    this.tb303.triggerNote({
      midi,
      time: ctx.currentTime + 0.004,
      stepDur: stepDur * 1.5,
      accent,
      slide,
      params: st.tb303Params
    });
  }

  _scheduler() {
    if (!this.isPlaying || !this.ctx) return;
    while (this.nextNoteTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      this._scheduleStep(this.globalStep, this.nextNoteTime);
      this._advanceStep();
    }
  }

  _advanceStep() {
    const st = this.getState();
    const bpm = Math.max(40, Math.min(220, st.bpm + this.perf.nudgeBpm));
    const divMult = this.perf.halfTime ? 2 : 1;
    const base16th = (60 / bpm / 4) * divMult;

    // Swing delays odd steps (1, 3, 5, ...) and shortens even steps accordingly
    const swingAmt = (st.swing || 0) * 0.34; // max ~34% offset of a 16th note
    const isEven = this.globalStep % 2 === 0;
    const stepDuration = isEven
      ? base16th * (1 + swingAmt)
      : base16th * (1 - swingAmt);

    this.nextNoteTime += stepDuration;
    this.globalStep++;
  }

  _scheduleStep(gStep, time) {
    const st = this.getState();
    const barStep = gStep % 16;

    // Handle bar boundary: quantized pattern transitions, song mode, & EVOLVE auto-mutation
    if (barStep === 0 && gStep > 0) {
      this.barCount++;
      this.callbacks.onBarBoundary?.(this.barCount);
    }

    // Re-read state in case onBarBoundary switched pattern or mutated
    const state = this.getState();
    const pattern = state.patterns[state.activePattern];
    if (!pattern) return;

    const bpm = Math.max(40, Math.min(220, state.bpm + this.perf.nudgeBpm));
    const base16th = (60 / bpm / 4) * (this.perf.halfTime ? 2 : 1);

    // Organic free-running drift LFOs when EVOLVE > 0 (makes synths breathe alive!)
    const evolveAmt = state.evolve?.amount ?? 0;
    const driftPhase = gStep * 0.14;
    const drift303 = evolveAmt > 0 ? Math.sin(driftPhase) * evolveAmt * 0.24 : 0;
    const driftJuno = evolveAmt > 0 ? Math.cos(driftPhase * 0.73 + 1.1) * evolveAmt * 0.22 : 0;

    // XY Pad synth modulation
    const xy303Cut = this.perf.xyActive && this.perf.xyTarget === 'tb303'
      ? (this.perf.xyX - 0.5) * 0.9
      : 0;
    const xy303Res = this.perf.xyActive && this.perf.xyTarget === 'tb303'
      ? (this.perf.xyY - 0.3) * 0.75
      : 0;
    const xyJunoCut = this.perf.xyActive && this.perf.xyTarget === 'juno'
      ? (this.perf.xyX - 0.5) * 0.9
      : 0;

    // Determine effective step index (supports ROLL stutter repeat!)
    const isRolling = this.perf.roll16 || this.perf.roll32;
    const polySteps = {};

    // --- 1. TR-808 DRUMS ---
    const anySolo = DRUM_VOICES.some((v) => state.drumParams[v.id]?.solo);

    for (const voice of DRUM_VOICES) {
      const vp = state.drumParams[voice.id] || {};
      const trackLen = Math.max(2, Math.min(16, pattern.drumLengths?.[voice.id] ?? 16));
      const vStep = isRolling ? (this.rollAnchorStep % trackLen) : (gStep % trackLen);
      polySteps[voice.id] = vStep;

      if (vp.mute || (anySolo && !vp.solo)) continue;

      let stepVal = pattern.drums[voice.id]?.[vStep] ?? 0; // 0=off, 1=hit, 2=accent
      let accent = stepVal === 2;

      // Live FILL button injects authentic 808 snare/tom rolls on steps 12-15!
      if (this.perf.fill && barStep >= 12) {
        if (voice.id === 'sd' && (barStep === 12 || barStep === 14 || barStep === 15)) {
          stepVal = 1;
          accent = barStep === 15;
        } else if (voice.id === 'ht' && barStep === 13) {
          stepVal = 1;
        } else if (voice.id === 'lt' && barStep === 14) {
          stepVal = 2;
          accent = true;
        } else if (voice.id === 'cp' && barStep === 15) {
          stepVal = 2;
          accent = true;
        }
      }

      if (stepVal > 0) {
        // Per-voice probability / micro-humanize during EVOLVE
        const prob = vp.probability ?? 1;
        if (prob >= 0.99 || Math.random() <= prob) {
          this.drums.trigger(voice.id, time, vp, accent);
          if (this.perf.roll32) {
            this.drums.trigger(voice.id, time + base16th * 0.5, vp, false);
          }
        }
      }
    }

    // --- 2. TB-303 ACID BASSLINE ---
    const len303 = Math.max(2, Math.min(16, pattern.tb303Length ?? 16));
    const step303Idx = isRolling ? (this.rollAnchorStep % len303) : (gStep % len303);
    polySteps.tb303 = step303Idx;

    if (!state.tb303Params.mute) {
      const s303 = pattern.tb303[step303Idx];
      if (s303 && s303.active) {
        const midi = scaleDegreeToMidi(state.rootNote, state.scale, s303.degree, 2) + (s303.oct || 0) * 12;
        this.tb303.triggerNote({
          midi,
          time,
          stepDur: base16th,
          accent: !!s303.accent,
          slide: !!s303.slide,
          params: state.tb303Params,
          driftOffset: drift303,
          xyCutoffMod: xy303Cut,
          xyResMod: xy303Res
        });
      }
    }

    // --- 3. JUNO-60 POLY-SYNTH & ARPEGGIATOR ---
    const lenJuno = Math.max(2, Math.min(16, pattern.junoLength ?? 16));
    const stepJunoIdx = isRolling ? (this.rollAnchorStep % lenJuno) : (gStep % lenJuno);
    polySteps.juno = stepJunoIdx;

    if (!state.junoParams.mute) {
      const sJuno = pattern.juno[stepJunoIdx];
      const arpMode = state.junoParams.arpMode || 'off';

      if (sJuno && sJuno.active) {
        const chordMidis = buildScaleChord(
          state.rootNote,
          state.scale,
          sJuno.degree,
          sJuno.chord || state.junoParams.chordMode || 'triad',
          3 + (sJuno.oct || 0)
        );
        this.lastChordMidis = chordMidis;

        if (arpMode === 'off') {
          this.juno.triggerNotes({
            midis: chordMidis,
            time,
            duration: base16th * (sJuno.len || 2.5),
            velocity: sJuno.accent ? 1.0 : 0.78,
            params: state.junoParams,
            driftOffset: driftJuno + xyJunoCut
          });
        }
      }

      // Clocked Arpeggiator runs across the active/latched chord!
      if (arpMode !== 'off' && this.lastChordMidis && this.lastChordMidis.length > 0) {
        const arpDiv = state.junoParams.arpRate === '1/4' ? 4 : state.junoParams.arpRate === '1/8' ? 2 : 1;
        if (gStep % arpDiv === 0) {
          const octRange = state.junoParams.arpOctaves ?? 2;
          const pool = [];
          for (let o = 0; o < octRange; o++) {
            for (const m of this.lastChordMidis) {
              pool.push(m + o * 12);
            }
          }
          let noteMidi;
          if (arpMode === 'up') {
            noteMidi = pool[this.arpIndex % pool.length];
          } else if (arpMode === 'down') {
            noteMidi = pool[pool.length - 1 - (this.arpIndex % pool.length)];
          } else if (arpMode === 'updown') {
            const cycle = Math.max(1, pool.length * 2 - 2);
            const pos = this.arpIndex % cycle;
            const idx = pos < pool.length ? pos : cycle - pos;
            noteMidi = pool[idx];
          } else {
            // random / experimental
            noteMidi = pool[Math.floor(Math.random() * pool.length)];
          }
          this.arpIndex++;

          // Subtle rhythmic gate for arpeggio
          const arpGate = base16th * arpDiv * (state.junoParams.arpGate ?? 0.72);
          this.juno.triggerNotes({
            midis: [noteMidi],
            time,
            duration: arpGate,
            velocity: (this.arpIndex % 4 === 1) ? 0.92 : 0.74,
            params: state.junoParams,
            driftOffset: driftJuno + xyJunoCut
          });
        }
      }
    }

    // Queue visual update synced cleanly to audio time
    this.visualQueue.push({
      step: barStep,
      polySteps,
      time,
      bar: this.barCount,
      songIndex: state.songCursor ?? 0
    });
  }

  _startVisualLoop() {
    const tick = () => {
      if (!this.isPlaying || !this.ctx) return;
      const now = this.ctx.currentTime;
      let latest = null;
      while (this.visualQueue.length > 0 && this.visualQueue[0].time <= now) {
        latest = this.visualQueue.shift();
      }
      if (latest && latest.step !== this.currentVisualStep) {
        this.currentVisualStep = latest.step;
        this.currentPolySteps = latest.polySteps;
        this.callbacks.onVisualStep?.(latest.step, latest.polySteps, latest.bar, latest.songIndex);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  /**
   * Instant Offline WAV Bounce using OfflineAudioContext.
   * Renders either the full Song Chain or 4 bars of the active pattern in < 0.4s!
   */
  async exportWav(stateSnapshot) {
    const sampleRate = 44100;
    const bpm = Math.max(40, Math.min(220, stateSnapshot.bpm));
    const base16th = 60 / bpm / 4;
    const swingAmt = (stateSnapshot.swing || 0) * 0.34;

    const barsList =
      stateSnapshot.songMode && stateSnapshot.songChain.length > 0
        ? stateSnapshot.songChain
        : [stateSnapshot.activePattern, stateSnapshot.activePattern, stateSnapshot.activePattern, stateSnapshot.activePattern];

    const totalSteps = barsList.length * 16;
    const tailSec = 2.4; // let reverb & dub delay tail fade cleanly
    const totalSec = totalSteps * base16th + tailSec;

    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const offline = new OfflineCtx(2, Math.ceil(totalSec * sampleRate), sampleRate);

    const fx = createFxBus(offline, { withAnalyser: false });
    fx.updateFx(stateSnapshot.fx, bpm, 0);

    const drums = createDrum808(offline, {
      drumsDest: fx.drumsBus,
      kickDest: fx.kickBus,
      reverbSend: fx.reverbInput,
      delaySend: fx.delayInput
    });
    const tb303 = createTB303(offline, {
      dest: fx.bass303Bus,
      delaySend: fx.delayInput,
      reverbSend: fx.reverbInput
    });
    const juno = createJuno60(offline, {
      dest: fx.junoBus,
      delaySend: fx.delayInput,
      reverbSend: fx.reverbInput
    });

    const anySolo = DRUM_VOICES.some((v) => stateSnapshot.drumParams[v.id]?.solo);
    let t = 0.04;
    let lastChord = null;
    let arpIdx = 0;

    for (let gStep = 0; gStep < totalSteps; gStep++) {
      const barIdx = Math.floor(gStep / 16);
      const patKey = barsList[barIdx] || stateSnapshot.activePattern;
      const pattern = stateSnapshot.patterns[patKey];
      if (!pattern) continue;

      for (const voice of DRUM_VOICES) {
        const vp = stateSnapshot.drumParams[voice.id] || {};
        if (vp.mute || (anySolo && !vp.solo)) continue;
        const len = Math.max(2, Math.min(16, pattern.drumLengths?.[voice.id] ?? 16));
        const val = pattern.drums[voice.id]?.[gStep % len] ?? 0;
        if (val > 0) {
          drums.trigger(voice.id, t, vp, val === 2);
        }
      }

      if (!stateSnapshot.tb303Params.mute) {
        const len303 = Math.max(2, Math.min(16, pattern.tb303Length ?? 16));
        const s303 = pattern.tb303[gStep % len303];
        if (s303 && s303.active) {
          const midi = scaleDegreeToMidi(stateSnapshot.rootNote, stateSnapshot.scale, s303.degree, 2) + (s303.oct || 0) * 12;
          tb303.triggerNote({
            midi,
            time: t,
            stepDur: base16th,
            accent: !!s303.accent,
            slide: !!s303.slide,
            params: stateSnapshot.tb303Params
          });
        }
      }

      if (!stateSnapshot.junoParams.mute) {
        const lenJuno = Math.max(2, Math.min(16, pattern.junoLength ?? 16));
        const sJuno = pattern.juno[gStep % lenJuno];
        const arpMode = stateSnapshot.junoParams.arpMode || 'off';
        if (sJuno && sJuno.active) {
          lastChord = buildScaleChord(
            stateSnapshot.rootNote,
            stateSnapshot.scale,
            sJuno.degree,
            sJuno.chord || stateSnapshot.junoParams.chordMode || 'triad',
            3 + (sJuno.oct || 0)
          );
          if (arpMode === 'off') {
            juno.triggerNotes({
              midis: lastChord,
              time: t,
              duration: base16th * (sJuno.len || 2.5),
              velocity: sJuno.accent ? 1.0 : 0.78,
              params: stateSnapshot.junoParams
            });
          }
        }
        if (arpMode !== 'off' && lastChord) {
          const arpDiv = stateSnapshot.junoParams.arpRate === '1/4' ? 4 : stateSnapshot.junoParams.arpRate === '1/8' ? 2 : 1;
          if (gStep % arpDiv === 0) {
            const octRange = stateSnapshot.junoParams.arpOctaves ?? 2;
            const pool = [];
            for (let o = 0; o < octRange; o++) {
              for (const m of lastChord) pool.push(m + o * 12);
            }
            const noteMidi =
              arpMode === 'down'
                ? pool[pool.length - 1 - (arpIdx % pool.length)]
                : pool[arpIdx % pool.length];
            arpIdx++;
            juno.triggerNotes({
              midis: [noteMidi],
              time: t,
              duration: base16th * arpDiv * (stateSnapshot.junoParams.arpGate ?? 0.72),
              velocity: 0.82,
              params: stateSnapshot.junoParams
            });
          }
        }
      }

      const isEven = gStep % 2 === 0;
      t += isEven ? base16th * (1 + swingAmt) : base16th * (1 - swingAmt);
    }

    const rendered = await offline.startRendering();
    return encodeWav(rendered);
  }
}
