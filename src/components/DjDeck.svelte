<script>
  // Live DJ Performance & Master FX Deck — 2D XY Pad, Holdable Fill/Roll/Wash/Half triggers, Stem Kills & Vintage FX
  import Knob from './Knob.svelte';

  let {
    fx,
    stemKills = { kick: false, drums: false, bass303: false, juno: false },
    perfState = { fill: false, roll16: false, roll32: false, wash: false, halfTime: false },
    onUpdateFx,
    onSetPerf,
    onToggleStemKill,
    onXyChange
  } = $props();

  let xyTarget = $state('master'); // 'master' | 'tb303' | 'juno'
  let xyLatch = $state(false);
  let xyActive = $state(false);
  let xyX = $state(0.5);
  let xyY = $state(0.28);

  const delayDivs = ['1/16', '1/8', '3/16', '1/4'];

  function updateXyFromEvent(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    xyX = nx;
    xyY = ny;
    xyActive = true;
    onXyChange?.({ active: true, x: nx, y: ny, target: xyTarget });
  }

  function xyDown(e) {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateXyFromEvent(e);
  }

  function xyMove(e) {
    if (!xyActive || (e.buttons === 0 && e.pointerType === 'mouse')) return;
    updateXyFromEvent(e);
  }

  function xyUp(e) {
    try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch {}
    if (!xyLatch) {
      xyActive = false;
      xyX = 0.5;
      xyY = 0.25;
      onXyChange?.({ active: false, x: 0.5, y: 0.25, target: xyTarget });
    }
  }

  function clearLatch() {
    xyLatch = false;
    xyActive = false;
    xyX = 0.5;
    xyY = 0.25;
    onXyChange?.({ active: false, x: 0.5, y: 0.25, target: xyTarget });
  }
</script>

<section class="panel-card dj-panel">
  <div class="panel-header">
    <div class="panel-title-wrap">
      <h2 class="machine-title">DJ PERFORMANCE <span class="sub">& MASTER FX RACK</span></h2>
      <span class="badge" style="color: var(--c-magenta)">LIVE DECK</span>
    </div>

    <!-- Instant Zero-Click DJ Stem Kills -->
    <div class="stem-kills">
      <span class="kill-lbl">STEM KILL:</span>
      <button
        class="pill-btn micro"
        class:active-red={stemKills.kick}
        onclick={() => onToggleStemKill?.('kick')}
        type="button"
      >KICK</button>
      <button
        class="pill-btn micro"
        class:active-red={stemKills.drums}
        onclick={() => onToggleStemKill?.('drums')}
        type="button"
      >808 ALL</button>
      <button
        class="pill-btn micro"
        class:active-red={stemKills.bass303}
        onclick={() => onToggleStemKill?.('bass303')}
        type="button"
      >303</button>
      <button
        class="pill-btn micro"
        class:active-red={stemKills.juno}
        onclick={() => onToggleStemKill?.('juno')}
        type="button"
      >JUNO</button>
    </div>
  </div>

  <div class="dj-body">
    <!-- Left: 2D XY Filter / Acid Performance Pad -->
    <div class="xy-section">
      <div class="xy-top">
        <div class="xy-targets">
          <button
            class="pill-btn micro"
            class:active={xyTarget === 'master'}
            onclick={() => { xyTarget = 'master'; onXyChange?.({ active: xyActive, x: xyX, y: xyY, target: 'master' }); }}
            type="button"
          >DJ FILTER</button>
          <button
            class="pill-btn micro"
            class:active-acid={xyTarget === 'tb303'}
            onclick={() => { xyTarget = 'tb303'; onXyChange?.({ active: xyActive, x: xyX, y: xyY, target: 'tb303' }); }}
            type="button"
          >303 ACID</button>
          <button
            class="pill-btn micro"
            class:active-magenta={xyTarget === 'juno'}
            onclick={() => { xyTarget = 'juno'; onXyChange?.({ active: xyActive, x: xyX, y: xyY, target: 'juno' }); }}
            type="button"
          >JUNO</button>
        </div>

        <button
          class="pill-btn micro"
          class:active={xyLatch}
          onclick={() => (xyLatch ? clearLatch() : (xyLatch = true))}
          title="Latch/Freeze XY filter position"
          type="button"
        >{xyLatch ? 'HOLD ON' : 'HOLD'}</button>
      </div>

      <div
        class="xy-pad"
        class:active={xyActive}
        role="application"
        aria-label="XY Performance Pad"
        onpointerdown={xyDown}
        onpointermove={xyMove}
        onpointerup={xyUp}
        onpointercancel={xyUp}
      >
        <div class="xy-cross-h" style="top: {(1 - xyY) * 100}%"></div>
        <div class="xy-cross-v" style="left: {xyX * 100}%"></div>
        <div class="xy-puck" style="left: {xyX * 100}%; top: {(1 - xyY) * 100}%"></div>

        <span class="xy-axis x-l">{xyTarget === 'master' ? 'LPF' : 'DARK'}</span>
        <span class="xy-axis x-r">{xyTarget === 'master' ? 'HPF' : 'BRIGHT'}</span>
        <span class="xy-axis y-t">RESO ↑</span>
      </div>
    </div>

    <!-- Middle: Holdable Performance Stutter / Fill / Dub Wash Pads -->
    <div class="perf-pads">
      <button
        class="perf-pad fill"
        class:engaged={perfState.fill}
        onpointerdown={(e) => { e.preventDefault(); onSetPerf?.('fill', true); }}
        onpointerup={() => onSetPerf?.('fill', false)}
        onpointerleave={() => onSetPerf?.('fill', false)}
        onpointercancel={() => onSetPerf?.('fill', false)}
        type="button"
      >
        <span class="p-title">FILL</span>
        <span class="p-sub">808 BREAK</span>
      </button>

      <button
        class="perf-pad roll"
        class:engaged={perfState.roll16}
        onpointerdown={(e) => { e.preventDefault(); onSetPerf?.('roll16', true); }}
        onpointerup={() => onSetPerf?.('roll16', false)}
        onpointerleave={() => onSetPerf?.('roll16', false)}
        onpointercancel={() => onSetPerf?.('roll16', false)}
        type="button"
      >
        <span class="p-title">ROLL</span>
        <span class="p-sub">1/16 STUTTER</span>
      </button>

      <button
        class="perf-pad roll32"
        class:engaged={perfState.roll32}
        onpointerdown={(e) => { e.preventDefault(); onSetPerf?.('roll32', true); }}
        onpointerup={() => onSetPerf?.('roll32', false)}
        onpointerleave={() => onSetPerf?.('roll32', false)}
        onpointercancel={() => onSetPerf?.('roll32', false)}
        type="button"
      >
        <span class="p-title">HYPER</span>
        <span class="p-sub">1/32 ROLL</span>
      </button>

      <button
        class="perf-pad wash"
        class:engaged={perfState.wash}
        onpointerdown={(e) => { e.preventDefault(); onSetPerf?.('wash', true); }}
        onpointerup={() => onSetPerf?.('wash', false)}
        onpointerleave={() => onSetPerf?.('wash', false)}
        onpointercancel={() => onSetPerf?.('wash', false)}
        type="button"
      >
        <span class="p-title">DUB WASH</span>
        <span class="p-sub">SPACE THROW</span>
      </button>

      <button
        class="perf-pad half"
        class:engaged={perfState.halfTime}
        onclick={() => onSetPerf?.('halfTime', !perfState.halfTime)}
        type="button"
      >
        <span class="p-title">HALF TIME</span>
        <span class="p-sub">{perfState.halfTime ? 'ENGAGED' : 'TOGGLE ½x'}</span>
      </button>
    </div>

    <!-- Right: Master Studio FX Knobs -->
    <div class="fx-knobs">
      <div class="div-select">
        <span class="div-lbl">DELAY SYNC</span>
        <div class="div-row">
          {#each delayDivs as d}
            <button
              class="pill-btn micro"
              class:active={fx.delayDiv === d}
              onclick={() => onUpdateFx?.('delayDiv', d)}
              type="button"
            >{d}</button>
          {/each}
        </div>
      </div>

      <div class="knobs-wrap">
        <Knob label="DEL FB" value={fx.delayFeedback} max={0.85} color="#00e5ff" defaultValue={0.42} onchange={(v) => onUpdateFx?.('delayFeedback', v)} />
        <Knob label="DEL MIX" value={fx.delayMix} color="#00e5ff" defaultValue={0.34} onchange={(v) => onUpdateFx?.('delayMix', v)} />
        <Knob label="REVERB" value={fx.reverbMix} color="#a855f7" defaultValue={0.32} onchange={(v) => onUpdateFx?.('reverbMix', v)} />
        <Knob label="TAPE" value={fx.tapeWarmth} color="#ff8c1a" defaultValue={0.22} onchange={(v) => onUpdateFx?.('tapeWarmth', v)} />
        <Knob
          label="DJ FLT"
          value={fx.djFilter}
          min={-1}
          max={1}
          defaultValue={0}
          bipolar
          color="#ff2e97"
          onchange={(v) => onUpdateFx?.('djFilter', v)}
        />
        <Knob label="MASTER" value={fx.masterVolume} color="#c8ff00" defaultValue={0.9} onchange={(v) => onUpdateFx?.('masterVolume', v)} />
      </div>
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
  }
  .machine-title .sub {
    color: var(--text-muted);
    font-weight: 600;
    font-size: 11px;
    margin-left: 4px;
  }

  .stem-kills {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }

  .kill-lbl {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 800;
    color: var(--text-muted);
    letter-spacing: 0.08em;
  }

  .pill-btn.micro {
    padding: 3px 7px;
    font-size: 10px;
  }

  .dj-body {
    display: grid;
    grid-template-columns: minmax(210px, 260px) minmax(240px, 1fr) minmax(260px, 1.15fr);
    gap: 14px;
    padding: 12px 14px;
    align-items: stretch;
  }

  .xy-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .xy-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }

  .xy-targets {
    display: flex;
    gap: 3px;
  }

  .xy-pad {
    position: relative;
    height: 118px;
    border-radius: 10px;
    background:
      linear-gradient(rgba(0, 229, 255, 0.06) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0, 229, 255, 0.06) 1px, transparent 1px),
      radial-gradient(circle at 50% 50%, rgba(255, 46, 151, 0.12), #07090f 75%);
    background-size: 24px 24px, 24px 24px, 100% 100%;
    border: 1px solid rgba(0, 229, 255, 0.28);
    overflow: hidden;
    touch-action: none;
    cursor: crosshair;
  }

  .xy-pad.active {
    border-color: var(--c-magenta);
    box-shadow: 0 0 18px rgba(255, 46, 151, 0.35);
  }

  .xy-cross-h {
    position: absolute;
    left: 0;
    right: 0;
    height: 1px;
    background: rgba(255, 46, 151, 0.45);
    pointer-events: none;
  }

  .xy-cross-v {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 1px;
    background: rgba(0, 229, 255, 0.45);
    pointer-events: none;
  }

  .xy-puck {
    position: absolute;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    background: radial-gradient(circle, #ffffff, var(--c-magenta));
    box-shadow: 0 0 14px var(--c-magenta);
    pointer-events: none;
  }

  .xy-axis {
    position: absolute;
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 700;
    color: rgba(148, 163, 184, 0.7);
    pointer-events: none;
  }
  .x-l { bottom: 4px; left: 6px; }
  .x-r { bottom: 4px; right: 6px; }
  .y-t { top: 4px; left: 6px; }

  .perf-pads {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 7px;
  }

  .perf-pad {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 10px 8px;
    border-radius: 9px;
    background: linear-gradient(180deg, #1d2132, #121521);
    border: 1px solid var(--border-mid);
    touch-action: none;
  }

  .perf-pad.half {
    grid-column: span 2;
    padding: 7px;
  }

  .p-title {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .p-sub {
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 600;
    color: var(--text-muted);
  }

  .perf-pad.fill.engaged {
    background: rgba(255, 140, 26, 0.3);
    border-color: var(--c-orange);
    color: var(--c-orange);
    box-shadow: 0 0 16px rgba(255, 140, 26, 0.45);
  }
  .perf-pad.roll.engaged, .perf-pad.roll32.engaged {
    background: rgba(0, 229, 255, 0.28);
    border-color: var(--c-cyan);
    color: var(--c-cyan);
    box-shadow: 0 0 16px rgba(0, 229, 255, 0.45);
  }
  .perf-pad.wash.engaged {
    background: rgba(168, 85, 247, 0.32);
    border-color: var(--c-violet);
    color: #d8b4fe;
    box-shadow: 0 0 18px rgba(168, 85, 247, 0.55);
  }
  .perf-pad.half.engaged {
    background: rgba(255, 46, 151, 0.28);
    border-color: var(--c-magenta);
    color: #ff85c0;
    box-shadow: 0 0 16px rgba(255, 46, 151, 0.4);
  }

  .fx-knobs {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 10px;
    background: rgba(8, 10, 16, 0.5);
    border-radius: 10px;
    border: 1px solid var(--border-subtle);
  }

  .div-select {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .div-lbl {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    color: var(--text-muted);
    letter-spacing: 0.08em;
  }

  .div-row {
    display: flex;
    gap: 3px;
  }

  .knobs-wrap {
    display: flex;
    align-items: center;
    justify-content: space-around;
    flex-wrap: wrap;
    gap: 6px;
  }

  @media (max-width: 960px) {
    .dj-body {
      grid-template-columns: 1fr;
    }
  }
</style>
