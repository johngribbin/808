<script>
  // Normie-friendly "Easy Vibe Mode" — zero jargon, instant musical gratification!
  import { midiToName, scaleDegreeToMidi } from '../audio/theory.js';

  let {
    activePresetId = 'coastline',
    playing = false,
    bpm = 96,
    rootNote = 2,
    scale = 'major',
    junoParams,
    tb303Params,
    fx,
    evolve,
    stemKills,
    perfState,
    hasAnchor = false,
    onSelectPreset,
    onTogglePlay,
    onChangeBpm,
    onUpdateJuno,
    onUpdate303,
    onUpdateFx,
    onUpdateEvolve,
    onToggleStemKill,
    onSetPerf,
    onMutateNow,
    onRevertAnchor,
    onPlayChord,
    onOpenPro
  } = $props();

  const moodCards = [
    { id: 'coastline', icon: '🌅', title: 'Coastline', vibe: 'Tycho Sunset · Warm & Dreamy', accent: '#ff8c1a' },
    { id: 'golden_hour', icon: '📼', title: 'Golden Hour', vibe: 'Lo-Fi Tape Chillwave · Nostalgic', accent: '#ffd426' },
    { id: 'hawkins_lab', icon: '🌌', title: 'Hawkins Lab', vibe: '80s Cinema Synth Arps', accent: '#a855f7' },
    { id: 'planet_rock', icon: '⚡', title: 'Planet Rock', vibe: 'Classic 808 Electro Bounce', accent: '#00e5ff' },
    { id: 'poly_dub', icon: '🌀', title: 'Evolving Poly', vibe: 'Hypnotic Auto-Shifting Groove', accent: '#ff2e97' },
    { id: 'acid_1988', icon: '🧪', title: 'Acid 1988', vibe: 'Late-Night Club 303', accent: '#c8ff00' }
  ];

  const chordPads = [
    { deg: 0, roman: 'I', mood: 'Home' },
    { deg: 1, roman: 'ii', mood: 'Warm' },
    { deg: 2, roman: 'iii', mood: 'Dreamy' },
    { deg: 3, roman: 'IV', mood: 'Lift' },
    { deg: 4, roman: 'V', mood: 'Bright' },
    { deg: 5, roman: 'vi', mood: 'Nostalgic' },
    { deg: 7, roman: 'I↑', mood: 'Soar' }
  ];

  let pressedPad = $state(null);

  let spaceAmt = $derived((fx.reverbMix + fx.delayMix) * 0.5);
  let brightnessAmt = $derived(junoParams.cutoff);

  let speedLabel = $derived(
    bpm < 94 ? 'Dreamy Downtempo' : bpm < 112 ? 'Sunlit Chill' : bpm < 124 ? 'Mid-Tempo Groove' : 'Club Energy'
  );

  function setSpace(val) {
    onUpdateFx?.('reverbMix', Math.min(0.88, val * 1.05));
    onUpdateFx?.('delayMix', Math.min(0.82, val * 0.92));
    onUpdateJuno?.('reverb', Math.min(0.9, val * 1.1));
    onUpdateJuno?.('delay', Math.min(0.85, val * 0.95));
  }

  function setBrightness(val) {
    onUpdateJuno?.('cutoff', val);
    onUpdate303?.('cutoff', Math.max(0.16, Math.min(0.85, val * 0.85)));
  }

  function tapChord(deg) {
    pressedPad = deg;
    const midi = scaleDegreeToMidi(rootNote, scale, deg, 3);
    onPlayChord?.(midi, deg);
    setTimeout(() => {
      if (pressedPad === deg) pressedPad = null;
    }, 240);
  }
</script>

<section class="panel-card easy-panel">
  <div class="easy-hero">
    <div>
      <h2 class="easy-title">✨ Easy Vibe Mode <span class="easy-sub">No synth degree required — just pick a mood and play</span></h2>
    </div>
    <div class="hero-actions">
      <button class="big-play" class:playing onclick={onTogglePlay} type="button">
        {playing ? '⏸ Pause Music' : '▶ Start Jamming'}
      </button>
      <button class="pill-btn" onclick={onOpenPro} type="button" title="Open full TR-808, TB-303 & Juno-60 studio rack">
        Switch to Pro Desk →
      </button>
    </div>
  </div>

  <!-- Step 1: Pick a Mood -->
  <div class="easy-section">
    <div class="sec-head">
      <span class="sec-num">1</span>
      <span class="sec-title">Pick a Vibe</span>
      <span class="sec-hint">Loads matching drums, bass, synth & tape effects automatically</span>
    </div>
    <div class="mood-grid">
      {#each moodCards as m}
        <button
          class="mood-card"
          class:active={activePresetId === m.id}
          style="--mc: {m.accent}"
          onclick={() => {
            onSelectPreset?.(m.id);
            if (!playing) onTogglePlay?.();
          }}
          type="button"
        >
          <span class="m-icon">{m.icon}</span>
          <span class="m-title">{m.title}</span>
          <span class="m-vibe">{m.vibe}</span>
        </button>
      {/each}
    </div>
  </div>

  <!-- Step 2: 5 Simple Plain-English Sliders -->
  <div class="easy-section">
    <div class="sec-head">
      <span class="sec-num">2</span>
      <span class="sec-title">Shape the Feeling</span>
      <span class="sec-hint">Slide anything while the music plays — you can't break it</span>
    </div>

    <div class="macro-grid">
      <label class="macro-card">
        <div class="macro-top">
          <span>☀️ Brightness</span>
          <span class="mono m-val">{Math.round(brightnessAmt * 100)}%</span>
        </div>
        <input
          type="range"
          min="0.12"
          max="0.92"
          step="0.01"
          value={brightnessAmt}
          oninput={(e) => setBrightness(Number(e.currentTarget.value))}
        />
        <span class="macro-desc">Dark & underwater ↔ Bright & open</span>
      </label>

      <label class="macro-card">
        <div class="macro-top">
          <span>📼 Tape Warmth</span>
          <span class="mono m-val">{Math.round(fx.tapeWarmth * 100)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={fx.tapeWarmth}
          oninput={(e) => {
            const v = Number(e.currentTarget.value);
            onUpdateFx?.('tapeWarmth', v);
            onUpdateJuno?.('drift', Math.min(0.95, v * 0.95));
          }}
        />
        <span class="macro-desc">Crisp modern ↔ Nostalgic cassette wobble</span>
      </label>

      <label class="macro-card">
        <div class="macro-top">
          <span>🌌 Dreamy Space</span>
          <span class="mono m-val">{Math.round(spaceAmt * 100)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="0.85"
          step="0.01"
          value={spaceAmt}
          oninput={(e) => setSpace(Number(e.currentTarget.value))}
        />
        <span class="macro-desc">Dry & close ↔ Huge sunset echo & reverb</span>
      </label>

      <label class="macro-card">
        <div class="macro-top">
          <span>🌀 Auto-Evolve</span>
          <span class="mono m-val">{Math.round(evolve.amount * 100)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={evolve.amount}
          oninput={(e) => onUpdateEvolve?.({ ...evolve, amount: Number(e.currentTarget.value) })}
        />
        <span class="macro-desc">Steady loop ↔ Gently evolves on its own</span>
      </label>

      <label class="macro-card">
        <div class="macro-top">
          <span>🥁 Speed ({bpm} BPM)</span>
          <span class="mono m-val">{speedLabel}</span>
        </div>
        <input
          type="range"
          min="76"
          max="140"
          step="1"
          value={bpm}
          oninput={(e) => onChangeBpm?.(Number(e.currentTarget.value))}
        />
        <span class="macro-desc">Slow chillwave ↔ Upbeat dance groove</span>
      </label>
    </div>
  </div>

  <!-- Step 3: Live Performance Toys + 1-Finger Chord Pads -->
  <div class="easy-split">
    <div class="easy-section">
      <div class="sec-head">
        <span class="sec-num">3</span>
        <span class="sec-title">Live DJ Moments</span>
      </div>
      <div class="toy-grid">
        <button
          class="toy-btn"
          class:engaged={stemKills.kick}
          onclick={() => onToggleStemKill?.('kick')}
          type="button"
        >
          <span class="t-main">{stemKills.kick ? '💥 Drop Beat Back In!' : '🎧 Lift Kick Out'}</span>
          <span class="t-sub">Build tension, then tap again to drop</span>
        </button>

        <button
          class="toy-btn wash"
          class:engaged={perfState.wash}
          onpointerdown={(e) => { e.preventDefault(); onSetPerf?.('wash', true); }}
          onpointerup={() => onSetPerf?.('wash', false)}
          onpointerleave={() => onSetPerf?.('wash', false)}
          onpointercancel={() => onSetPerf?.('wash', false)}
          type="button"
        >
          <span class="t-main">🌊 Hold for Dream Wash</span>
          <span class="t-sub">Press & hold for huge floating echo</span>
        </button>

        <button
          class="toy-btn"
          class:engaged={perfState.halfTime}
          onclick={() => onSetPerf?.('halfTime', !perfState.halfTime)}
          type="button"
        >
          <span class="t-main">🐢 {perfState.halfTime ? 'Back to Normal Speed' : 'Half-Speed Chill'}</span>
          <span class="t-sub">Instant dreamy slow-motion feel</span>
        </button>

        <div class="mutate-pair">
          <button class="toy-btn mutate" onclick={onMutateNow} type="button">
            <span class="t-main">🎲 Surprise Me</span>
            <span class="t-sub">Fresh musical twist</span>
          </button>
          {#if hasAnchor}
            <button class="toy-btn revert" onclick={onRevertAnchor} type="button">
              <span class="t-main">↺ Undo</span>
              <span class="t-sub">Original hook</span>
            </button>
          {/if}
        </div>
      </div>
    </div>

    <div class="easy-section">
      <div class="sec-head">
        <span class="sec-num">4</span>
        <span class="sec-title">Tap Chords Along (Zero Wrong Notes)</span>
      </div>
      <div class="chord-grid">
        {#each chordPads as pad}
          {@const noteName = midiToName(scaleDegreeToMidi(rootNote, scale, pad.deg, 3))}
          <button
            class="chord-btn"
            class:pressed={pressedPad === pad.deg}
            onpointerdown={(e) => { e.preventDefault(); tapChord(pad.deg); }}
            type="button"
          >
            <span class="c-roman">{pad.roman}</span>
            <span class="c-note">{noteName}</span>
            <span class="c-mood">{pad.mood}</span>
          </button>
        {/each}
      </div>
    </div>
  </div>
</section>

<style>
  .easy-panel {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 18px;
    background:
      radial-gradient(ellipse 70% 50% at 15% 0%, rgba(255, 140, 26, 0.1), transparent 60%),
      radial-gradient(ellipse 60% 50% at 85% 100%, rgba(0, 229, 255, 0.08), transparent 60%),
      linear-gradient(180deg, rgba(22, 26, 38, 0.96), rgba(13, 15, 22, 0.98));
  }

  .easy-hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--border-subtle);
  }

  .easy-title {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }

  .easy-sub {
    font-size: 12px;
    font-weight: 500;
    color: var(--text-secondary);
  }

  .hero-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .big-play {
    padding: 9px 18px;
    font-size: 13px;
    font-weight: 700;
    border-radius: 10px;
    background: linear-gradient(135deg, #ff8c1a, #ff2e97);
    border: none;
    color: #fff;
    box-shadow: 0 6px 20px rgba(255, 140, 26, 0.35);
  }
  .big-play.playing {
    background: linear-gradient(135deg, #00b8d9, #6366f1);
    box-shadow: 0 6px 20px rgba(0, 229, 255, 0.35);
  }

  .easy-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .sec-head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .sec-num {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: rgba(0, 229, 255, 0.16);
    border: 1px solid var(--c-cyan);
    color: var(--c-cyan);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .sec-title {
    font-size: 14px;
    font-weight: 700;
  }

  .sec-hint {
    font-size: 12px;
    color: var(--text-muted);
  }

  .mood-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    gap: 10px;
  }

  .mood-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    padding: 12px 14px;
    border-radius: 12px;
    background: rgba(11, 13, 20, 0.72);
    border: 1px solid var(--border-subtle);
    text-align: left;
  }

  .mood-card:hover {
    border-color: color-mix(in srgb, var(--mc) 65%, white);
    transform: translateY(-1px);
  }

  .mood-card.active {
    background: linear-gradient(145deg, color-mix(in srgb, var(--mc) 22%, #121520), rgba(11, 13, 20, 0.92));
    border-color: var(--mc);
    box-shadow: 0 0 20px color-mix(in srgb, var(--mc) 28%, transparent);
  }

  .m-icon { font-size: 20px; }
  .m-title { font-size: 14px; font-weight: 700; color: #fff; }
  .m-vibe { font-size: 11px; color: var(--text-secondary); }

  .macro-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 10px;
  }

  .macro-card {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 12px 14px;
    border-radius: 11px;
    background: rgba(9, 11, 18, 0.7);
    border: 1px solid var(--border-subtle);
  }

  .macro-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 700;
  }

  .m-val {
    font-size: 11px;
    color: var(--c-cyan);
  }

  .macro-card input[type='range'] {
    width: 100%;
    accent-color: var(--c-orange);
    cursor: pointer;
    margin: 2px 0;
  }

  .macro-desc {
    font-size: 11px;
    color: var(--text-muted);
  }

  .easy-split {
    display: grid;
    grid-template-columns: 1fr 1.2fr;
    gap: 16px;
  }

  .toy-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }

  .toy-btn {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 12px;
    border-radius: 11px;
    background: rgba(16, 19, 30, 0.85);
    border: 1px solid var(--border-mid);
    text-align: left;
    touch-action: none;
  }

  .toy-btn.engaged {
    background: rgba(255, 140, 26, 0.24);
    border-color: var(--c-orange);
    box-shadow: 0 0 18px rgba(255, 140, 26, 0.35);
  }

  .toy-btn.wash.engaged {
    background: rgba(168, 85, 247, 0.28);
    border-color: var(--c-violet);
    box-shadow: 0 0 18px rgba(168, 85, 247, 0.45);
  }

  .mutate-pair {
    display: flex;
    gap: 6px;
  }
  .mutate-pair .toy-btn {
    flex: 1;
  }

  .t-main { font-size: 12px; font-weight: 700; color: #fff; }
  .t-sub { font-size: 10px; color: var(--text-secondary); }

  .chord-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 6px;
  }

  .chord-btn {
    height: 82px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    border-radius: 11px;
    background: linear-gradient(180deg, #1d2236, #111421);
    border: 1px solid var(--border-mid);
    touch-action: manipulation;
  }

  .chord-btn:hover {
    border-color: var(--c-cyan);
  }

  .chord-btn.pressed {
    background: linear-gradient(180deg, rgba(255, 140, 26, 0.55), rgba(255, 46, 151, 0.35));
    border-color: #fff;
    box-shadow: 0 0 20px rgba(255, 140, 26, 0.55);
    transform: scale(0.96);
  }

  .c-roman {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 800;
    color: var(--c-orange);
  }

  .c-note {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
    color: #fff;
  }

  .c-mood {
    font-size: 9px;
    color: var(--text-muted);
  }

  @media (max-width: 900px) {
    .easy-split {
      grid-template-columns: 1fr;
    }
    .chord-grid {
      grid-template-columns: repeat(4, 1fr);
    }
  }
</style>
