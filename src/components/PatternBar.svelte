<script>
  // Live DJ Pattern Bank (A/B/C/D quantized queueing), Song Arrangement Chain, & EVOLVE Auto-Mutation Bar

  let {
    activePattern = 'A',
    queuedPattern = null,
    songMode = false,
    songChain = ['A', 'A', 'B', 'B'],
    songCursor = 0,
    evolve = { amount: 0, intervalBars: 2, lockKick: true, lock303: false, lockJuno: false },
    hasAnchor = false,
    evolvePulse = false,
    onSelectPattern,
    onDuplicatePattern,
    onToggleSongMode,
    onAddSongBar,
    onRemoveSongBar,
    onUpdateEvolve,
    onMutateNow,
    onSaveAnchor,
    onRevertAnchor
  } = $props();

  const banks = ['A', 'B', 'C', 'D'];
</script>

<section class="pattern-bar">
  <!-- Pattern Banks A-D + Quantized Launch -->
  <div class="block">
    <span class="blk-label">BANK</span>
    <div class="bank-row">
      {#each banks as b}
        <button
          class="bank-btn"
          class:active={activePattern === b}
          class:queued={queuedPattern === b}
          onclick={() => onSelectPattern?.(b)}
          title="Switch to Pattern {b} (quantized on next bar while playing)"
          type="button"
        >
          {b}
        </button>
      {/each}
      <button
        class="pill-btn"
        onclick={onDuplicatePattern}
        title="Copy current pattern to the next bank slot"
        type="button"
      >
        DUP→
      </button>
    </div>
  </div>

  <!-- PAT vs SONG Arrangement Chain -->
  <div class="block song-block">
    <button
      class="pill-btn"
      class:active={songMode}
      onclick={onToggleSongMode}
      title="Toggle between looping current Pattern or playing full Song Chain"
      type="button"
    >
      {songMode ? 'SONG ON' : 'SONG CHAIN'}
    </button>

    <div class="chain-pills">
      {#each songChain as barPat, idx}
        <button
          class="chain-pill"
          class:current={songMode && songCursor === idx}
          onclick={() => onRemoveSongBar?.(idx)}
          title="Click to remove bar {idx + 1} ({barPat})"
          type="button"
        >
          {barPat}
        </button>
      {/each}
      <div class="add-chain">
        {#each banks as b}
          <button class="mini-add" onclick={() => onAddSongBar?.(b)} title="Append Pattern {b} to song" type="button">
            +{b}
          </button>
        {/each}
      </div>
    </div>
  </div>

  <!-- LIVE EVOLVE GENERATIVE DJ ENGINE -->
  <div class="block evolve-block" class:pulsing={evolvePulse}>
    <div class="evolve-head">
      <span class="evolve-dot" class:on={evolve.amount > 0}></span>
      <span class="blk-label cyan">EVOLVE</span>
      <span class="mono pct">{Math.round(evolve.amount * 100)}%</span>
    </div>

    <input
      class="evolve-slider"
      type="range"
      min="0"
      max="1"
      step="0.05"
      value={evolve.amount}
      aria-label="Auto-evolve groove intensity"
      oninput={(e) => onUpdateEvolve?.({ ...evolve, amount: Number(e.currentTarget.value) })}
    />

    <div class="evolve-ctrls">
      <button
        class="pill-btn micro"
        onclick={() => onUpdateEvolve?.({ ...evolve, intervalBars: evolve.intervalBars === 2 ? 4 : 2 })}
        title="Mutate every {evolve.intervalBars} bars"
        type="button"
      >
        {evolve.intervalBars}B
      </button>

      <button
        class="pill-btn micro"
        class:active-red={evolve.lockKick}
        onclick={() => onUpdateEvolve?.({ ...evolve, lockKick: !evolve.lockKick })}
        title="Lock 808 Kick during evolution so the groove stays anchored"
        type="button"
      >
        🔒BD
      </button>

      <button
        class="pill-btn micro"
        class:active-acid={evolve.lock303}
        onclick={() => onUpdateEvolve?.({ ...evolve, lock303: !evolve.lock303 })}
        title="Lock TB-303 bassline during evolution"
        type="button"
      >
        🔒303
      </button>

      <button
        class="pill-btn micro mutate-btn"
        onclick={onMutateNow}
        title="Mutate groove right now!"
        type="button"
      >
        ✦ MUTATE
      </button>

      <button
        class="pill-btn micro"
        onclick={onSaveAnchor}
        title="Save current groove as Anchor snapshot"
        type="button"
      >
        SNAP
      </button>

      {#if hasAnchor}
        <button
          class="pill-btn micro active-magenta"
          onclick={onRevertAnchor}
          title="Snap back to saved Anchor groove!"
          type="button"
        >
          ↺ REVERT
        </button>
      {/if}
    </div>
  </div>
</section>

<style>
  .pattern-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 14px;
    padding: 8px 14px;
    background: linear-gradient(180deg, rgba(20, 23, 34, 0.9), rgba(13, 15, 22, 0.95));
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
  }

  .block {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .blk-label {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--text-muted);
  }
  .blk-label.cyan {
    color: var(--c-cyan);
  }

  .bank-row {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .bank-btn {
    width: 30px;
    height: 28px;
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 800;
    background: var(--bg-recess);
    border: 1px solid var(--border-mid);
    color: var(--text-secondary);
  }

  .bank-btn.active {
    background: rgba(255, 140, 26, 0.22);
    border-color: var(--c-orange);
    color: var(--c-orange);
    box-shadow: 0 0 10px rgba(255, 140, 26, 0.3);
  }

  .bank-btn.queued {
    border-color: var(--c-cyan);
    color: var(--c-cyan);
    animation: pulseQueue 0.5s ease-in-out infinite alternate;
  }

  @keyframes pulseQueue {
    from { box-shadow: 0 0 2px var(--c-cyan); }
    to { box-shadow: 0 0 14px var(--c-cyan); background: rgba(0, 229, 255, 0.22); }
  }

  .song-block {
    flex: 1;
    min-width: 220px;
  }

  .chain-pills {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }

  .chain-pill {
    width: 24px;
    height: 24px;
    padding: 0;
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 800;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
  }
  .chain-pill:hover {
    border-color: var(--c-red);
    color: var(--c-red);
  }
  .chain-pill.current {
    background: rgba(0, 229, 255, 0.25);
    border-color: var(--c-cyan);
    color: var(--c-cyan);
    box-shadow: 0 0 8px rgba(0, 229, 255, 0.45);
  }

  .add-chain {
    display: flex;
    gap: 2px;
    margin-left: 4px;
  }

  .mini-add {
    padding: 2px 5px;
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    color: var(--text-muted);
    background: transparent;
    border: 1px dashed var(--border-mid);
  }
  .mini-add:hover {
    color: var(--c-cyan);
    border-color: var(--c-cyan);
  }

  .evolve-block {
    padding: 4px 10px;
    border-radius: 8px;
    background: rgba(0, 229, 255, 0.04);
    border: 1px solid rgba(0, 229, 255, 0.18);
    transition: box-shadow 0.25s ease;
  }

  .evolve-block.pulsing {
    box-shadow: 0 0 18px rgba(0, 229, 255, 0.45);
    border-color: var(--c-cyan);
  }

  .evolve-head {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .evolve-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #334155;
  }
  .evolve-dot.on {
    background: var(--c-cyan);
    box-shadow: 0 0 8px var(--c-cyan);
  }

  .pct {
    font-size: 10px;
    font-weight: 700;
    color: var(--c-cyan);
    min-width: 28px;
  }

  .evolve-slider {
    width: 74px;
    accent-color: var(--c-cyan);
    cursor: pointer;
    margin: 0;
  }

  .evolve-ctrls {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }

  .pill-btn.micro {
    padding: 3px 7px;
    font-size: 10px;
  }

  .mutate-btn {
    border-color: rgba(0, 229, 255, 0.4);
    color: var(--c-cyan);
  }
</style>
