<script>
  // Roland TB-303 Acid Bass Line (1981) — Cascaded 24dB Acid Filter + Pitch/Slide/Accent Sequencer
  import Knob from './Knob.svelte';
  import { midiToName, scaleDegreeToMidi } from '../audio/theory.js';

  let {
    pattern,
    params,
    rootNote = 0,
    scale = 'minor',
    activeStep = -1,
    playing = false,
    onUpdateParam,
    onUpdateStep,
    onUpdateLength,
    onGenerateAcid,
    onClear303,
    onAuditionNote
  } = $props();

  let len303 = $derived(pattern.tb303Length ?? 16);

  function noteLabel(step) {
    const midi = scaleDegreeToMidi(rootNote, scale, step.degree, 2) + (step.oct || 0) * 12;
    return midiToName(midi);
  }

  function stepPitchDrag(e, idx, step) {
    e.preventDefault();
    const startY = e.clientY;
    const startDeg = step.degree;
    let moved = false;

    const onMove = (ev) => {
      const dy = startY - ev.clientY;
      if (Math.abs(dy) > 8) moved = true;
      const delta = Math.round(dy / 14);
      const nextDeg = Math.max(-3, Math.min(7, startDeg + delta));
      if (nextDeg !== step.degree) {
        onUpdateStep?.(idx, { ...step, active: true, degree: nextDeg });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (!moved) {
        const nextActive = !step.active;
        onUpdateStep?.(idx, { ...step, active: nextActive });
        if (nextActive) {
          const midi = scaleDegreeToMidi(rootNote, scale, step.degree, 2) + (step.oct || 0) * 12;
          onAuditionNote?.(midi, step.accent, step.slide);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }
</script>

<section class="panel-card acid-panel" class:muted={params.mute}>
  <div class="panel-header">
    <div class="panel-title-wrap">
      <h2 class="machine-title">TB-303 <span class="sub">BASS LINE</span></h2>
      <span class="badge" style="color: var(--c-acid)">1981 ACID</span>
    </div>

    <div class="header-tools">
      <button
        class="pill-btn"
        class:active-acid={params.waveform === 'sawtooth'}
        onclick={() => onUpdateParam?.('waveform', 'sawtooth')}
        title="Classic Acid Sawtooth"
        type="button"
      >SAW</button>
      <button
        class="pill-btn"
        class:active-acid={params.waveform === 'square'}
        onclick={() => onUpdateParam?.('waveform', 'square')}
        title="Hollow Acid Square"
        type="button"
      >SQR</button>
      <button
        class="pill-btn"
        class:active={params.waveform === 'triangle'}
        onclick={() => onUpdateParam?.('waveform', 'triangle')}
        title="Warm Moog / Chillwave Triangle Sub"
        type="button"
      >TRI</button>
      <button class="pill-btn" onclick={onGenerateAcid} title="Generate scale-locked acid bassline" type="button">✦ ACID GEN</button>
      <button
        class="pill-btn"
        class:active-red={params.mute}
        onclick={() => onUpdateParam?.('mute', !params.mute)}
        type="button"
      >{params.mute ? 'MUTED' : 'MUTE'}</button>
      <button class="pill-btn" onclick={onClear303} type="button">CLR</button>
    </div>
  </div>

  <!-- Acid Synth Controls -->
  <div class="controls-bar">
    <Knob label="CUTOFF" value={params.cutoff} color="#c8ff00" defaultValue={0.38} onchange={(v) => onUpdateParam?.('cutoff', v)} />
    <Knob label="RESO" value={params.resonance} color="#c8ff00" defaultValue={0.62} onchange={(v) => onUpdateParam?.('resonance', v)} />
    <Knob label="ENV MOD" value={params.envMod} color="#c8ff00" defaultValue={0.66} onchange={(v) => onUpdateParam?.('envMod', v)} />
    <Knob label="DECAY" value={params.decay} color="#c8ff00" defaultValue={0.44} onchange={(v) => onUpdateParam?.('decay', v)} />
    <Knob label="ACCENT" value={params.accent} color="#ff8c1a" defaultValue={0.72} onchange={(v) => onUpdateParam?.('accent', v)} />
    <Knob label="DRIVE" value={params.drive} color="#ff3b30" defaultValue={0.38} onchange={(v) => onUpdateParam?.('drive', v)} />
    <Knob label="DELAY" value={params.delay} color="#00e5ff" defaultValue={0.24} onchange={(v) => onUpdateParam?.('delay', v)} />
    <Knob label="VOL" value={params.volume} color="#f1f5f9" defaultValue={0.74} onchange={(v) => onUpdateParam?.('volume', v)} />
    <Knob
      label="STEPS"
      value={len303}
      min={2}
      max={16}
      step={1}
      defaultValue={16}
      color="#ff2e97"
      format={(v) => `${Math.round(v)}`}
      onchange={(v) => onUpdateLength?.(Math.round(v))}
    />
  </div>

  <!-- 16-Step Pitch + Slide + Accent Sequencer -->
  <div class="seq-scroll">
    <div class="acid-grid">
      {#each pattern.tb303 as step, i}
        {@const inLen = i < len303}
        {@const isNow = playing && activeStep === i && inLen}
        {@const barPct = ((step.degree + 3) / 10) * 100}

        <div class="acid-col" class:out={!inLen} class:now={isNow} class:group-gap={i > 0 && i % 4 === 0}>
          <div class="step-idx">{i + 1}</div>

          <!-- Vertical Pitch Pad (tap to toggle, drag vertically to change note!) -->
          <button
            class="pitch-pad"
            class:on={step.active}
            class:acc={step.active && step.accent}
            onpointerdown={(e) => stepPitchDrag(e, i, step)}
            title="Tap to toggle, drag up/down for scale-locked pitch"
            type="button"
          >
            <div class="pitch-fill" style="height: {Math.max(12, Math.min(100, barPct))}%"></div>
            <span class="note-tag">{step.active ? noteLabel(step) : '—'}</span>
          </button>

          <!-- Micro toggles: OCT / ACC / SLD -->
          <div class="micro-row">
            <button
              class="m-btn"
              class:on={step.oct > 0}
              onclick={() => onUpdateStep?.(i, { ...step, oct: step.oct > 0 ? 0 : 1 })}
              title="Octave Up (+12st)"
              type="button"
            >+8</button>
            <button
              class="m-btn acc-btn"
              class:on={step.accent}
              onclick={() => onUpdateStep?.(i, { ...step, accent: !step.accent })}
              title="303 Accent (punch + filter squelch)"
              type="button"
            >A</button>
            <button
              class="m-btn sld-btn"
              class:on={step.slide}
              onclick={() => onUpdateStep?.(i, { ...step, slide: !step.slide })}
              title="303 Slide (portamento glide)"
              type="button"
            >S</button>
          </div>
        </div>
      {/each}
    </div>
  </div>
</section>

<style>
  .acid-panel.muted {
    opacity: 0.55;
  }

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

  .header-tools {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }

  .controls-bar {
    display: flex;
    align-items: center;
    justify-content: space-around;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 12px;
    background: linear-gradient(180deg, rgba(200, 255, 0, 0.05), rgba(10, 12, 18, 0.4));
    border-bottom: 1px solid var(--border-subtle);
  }

  .seq-scroll {
    overflow-x: auto;
    padding: 10px 12px 14px;
    -webkit-overflow-scrolling: touch;
  }

  .acid-grid {
    min-width: 660px;
    display: grid;
    grid-template-columns: repeat(16, minmax(36px, 1fr));
    gap: 5px;
  }

  .acid-col {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .acid-col.out {
    opacity: 0.22;
  }

  .acid-col.group-gap {
    margin-left: 4px;
  }

  .step-idx {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    text-align: center;
    color: var(--text-muted);
  }

  .acid-col.now .step-idx {
    color: var(--c-acid);
    text-shadow: 0 0 8px var(--c-acid);
  }

  .pitch-pad {
    position: relative;
    height: 68px;
    padding: 0;
    border-radius: 7px;
    background: var(--bg-recess);
    border: 1px solid var(--border-subtle);
    overflow: hidden;
    touch-action: none;
    cursor: ns-resize;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }

  .pitch-pad:hover {
    border-color: rgba(200, 255, 0, 0.45);
  }

  .pitch-fill {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(255, 255, 255, 0.04);
    transition: height 0.06s ease;
  }

  .pitch-pad.on {
    border-color: rgba(200, 255, 0, 0.72);
    box-shadow: 0 0 10px rgba(200, 255, 0, 0.16);
  }

  .pitch-pad.on .pitch-fill {
    background: linear-gradient(180deg, rgba(200, 255, 0, 0.55), rgba(200, 255, 0, 0.14));
  }

  .pitch-pad.acc {
    border-color: #ffffff;
    box-shadow: 0 0 14px rgba(200, 255, 0, 0.42);
  }

  .acid-col.now .pitch-pad {
    box-shadow: inset 0 0 0 2px var(--c-cyan), 0 0 14px rgba(0, 229, 255, 0.5);
  }

  .note-tag {
    position: relative;
    z-index: 2;
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 800;
    padding-bottom: 5px;
    color: var(--text-muted);
  }

  .pitch-pad.on .note-tag {
    color: #ffffff;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
  }

  .micro-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 2px;
  }

  .m-btn {
    padding: 3px 0;
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 800;
    background: var(--bg-recess);
    border: 1px solid var(--border-subtle);
    color: var(--text-muted);
    border-radius: 4px;
  }

  .m-btn.on {
    background: rgba(200, 255, 0, 0.2);
    border-color: var(--c-acid);
    color: var(--c-acid);
  }

  .m-btn.acc-btn.on {
    background: rgba(255, 140, 26, 0.26);
    border-color: var(--c-orange);
    color: var(--c-orange);
  }

  .m-btn.sld-btn.on {
    background: rgba(0, 229, 255, 0.22);
    border-color: var(--c-cyan);
    color: var(--c-cyan);
  }
</style>
