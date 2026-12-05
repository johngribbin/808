<script>
  let { onStartParty, onOpenStudio } = $props();
</script>

<div class="splash-backdrop" role="dialog" aria-modal="true" aria-label="Start 808 Party Mode">
  <div class="splash-card">
    <div class="splash-badge">808 // PARTY MODE</div>
    <h1>Let it cook, or take the wheel.</h1>
    <p>
      Pure analog synths &amp; drums synthesized live in your browser.
      In <b>Auto</b>, it DJ-mixes between vibes on its own. Touch the glow anytime to cook yourself.
    </p>
    <button class="start-btn" onclick={onStartParty} type="button">
      ▶ Start the party
    </button>
    <button class="studio-link" onclick={onOpenStudio} type="button">
      or open the Pro Studio rack →
    </button>
  </div>
</div>

<style>
  .splash-backdrop {
    position: absolute;
    inset: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: rgba(6, 6, 11, 0.52);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
  }

  .splash-card {
    max-width: 460px;
    width: 100%;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
  }

  .splash-badge {
    font: 700 11px/1 ui-monospace, 'SF Mono', Menlo, monospace;
    letter-spacing: 0.24em;
    color: rgba(255, 255, 255, 0.65);
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.06);
  }

  h1 {
    margin: 0;
    font-size: clamp(30px, 4.5vw, 44px);
    font-weight: 800;
    letter-spacing: -0.035em;
    line-height: 1.05;
    color: #fff;
  }

  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
    color: rgba(255, 255, 255, 0.72);
  }

  p b {
    color: #fff;
  }

  .start-btn {
    margin-top: 6px;
    border: 0;
    border-radius: 999px;
    padding: 16px 34px;
    font-size: 16px;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: #09080f;
    background: #ffffff;
    box-shadow: 0 0 40px rgba(255, 140, 60, 0.45), 0 12px 32px rgba(0, 0, 0, 0.45);
    cursor: pointer;
    transition: transform 0.16s ease, box-shadow 0.2s ease;
  }

  .start-btn:hover {
    transform: scale(1.04);
    box-shadow: 0 0 56px rgba(255, 140, 60, 0.65), 0 16px 40px rgba(0, 0, 0, 0.55);
  }

  .start-btn:active {
    transform: scale(0.97);
  }

  .studio-link {
    border: 0;
    background: transparent;
    color: rgba(255, 255, 255, 0.55);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    padding: 6px 12px;
    transition: color 0.2s;
  }

  .studio-link:hover {
    color: #fff;
  }
</style>
