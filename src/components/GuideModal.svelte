<script>
  // Friendly Quick-Start Guide Modal for both Party Mode and Pro Studio
  let { open = false, mode = 'party', onClose, onTryParty, onOpenStudio, onLoadTycho } = $props();
</script>

{#if open}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={onClose}
    onkeydown={(e) => { if (e.key === 'Escape') onClose?.(); }}
  >
    <div
      class="modal-card"
      role="dialog"
      tabindex="-1"
      aria-modal="true"
      aria-label="How to use 808 Studio"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => { if (e.key === 'Escape') onClose?.(); }}
    >
      <div class="modal-head">
        <div>
          <h3>{mode === 'party' ? '808 // PARTY MODE' : 'Welcome to 808 // STUDIO'}</h3>
          <p class="sub">
            {mode === 'party'
              ? 'Throw it on at a party and let it cook — or grab the light yourself.'
              : 'A zero-dependency 1980–84 analog drum machine & synth playground in your browser.'}
          </p>
        </div>
        <button class="pill-btn" onclick={onClose} type="button">✕ Close</button>
      </div>

      {#if mode === 'party'}
        <div class="cards-grid">
          <div class="tip-card">
            <span class="tip-num">1</span>
            <h4>Auto: Let It Cook</h4>
            <p>In <strong>AUTO</strong>, the light drifts between six vibes on its own, doing real phrase-aligned DJ mixes (filter sweeps, stem drops, smooth tempo ramps) with zero key clashes.</p>
          </div>

          <div class="tip-card">
            <span class="tip-num">2</span>
            <h4>Manual: Drag, Tap &amp; Fling</h4>
            <p>Touch the map to take over. <strong>Drag</strong> inside a glow to shape energy (up/down) and brightness (left/right). Hold inside a new glow to queue a DJ mix, <strong>tap</strong> empty space to play in-key notes, <strong>scroll</strong> for space/reverb, or <strong>fling</strong> the light for a surprise.</p>
          </div>
        </div>
      {:else}
        <div class="cards-grid">
          <div class="tip-card">
            <span class="tip-num">1</span>
            <h4>Party Vibe Map</h4>
            <p>Click <strong>✦ PARTY</strong> anytime for the full-screen Vibe Map with Auto-DJ mixing, drag-the-light control, and tap-to-play notes.</p>
          </div>

          <div class="tip-card">
            <span class="tip-num">2</span>
            <h4>Swipe to Paint Beats</h4>
            <p>In <strong>TR-808</strong>, click and drag across the glowing squares to draw rhythms. Hold <strong>Shift + Click</strong> (or Right-Click) for louder accented hits.</p>
          </div>

          <div class="tip-card">
            <span class="tip-num">3</span>
            <h4>Drag Knobs Up &amp; Down</h4>
            <p>Every circular dial works by dragging vertically (or scroll wheel). <strong>Double-click</strong> any knob to reset it. On <strong>TB-303</strong> and <strong>Juno-60</strong>, everything stays locked in key.</p>
          </div>

          <div class="tip-card">
            <span class="tip-num">4</span>
            <h4>Play Live, Share, or Download</h4>
            <p>Press <strong>Space</strong> to Play/Pause, tap <strong>Z–M / A–J</strong> on your keyboard to jam chords, sweep the <strong>XY Pad</strong>, copy a link with <strong>SHARE</strong>, or render a <strong>WAV ↓</strong>.</p>
          </div>
        </div>
      {/if}

      <div class="modal-foot">
        <button
          class="cta-btn"
          onclick={() => {
            onLoadTycho?.();
            onTryParty?.();
            onClose?.();
          }}
          type="button"
        >
          ✦ Back to Party Vibe Map
        </button>
        <button
          class="pill-btn"
          onclick={() => {
            onOpenStudio?.();
            onClose?.();
          }}
          type="button"
        >
          Open Pro Studio ⚙
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(4, 6, 12, 0.78);
    backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }

  .modal-card {
    width: 100%;
    max-width: 720px;
    max-height: 90vh;
    overflow-y: auto;
    background: linear-gradient(180deg, #191d2b, #0e1018);
    border: 1px solid rgba(0, 229, 255, 0.35);
    border-radius: 16px;
    padding: 20px;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.7);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .modal-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .modal-head h3 {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 18px;
    color: #fff;
  }

  .sub {
    margin: 4px 0 0;
    font-size: 13px;
    color: var(--text-secondary);
  }

  .cards-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }

  .tip-card {
    background: rgba(7, 9, 15, 0.72);
    border: 1px solid var(--border-subtle);
    border-radius: 12px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .tip-num {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: rgba(255, 140, 26, 0.2);
    border: 1px solid var(--c-orange);
    color: var(--c-orange);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .tip-card h4 {
    margin: 0;
    font-size: 14px;
    color: #fff;
  }

  .tip-card p {
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--text-secondary);
  }

  .modal-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 8px;
    border-top: 1px solid var(--border-subtle);
  }

  .cta-btn {
    padding: 10px 18px;
    font-size: 13px;
    font-weight: 700;
    border-radius: 10px;
    border: none;
    background: linear-gradient(135deg, #ff8c1a, #ff2e97);
    color: #fff;
    box-shadow: 0 6px 20px rgba(255, 140, 26, 0.35);
  }

  @media (max-width: 640px) {
    .cards-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
