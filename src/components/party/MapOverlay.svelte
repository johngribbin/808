<script>
  import { NOTE_NAMES, SCALES } from '../../audio/theory.js';
  import { getRegionById } from '../../state/vibeMap.js';

  let {
    mode = 'auto', // 'auto' | 'manual'
    playing = false,
    bpm = 96,
    rootNote = 2,
    scale = 'major',
    activePresetId = 'coastline',
    autoDjStatus = { phase: 'idle', currentPresetId: 'coastline', nextPresetId: 'hawkins_lab', targetPresetId: null, progress: 0, holdProgress: 0 },
    holdCandidateId = null,
    energyValue = 0.5,
    brightnessValue = 0.5,
    spaceValue = 0.5,
    kickOut = false,
    washActive = false,
    buildActive = false,
    toastText = '',
    showHint = true,
    onSetMode,
    onTogglePlay,
    onTriggerDrop,
    onTriggerBuild,
    onSetWash,
    onMixNextNow,
    onOpenStudio,
    onOpenGuide,
    onToggleFullscreen
  } = $props();

  let activeReg = $derived(getRegionById(activePresetId));
  let nextReg = $derived(
    getRegionById(holdCandidateId || autoDjStatus?.targetPresetId || autoDjStatus?.nextPresetId || activePresetId)
  );
  let keyLabel = $derived(
    `${NOTE_NAMES[((rootNote % 12) + 12) % 12]} ${(SCALES[scale]?.name || scale).slice(0, 3).toUpperCase()}`
  );
  let accentColor = $derived(
    `rgb(${activeReg.color.map((c) => Math.min(255, c + 55)).join(',')})`
  );
  let nextBarPct = $derived(
    autoDjStatus?.phase === 'mixing'
      ? Math.round((autoDjStatus.progress || 0) * 100)
      : Math.round((autoDjStatus?.holdProgress || 0) * 100)
  );
  let nextHeading = $derived(
    autoDjStatus?.phase === 'mixing'
      ? 'MIXING IN · DJ TRANSITION'
      : autoDjStatus?.phase === 'waiting_phrase'
        ? 'QUEUED · NEXT PHRASE'
        : 'UP NEXT (CLICK TO MIX)'
  );
</script>

<div class="overlay" class:manual={mode === 'manual'}>
  <!-- Top bar -->
  <header class="top-bar">
    <div class="left-group">
      <div class="brand">
        <span class="brand-dot"></span>
        <span>808</span>
      </div>
      <button
        class="play-chip"
        class:playing
        onclick={onTogglePlay}
        type="button"
        title="Play / Pause (Space)"
      >
        {playing ? '⏸' : '▶'}
      </button>
    </div>

    <div class="mode-pill" role="tablist" aria-label="Party Mode">
      <div class="pill-thumb" class:right={mode === 'manual'}></div>
      <button
        role="tab"
        aria-selected={mode === 'auto'}
        class:on={mode === 'auto'}
        onclick={() => onSetMode?.('auto')}
        type="button"
      >
        AUTO
      </button>
      <button
        role="tab"
        aria-selected={mode === 'manual'}
        class:on={mode === 'manual'}
        onclick={() => onSetMode?.('manual')}
        type="button"
      >
        MANUAL
      </button>
    </div>

    <div class="right-group">
      <div class="bpm-readout">
        <b>{Math.round(bpm)}</b> BPM<br />
        <span>{keyLabel}</span>
      </div>
      <button class="icon-btn" onclick={onToggleFullscreen} type="button" title="Fullscreen (F)">
        ⛶
      </button>
      <button class="icon-btn" onclick={onOpenGuide} type="button" title="Quick Guide">
        ?
      </button>
      <button class="studio-btn" onclick={onOpenStudio} type="button" title="Open Pro Studio Rack">
        Studio ⚙
      </button>
    </div>
  </header>

  <!-- Subtle hint -->
  {#if showHint}
    <div class="hint-pill">
      {#if mode === 'auto'}
        drag the light to take over · tap anywhere to play a note
      {:else}
        drag inside a glow for energy & brightness · hold a new glow to mix · fling for surprise
      {/if}
    </div>
  {/if}

  <!-- Bottom-left: Now Cooking -->
  <div class="now-block">
    <small>{mode === 'auto' ? 'NOW COOKING' : "YOU'RE COOKING"}</small>
    <h1 style="color: {accentColor}">{activeReg.name}</h1>
    <p>{activeReg.desc}</p>
  </div>

  <!-- Bottom-right (Auto): Up Next -->
  <button
    class="next-block"
    onclick={onMixNextNow}
    type="button"
    title="Start DJ transition to next vibe on next phrase"
  >
    <small>{nextHeading}</small>
    <div class="next-row">
      <span>{nextReg.name}</span>
      <span
        class="next-dot"
        style="background: rgb({nextReg.color.join(',')}); box-shadow: 0 0 12px rgb({nextReg.color.join(',')})"
      ></span>
    </div>
    <div class="next-bar">
      <i style="width: {nextBarPct}%"></i>
    </div>
  </button>

  <!-- Bottom-center (Manual): Performance Moves Dock -->
  <div class="moves-dock" role="group" aria-label="Live DJ Moves">
    <button
      class="move-btn"
      class:hot={kickOut}
      onclick={onTriggerDrop}
      type="button"
      title="Lift kick out / drop back in (D)"
    >
      💥 {kickOut ? 'Drop In!' : 'Drop'} <kbd>D</kbd>
    </button>
    <button
      class="move-btn"
      class:hot={buildActive}
      onclick={onTriggerBuild}
      type="button"
      title="2-bar riser build & drop (B)"
    >
      🚀 Build <kbd>B</kbd>
    </button>
    <button
      class="move-btn"
      class:hot={washActive}
      onpointerdown={() => onSetWash?.(true)}
      onpointerup={() => onSetWash?.(false)}
      onpointerleave={() => onSetWash?.(false)}
      onpointercancel={() => onSetWash?.(false)}
      type="button"
      title="Press & hold for dreamy echo wash (W)"
    >
      🌊 Wash <kbd>W</kbd>
    </button>
  </div>

  <!-- Bottom-right (Manual): Live Macro Readout -->
  <div class="macro-readout">
    <span>ENERGY <b>{Math.round(energyValue * 100)}%</b></span>
    <span>BRIGHT <b>{Math.round(brightnessValue * 100)}%</b></span>
    <span>SPACE <b>{Math.round(spaceValue * 100)}%</b></span>
  </div>

  <!-- Center Action Toast -->
  <div class="toast" class:show={!!toastText} aria-live="polite">
    {toastText}
  </div>
</div>

<style>
  .overlay {
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
  }

  .top-bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 24px;
    gap: 12px;
  }

  .top-bar > * {
    pointer-events: auto;
  }

  .left-group,
  .right-group {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
    font-weight: 800;
    font-size: 20px;
    letter-spacing: -0.02em;
  }

  .brand-dot {
    width: 10px;
    height: 10px;
    border-radius: 999px;
    background: #fff;
    box-shadow: 0 0 14px #fff;
    transform: scale(calc(0.85 + var(--beat, 0) * 0.45));
  }

  .play-chip,
  .icon-btn,
  .studio-btn {
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    color: rgba(255, 255, 255, 0.85);
    border-radius: 999px;
    cursor: pointer;
    transition: background 0.2s, color 0.2s, transform 0.12s;
  }

  .play-chip {
    width: 32px;
    height: 32px;
    font-size: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .play-chip.playing {
    background: rgba(255, 255, 255, 0.18);
    color: #fff;
  }

  .icon-btn {
    width: 32px;
    height: 32px;
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .studio-btn {
    padding: 7px 14px;
    font-size: 12px;
    font-weight: 600;
  }

  .play-chip:hover,
  .icon-btn:hover,
  .studio-btn:hover {
    background: rgba(255, 255, 255, 0.2);
    color: #fff;
  }

  .mode-pill {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 999px;
    padding: 4px;
    min-width: 196px;
  }

  .pill-thumb {
    position: absolute;
    top: 4px;
    bottom: 4px;
    left: 4px;
    width: calc(50% - 4px);
    border-radius: 999px;
    background: #fff;
    box-shadow: 0 0 22px rgba(255, 255, 255, 0.35);
    transition: transform 0.38s cubic-bezier(0.5, 0, 0.2, 1.25);
  }

  .pill-thumb.right {
    transform: translateX(100%);
  }

  .mode-pill button {
    position: relative;
    z-index: 1;
    border: 0;
    background: transparent;
    color: rgba(255, 255, 255, 0.65);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.14em;
    padding: 8px 16px;
    cursor: pointer;
    transition: color 0.25s;
  }

  .mode-pill button.on {
    color: #09080f;
  }

  .bpm-readout {
    font: 600 11px/1.2 ui-monospace, 'SF Mono', Menlo, monospace;
    color: rgba(255, 255, 255, 0.65);
    text-align: right;
  }

  .bpm-readout b {
    color: #fff;
    font-size: 15px;
  }

  .hint-pill {
    position: absolute;
    left: 50%;
    top: 74px;
    transform: translateX(-50%);
    font-size: 12px;
    color: rgba(255, 255, 255, 0.78);
    background: rgba(0, 0, 0, 0.42);
    backdrop-filter: blur(10px);
    padding: 6px 14px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    white-space: nowrap;
    max-width: 92vw;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .now-block {
    position: absolute;
    left: 24px;
    bottom: 22px;
  }

  .now-block small {
    font: 600 10px/1 ui-monospace, 'SF Mono', Menlo, monospace;
    letter-spacing: 0.2em;
    color: rgba(255, 255, 255, 0.55);
  }

  .now-block h1 {
    margin: 4px 0 2px;
    font-size: clamp(28px, 4.6vw, 56px);
    font-weight: 800;
    letter-spacing: -0.035em;
    line-height: 0.96;
    transition: color 0.5s;
  }

  .now-block p {
    margin: 0;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.68);
  }

  .next-block {
    position: absolute;
    right: 24px;
    bottom: 22px;
    text-align: right;
    background: transparent;
    border: 0;
    padding: 6px 0;
    color: inherit;
    cursor: pointer;
    pointer-events: auto;
    transition: opacity 0.35s, transform 0.35s;
  }

  .next-block:hover {
    opacity: 0.95;
    transform: translateY(-2px);
  }

  .next-block small {
    font: 600 10px/1 ui-monospace, 'SF Mono', Menlo, monospace;
    letter-spacing: 0.18em;
    color: rgba(255, 255, 255, 0.55);
  }

  .next-row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 5px;
    font-weight: 700;
    font-size: 16px;
  }

  .next-dot {
    width: 9px;
    height: 9px;
    border-radius: 999px;
  }

  .next-bar {
    width: 170px;
    height: 3px;
    background: rgba(255, 255, 255, 0.14);
    border-radius: 3px;
    margin: 8px 0 0 auto;
    overflow: hidden;
  }

  .next-bar i {
    display: block;
    height: 100%;
    background: #fff;
    transition: width 0.3s ease;
  }

  .moves-dock {
    position: absolute;
    left: 50%;
    bottom: 22px;
    transform: translate(-50%, 150%);
    opacity: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    pointer-events: none;
    transition: transform 0.44s cubic-bezier(0.3, 1.35, 0.5, 1), opacity 0.28s;
  }

  .manual .moves-dock {
    transform: translate(-50%, 0);
    opacity: 1;
    pointer-events: auto;
  }

  .manual .next-block {
    opacity: 0;
    transform: translateY(16px);
    pointer-events: none;
  }

  .move-btn {
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: rgba(16, 14, 26, 0.58);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    color: #fff;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 700;
    padding: 10px 18px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    transition: transform 0.12s, background 0.18s, color 0.18s;
  }

  .move-btn:hover {
    background: rgba(255, 255, 255, 0.18);
  }

  .move-btn:active,
  .move-btn.hot {
    transform: scale(0.94);
    background: #fff;
    color: #09080f;
  }

  .move-btn kbd {
    font: 600 10px/1 ui-monospace, Menlo, monospace;
    opacity: 0.55;
  }

  .macro-readout {
    position: absolute;
    right: 24px;
    bottom: 24px;
    display: flex;
    gap: 8px;
    opacity: 0;
    transform: translateY(12px);
    transition: opacity 0.35s, transform 0.35s;
    font: 600 10px/1 ui-monospace, 'SF Mono', Menlo, monospace;
    letter-spacing: 0.12em;
    color: rgba(255, 255, 255, 0.72);
  }

  .manual .macro-readout {
    opacity: 1;
    transform: translateY(0);
  }

  .macro-readout span {
    background: rgba(0, 0, 0, 0.44);
    border: 1px solid rgba(255, 255, 255, 0.12);
    padding: 6px 10px;
    border-radius: 999px;
  }

  .macro-readout b {
    color: #fff;
  }

  .toast {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%) scale(0.84);
    font-weight: 900;
    letter-spacing: -0.04em;
    font-size: clamp(42px, 8vw, 110px);
    opacity: 0;
    pointer-events: none;
    mix-blend-mode: overlay;
    transition: opacity 0.18s, transform 0.44s cubic-bezier(0.3, 1.5, 0.5, 1);
  }

  .toast.show {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }

  @media (max-width: 820px) {
    .top-bar {
      padding: 12px 14px;
    }
    .bpm-readout,
    .macro-readout {
      display: none;
    }
    .now-block {
      left: 14px;
      bottom: 76px;
    }
    .next-block {
      right: 14px;
      bottom: 16px;
    }
    .moves-dock {
      bottom: 16px;
    }
    .hint-pill {
      top: 64px;
      font-size: 11px;
    }
  }
</style>
