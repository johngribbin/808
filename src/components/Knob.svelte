<script>
  // Tactile Hardware Rotary Knob — supports vertical drag, touch, scroll wheel, Shift fine-tune & double-click reset
  let {
    label = '',
    value = 0.5,
    min = 0,
    max = 1,
    step = 0.01,
    defaultValue = 0.5,
    color = '#00e5ff',
    bipolar = false,
    size = 44,
    format = null,
    onchange
  } = $props();

  let dragging = $state(false);
  let startY = 0;
  let startVal = 0;

  let norm = $derived(Math.max(0, Math.min(1, (value - min) / (max - min || 1))));
  // Sweep from -135deg to +135deg
  let angle = $derived(-135 + norm * 270);

  const cx = 24;
  const cy = 24;
  const r = 18;

  function polarToXY(deg) {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function describeArc(startDeg, endDeg) {
    const s = polarToXY(startDeg);
    const e = polarToXY(endDeg);
    const diff = endDeg - startDeg;
    const largeArc = Math.abs(diff) > 180 ? 1 : 0;
    const sweep = diff >= 0 ? 1 : 0;
    return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweep} ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
  }

  let trackPath = $derived(describeArc(-135, 135));
  let valuePath = $derived.by(() => {
    if (bipolar) {
      const midDeg = 0;
      if (Math.abs(angle - midDeg) < 1) return '';
      return describeArc(midDeg, angle);
    }
    if (norm < 0.005) return '';
    return describeArc(-135, angle);
  });

  let displayVal = $derived.by(() => {
    if (format) return format(value);
    if (bipolar) {
      const pct = Math.round(((value - (min + max) / 2) / ((max - min) / 2)) * 100);
      return pct === 0 ? 'CTR' : pct > 0 ? `+${pct}` : `${pct}`;
    }
    return `${Math.round(norm * 100)}`;
  });

  function commit(next) {
    const clamped = Math.max(min, Math.min(max, next));
    const snapped = step ? Math.round(clamped / step) * step : clamped;
    const clean = Number(snapped.toFixed(4));
    if (clean !== value) onchange?.(clean);
  }

  function onPointerDown(e) {
    e.preventDefault();
    dragging = true;
    startY = e.clientY;
    startVal = value;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const dy = startY - e.clientY;
    const sensitivity = e.shiftKey ? 450 : 145;
    const delta = (dy / sensitivity) * (max - min);
    commit(startVal + delta);
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {}
  }

  function onWheel(e) {
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    const inc = (max - min) * (e.shiftKey ? 0.01 : 0.04);
    commit(value + dir * inc);
  }

  function onDblClick() {
    commit(defaultValue);
  }
</script>

<div class="knob-wrap" class:dragging style="--knob-color: {color}">
  <div
    class="knob-hit"
    role="slider"
    tabindex="0"
    aria-label={label}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={value}
    style="width: {size}px; height: {size}px"
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
    onwheel={onWheel}
    ondblclick={onDblClick}
    onkeydown={(e) => {
      const inc = (max - min) * 0.05;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); commit(value + inc); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); commit(value - inc); }
    }}
  >
    <svg viewBox="0 0 48 48" width={size} height={size}>
      <!-- Background arc -->
      <path d={trackPath} fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="3.2" stroke-linecap="round" />
      <!-- Active glow arc -->
      {#if valuePath}
        <path
          d={valuePath}
          fill="none"
          stroke={color}
          stroke-width="3.4"
          stroke-linecap="round"
          style="filter: drop-shadow(0 0 4px {color})"
        />
      {/if}
      <!-- Hardware dial cap -->
      <circle cx="24" cy="24" r="13.2" fill="url(#knobGrad)" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
      <!-- Pointer indicator -->
      <g transform="rotate({angle} 24 24)">
        <line x1="24" y1="13" x2="24" y2="18.5" stroke={color} stroke-width="2.4" stroke-linecap="round" />
      </g>
      <defs>
        <linearGradient id="knobGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2a2f42" />
          <stop offset="100%" stop-color="#11131c" />
        </linearGradient>
      </defs>
    </svg>
  </div>
  {#if label}
    <span class="knob-label">{label}</span>
  {/if}
  <span class="knob-val">{displayVal}</span>
</div>

<style>
  .knob-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    min-width: 48px;
  }

  .knob-hit {
    cursor: ns-resize;
    touch-action: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    transition: transform 0.1s ease;
  }

  .knob-wrap.dragging .knob-hit {
    transform: scale(1.06);
  }

  .knob-label {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-secondary);
    white-space: nowrap;
  }

  .knob-val {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    color: var(--knob-color);
    opacity: 0.85;
    line-height: 1;
  }
</style>
