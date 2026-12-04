<script>
  // 60fps OLED Oscilloscope & Spectrum Visualizer — zero DOM allocations
  let { getAnalyser, playing = false } = $props();

  let canvasEl = $state(null);
  let mode = $state('dual'); // 'dual' | 'wave' | 'bars'

  function cycleMode() {
    mode = mode === 'dual' ? 'wave' : mode === 'wave' ? 'bars' : 'dual';
  }

  $effect(() => {
    const canvas = canvasEl;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = 0;

    let timeBuf = null;
    let freqBuf = null;

    function draw() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 160;
      const h = canvas.clientHeight || 40;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep OLED screen background
      ctx.fillStyle = '#07090f';
      ctx.fillRect(0, 0, w, h);

      // Subtle CRT grid lines
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const analyser = getAnalyser?.();
      if (analyser) {
        if (!timeBuf || timeBuf.length !== analyser.fftSize) {
          timeBuf = new Uint8Array(analyser.fftSize);
          freqBuf = new Uint8Array(analyser.frequencyBinCount);
        }

        if (mode === 'bars' || mode === 'dual') {
          analyser.getByteFrequencyData(freqBuf);
          const barCount = 24;
          const barW = w / barCount;
          for (let i = 0; i < barCount; i++) {
            const idx = Math.floor(Math.pow(i / barCount, 1.45) * (freqBuf.length * 0.65));
            const val = freqBuf[idx] / 255;
            const bh = val * (h - 4);
            const hue = 185 + (i / barCount) * 145;
            ctx.fillStyle = mode === 'dual' ? `hsla(${hue}, 100%, 60%, 0.28)` : `hsla(${hue}, 100%, 58%, 0.85)`;
            ctx.fillRect(i * barW + 1, h - bh, Math.max(1.5, barW - 2), bh);
          }
        }

        if (mode === 'wave' || mode === 'dual') {
          analyser.getByteTimeDomainData(timeBuf);
          ctx.strokeStyle = '#00e5ff';
          ctx.lineWidth = 1.7;
          ctx.shadowColor = '#00e5ff';
          ctx.shadowBlur = 6;
          ctx.beginPath();
          const step = w / timeBuf.length;
          for (let i = 0; i < timeBuf.length; i += 2) {
            const v = (timeBuf[i] - 128) / 128;
            const y = h / 2 + v * (h * 0.44);
            const x = i * step;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else {
        // Standby neon flatline pulse
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  });
</script>

<button
  class="scope-shell"
  onclick={cycleMode}
  title="Live Audio Scope — click to switch view ({mode})"
  type="button"
>
  <canvas bind:this={canvasEl} class="scope-canvas"></canvas>
  <span class="scope-tag">{playing ? mode.toUpperCase() : 'IDLE'}</span>
</button>

<style>
  .scope-shell {
    position: relative;
    width: 118px;
    height: 34px;
    padding: 0;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid rgba(0, 229, 255, 0.28);
    background: #07090f;
    box-shadow: inset 0 0 12px rgba(0, 229, 255, 0.12);
    flex-shrink: 0;
  }

  .scope-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }

  .scope-tag {
    position: absolute;
    top: 2px;
    right: 5px;
    font-family: var(--font-mono);
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: rgba(0, 229, 255, 0.72);
    pointer-events: none;
  }

  @media (max-width: 640px) {
    .scope-shell {
      width: 96px;
      height: 32px;
    }
  }
</style>
