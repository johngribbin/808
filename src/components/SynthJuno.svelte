<script>
  // Roland Juno-60 Poly-Synth + Stereo BBD Chorus + Arpeggiator + Playable Touch/QWERTY Keyboard
  import Knob from './Knob.svelte';
  import { CHORD_MODES, midiToName, scaleDegreeToMidi } from '../audio/theory.js';

  let {
    pattern,
    params,
    rootNote = 0,
    scale = 'minor',
    activeStep = -1,
    playing = false,
    recEnabled = false,
    onUpdateParam,
    onUpdateStep,
    onUpdateLength,
    onGenerateProg,
    onClearJuno,
    onToggleRec,
    onLiveKey
  } = $props();

  let lenJuno = $derived(pattern.junoLength ?? 16);
  let activeLiveKeys = $state(new Set());

  const arpModes = [
    { id: 'off', label: 'CHORD' },
    { id: 'up', label: 'ARP ↑' },
    { id: 'down', label: 'ARP ↓' },
    { id: 'updown', label: 'U/D' },
    { id: 'random', label: 'RND' }
  ];

  // 14 scale-locked keys (2 octaves!) for effortless jamming on desktop & mobile touch
  const keyDegrees = Array.from({ length: 14 }, (_, i) => i);
  const qwertyHints = ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'A', 'S', 'D', 'F', 'G', 'H', 'J'];

  function chordLabel(step) {
    const midi = scaleDegreeToMidi(rootNote, scale, step.degree, 3 + (step.oct || 0));
    const n = midiToName(midi);
    const shortMap = { note: '', power: '5', triad: '', seventh: '7', add9: '9', maj9: 'M9', sus2: 's2', oct: '8' };
    return `${n}${shortMap[step.chord || params.chordMode] ?? ''}`;
  }

  function stepDrag(e, idx, step) {
    e.preventDefault();
    const startY = e.clientY;
    const startDeg = step.degree;
    let moved = false;

    const onMove = (ev) => {
      const dy = startY - ev.clientY;
      if (Math.abs(dy) > 8) moved = true;
      const delta = Math.round(dy / 14);
      const nextDeg = Math.max(-2, Math.min(7, startDeg + delta));
      if (nextDeg !== step.degree) {
        onUpdateStep?.(idx, { ...step, active: true, degree: nextDeg });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (!moved) {
        onUpdateStep?.(idx, { ...step, active: !step.active });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function cycleChord(idx, step) {
    const keys = Object.keys(CHORD_MODES);
    const curIdx = keys.indexOf(step.chord || params.chordMode);
    const next = keys[(curIdx + 1) % keys.length];
    onUpdateStep?.(idx, { ...step, chord: next });
  }

  function pressKey(deg) {
    const midi = scaleDegreeToMidi(rootNote, scale, deg, 3);
    activeLiveKeys = new Set([...activeLiveKeys, deg]);
    onLiveKey?.(midi, deg);
    setTimeout(() => {
      const next = new Set(activeLiveKeys);
      next.delete(deg);
      activeLiveKeys = next;
    }, 180);
  }
</script>

<section class="panel-card juno-panel" class:muted={params.mute}>
  <div class="panel-header">
    <div class="panel-title-wrap">
      <h2 class="machine-title">JUNO-60 <span class="sub">POLY SYNTH & ARP</span></h2>
      <span class="badge" style="color: var(--c-cyan)">1982 CHORUS</span>
    </div>

    <div class="header-tools">
      <!-- Authentic BBD Stereo Chorus Mode Buttons -->
      <div class="btn-cluster" role="group" aria-label="BBD Chorus">
        <span class="cluster-lbl">CHORUS</span>
        {#each [0, 1, 2] as cMode}
          <button
            class="pill-btn micro"
            class:active={params.chorus === cMode}
            onclick={() => onUpdateParam?.('chorus', cMode)}
            type="button"
          >
            {cMode === 0 ? 'OFF' : cMode === 1 ? 'I' : 'II'}
          </button>
        {/each}
      </div>

      <!-- Clocked Arpeggiator Modes -->
      <div class="btn-cluster" role="group" aria-label="Arpeggiator Mode">
        {#each arpModes as am}
          <button
            class="pill-btn micro"
            class:active-magenta={params.arpMode === am.id}
            onclick={() => onUpdateParam?.('arpMode', am.id)}
            type="button"
          >
            {am.label}
          </button>
        {/each}
      </div>

      <button
        class="pill-btn micro"
        onclick={() =>
          onUpdateParam?.(
            'arpRate',
            params.arpRate === '1/16' ? '1/8' : params.arpRate === '1/8' ? '1/4' : '1/16'
          )}
        title="Arpeggiator clock rate (1/16 fast, 1/8 chill, 1/4 dreamy)"
        type="button"
      >{params.arpRate}</button>

      <button
        class="pill-btn micro"
        onclick={() => onUpdateParam?.('arpOctaves', params.arpOctaves >= 3 ? 1 : params.arpOctaves + 1)}
        title="Arpeggiator octave span"
        type="button"
      >{params.arpOctaves} OCT</button>

      <button class="pill-btn micro" onclick={onGenerateProg} type="button">✦ PROG</button>
      <button
        class="pill-btn micro"
        class:active-red={params.mute}
        onclick={() => onUpdateParam?.('mute', !params.mute)}
        type="button"
      >{params.mute ? 'MUTED' : 'MUTE'}</button>
      <button class="pill-btn micro" onclick={onClearJuno} type="button">CLR</button>
    </div>
  </div>

  <!-- Juno-60 DCO / VCF / ENV Knobs -->
  <div class="controls-bar">
    <Knob label="SAW" value={params.sawMix} color="#00e5ff" defaultValue={0.72} onchange={(v) => onUpdateParam?.('sawMix', v)} />
    <Knob label="PULSE" value={params.pulseMix} color="#00e5ff" defaultValue={0.5} onchange={(v) => onUpdateParam?.('pulseMix', v)} />
    <Knob label="SUB" value={params.subMix} color="#38bdf8" defaultValue={0.36} onchange={(v) => onUpdateParam?.('subMix', v)} />
    <Knob label="DRIFT" value={params.drift ?? 0.25} color="#ffd426" defaultValue={0.25} onchange={(v) => onUpdateParam?.('drift', v)} />
    <Knob label="CUTOFF" value={params.cutoff} color="#ff2e97" defaultValue={0.54} onchange={(v) => onUpdateParam?.('cutoff', v)} />
    <Knob label="RESO" value={params.resonance} color="#ff2e97" defaultValue={0.28} onchange={(v) => onUpdateParam?.('resonance', v)} />
    <Knob label="ENV" value={params.envMod} color="#ff2e97" defaultValue={0.48} onchange={(v) => onUpdateParam?.('envMod', v)} />
    <Knob label="ATK" value={params.attack} color="#a855f7" defaultValue={0.04} onchange={(v) => onUpdateParam?.('attack', v)} />
    <Knob label="REL" value={params.release} color="#a855f7" defaultValue={0.32} onchange={(v) => onUpdateParam?.('release', v)} />
    <Knob label="DELAY" value={params.delay} color="#00e5ff" defaultValue={0.3} onchange={(v) => onUpdateParam?.('delay', v)} />
    <Knob label="REVERB" value={params.reverb} color="#a855f7" defaultValue={0.36} onchange={(v) => onUpdateParam?.('reverb', v)} />
    <Knob label="VOL" value={params.volume} color="#f1f5f9" defaultValue={0.64} onchange={(v) => onUpdateParam?.('volume', v)} />
    <Knob
      label="STEPS"
      value={lenJuno}
      min={2}
      max={16}
      step={1}
      defaultValue={16}
      color="#ff2e97"
      format={(v) => `${Math.round(v)}`}
      onchange={(v) => onUpdateLength?.(Math.round(v))}
    />
  </div>

  <!-- 16-Step Chord / Arp Sequencer -->
  <div class="seq-scroll">
    <div class="juno-grid">
      {#each pattern.juno as step, i}
        {@const inLen = i < lenJuno}
        {@const isNow = playing && activeStep === i && inLen}
        {@const barPct = ((step.degree + 2) / 9) * 100}

        <div class="juno-col" class:out={!inLen} class:now={isNow} class:group-gap={i > 0 && i % 4 === 0}>
          <div class="step-idx">{i + 1}</div>
          <button
            class="chord-pad"
            class:on={step.active}
            onpointerdown={(e) => stepDrag(e, i, step)}
            title="Tap to toggle chord trigger, drag up/down for scale degree"
            type="button"
          >
            <div class="chord-fill" style="height: {Math.max(15, Math.min(100, barPct))}%"></div>
            <span class="chord-tag">{step.active ? chordLabel(step) : '—'}</span>
          </button>
          <button
            class="voicing-btn"
            class:on={step.active}
            onclick={() => cycleChord(i, step)}
            title="Cycle chord voicing (Note / 5th / Triad / 7th / Sus2 / Oct)"
            type="button"
          >
            {(step.chord || params.chordMode).slice(0, 3).toUpperCase()}
          </button>
        </div>
      {/each}
    </div>
  </div>

  <!-- Scale-Locked Playable Touch / QWERTY Live Jam Keyboard -->
  <div class="live-keys-bar">
    <div class="keys-header">
      <span class="mono keys-title">LIVE JAM KEYS (SCALE-LOCKED · QWERTY Z–M / A–J · WEB MIDI)</span>
      <div class="keys-actions">
        <button
          class="pill-btn micro"
          class:active={params.liveChord}
          onclick={() => onUpdateParam?.('liveChord', !params.liveChord)}
          title="Play full scale-locked chords with a single finger"
          type="button"
        >1-FINGER CHORDS</button>
        <button
          class="pill-btn micro"
          class:active-red={recEnabled}
          onclick={onToggleRec}
          title="Record live keyboard hits directly into the active step while playing!"
          type="button"
        >● {recEnabled ? 'REC ARM' : 'OVERDUB'}</button>
      </div>
    </div>

    <div class="keys-row">
      {#each keyDegrees as deg, idx}
        {@const midi = scaleDegreeToMidi(rootNote, scale, deg, 3)}
        <button
          class="jam-key"
          class:pressed={activeLiveKeys.has(deg)}
          class:root={deg % 7 === 0}
          onpointerdown={(e) => {
            e.preventDefault();
            pressKey(deg);
          }}
          type="button"
        >
          <span class="k-note">{midiToName(midi)}</span>
          <span class="k-hint">{qwertyHints[idx]}</span>
        </button>
      {/each}
    </div>
  </div>
</section>

<style>
  .juno-panel.muted {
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
    gap: 6px;
    flex-wrap: wrap;
  }

  .btn-cluster {
    display: flex;
    align-items: center;
    gap: 3px;
    background: rgba(0, 0, 0, 0.35);
    padding: 2px 4px;
    border-radius: 6px;
    border: 1px solid var(--border-subtle);
  }

  .cluster-lbl {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    color: var(--text-muted);
    padding: 0 4px;
  }

  .pill-btn.micro {
    padding: 3px 7px;
    font-size: 10px;
  }

  .controls-bar {
    display: flex;
    align-items: center;
    justify-content: space-around;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 12px;
    background: linear-gradient(180deg, rgba(0, 229, 255, 0.05), rgba(168, 85, 247, 0.04));
    border-bottom: 1px solid var(--border-subtle);
  }

  .seq-scroll {
    overflow-x: auto;
    padding: 10px 12px 10px;
    -webkit-overflow-scrolling: touch;
  }

  .juno-grid {
    min-width: 660px;
    display: grid;
    grid-template-columns: repeat(16, minmax(36px, 1fr));
    gap: 5px;
  }

  .juno-col {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .juno-col.out {
    opacity: 0.22;
  }

  .juno-col.group-gap {
    margin-left: 4px;
  }

  .step-idx {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    text-align: center;
    color: var(--text-muted);
  }

  .juno-col.now .step-idx {
    color: var(--c-cyan);
    text-shadow: 0 0 8px var(--c-cyan);
  }

  .chord-pad {
    position: relative;
    height: 54px;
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

  .chord-pad.on {
    border-color: rgba(0, 229, 255, 0.78);
    box-shadow: 0 0 10px rgba(0, 229, 255, 0.22);
  }

  .chord-fill {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(255, 255, 255, 0.03);
  }

  .chord-pad.on .chord-fill {
    background: linear-gradient(180deg, rgba(0, 229, 255, 0.45), rgba(168, 85, 247, 0.22));
  }

  .juno-col.now .chord-pad {
    box-shadow: inset 0 0 0 2px var(--c-magenta), 0 0 12px rgba(255, 46, 151, 0.45);
  }

  .chord-tag {
    position: relative;
    z-index: 2;
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 800;
    padding-bottom: 4px;
    color: var(--text-muted);
  }

  .chord-pad.on .chord-tag {
    color: #fff;
  }

  .voicing-btn {
    padding: 2px 0;
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 700;
    background: var(--bg-recess);
    border: 1px solid var(--border-subtle);
    color: var(--text-muted);
    border-radius: 4px;
  }
  .voicing-btn.on {
    color: var(--c-cyan);
    border-color: rgba(0, 229, 255, 0.35);
  }

  .live-keys-bar {
    padding: 8px 12px 12px;
    border-top: 1px solid var(--border-subtle);
    background: rgba(7, 9, 14, 0.6);
  }

  .keys-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 8px;
  }

  .keys-title {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--text-muted);
  }

  .keys-actions {
    display: flex;
    gap: 5px;
  }

  .keys-row {
    display: grid;
    grid-template-columns: repeat(14, minmax(36px, 1fr));
    gap: 4px;
    overflow-x: auto;
  }

  .jam-key {
    height: 46px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 5px 2px;
    border-radius: 6px;
    background: linear-gradient(180deg, #1d2233, #111420);
    border: 1px solid var(--border-mid);
    touch-action: manipulation;
  }

  .jam-key.root {
    border-color: rgba(0, 229, 255, 0.45);
  }

  .jam-key:hover {
    border-color: var(--c-cyan);
  }

  .jam-key.pressed {
    background: linear-gradient(180deg, rgba(0, 229, 255, 0.45), rgba(168, 85, 247, 0.35));
    border-color: #ffffff;
    box-shadow: 0 0 14px rgba(0, 229, 255, 0.55);
    transform: scale(0.96);
  }

  .k-note {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 800;
    color: var(--text-primary);
  }

  .k-hint {
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 700;
    color: var(--text-muted);
  }
</style>
