<script>
  import Scope from './Scope.svelte';
  import { NOTE_NAMES, SCALES } from '../audio/theory.js';
  import { PRESETS } from '../state/presets.js';

  let {
    playing = false,
    bpm = 127,
    swing = 0.08,
    rootNote = 5,
    scale = 'minor',
    activePresetId = 'planet_rock',
    midiStatus = '',
    shareFeedback = '',
    exporting = false,
    recordingVideo = false,
    recTimeLabel = '00:00',
    getAnalyser,
    onTogglePlay,
    onStop,
    onChangeBpm,
    onChangeSwing,
    onChangeRoot,
    onChangeScale,
    onSelectPreset,
    onNudge,
    onShare,
    onExportWav,
    onToggleRecVideo,
    onOpenGuide
  } = $props();

  // Tap Tempo state
  let tapTimes = [];
  function handleTap() {
    const now = performance.now();
    if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > 2000) {
      tapTimes = [];
    }
    tapTimes.push(now);
    if (tapTimes.length > 5) tapTimes.shift();
    if (tapTimes.length >= 2) {
      let sum = 0;
      for (let i = 1; i < tapTimes.length; i++) sum += tapTimes[i] - tapTimes[i - 1];
      const avgMs = sum / (tapTimes.length - 1);
      const nextBpm = Math.max(55, Math.min(200, Math.round(60000 / avgMs)));
      onChangeBpm?.(nextBpm);
    }
  }
</script>

<header class="transport">
  <div class="brand">
    <div class="logo-bars" aria-hidden="true">
      <span style="background: var(--c-red)"></span>
      <span style="background: var(--c-orange)"></span>
      <span style="background: var(--c-yellow)"></span>
      <span style="background: var(--c-cream)"></span>
    </div>
    <div class="brand-text">
      <span class="brand-main">808</span>
      <span class="brand-sub">// STUDIO</span>
    </div>
  </div>

  <!-- Core Playback -->
  <div class="transport-group play-group">
    <button
      class="play-btn"
      class:playing
      onclick={onTogglePlay}
      title="Play / Pause (Space)"
      type="button"
    >
      <span class="led" class:on={playing}></span>
      {playing ? 'PAUSE' : 'PLAY'}
    </button>
    <button class="stop-btn" onclick={onStop} title="Stop & Reset to Beat 1" type="button">
      ■
    </button>
  </div>

  <!-- BPM + DJ Nudge + Tap + Swing -->
  <div class="transport-group tempo-group">
    <div class="bpm-box">
      <button
        class="nudge-btn"
        onpointerdown={() => onNudge?.(-3)}
        onpointerup={() => onNudge?.(0)}
        onpointerleave={() => onNudge?.(0)}
        title="Hold to DJ pitch bend slower (-3 BPM)"
        type="button"
      >−</button>
      <label class="bpm-readout">
        <input
          type="number"
          min="50"
          max="210"
          value={bpm}
          oninput={(e) => onChangeBpm?.(Math.max(50, Math.min(210, Number(e.currentTarget.value) || 120)))}
        />
        <span>BPM</span>
      </label>
      <button
        class="nudge-btn"
        onpointerdown={() => onNudge?.(3)}
        onpointerup={() => onNudge?.(0)}
        onpointerleave={() => onNudge?.(0)}
        title="Hold to DJ pitch bend faster (+3 BPM)"
        type="button"
      >+</button>
    </div>

    <button class="pill-btn tap-btn" onclick={handleTap} title="Tap Tempo" type="button">TAP</button>

    <label class="swing-box" title="Groove Swing / Shuffle">
      <span class="mini-lbl">SWING {Math.round(swing * 100)}%</span>
      <input
        type="range"
        min="0"
        max="0.65"
        step="0.01"
        value={swing}
        oninput={(e) => onChangeSwing?.(Number(e.currentTarget.value))}
      />
    </label>
  </div>

  <!-- Key / Scale & Presets -->
  <div class="transport-group music-group">
    <div class="select-pair">
      <select
        aria-label="Root Key"
        value={rootNote}
        onchange={(e) => onChangeRoot?.(Number(e.currentTarget.value))}
      >
        {#each NOTE_NAMES as n, idx}
          <option value={idx}>{n}</option>
        {/each}
      </select>
      <select
        aria-label="Musical Scale"
        value={scale}
        onchange={(e) => onChangeScale?.(e.currentTarget.value)}
      >
        {#each Object.entries(SCALES) as [k, s]}
          <option value={k}>{s.name}</option>
        {/each}
      </select>
    </div>

    <select
      class="preset-select"
      aria-label="Load Preset Groove"
      value={activePresetId}
      onchange={(e) => onSelectPreset?.(e.currentTarget.value)}
    >
      {#each PRESETS as preset}
        <option value={preset.id}>{preset.name} ({preset.tag})</option>
      {/each}
    </select>
  </div>

  <!-- Scope + Share + WAV Bounce -->
  <div class="transport-group right-group">
    <Scope {getAnalyser} {playing} />

    <div class="action-btns">
      {#if midiStatus}
        <span class="midi-pill" title="Web MIDI connected">{midiStatus}</span>
      {/if}
      <button class="pill-btn" class:active={!!shareFeedback} onclick={onShare} type="button" title="Copy shareable URL with your full song">
        {shareFeedback || 'SHARE'}
      </button>
      <button
        class="pill-btn wav-btn"
        onclick={onExportWav}
        disabled={exporting}
        type="button"
        title="Render high-quality stereo WAV file"
      >
        {exporting ? 'RENDER…' : 'WAV ↓'}
      </button>
      <button
        class="pill-btn rec-vid-btn"
        class:active-red={recordingVideo}
        onclick={onToggleRecVideo}
        type="button"
        title="Record live tab video + direct stereo studio audio (zero mic noise)"
      >
        {recordingVideo ? `■ ${recTimeLabel}` : '● REC VID'}
      </button>
      <button
        class="pill-btn guide-btn"
        onclick={onOpenGuide}
        type="button"
        title="Quick-Start Guide & Keyboard Shortcuts"
      >
        ?
      </button>
    </div>
  </div>
</header>

<style>
  .transport {
    position: sticky;
    top: 0;
    z-index: 40;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 14px;
    padding: 10px 16px;
    background: rgba(9, 11, 18, 0.9);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--border-mid);
    box-shadow: 0 8px 28px rgba(0, 0, 0, 0.55);
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .logo-bars {
    display: grid;
    grid-template-columns: repeat(4, 5px);
    gap: 2px;
    height: 22px;
    align-items: end;
  }

  .logo-bars span {
    display: block;
    width: 5px;
    border-radius: 2px;
  }
  .logo-bars span:nth-child(1) { height: 22px; }
  .logo-bars span:nth-child(2) { height: 17px; }
  .logo-bars span:nth-child(3) { height: 13px; }
  .logo-bars span:nth-child(4) { height: 9px; }

  .brand-text {
    display: flex;
    align-items: baseline;
    gap: 4px;
    line-height: 1;
  }

  .brand-main {
    font-family: var(--font-mono);
    font-size: 20px;
    font-weight: 800;
    letter-spacing: -0.04em;
    color: var(--text-primary);
  }

  .brand-sub {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
    color: var(--c-cyan);
    letter-spacing: 0.1em;
  }

  .transport-group {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .play-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.08em;
    background: linear-gradient(180deg, #24293d, #161926);
    border: 1px solid var(--border-mid);
    border-radius: 8px;
  }

  .play-btn.playing {
    background: linear-gradient(180deg, rgba(0, 229, 255, 0.25), rgba(0, 145, 190, 0.2));
    border-color: var(--c-cyan);
    color: var(--c-cyan);
    box-shadow: 0 0 16px rgba(0, 229, 255, 0.3);
  }

  .led {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #334155;
    transition: background 0.12s ease, box-shadow 0.12s ease;
  }

  .led.on {
    background: var(--c-cyan);
    box-shadow: 0 0 8px var(--c-cyan);
  }

  .stop-btn {
    padding: 8px 12px;
    font-size: 12px;
    background: var(--bg-recess);
    border-radius: 8px;
    color: var(--text-secondary);
  }
  .stop-btn:hover {
    color: var(--c-red);
    border-color: var(--c-red);
  }

  .bpm-box {
    display: flex;
    align-items: center;
    background: var(--bg-recess);
    border: 1px solid var(--border-mid);
    border-radius: 8px;
    overflow: hidden;
  }

  .nudge-btn {
    border: none;
    border-radius: 0;
    background: transparent;
    padding: 6px 8px;
    font-family: var(--font-mono);
    font-weight: 800;
    font-size: 13px;
    color: var(--text-secondary);
  }
  .nudge-btn:hover {
    background: rgba(0, 229, 255, 0.12);
    color: var(--c-cyan);
  }

  .bpm-readout {
    display: flex;
    align-items: baseline;
    gap: 3px;
    padding: 0 6px;
  }

  .bpm-readout input {
    width: 44px;
    border: none;
    background: transparent;
    text-align: center;
    font-family: var(--font-mono);
    font-size: 15px;
    font-weight: 800;
    color: var(--c-orange);
    padding: 4px 0;
    -moz-appearance: textfield;
  }
  .bpm-readout input::-webkit-inner-spin-button,
  .bpm-readout input::-webkit-outer-spin-button {
    -webkit-appearance: none;
  }

  .bpm-readout span {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    color: var(--text-muted);
  }

  .swing-box {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 82px;
  }

  .mini-lbl {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    color: var(--text-secondary);
    letter-spacing: 0.05em;
  }

  .swing-box input[type='range'] {
    width: 100%;
    height: 4px;
    accent-color: var(--c-cyan);
    cursor: pointer;
    margin: 0;
  }

  .select-pair {
    display: flex;
    gap: 4px;
  }

  .preset-select {
    max-width: 220px;
    height: 30px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    border-color: rgba(255, 140, 26, 0.4);
    color: var(--c-cream);
  }

  .action-btns {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .wav-btn {
    border-color: rgba(200, 255, 0, 0.4);
    color: var(--c-acid);
  }

  .rec-vid-btn {
    border-color: rgba(255, 59, 48, 0.45);
    color: #ff6961;
  }

  .midi-pill {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    padding: 3px 6px;
    border-radius: 999px;
    background: rgba(16, 185, 129, 0.16);
    border: 1px solid var(--c-emerald);
    color: var(--c-emerald);
  }

  @media (max-width: 860px) {
    .transport {
      padding: 8px 10px;
      gap: 8px;
    }
    .swing-box {
      display: none;
    }
    .preset-select {
      max-width: 135px;
    }
  }
</style>
