<script>
  // TR-808 Rhythm Composer — 10 pure synthesized voices, click-and-drag painting, Accent, Polymetric lengths, & Per-Voice Analog Inspector
  import Knob from './Knob.svelte';
  import { DRUM_VOICES } from '../audio/drums808.js';

  let {
    pattern,
    drumParams,
    currentStep = -1,
    polySteps = {},
    onToggleStep,
    onUpdateVoiceParam,
    onUpdateVoiceLength,
    onAudition,
    onGenerate,
    onClearDrums
  } = $props();

  let selectedVoiceId = $state('bd');
  let brushMode = $state(1); // 1 = NORMAL hit, 2 = ACCENT hit
  let painting = $state(false);
  let paintValue = $state(1);

  let selectedVoice = $derived(DRUM_VOICES.find((v) => v.id === selectedVoiceId) || DRUM_VOICES[0]);
  let selParams = $derived(drumParams[selectedVoiceId] || {});
  let selLen = $derived(pattern.drumLengths?.[selectedVoiceId] ?? 16);

  function stepGroupColor(i) {
    if (i < 4) return 'var(--c-red)';
    if (i < 8) return 'var(--c-orange)';
    if (i < 12) return 'var(--c-yellow)';
    return 'var(--c-cream)';
  }

  function startPaint(e, voiceId, stepIdx) {
    e.preventDefault();
    selectedVoiceId = voiceId;
    const isAccent = e.shiftKey || e.button === 2 || brushMode === 2;
    const cur = pattern.drums[voiceId][stepIdx];
    const targetVal = isAccent ? (cur === 2 ? 0 : 2) : (cur > 0 ? 0 : 1);
    paintValue = targetVal;
    painting = true;
    onToggleStep?.(voiceId, stepIdx, targetVal);
    if (targetVal > 0) onAudition?.(voiceId, targetVal === 2);
  }

  function enterPaint(voiceId, stepIdx) {
    if (!painting) return;
    if (pattern.drums[voiceId][stepIdx] !== paintValue) {
      onToggleStep?.(voiceId, stepIdx, paintValue);
    }
  }

  function stopPaint() {
    painting = false;
  }

  function randomizePolyLengths() {
    const polyMap = { bd: 16, sd: 16, cp: 16, ch: 15, oh: 12, cy: 16, cb: 7, rs: 11, lt: 9, ht: 13 };
    for (const [id, len] of Object.entries(polyMap)) {
      onUpdateVoiceLength?.(id, len);
    }
  }

  function resetLengths() {
    for (const v of DRUM_VOICES) {
      onUpdateVoiceLength?.(v.id, 16);
    }
  }
</script>

<svelte:window onpointerup={stopPaint} onpointercancel={stopPaint} />

<section class="panel-card drum-panel">
  <div class="panel-header">
    <div class="panel-title-wrap">
      <h2 class="machine-title">TR-808 <span class="sub">RHYTHM COMPOSER</span></h2>
      <span class="badge" style="color: var(--c-orange)">1980 ANALOG</span>
    </div>

    <div class="header-tools">
      <div class="brush-toggle" role="group" aria-label="Step Brush">
        <button
          class="pill-btn"
          class:active={brushMode === 1}
          onclick={() => (brushMode = 1)}
          type="button"
        >
          HIT
        </button>
        <button
          class="pill-btn"
          class:active-red={brushMode === 2}
          onclick={() => (brushMode = 2)}
          title="Paint Accented Steps (or Shift+Click / Right-Click)"
          type="button"
        >
          ACCENT
        </button>
      </div>

      <button class="pill-btn" onclick={() => onGenerate?.('electro')} type="button">✦ ELECTRO</button>
      <button class="pill-btn" onclick={() => onGenerate?.('acid')} type="button">✦ ACID</button>
      <button class="pill-btn" onclick={randomizePolyLengths} title="Set polymetric step lengths (15, 12, 11, 9, 7) for evolving grooves!" type="button">∞ POLY</button>
      <button class="pill-btn" onclick={resetLengths} title="Reset all tracks to 16 steps" type="button">16</button>
      <button class="pill-btn" onclick={onClearDrums} type="button">CLR</button>
    </div>
  </div>

  <!-- Selected Voice Analog Circuit Strip -->
  <div class="inspector-strip" style="--voice-color: {selectedVoice.color}">
    <div class="inspector-id">
      <button
        class="audition-pad"
        onclick={() => onAudition?.(selectedVoiceId, brushMode === 2)}
        type="button"
        title="Tap to audition {selectedVoice.fullName}"
      >
        <span class="pad-code">{selectedVoice.name}</span>
        <span class="pad-name">{selectedVoice.fullName}</span>
      </button>

      <div class="ms-col">
        <button
          class="pill-btn micro"
          class:active-red={selParams.mute}
          onclick={() => onUpdateVoiceParam?.(selectedVoiceId, 'mute', !selParams.mute)}
          type="button"
        >MUTE</button>
        <button
          class="pill-btn micro"
          class:active={selParams.solo}
          onclick={() => onUpdateVoiceParam?.(selectedVoiceId, 'solo', !selParams.solo)}
          type="button"
        >SOLO</button>
      </div>
    </div>

    <div class="knob-row">
      <Knob label="LEVEL" value={selParams.level ?? 0.8} color={selectedVoice.color} defaultValue={0.8} onchange={(v) => onUpdateVoiceParam?.(selectedVoiceId, 'level', v)} />
      <Knob label="TUNE" value={selParams.tune ?? 0.5} color={selectedVoice.color} defaultValue={0.5} onchange={(v) => onUpdateVoiceParam?.(selectedVoiceId, 'tune', v)} />
      <Knob label="DECAY" value={selParams.decay ?? 0.5} color={selectedVoice.color} defaultValue={0.5} onchange={(v) => onUpdateVoiceParam?.(selectedVoiceId, 'decay', v)} />
      <Knob label="TONE" value={selParams.tone ?? 0.5} color={selectedVoice.color} defaultValue={0.5} onchange={(v) => onUpdateVoiceParam?.(selectedVoiceId, 'tone', v)} />
      <Knob label="PAN" value={selParams.pan ?? 0} min={-1} max={1} defaultValue={0} bipolar color="#00e5ff" onchange={(v) => onUpdateVoiceParam?.(selectedVoiceId, 'pan', v)} />
      <Knob label="REV" value={selParams.reverb ?? 0.15} color="#a855f7" defaultValue={0.15} onchange={(v) => onUpdateVoiceParam?.(selectedVoiceId, 'reverb', v)} />
      <Knob label="DEL" value={selParams.delay ?? 0.1} color="#00e5ff" defaultValue={0.1} onchange={(v) => onUpdateVoiceParam?.(selectedVoiceId, 'delay', v)} />
      <Knob
        label="PROB"
        value={selParams.probability ?? 1}
        min={0.1}
        max={1}
        defaultValue={1}
        color="#c8ff00"
        format={(v) => `${Math.round(v * 100)}%`}
        onchange={(v) => onUpdateVoiceParam?.(selectedVoiceId, 'probability', v)}
      />
      <Knob
        label="STEPS"
        value={selLen}
        min={2}
        max={16}
        step={1}
        defaultValue={16}
        color="#ff2e97"
        format={(v) => `${Math.round(v)}`}
        onchange={(v) => onUpdateVoiceLength?.(selectedVoiceId, Math.round(v))}
      />
    </div>
  </div>

  <!-- 16-Step Matrix Grid (Horizontally scrollable on narrow phones) -->
  <div class="grid-scroll">
    <div class="matrix">
      <!-- Beat Header Row -->
      <div class="matrix-row header-row">
        <div class="voice-col-head">VOICE</div>
        {#each Array(16) as _, i}
          <div
            class="step-num"
            class:now={currentStep === i}
            class:group-gap={i > 0 && i % 4 === 0}
            style="--grp: {stepGroupColor(i)}"
          >
            {i + 1}
          </div>
        {/each}
        <div class="len-col-head">LEN</div>
      </div>

      <!-- 10 Drum Rows -->
      {#each DRUM_VOICES as voice}
        {@const vp = drumParams[voice.id] || {}}
        {@const rowSteps = pattern.drums[voice.id] || []}
        {@const trackLen = pattern.drumLengths?.[voice.id] ?? 16}
        {@const activeStep = polySteps[voice.id] ?? currentStep}

        <div class="matrix-row" class:selected={selectedVoiceId === voice.id} class:muted={vp.mute}>
          <div class="voice-cell">
            <button
              class="voice-btn"
              style="--vc: {voice.color}"
              onclick={() => {
                selectedVoiceId = voice.id;
                onAudition?.(voice.id, false);
              }}
              type="button"
            >
              <span class="v-dot"></span>
              <span class="v-code">{voice.name}</span>
            </button>
            <button
              class="mini-m"
              class:on={vp.mute}
              onclick={() => onUpdateVoiceParam?.(voice.id, 'mute', !vp.mute)}
              title="Mute {voice.fullName}"
              type="button"
            >M</button>
          </div>

          {#each rowSteps as val, i}
            {@const inLen = i < trackLen}
            {@const isNow = activeStep === i && currentStep >= 0 && inLen}
            <button
              class="step-pad"
              class:hit={val === 1}
              class:accent={val === 2}
              class:now={isNow}
              class:out={!inLen}
              class:group-gap={i > 0 && i % 4 === 0}
              style="--grp: {stepGroupColor(i)}; --vc: {voice.color}"
              onpointerdown={(e) => startPaint(e, voice.id, i)}
              onpointerenter={() => enterPaint(voice.id, i)}
              oncontextmenu={(e) => {
                e.preventDefault();
                const next = val === 2 ? 0 : 2;
                onToggleStep?.(voice.id, i, next);
                if (next === 2) onAudition?.(voice.id, true);
              }}
              aria-label="{voice.fullName} step {i + 1}"
              type="button"
            >
              <span class="step-led"></span>
            </button>
          {/each}

          <button
            class="len-badge"
            class:poly={trackLen < 16}
            onclick={() => {
              const next = trackLen <= 4 ? 16 : trackLen - 1;
              onUpdateVoiceLength?.(voice.id, next);
            }}
            title="Polymetric track length ({trackLen} steps) — click to cycle"
            type="button"
          >
            {trackLen}
          </button>
        </div>
      {/each}
    </div>
  </div>
</section>

<style>
  .machine-title {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--text-primary);
  }
  .machine-title .sub {
    color: var(--text-muted);
    font-weight: 600;
    font-size: 11px;
    margin-left: 4px;
  }

  .header-tools {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .brush-toggle {
    display: flex;
    gap: 3px;
  }

  .inspector-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 14px;
    background: linear-gradient(90deg, color-mix(in srgb, var(--voice-color) 11%, #0c0e15), #0e1018 45%);
    border-bottom: 1px solid var(--border-subtle);
    flex-wrap: wrap;
  }

  .inspector-id {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .audition-pad {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 7px 12px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.45);
    border: 1px solid var(--voice-color);
    box-shadow: 0 0 14px color-mix(in srgb, var(--voice-color) 25%, transparent);
    min-width: 108px;
  }

  .pad-code {
    font-family: var(--font-mono);
    font-size: 14px;
    font-weight: 800;
    color: var(--voice-color);
    line-height: 1.1;
  }

  .pad-name {
    font-size: 10px;
    color: var(--text-secondary);
    letter-spacing: 0.03em;
  }

  .ms-col {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .knob-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    flex: 1;
    justify-content: flex-end;
  }

  .grid-scroll {
    overflow-x: auto;
    padding: 10px 12px 14px;
    -webkit-overflow-scrolling: touch;
  }

  .matrix {
    min-width: 680px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .matrix-row {
    display: grid;
    grid-template-columns: 82px repeat(16, minmax(30px, 1fr)) 36px;
    gap: 4px;
    align-items: center;
    padding: 2px 4px;
    border-radius: 7px;
    transition: background 0.12s ease;
  }

  .matrix-row.selected {
    background: rgba(255, 255, 255, 0.035);
  }

  .matrix-row.muted {
    opacity: 0.42;
  }

  .header-row {
    padding-bottom: 4px;
  }

  .voice-col-head, .len-col-head {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    color: var(--text-muted);
    letter-spacing: 0.08em;
    text-align: center;
  }

  .step-num {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    text-align: center;
    color: var(--text-muted);
    border-bottom: 2px solid color-mix(in srgb, var(--grp) 45%, transparent);
    padding-bottom: 3px;
  }

  .step-num.now {
    color: var(--c-cyan);
    border-bottom-color: var(--c-cyan);
    text-shadow: 0 0 8px var(--c-cyan);
  }

  .group-gap {
    margin-left: 5px;
  }

  .voice-cell {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .voice-btn {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 7px;
    background: var(--bg-recess);
    border: 1px solid var(--border-subtle);
    border-radius: 6px;
  }

  .voice-btn:hover {
    border-color: var(--vc);
  }

  .v-dot {
    width: 6px;
    height: 14px;
    border-radius: 2px;
    background: var(--vc);
  }

  .v-code {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 800;
    color: var(--text-primary);
  }

  .mini-m {
    width: 20px;
    height: 24px;
    padding: 0;
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 800;
    background: transparent;
    color: var(--text-muted);
    border: 1px solid var(--border-subtle);
  }
  .mini-m.on {
    background: rgba(255, 59, 48, 0.25);
    border-color: var(--c-red);
    color: #ff6961;
  }

  .step-pad {
    position: relative;
    height: 34px;
    padding: 0;
    border-radius: 6px;
    background: linear-gradient(180deg, #1a1e2c, #11141f);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-top: 2px solid color-mix(in srgb, var(--grp) 38%, transparent);
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: none;
  }

  .step-pad:hover {
    border-color: rgba(255, 255, 255, 0.28);
  }

  .step-pad.out {
    opacity: 0.2;
    border-style: dashed;
  }

  .step-led {
    width: 9px;
    height: 4px;
    border-radius: 99px;
    background: rgba(255, 255, 255, 0.1);
    transition: all 0.08s ease;
  }

  .step-pad.hit {
    background: linear-gradient(180deg, color-mix(in srgb, var(--grp) 32%, #1a1d28), color-mix(in srgb, var(--grp) 18%, #10121a));
    border-color: color-mix(in srgb, var(--grp) 80%, white);
    box-shadow: 0 0 10px color-mix(in srgb, var(--grp) 26%, transparent);
  }

  .step-pad.hit .step-led {
    background: var(--grp);
    box-shadow: 0 0 8px var(--grp);
  }

  .step-pad.accent {
    background: linear-gradient(180deg, color-mix(in srgb, var(--grp) 62%, white), color-mix(in srgb, var(--grp) 38%, #161822));
    border-color: #ffffff;
    box-shadow: 0 0 14px color-mix(in srgb, var(--grp) 65%, transparent);
  }

  .step-pad.accent .step-led {
    width: 14px;
    height: 6px;
    background: #ffffff;
    box-shadow: 0 0 10px #ffffff;
  }

  .step-pad.now {
    box-shadow: inset 0 0 0 2px var(--c-cyan), 0 0 14px rgba(0, 229, 255, 0.55);
  }

  .len-badge {
    height: 26px;
    padding: 0;
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    background: var(--bg-recess);
    color: var(--text-muted);
    border: 1px solid var(--border-subtle);
  }
  .len-badge.poly {
    color: var(--c-magenta);
    border-color: rgba(255, 46, 151, 0.55);
    background: rgba(255, 46, 151, 0.12);
  }

  @media (max-width: 768px) {
    .inspector-strip {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }
    .inspector-id {
      justify-content: space-between;
    }
    .ms-col {
      flex-direction: row;
    }
    .knob-row {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      justify-items: center;
      gap: 8px 4px;
    }
    .step-pad {
      height: 38px;
    }
  }
</style>
