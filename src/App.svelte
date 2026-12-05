<script>
  import { onMount } from 'svelte';
  import { StudioEngine } from './audio/engine.js';
  import { DRUM_VOICES } from './audio/drums808.js';
  import { scaleDegreeToMidi } from './audio/theory.js';
  import {
    PRESETS,
    clonePattern,
    createEmptyPattern,
    evolvePatternInPlace,
    generate303AcidLine,
    generate808Groove,
    generateJunoProgression
  } from './state/presets.js';
  import { AutoDj } from './state/autoDj.js';
  import { decodeStateFromHash, encodeStateToHash } from './state/share.js';

  import TransportBar from './components/TransportBar.svelte';
  import PatternBar from './components/PatternBar.svelte';
  import Drum808 from './components/Drum808.svelte';
  import Synth303 from './components/Synth303.svelte';
  import SynthJuno from './components/SynthJuno.svelte';
  import DjDeck from './components/DjDeck.svelte';
  import VibeMap from './components/party/VibeMap.svelte';
  import MapOverlay from './components/party/MapOverlay.svelte';
  import StartSplash from './components/party/StartSplash.svelte';
  import GuideModal from './components/GuideModal.svelte';

  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const initial = cloneDeep(PRESETS[0]);

  // Core studio reactive state (Svelte 5 runes)
  let activePresetId = $state(initial.id);
  let bpm = $state(initial.bpm);
  let swing = $state(initial.swing);
  let rootNote = $state(initial.rootNote);
  let scale = $state(initial.scale);
  let activePattern = $state('A');
  let queuedPattern = $state(null);
  let songMode = $state(false);
  let songChain = $state([...initial.songChain]);
  let songCursor = $state(0);

  let evolve = $state({
    amount: 0,
    intervalBars: 2,
    lockKick: true,
    lock303: false,
    lockJuno: false
  });
  let anchorSnapshot = $state(null);
  let evolvePulse = $state(false);

  let drumParams = $state(initial.drumParams);
  let tb303Params = $state(initial.tb303Params);
  let junoParams = $state(initial.junoParams);
  let fx = $state(initial.fx);
  let patterns = $state(initial.patterns);

  // Playback & UI state
  let playing = $state(false);
  let currentStep = $state(-1);
  let polySteps = $state({});
  let recEnabled = $state(false);
  let midiStatus = $state('');
  let shareFeedback = $state('');
  let exporting = $state(false);
  let recordingVideo = $state(false);
  let recSeconds = $state(0);
  let guideOpen = $state(false);

  let mediaRecorder = null;
  let displayStream = null;
  let recChunks = [];
  let recTimerId = null;

  let recTimeLabel = $derived(
    `${String(Math.floor(recSeconds / 60)).padStart(2, '0')}:${String(recSeconds % 60).padStart(2, '0')}`
  );

  // Responsive workspace tab ('party' Vibe Map default, 'all' pro studio, or focused machine)
  let viewTab = $state('party'); // 'party' | 'all' | '808' | '303' | 'juno' | 'dj'

  // Party Mode state
  let partyMode = $state('auto'); // 'auto' | 'manual'
  let partyStarted = $state(false);
  let partyBeat = $state(0);
  let partyToast = $state('');
  let partyShowHint = $state(true);
  let fxSignal = $state({ type: '', seq: 0 });
  let holdCandidateId = $state(null);
  let energyValue = $state(0.5);
  let brightnessValue = $state(initial.junoParams?.cutoff ?? 0.5);
  let spaceValue = $state(((initial.fx?.reverbMix ?? 0.4) + (initial.fx?.delayMix ?? 0.35)) * 0.5);
  let buildBarsLeft = $state(0);
  let pendingKickDrop = $state(false);
  let baseReverbMix = initial.fx?.reverbMix ?? 0.42;
  let toastTimerId = null;
  let lastManualInputMs = Date.now();
  let wakeLock = null;

  const autoDj = new AutoDj({
    presets: PRESETS,
    initialPresetId: initial.id,
    phraseBars: 8,
    switchEveryMinutes: 3.5
  });
  let autoDjStatus = $state(autoDj.getStatus(initial.bpm));

  // Live DJ Performance flags mirrored for UI feedback
  let stemKills = $state({ kick: false, drums: false, bass303: false, juno: false });
  let perfState = $state({ fill: false, roll16: false, roll32: false, wash: false, halfTime: false });

  function firePartyToast(text) {
    partyToast = text;
    if (toastTimerId) clearTimeout(toastTimerId);
    toastTimerId = setTimeout(() => {
      partyToast = '';
    }, 640);
  }

  function triggerFxVisual(type) {
    fxSignal = { type, seq: fxSignal.seq + 1 };
  }

  async function acquireWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      if (!wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => {
          wakeLock = null;
        });
      }
    } catch {
      // Ignore unsupported or battery-saver denials
    }
  }

  function applyAutoDjResult(res) {
    autoDjStatus = res;
    if (res.swapToPresetId) {
      loadPreset(res.swapToPresetId, { keepBpm: true, keepFx: true, fromAutoDj: true });
    }
    if (res.step) {
      bpm = res.step.bpm;
      fx.djFilter = res.step.djFilter;
      fx.reverbMix = Math.min(0.92, baseReverbMix + res.step.reverbBoost);
      stemKills.juno = res.step.kills.juno;
      engine.setStemKill('juno', res.step.kills.juno);
      stemKills.bass303 = res.step.kills.bass303;
      engine.setStemKill('bass303', res.step.kills.bass303);
    }
  }

  let currentPattern = $derived(patterns[activePattern]);

  const getStateSnapshot = () => ({
    bpm,
    swing,
    rootNote,
    scale,
    activePattern,
    songMode,
    songChain,
    songCursor,
    evolve,
    drumParams,
    tb303Params,
    junoParams,
    fx,
    patterns
  });

  const engine = new StudioEngine(getStateSnapshot, {
    onVisualStep(step, poly, _bar, sIdx) {
      currentStep = step;
      polySteps = poly;
      if (songMode) songCursor = sIdx;
    },
    onBarBoundary(barCount) {
      // 1. Song Chain progression
      if (songMode && songChain.length > 0) {
        songCursor = (songCursor + 1) % songChain.length;
        activePattern = songChain[songCursor];
      } else if (queuedPattern) {
        // 2. Quantized DJ pattern launch
        activePattern = queuedPattern;
        queuedPattern = null;
      }

      // 3. EVOLVE Live Generative Drift
      if (evolve.amount > 0 && barCount % evolve.intervalBars === 0) {
        if (!anchorSnapshot) {
          anchorSnapshot = clonePattern(patterns[activePattern]);
        }
        evolvePatternInPlace(patterns[activePattern], evolve);
        evolvePulse = true;
        setTimeout(() => (evolvePulse = false), 360);
      }

      // 4. Quantized kick re-drop
      if (pendingKickDrop) {
        pendingKickDrop = false;
        stemKills.kick = false;
        engine.setStemKill('kick', false);
        firePartyToast('DROP!');
        triggerFxVisual('DROP');
      }

      // 5. 2-bar auto Build & Drop
      if (buildBarsLeft > 0) {
        buildBarsLeft -= 1;
        if (buildBarsLeft === 1) {
          perfState.roll16 = false;
          perfState.roll32 = true;
          engine.setPerf('roll16', false);
          engine.setPerf('roll32', true);
          fx.djFilter = 0.44;
        } else if (buildBarsLeft === 0) {
          perfState.roll16 = false;
          perfState.roll32 = false;
          engine.setPerf('roll16', false);
          engine.setPerf('roll32', false);
          fx.djFilter = 0;
          firePartyToast('DROP!');
          triggerFxVisual('DROP');
        }
      }

      // 6. Auto-DJ phrase-aligned transitions
      if (viewTab === 'party') {
        const res = autoDj.onBar(barCount, { bpm });
        applyAutoDjResult(res);
      }
    }
  });

  // Sync audio FX bus whenever FX/BPM/Synth params change
  $effect(() => {
    // Track reactive reads
    void bpm;
    void fx.delayDiv;
    void fx.delayFeedback;
    void fx.delayMix;
    void fx.reverbMix;
    void fx.tapeWarmth;
    void fx.djFilter;
    void fx.djResonance;
    void fx.masterVolume;
    void tb303Params.waveform;
    void tb303Params.drive;
    void tb303Params.volume;
    void tb303Params.delay;
    void junoParams.chorus;
    void junoParams.volume;
    void junoParams.delay;
    void junoParams.reverb;
    engine.syncFx();
  });

  function loadPreset(presetId, { keepBpm = false, keepFx = false, fromAutoDj = false } = {}) {
    const found = PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const copy = cloneDeep(found);
    activePresetId = copy.id;
    if (!keepBpm) bpm = copy.bpm;
    swing = copy.swing;
    rootNote = copy.rootNote;
    scale = copy.scale;
    drumParams = copy.drumParams;
    tb303Params = copy.tb303Params;
    junoParams = copy.junoParams;
    baseReverbMix = copy.fx.reverbMix;
    if (keepFx) {
      fx = {
        ...copy.fx,
        djFilter: fx.djFilter,
        reverbMix: fx.reverbMix
      };
    } else {
      fx = copy.fx;
    }
    patterns = copy.patterns;
    songChain = [...copy.songChain];
    activePattern = 'A';
    queuedPattern = null;
    songCursor = 0;
    anchorSnapshot = null;
    brightnessValue = copy.junoParams?.cutoff ?? 0.5;
    spaceValue = ((copy.fx?.reverbMix ?? 0.4) + (copy.fx?.delayMix ?? 0.35)) * 0.5;
    if (!fromAutoDj) {
      autoDj.syncCurrentPreset(copy.id);
      autoDjStatus = autoDj.getStatus(bpm);
    }
    // Turn EVOLVE on subtly for Evolving Poly preset!
    if (copy.id === 'poly_dub') {
      evolve = { ...evolve, amount: 0.45, intervalBars: 2 };
    }
  }

  function setPartyMode(nextMode) {
    partyMode = nextMode;
    autoDj.setEnabled(nextMode === 'auto');
    autoDjStatus = autoDj.getStatus(bpm);
    if (nextMode === 'manual') {
      lastManualInputMs = Date.now();
    } else {
      holdCandidateId = null;
    }
  }

  function startParty() {
    partyStarted = true;
    partyMode = 'auto';
    autoDj.setEnabled(true);
    if (!playing) {
      engine.start();
      playing = true;
    }
    acquireWakeLock();
  }

  function applyPartyMacros({ energy, brightness }) {
    lastManualInputMs = Date.now();
    partyShowHint = false;
    energyValue = energy;
    brightnessValue = brightness;
    junoParams.cutoff = brightness;
    tb303Params.cutoff = Math.max(0.16, Math.min(0.88, brightness * 0.85));
    if (drumParams.ch) drumParams.ch.probability = 0.45 + energy * 0.55;
    if (drumParams.oh) drumParams.oh.level = 0.22 + energy * 0.55;
    tb303Params.drive = 0.08 + energy * 0.62;
    tb303Params.envMod = 0.24 + energy * 0.64;
    evolve = {
      ...evolve,
      amount: energy > 0.38 ? Number(((energy - 0.38) * 0.68).toFixed(2)) : 0
    };
  }

  function applyPartySpace(val) {
    lastManualInputMs = Date.now();
    spaceValue = val;
    baseReverbMix = Math.min(0.88, val * 1.05);
    fx.reverbMix = baseReverbMix;
    fx.delayMix = Math.min(0.82, val * 0.92);
    junoParams.reverb = Math.min(0.9, val * 1.1);
    junoParams.delay = Math.min(0.85, val * 0.95);
  }

  function handlePartyDrop() {
    lastManualInputMs = Date.now();
    if (!stemKills.kick) {
      stemKills.kick = true;
      engine.setStemKill('kick', true);
      pendingKickDrop = false;
      firePartyToast('KICK OUT');
    } else {
      if (playing) {
        pendingKickDrop = true;
        firePartyToast('DROPPING...');
      } else {
        stemKills.kick = false;
        engine.setStemKill('kick', false);
        firePartyToast('DROP!');
        triggerFxVisual('DROP');
      }
    }
  }

  function handlePartyBuild() {
    lastManualInputMs = Date.now();
    if (!playing) {
      engine.start();
      playing = true;
    }
    buildBarsLeft = 2;
    perfState.roll16 = true;
    engine.setPerf('roll16', true);
    fx.djFilter = 0.24;
    firePartyToast('BUILD');
    triggerFxVisual('BUILD');
  }

  function handlePartyWash(active) {
    lastManualInputMs = Date.now();
    perfState.wash = active;
    engine.setPerf('wash', active);
    if (active) {
      firePartyToast('WASH');
      triggerFxVisual('WASH');
    }
  }

  function handlePartyTapNote(note) {
    lastManualInputMs = Date.now();
    partyShowHint = false;
    const prev = junoParams.liveChord;
    junoParams.liveChord = true;
    handleLiveKey(note.midi, note.degree);
    junoParams.liveChord = prev;
  }

  function handlePartyQueueVibe(presetId) {
    lastManualInputMs = Date.now();
    if (!playing) {
      loadPreset(presetId);
      return;
    }
    if (autoDj.queue(presetId, { short: true })) {
      autoDjStatus = autoDj.getStatus(bpm);
      firePartyToast('MIXING IN');
    }
  }

  function handlePartyFling(presetId) {
    lastManualInputMs = Date.now();
    if (!anchorSnapshot) anchorSnapshot = clonePattern(patterns[activePattern]);
    evolvePatternInPlace(patterns[activePattern], { ...evolve, amount: 0.55 });
    firePartyToast('FLING!');
    triggerFxVisual('FLING');
    if (presetId && presetId !== activePresetId) {
      handlePartyQueueVibe(presetId);
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function togglePlay() {
    if (playing) {
      engine.stop(false);
      playing = false;
    } else {
      engine.start();
      playing = true;
    }
  }

  function stopTransport() {
    engine.stop(true);
    playing = false;
    queuedPattern = null;
    songCursor = 0;
    if (songMode && songChain.length > 0) {
      activePattern = songChain[0];
    }
  }

  function selectPattern(bank) {
    if (playing && !songMode && bank !== activePattern) {
      queuedPattern = bank;
    } else {
      activePattern = bank;
      queuedPattern = null;
    }
  }

  function duplicatePattern() {
    const banks = ['A', 'B', 'C', 'D'];
    const nextBank = banks[(banks.indexOf(activePattern) + 1) % banks.length];
    patterns[nextBank] = clonePattern(patterns[activePattern]);
    if (!playing) activePattern = nextBank;
    else queuedPattern = nextBank;
  }

  function handleLiveKey(midi, deg) {
    engine.playLiveJuno(midi, 0.88, 0.6, deg);
    if (recEnabled && playing && currentStep >= 0) {
      const len = patterns[activePattern].junoLength ?? 16;
      const stepIdx = currentStep % len;
      patterns[activePattern].juno[stepIdx] = {
        ...patterns[activePattern].juno[stepIdx],
        active: true,
        degree: deg % 7,
        oct: deg >= 7 ? 1 : 0,
        chord: junoParams.liveChord ? junoParams.chordMode : 'note'
      };
    }
  }

  async function handleShare() {
    try {
      const hash = await encodeStateToHash(getStateSnapshot());
      window.history.replaceState(null, '', hash);
      await navigator.clipboard?.writeText(window.location.href);
      shareFeedback = 'COPIED ✓';
    } catch {
      shareFeedback = 'URL UPDATED';
    }
    setTimeout(() => (shareFeedback = ''), 2000);
  }

  async function handleExportWav() {
    if (exporting) return;
    exporting = true;
    try {
      const blob = await engine.exportWav(getStateSnapshot());
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `808-studio-${activePresetId}-${bpm}bpm.wav`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      exporting = false;
    }
  }

  function stopVideoRecording() {
    if (recTimerId) {
      clearInterval(recTimerId);
      recTimerId = null;
    }
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
    if (displayStream) {
      for (const track of displayStream.getTracks()) track.stop();
      displayStream = null;
    }
    recordingVideo = false;
  }

  async function handleToggleRecVideo() {
    if (recordingVideo) {
      stopVideoRecording();
      return;
    }
    try {
      const audioStream = engine.getAudioStream();
      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 30, max: 30 },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false,
        preferCurrentTab: true
      });

      const videoTrack = displayStream.getVideoTracks()[0];
      videoTrack.onended = () => stopVideoRecording();

      const combined = new MediaStream([
        videoTrack,
        ...(audioStream ? audioStream.getAudioTracks() : [])
      ]);

      const candidates = [
        { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/mp4', ext: 'mp4' },
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' }
      ];
      const chosen = candidates.find((c) => MediaRecorder.isTypeSupported(c.mime)) || { mime: '', ext: 'webm' };

      recChunks = [];
      mediaRecorder = new MediaRecorder(combined, {
        ...(chosen.mime ? { mimeType: chosen.mime } : {}),
        videoBitsPerSecond: 1_100_000,
        audioBitsPerSecond: 128_000
      });

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recChunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(recChunks, { type: chosen.mime || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `808-studio-live-${activePresetId}-${bpm}bpm.${chosen.ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        recChunks = [];
      };

      recSeconds = 0;
      recordingVideo = true;
      mediaRecorder.start(500);
      recTimerId = setInterval(() => {
        recSeconds++;
      }, 1000);
    } catch (err) {
      console.warn('Video recording cancelled or unsupported:', err);
      stopVideoRecording();
    }
  }

  // QWERTY Jam Keys + Spacebar transport + Web MIDI auto-connect + Hash restore
  onMount(() => {
    // Keep Easy Vibe Mode welcoming on first open for both desktop & mobile

    // Restore shared groove from URL hash if present
    if (window.location.hash.length > 4) {
      decodeStateFromHash(window.location.hash).then((data) => {
        if (!data) return;
        bpm = data.bpm ?? bpm;
        swing = data.swing ?? swing;
        rootNote = data.rootNote ?? rootNote;
        scale = data.scale ?? scale;
        activePattern = data.activePattern ?? 'A';
        songMode = !!data.songMode;
        if (Array.isArray(data.songChain)) songChain = data.songChain;
        if (data.evolve) evolve = data.evolve;
        if (data.drumParams) drumParams = data.drumParams;
        if (data.tb303Params) tb303Params = data.tb303Params;
        if (data.junoParams) junoParams = data.junoParams;
        if (data.fx) fx = data.fx;
        if (data.patterns) patterns = data.patterns;
      });
    }

    // Web MIDI API support (plug in any USB MIDI keyboard/controller!)
    if (navigator.requestMIDIAccess) {
      navigator.requestMIDIAccess().then((access) => {
        const bindInputs = () => {
          let count = 0;
          for (const input of access.inputs.values()) {
            count++;
            input.onmidimessage = (msg) => {
              const [status, note, velocity] = msg.data;
              const cmd = status & 0xf0;
              if (cmd === 0x90 && velocity > 0) {
                engine.playLiveJuno(note, velocity / 127, 0.45);
              }
            };
          }
          midiStatus = count > 0 ? `MIDI (${count})` : '';
        };
        bindInputs();
        access.onstatechange = bindInputs;
      }).catch(() => {});
    }

    // Keyboard handler: Party shortcuts when on Vibe Map, QWERTY jam keys in Pro Studio
    const keyMap = ['z', 'x', 'c', 'v', 'b', 'n', 'm', 'a', 's', 'd', 'f', 'g', 'h', 'j'];
    const onKeyDown = (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.repeat) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (viewTab === 'party' && !partyStarted) {
          startParty();
        } else {
          togglePlay();
        }
        return;
      }

      if (viewTab === 'party') {
        if (e.code === 'Tab') {
          e.preventDefault();
          setPartyMode(partyMode === 'auto' ? 'manual' : 'auto');
          return;
        }
        const k = e.key.toLowerCase();
        if (!e.metaKey && !e.ctrlKey && !e.altKey) {
          if (k === 'f') {
            toggleFullscreen();
            return;
          }
          if (k === 'd') {
            if (partyMode === 'auto') setPartyMode('manual');
            handlePartyDrop();
            return;
          }
          if (k === 'b') {
            if (partyMode === 'auto') setPartyMode('manual');
            handlePartyBuild();
            return;
          }
          if (k === 'w') {
            if (partyMode === 'auto') setPartyMode('manual');
            handlePartyWash(true);
            return;
          }
        }
        return;
      }

      const idx = keyMap.indexOf(e.key.toLowerCase());
      if (idx !== -1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const midi = scaleDegreeToMidi(rootNote, scale, idx, 3);
        handleLiveKey(midi, idx);
      }
    };

    const onKeyUp = (e) => {
      if (viewTab === 'party' && e.key.toLowerCase() === 'w') {
        handlePartyWash(false);
      }
    };

    const onVisibility = () => {
      if (!document.hidden && playing && viewTab === 'party') {
        acquireWakeLock();
      }
    };

    // 3-minute idle fallback from Manual -> Auto so the party never stalls
    const idleTimerId = setInterval(() => {
      if (viewTab === 'party' && partyMode === 'manual' && Date.now() - lastManualInputMs >= 180_000) {
        setPartyMode('auto');
        firePartyToast('BACK TO AUTO');
      }
    }, 10_000);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(idleTimerId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisibility);
      wakeLock?.release?.().catch(() => {});
      engine.stop(true);
    };
  });
</script>

{#if viewTab === 'party'}
  <div class="party-shell" style="--beat: {partyBeat.toFixed(3)}">
    <VibeMap
      mode={partyMode}
      {playing}
      {bpm}
      {rootNote}
      {scale}
      {activePresetId}
      {autoDjStatus}
      {spaceValue}
      {fxSignal}
      washActive={perfState.wash}
      getAnalyser={() => engine.getAnalyser()}
      onTakeControl={() => setPartyMode('manual')}
      onQueueVibe={handlePartyQueueVibe}
      onMacrosChange={applyPartyMacros}
      onSpaceChange={applyPartySpace}
      onTapNote={handlePartyTapNote}
      onFlingSurprise={handlePartyFling}
      onHoldChange={(id) => (holdCandidateId = id)}
      onBeatUpdate={(b) => (partyBeat = b)}
    />
    <div class="party-grain"></div>
    <MapOverlay
      mode={partyMode}
      {playing}
      {bpm}
      {rootNote}
      {scale}
      {activePresetId}
      {autoDjStatus}
      {holdCandidateId}
      {energyValue}
      {brightnessValue}
      {spaceValue}
      kickOut={stemKills.kick}
      washActive={perfState.wash}
      buildActive={buildBarsLeft > 0}
      toastText={partyToast}
      showHint={partyShowHint && partyStarted}
      onSetMode={setPartyMode}
      onTogglePlay={() => {
        if (!partyStarted) startParty();
        else togglePlay();
      }}
      onTriggerDrop={handlePartyDrop}
      onTriggerBuild={handlePartyBuild}
      onSetWash={handlePartyWash}
      onMixNextNow={() => {
        if (!playing) startParty();
        const target = autoDjStatus?.nextPresetId;
        if (target && target !== activePresetId) {
          handlePartyQueueVibe(target);
        }
      }}
      onOpenStudio={() => {
        partyStarted = true;
        viewTab = 'all';
      }}
      onOpenGuide={() => (guideOpen = true)}
      onToggleFullscreen={toggleFullscreen}
    />
    {#if !partyStarted}
      <StartSplash
        onStartParty={startParty}
        onOpenStudio={() => {
          partyStarted = true;
          viewTab = 'all';
        }}
      />
    {/if}
  </div>
{:else}
<div class="studio-app">
  <TransportBar
    {playing}
    {bpm}
    {swing}
    {rootNote}
    {scale}
    {activePresetId}
    {midiStatus}
    {shareFeedback}
    {exporting}
    {recordingVideo}
    {recTimeLabel}
    getAnalyser={() => engine.getAnalyser()}
    onTogglePlay={togglePlay}
    onStop={stopTransport}
    onChangeBpm={(v) => (bpm = v)}
    onChangeSwing={(v) => (swing = v)}
    onChangeRoot={(v) => (rootNote = v)}
    onChangeScale={(v) => (scale = v)}
    onSelectPreset={loadPreset}
    onNudge={(delta) => engine.setPerf('nudgeBpm', delta)}
    onShare={handleShare}
    onExportWav={handleExportWav}
    onToggleRecVideo={handleToggleRecVideo}
    onOpenGuide={() => (guideOpen = true)}
  />

  <main class="studio-main">
    <!-- View Switcher Bar + Pattern / Song / EVOLVE Strip -->
    <div class="top-rack">
      <div class="view-tabs" role="tablist" aria-label="Studio Rack View">
        <button class="tab-btn easy-tab" onclick={() => (viewTab = 'party')} type="button">✦ PARTY</button>
        <button class="tab-btn" class:active={viewTab === 'all'} onclick={() => (viewTab = 'all')} type="button">PRO STUDIO</button>
        <button class="tab-btn" class:active={viewTab === '808'} onclick={() => (viewTab = '808')} type="button">TR-808</button>
        <button class="tab-btn" class:active={viewTab === '303'} onclick={() => (viewTab = '303')} type="button">TB-303</button>
        <button class="tab-btn" class:active={viewTab === 'juno'} onclick={() => (viewTab = 'juno')} type="button">JUNO-60</button>
        <button class="tab-btn" class:active={viewTab === 'dj'} onclick={() => (viewTab = 'dj')} type="button">DJ FX</button>
      </div>

      <PatternBar
        {activePattern}
        {queuedPattern}
        {songMode}
        {songChain}
        {songCursor}
        {evolve}
        hasAnchor={!!anchorSnapshot}
        {evolvePulse}
        onSelectPattern={selectPattern}
        onDuplicatePattern={duplicatePattern}
        onToggleSongMode={() => {
          songMode = !songMode;
          if (songMode && songChain.length > 0) {
            songCursor = 0;
            activePattern = songChain[0];
          }
        }}
        onAddSongBar={(b) => {
          if (songChain.length < 16) songChain = [...songChain, b];
        }}
        onRemoveSongBar={(idx) => {
          if (songChain.length > 1) songChain = songChain.filter((_, i) => i !== idx);
        }}
        onUpdateEvolve={(next) => (evolve = next)}
        onMutateNow={() => {
          if (!anchorSnapshot) anchorSnapshot = clonePattern(patterns[activePattern]);
          evolvePatternInPlace(patterns[activePattern], { ...evolve, amount: Math.max(0.45, evolve.amount) });
          evolvePulse = true;
          setTimeout(() => (evolvePulse = false), 360);
        }}
        onSaveAnchor={() => {
          anchorSnapshot = clonePattern(patterns[activePattern]);
        }}
        onRevertAnchor={() => {
          if (anchorSnapshot) {
            patterns[activePattern] = clonePattern(anchorSnapshot);
          }
        }}
      />
    </div>

    <!-- Rack Modules -->
    <div class="rack-stack">
      {#if viewTab === 'all' || viewTab === 'dj'}
        <DjDeck
          {fx}
          {stemKills}
          {perfState}
          onUpdateFx={(k, v) => (fx[k] = v)}
          onSetPerf={(k, v) => {
            perfState[k] = v;
            engine.setPerf(k, v);
          }}
          onToggleStemKill={(stem) => {
            stemKills[stem] = !stemKills[stem];
            engine.setStemKill(stem, stemKills[stem]);
          }}
          onXyChange={({ active, x, y, target }) => {
            engine.setPerf('xyActive', active);
            engine.setPerf('xyX', x);
            engine.setPerf('xyY', y);
            engine.setPerf('xyTarget', target);
          }}
        />
      {/if}

      {#if viewTab === 'all' || viewTab === '808'}
        <Drum808
          pattern={currentPattern}
          {drumParams}
          {currentStep}
          {polySteps}
          onToggleStep={(voiceId, stepIdx, val) => {
            patterns[activePattern].drums[voiceId][stepIdx] = val;
          }}
          onUpdateVoiceParam={(voiceId, key, val) => {
            drumParams[voiceId][key] = val;
          }}
          onUpdateVoiceLength={(voiceId, len) => {
            patterns[activePattern].drumLengths[voiceId] = len;
          }}
          onAudition={(voiceId, accent) => engine.auditionDrum(voiceId, accent)}
          onGenerate={(style) => {
            patterns[activePattern].drums = generate808Groove(style);
          }}
          onClearDrums={() => {
            for (const v of DRUM_VOICES) {
              patterns[activePattern].drums[v.id] = Array(16).fill(0);
            }
          }}
        />
      {/if}

      {#if viewTab === 'all' || viewTab === '303'}
        <Synth303
          pattern={currentPattern}
          params={tb303Params}
          {rootNote}
          {scale}
          activeStep={polySteps.tb303 ?? currentStep}
          {playing}
          onUpdateParam={(k, v) => (tb303Params[k] = v)}
          onUpdateStep={(idx, next) => (patterns[activePattern].tb303[idx] = next)}
          onUpdateLength={(len) => (patterns[activePattern].tb303Length = len)}
          onGenerateAcid={() => {
            patterns[activePattern].tb303 = generate303AcidLine(0.68);
          }}
          onClear303={() => {
            patterns[activePattern].tb303 = createEmptyPattern().tb303;
          }}
          onAuditionNote={(midi, acc, sld) => engine.playLive303(midi, acc, sld)}
        />
      {/if}

      {#if viewTab === 'all' || viewTab === 'juno'}
        <SynthJuno
          pattern={currentPattern}
          params={junoParams}
          {rootNote}
          {scale}
          activeStep={polySteps.juno ?? currentStep}
          {playing}
          {recEnabled}
          onUpdateParam={(k, v) => (junoParams[k] = v)}
          onUpdateStep={(idx, next) => (patterns[activePattern].juno[idx] = next)}
          onUpdateLength={(len) => (patterns[activePattern].junoLength = len)}
          onGenerateProg={() => {
            patterns[activePattern].juno = generateJunoProgression();
          }}
          onClearJuno={() => {
            patterns[activePattern].juno = createEmptyPattern().juno;
          }}
          onToggleRec={() => (recEnabled = !recEnabled)}
          onLiveKey={handleLiveKey}
        />
      {/if}
    </div>
  </main>

  <!-- Sticky Mobile Thumb Dock -->
  <nav class="mobile-dock" aria-label="Mobile Machine Switcher">
    <button onclick={() => (viewTab = 'party')} type="button">
      <span class="dock-dot" style="background: var(--c-yellow)"></span>PARTY
    </button>
    <button class:active={viewTab === '808'} onclick={() => (viewTab = '808')} type="button">
      <span class="dock-dot" style="background: var(--c-orange)"></span>808
    </button>
    <button class:active={viewTab === '303'} onclick={() => (viewTab = '303')} type="button">
      <span class="dock-dot" style="background: var(--c-acid)"></span>303
    </button>
    <button class:active={viewTab === 'juno'} onclick={() => (viewTab = 'juno')} type="button">
      <span class="dock-dot" style="background: var(--c-cyan)"></span>JUNO
    </button>
    <button class:active={viewTab === 'dj'} onclick={() => (viewTab = 'dj')} type="button">
      <span class="dock-dot" style="background: var(--c-magenta)"></span>DJ FX
    </button>
  </nav>
</div>
{/if}

<GuideModal
  open={guideOpen}
  mode={viewTab === 'party' ? 'party' : 'studio'}
  onClose={() => (guideOpen = false)}
  onTryParty={() => (viewTab = 'party')}
  onOpenStudio={() => {
    partyStarted = true;
    viewTab = 'all';
  }}
  onLoadTycho={() => {
    loadPreset('coastline');
    if (!playing) startParty();
  }}
/>

<style>
  .studio-app {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    padding-bottom: 40px;
  }

  .studio-main {
    width: 100%;
    max-width: 1440px;
    margin: 0 auto;
    padding: 12px 16px 32px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .top-rack {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .view-tabs {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .tab-btn {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    padding: 6px 13px;
    background: var(--bg-panel);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    border-radius: 8px;
  }

  .tab-btn.active {
    background: rgba(0, 229, 255, 0.14);
    border-color: var(--c-cyan);
    color: var(--c-cyan);
    box-shadow: 0 0 14px rgba(0, 229, 255, 0.22);
  }

  .tab-btn.easy-tab {
    background: linear-gradient(135deg, rgba(255, 140, 26, 0.16), rgba(255, 46, 151, 0.14));
    border-color: rgba(255, 140, 26, 0.5);
    color: #ffd426;
  }

  .tab-btn.easy-tab:hover {
    box-shadow: 0 0 16px rgba(255, 140, 26, 0.28);
  }

  .rack-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .mobile-dock {
    display: none;
  }

  @media (max-width: 768px) {
    .studio-app {
      padding-bottom: 76px;
    }

    .studio-main {
      padding: 10px 8px 20px;
    }

    .view-tabs {
      display: none;
    }

    .mobile-dock {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 50;
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 4px;
      padding: 8px 8px calc(8px + env(safe-area-inset-bottom, 0px));
      background: rgba(9, 11, 18, 0.94);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-top: 1px solid var(--border-mid);
    }

    .mobile-dock button {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 7px 4px;
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 800;
      background: transparent;
      border: 1px solid transparent;
      color: var(--text-secondary);
      border-radius: 8px;
    }

    .mobile-dock button.active {
      background: rgba(0, 229, 255, 0.14);
      border-color: rgba(0, 229, 255, 0.5);
      color: #ffffff;
    }

    .dock-dot {
      width: 16px;
      height: 3px;
      border-radius: 99px;
    }
  }
</style>
