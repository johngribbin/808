<script>
  import { onMount } from 'svelte';
  import {
    VIBE_REGIONS,
    blendRegionColor,
    getRegionById,
    macrosAt,
    nearestRegion,
    noteAt,
    regionWeights,
    updateRegionWithHysteresis
  } from '../../state/vibeMap.js';

  let {
    mode = 'auto', // 'auto' | 'manual'
    playing = false,
    bpm = 96,
    rootNote = 2,
    scale = 'major',
    activePresetId = 'coastline',
    autoDjStatus = { phase: 'idle', currentPresetId: 'coastline', nextPresetId: 'hawkins_lab', targetPresetId: null, progress: 0 },
    spaceValue = 0.5,
    fxSignal = { type: '', seq: 0 },
    washActive = false,
    getAnalyser,
    onTakeControl,
    onQueueVibe,
    onMacrosChange,
    onSpaceChange,
    onTapNote,
    onFlingSurprise,
    onHoldChange,
    onBeatUpdate
  } = $props();

  let canvasEl = $state(null);
  let containerEl = $state(null);

  // Internal animation state (non-reactive for 60fps canvas performance)
  const orb = {
    x: 0.24,
    y: 0.34,
    tx: 0.24,
    ty: 0.34,
    vx: 0,
    vy: 0,
    r: 1.2
  };

  let tracker = { currentId: 'coastline', candidateId: null, candidateSince: null };
  let trail = [];
  let ripples = [];
  let notePops = [];
  let fxVisual = { drop: 0, build: 0, wash: 0 };
  let lastFxSeq = 0;

  let down = null;
  let moved = false;
  let lastPts = [];
  let flingActive = false;

  // Keep orb radius synced with external spaceValue changes
  $effect(() => {
    orb.r = 0.55 + Math.min(1, Math.max(0, spaceValue)) * 1.3;
  });

  // Sync tracker when activePresetId changes from outside (e.g. Auto-DJ swap)
  $effect(() => {
    if (tracker.currentId !== activePresetId) {
      tracker = { currentId: activePresetId, candidateId: null, candidateSince: null };
    }
  });

  // Trigger visual bursts when Drop / Build / Wash fires
  $effect(() => {
    if (fxSignal.seq && fxSignal.seq !== lastFxSeq) {
      lastFxSeq = fxSignal.seq;
      if (fxSignal.type === 'DROP') {
        fxVisual.drop = 1;
        for (let i = 0; i < 4; i++) {
          ripples.push({ x: orb.x, y: orb.y, t: -i * 0.07, big: true });
        }
      } else if (fxSignal.type === 'BUILD') {
        fxVisual.build = 1;
      } else if (fxSignal.type === 'WASH') {
        fxVisual.wash = 1;
      } else if (fxSignal.type === 'FLING') {
        ripples.push({ x: orb.x, y: orb.y, t: 0, big: true });
      }
    }
  });

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function toNorm(e) {
    const r = containerEl.getBoundingClientRect();
    const x = (e.clientX - r.left) / Math.max(1, r.width);
    const y = (e.clientY - r.top) / Math.max(1, r.height);
    return [
      Math.min(0.96, Math.max(0.04, x)),
      Math.min(0.86, Math.max(0.14, y))
    ];
  }

  function handlePointerDown(e) {
    if (!containerEl) return;
    const [x, y] = toNorm(e);
    down = { x, y, t: performance.now() };
    moved = false;
    flingActive = false;
    lastPts = [[x, y, performance.now()]];
    canvasEl?.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e) {
    if (!down) return;
    const [x, y] = toNorm(e);
    if (!moved && Math.hypot(x - down.x, y - down.y) > 0.016) {
      moved = true;
      if (mode === 'auto') onTakeControl?.();
    }
    if (moved) {
      orb.tx = x;
      orb.ty = y;
      orb.vx = 0;
      orb.vy = 0;
      lastPts.push([x, y, performance.now()]);
      if (lastPts.length > 6) lastPts.shift();
      onMacrosChange?.(macrosAt(x, y));
    }
  }

  function handlePointerUp(e) {
    if (!down) return;
    const [x, y] = toNorm(e);
    if (!moved) {
      // Tap anywhere -> play in-key note with ripple!
      if (mode === 'auto') onTakeControl?.();
      const note = noteAt(x, y, rootNote, scale);
      const col = blendRegionColor(x, y);
      ripples.push({ x, y, t: 0, big: false, col });
      notePops.push({ x, y, text: note.name, t: 0, col });
      onTapNote?.(note);
    } else if (lastPts.length >= 2) {
      const a = lastPts[0];
      const b = lastPts[lastPts.length - 1];
      const dt = Math.max(16, b[2] - a[2]);
      const vx = ((b[0] - a[0]) / dt) * 16;
      const vy = ((b[1] - a[1]) / dt) * 16;
      if (Math.hypot(vx, vy) > 0.015) {
        orb.vx = Math.max(-0.045, Math.min(0.045, vx * 1.35));
        orb.vy = Math.max(-0.045, Math.min(0.045, vy * 1.35));
        flingActive = true;
      }
    }
    down = null;
  }

  function handleWheel(e) {
    e.preventDefault();
    if (mode === 'auto') onTakeControl?.();
    const nextSpace = Math.min(1, Math.max(0, spaceValue - e.deltaY * 0.0009));
    onSpaceChange?.(nextSpace);
  }

  onMount(() => {
    const cx = canvasEl.getContext('2d');
    let W = 1280;
    let H = 800;
    let DPR = Math.min(2, window.devicePixelRatio || 1);
    let freqBuf = null;
    let rafId = 0;
    let hidden = document.hidden;

    function resize() {
      if (!containerEl || !canvasEl) return;
      const r = containerEl.getBoundingClientRect();
      W = Math.max(320, r.width);
      H = Math.max(240, r.height);
      DPR = Math.min(2, window.devicePixelRatio || 1);
      canvasEl.width = W * DPR;
      canvasEl.height = H * DPR;
      cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(containerEl);
    resize();

    let t0 = performance.now();
    let last = performance.now();
    let lastBeatIdx = 0;

    function frame(now) {
      if (hidden) return;
      const dt = Math.min(48, now - last);
      last = now;

      // Audio reactivity from real Web Audio analyser
      let kickEnergy = 0;
      let masterLevel = 0;
      const analyser = getAnalyser?.();
      if (analyser && playing) {
        if (!freqBuf || freqBuf.length !== analyser.frequencyBinCount) {
          freqBuf = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(freqBuf);
        let lowSum = 0;
        const lowBins = Math.min(8, freqBuf.length);
        for (let i = 0; i < lowBins; i++) lowSum += freqBuf[i];
        kickEnergy = lowSum / (lowBins * 255);

        let totalSum = 0;
        const step = Math.max(1, Math.floor(freqBuf.length / 32));
        let count = 0;
        for (let i = 0; i < freqBuf.length; i += step) {
          totalSum += freqBuf[i];
          count++;
        }
        masterLevel = count > 0 ? totalSum / (count * 255) : 0;
      }

      const beatMs = 60000 / Math.max(60, bpm || 96);
      const ph = ((now - t0) % beatMs) / beatMs;
      const clockBeat = playing ? Math.pow(1 - ph, 3) : 0.15 + Math.sin(now / 1200) * 0.08;
      const beat = Math.min(1, Math.max(clockBeat, kickEnergy * 1.15));
      const beatIdx = Math.floor((now - t0) / beatMs);
      onBeatUpdate?.(beat);

      if (playing && beatIdx !== lastBeatIdx) {
        lastBeatIdx = beatIdx;
        ripples.push({ x: orb.x, y: orb.y, t: 0, big: false });
      }

      // Position update: Auto vs Manual
      let ringRegionId = null;
      let ringProgress = 0;

      if (mode === 'auto') {
        const fromReg = getRegionById(autoDjStatus?.currentPresetId || activePresetId);
        const toReg = getRegionById(autoDjStatus?.targetPresetId || autoDjStatus?.nextPresetId || activePresetId);
        const isMixing = autoDjStatus?.phase === 'mixing';
        const mixP = isMixing ? Math.min(1, Math.max(0, autoDjStatus.progress || 0)) : 0;
        const ease = mixP < 0.5 ? 2 * mixP * mixP : 1 - Math.pow(-2 * mixP + 2, 2) / 2;
        const wobX = Math.sin(now / 2100) * 0.014;
        const wobY = Math.cos(now / 2500) * 0.014;
        orb.tx = lerp(fromReg.x, toReg.x, ease) + wobX;
        orb.ty = lerp(fromReg.y, toReg.y, ease) + wobY;

        if (isMixing || autoDjStatus?.phase === 'waiting_phrase') {
          ringRegionId = toReg.presetId;
          ringProgress = isMixing ? mixP : 0.12 + 0.06 * Math.sin(now / 220);
        }
      } else {
        // Manual: fling momentum + edge bounces
        if (!down && (Math.abs(orb.vx) > 0.0004 || Math.abs(orb.vy) > 0.0004)) {
          orb.tx += orb.vx;
          orb.ty += orb.vy;
          if (orb.tx < 0.05 || orb.tx > 0.95) {
            orb.vx *= -0.74;
            orb.tx = Math.min(0.95, Math.max(0.05, orb.tx));
            ripples.push({ x: orb.x, y: orb.y, t: 0, big: false });
          }
          if (orb.ty < 0.15 || orb.ty > 0.85) {
            orb.vy *= -0.74;
            orb.ty = Math.min(0.85, Math.max(0.15, orb.ty));
            ripples.push({ x: orb.x, y: orb.y, t: 0, big: false });
          }
          orb.vx *= 0.945;
          orb.vy *= 0.945;
          onMacrosChange?.(macrosAt(orb.tx, orb.ty));
        } else if (flingActive) {
          flingActive = false;
          const { region } = nearestRegion(orb.x, orb.y);
          onFlingSurprise?.(region.presetId);
        }

        // Hysteresis + hold-time check for queuing a DJ mix
        const nextTracker = updateRegionWithHysteresis(tracker, orb.x, orb.y, now, {
          margin: 0.045,
          holdMs: 1400
        });
        tracker = nextTracker;
        if (nextTracker.changed) {
          onQueueVibe?.(nextTracker.currentId);
          onHoldChange?.(null, 0);
        } else if (nextTracker.candidateId) {
          ringRegionId = nextTracker.candidateId;
          ringProgress = nextTracker.holdProgress;
          onHoldChange?.(nextTracker.candidateId, nextTracker.holdProgress);
        } else {
          onHoldChange?.(null, 0);
        }

        // Also show ring if Auto-DJ is actively mixing a queued manual vibe
        if (autoDjStatus?.phase === 'mixing' || autoDjStatus?.phase === 'waiting_phrase') {
          ringRegionId = autoDjStatus.targetPresetId;
          ringProgress =
            autoDjStatus.phase === 'mixing'
              ? Math.max(0.08, autoDjStatus.progress || 0)
              : 0.15 + 0.06 * Math.sin(now / 220);
        }
      }

      orb.x = lerp(orb.x, orb.tx, down ? 0.28 : 0.085);
      orb.y = lerp(orb.y, orb.ty, down ? 0.28 : 0.085);

      trail.push([orb.x, orb.y]);
      if (trail.length > 100) trail.shift();

      fxVisual.drop *= 0.92;
      fxVisual.build = fxVisual.build > 0 ? Math.max(0, fxVisual.build - 0.0045) : 0;
      fxVisual.wash = washActive ? Math.min(1, fxVisual.wash + 0.06) : fxVisual.wash * 0.96;

      // ---- Render ----
      cx.globalCompositeOperation = 'source-over';
      cx.fillStyle = `rgba(6, 6, 11, ${0.42 - fxVisual.wash * 0.26})`;
      cx.fillRect(0, 0, W, H);

      cx.globalCompositeOperation = 'lighter';
      const R = Math.min(W, H);
      const ws = regionWeights(orb.x, orb.y);

      VIBE_REGIONS.forEach((v, i) => {
        const wi = ws[i];
        const breathe =
          1 +
          Math.sin(now / 1500 + i * 1.6) * 0.05 +
          wi * beat * 0.2 +
          masterLevel * 0.12 +
          fxVisual.drop * 0.28;
        for (let k = 0; k < 3; k++) {
          const ang = now / (5400 + k * 900) + i * 2.1 + k * 2.09;
          const ox = Math.cos(ang) * R * (0.06 + k * 0.018);
          const oy = Math.sin(ang * 1.25) * R * (0.045 + k * 0.014);
          const rad = R * (0.23 + wi * 0.09 + fxVisual.wash * 0.15 - k * 0.025) * breathe;
          const g = cx.createRadialGradient(v.x * W + ox, v.y * H + oy, 0, v.x * W + ox, v.y * H + oy, rad);
          const a = (0.17 + wi * 0.25) * (k === 0 ? 1.15 : 0.88);
          g.addColorStop(0, `rgba(${v.color},${a})`);
          g.addColorStop(0.55, `rgba(${v.color},${a * 0.42})`);
          g.addColorStop(1, `rgba(${v.color},0)`);
          cx.fillStyle = g;
          cx.beginPath();
          cx.arc(v.x * W + ox, v.y * H + oy, rad, 0, Math.PI * 2);
          cx.fill();
        }
      });

      // Mixing-in / hold-progress ring on destination glow
      if (ringRegionId && ringProgress > 0.01) {
        const tv = getRegionById(ringRegionId);
        const rr = R * (0.135 + Math.sin(now / 260) * 0.008);
        cx.save();
        cx.globalCompositeOperation = 'source-over';
        cx.strokeStyle = `rgba(${tv.color}, 0.22)`;
        cx.lineWidth = 2;
        cx.beginPath();
        cx.arc(tv.x * W, tv.y * H, rr, 0, Math.PI * 2);
        cx.stroke();

        cx.strokeStyle = `rgba(${tv.color}, 0.88)`;
        cx.lineWidth = 2.5;
        cx.setLineDash([7, 5]);
        cx.beginPath();
        cx.arc(tv.x * W, tv.y * H, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ringProgress);
        cx.stroke();
        cx.restore();
      }

      // Build rising scanlines
      if (fxVisual.build > 0) {
        cx.fillStyle = `rgba(255,255,255,${fxVisual.build * 0.11})`;
        for (let i = 0; i < 12; i++) {
          cx.fillRect(0, H - ((now / 3.2 + (i * H) / 12) % H), W, 1.5);
        }
      }

      // Comet trail
      for (let i = 1; i < trail.length; i++) {
        const a = i / trail.length;
        cx.strokeStyle = `rgba(255,255,255,${a * a * 0.44})`;
        cx.lineWidth = a * R * 0.018;
        cx.lineCap = 'round';
        cx.beginPath();
        cx.moveTo(trail[i - 1][0] * W, trail[i - 1][1] * H);
        cx.lineTo(trail[i][0] * W, trail[i][1] * H);
        cx.stroke();
      }

      // Ripples
      ripples = ripples.filter((r) => (r.t += dt / (r.big ? 1350 : 1050)) < 1);
      for (const r of ripples) {
        if (r.t < 0) continue;
        const rr = R * (0.03 + r.t * (r.big ? 0.5 : 0.24));
        const rc = r.col ? r.col.join(',') : '255,255,255';
        cx.strokeStyle = `rgba(${rc},${(1 - r.t) * (r.big ? 0.56 : 0.36)})`;
        cx.lineWidth = r.big ? 2.2 : 1.4;
        cx.beginPath();
        cx.arc(r.x * W, r.y * H, rr, 0, Math.PI * 2);
        cx.stroke();
      }

      // Glowing Orb
      const col = blendRegionColor(orb.x, orb.y);
      const or = R * 0.028 * orb.r * (1 + beat * 0.26 + masterLevel * 0.18 + fxVisual.drop * 0.55);
      const og = cx.createRadialGradient(orb.x * W, orb.y * H, 0, orb.x * W, orb.y * H, or * 4.8);
      og.addColorStop(0, 'rgba(255,255,255,0.92)');
      og.addColorStop(0.24, `rgba(${col},0.55)`);
      og.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = og;
      cx.beginPath();
      cx.arc(orb.x * W, orb.y * H, or * 4.8, 0, Math.PI * 2);
      cx.fill();

      cx.globalCompositeOperation = 'source-over';
      cx.fillStyle = '#ffffff';
      cx.shadowColor = '#ffffff';
      cx.shadowBlur = 26;
      cx.beginPath();
      cx.arc(orb.x * W, orb.y * H, or, 0, Math.PI * 2);
      cx.fill();
      cx.shadowBlur = 0;

      // Region labels (offset below center so orb never obscures text)
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      VIBE_REGIONS.forEach((v, i) => {
        const wi = ws[i];
        const fs = Math.max(11, R * (0.026 + wi * 0.007));
        cx.font = `${wi > 0.5 ? 600 : 400} ${fs}px "SF Pro Display", -apple-system, sans-serif`;
        cx.letterSpacing = `${fs * 0.34}px`;
        cx.fillStyle = `rgba(255,255,255,${0.46 + wi * 0.52})`;
        cx.fillText(v.name.toUpperCase(), v.x * W + fs * 0.17, v.y * H + R * 0.115);
      });

      // Tap note pops
      notePops = notePops.filter((n) => (n.t += dt / 950) < 1);
      for (const n of notePops) {
        cx.font = '700 13px ui-monospace, Menlo, monospace';
        cx.letterSpacing = '0px';
        cx.fillStyle = `rgba(255,255,255,${1 - n.t})`;
        cx.fillText(n.text, n.x * W, n.y * H - n.t * 30);
      }

      rafId = requestAnimationFrame(frame);
    }

    function onVisibilityChange() {
      hidden = document.hidden;
      if (hidden) {
        cancelAnimationFrame(rafId);
      } else {
        last = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!hidden) rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  });
</script>

<div class="vibe-canvas-wrap" bind:this={containerEl}>
  <canvas
    bind:this={canvasEl}
    onpointerdown={handlePointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onpointercancel={handlePointerUp}
    onwheel={handleWheel}
    aria-label="Interactive Vibe Map — drag the light to shape the music, tap anywhere to play a note"
  ></canvas>
</div>

<style>
  .vibe-canvas-wrap {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
  }

  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    cursor: grab;
  }

  canvas:active {
    cursor: grabbing;
  }
</style>
