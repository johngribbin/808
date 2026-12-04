<script>
  // Friendly Zero-Jargon Quick-Start Guide Modal for newcomers & portfolio visitors
  let { open = false, onClose, onTryEasy, onLoadTycho } = $props();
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
          <h3>Welcome to 808 // STUDIO</h3>
          <p class="sub">A zero-dependency 1980–84 analog drum machine & synth playground in your browser.</p>
        </div>
        <button class="pill-btn" onclick={onClose} type="button">✕ Close</button>
      </div>

      <div class="cards-grid">
        <div class="tip-card">
          <span class="tip-num">1</span>
          <h4>Start in Easy Vibe Mode</h4>
          <p>Never used a drum machine? Click <strong>✨ EASY VIBE</strong> to pick a mood (like <em>Coastline</em> for chill Tycho sunsets), slide 5 plain-English mood controls, and tap chords with zero wrong notes.</p>
        </div>

        <div class="tip-card">
          <span class="tip-num">2</span>
          <h4>Swipe to Paint Beats</h4>
          <p>In <strong>TR-808</strong>, click and drag across the glowing Red/Orange/Yellow/Cream squares to draw rhythms. Hold <strong>Shift + Click</strong> (or Right-Click) for louder accented hits.</p>
        </div>

        <div class="tip-card">
          <span class="tip-num">3</span>
          <h4>Drag Knobs Up & Down</h4>
          <p>Every circular dial works by dragging vertically (or scroll wheel). <strong>Double-click</strong> any knob to reset it. On <strong>TB-303</strong> and <strong>Juno-60</strong>, drag pitch bars vertically — everything stays locked in key!</p>
        </div>

        <div class="tip-card">
          <span class="tip-num">4</span>
          <h4>Play Live, Share, or Download</h4>
          <p>Press <strong>Space</strong> to Play/Pause, tap <strong>Z–M / A–J</strong> on your keyboard to jam chords, sweep the glowing <strong>XY Pad</strong>, copy a playable link with <strong>SHARE</strong>, or render a stereo <strong>WAV ↓</strong> file.</p>
        </div>
      </div>

      <div class="modal-foot">
        <button
          class="cta-btn"
          onclick={() => {
            onLoadTycho?.();
            onTryEasy?.();
            onClose?.();
          }}
          type="button"
        >
          🌅 Try "Coastline" in Easy Vibe Mode
        </button>
        <button class="pill-btn" onclick={onClose} type="button">Explore Pro Desk</button>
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
