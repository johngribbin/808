# 808 // STUDIO

A futuristic, zero-dependency **1980–84 analog groovebox & evolving live DJ workstation** built with pure native **Web Audio API**, **Svelte 5**, and **Vite** — ~54 KB gzipped total, zero audio sample downloads, sub-millisecond lookahead timing, and mobile responsive.

**Live Demo:** [https://johngribbin.github.io/808/](https://johngribbin.github.io/808/)

![808 // STUDIO Party Mode — Vibe Map](docs/screenshots/party-vibe-map.png)

---

## Highlights

- **✦ Party Mode (Vibe Map) + Full Pro Studio** — Opens straight into a full-screen luminous **Vibe Map** built for parties: in **AUTO**, the light drifts between six moods and runs real phrase-aligned DJ mixes (low-pass filter sweeps, stem drops, smooth tempo ramps, zero key clashes). Touch the map anytime to flip to **MANUAL** — drag the light to shape energy & brightness immediately, hold inside a new glow to mix, tap empty space for zero-wrong-notes chords, scroll for space/reverb, fling for a surprise, or hit **Drop / Build / Wash**. Click **Studio ⚙** anytime for the full hardware rack.
- **100% Synthesized Pure Web Audio Engine** — No external audio libraries and zero WAV downloads. Every drum hit, acid/Moog filter sweep, stereo chorus modulation, tape wow & flutter pitch drift, ping-pong delay, and plate reverb impulse is synthesized live in real time.
- **The 1980–84 Roland Golden Triad** — **TR-808** Rhythm Composer + **TB-303** Acid / Warm Moog (`TRI`) Bass Line + **Juno-60** Poly-Synth, Stereo BBD Chorus, Tape Drift & Arpeggiator locked to one sample-accurate master clock.
- **Built for Live DJs, Chillwave & Evolving Sets** — From sun-drenched **Tycho / Boards of Canada** `Lydian` & `Major` `add9`/`maj9` tape chillwave to polymetric (`2–16`) club grooves with the **EVOLVE** auto-mutation engine, quantized `A–D` pattern queueing, zero-click **Stem Kills**, a 2D **XY Performance Pad**, and holdable **Fill / Roll / Hyper / Dub Wash / Half-Time** pads.
- **Write, Record & Share Complete Songs** — Arrange `A–D` patterns in **Song Chain** mode, share your full song as a compressed URL hash (`#z=...`) with zero backend, bounce a pristine **44.1 kHz 16-bit stereo WAV** in milliseconds via `OfflineAudioContext`, or hit **`● REC VID`** to capture live moving tab video + direct lossless Web Audio.

---

## Screenshots

### Pro Studio Rack — DJ Performance Deck, XY Pad, EVOLVE & TR-808
![808 // STUDIO Desktop Overview — Transport, Pattern/EVOLVE Deck, DJ FX Rack & TR-808](docs/screenshots/studio-desktop-overview.png)

### TB-303 Acid Bass Line + Juno-60 Poly Synth, Arpeggiator & Live Jam Keys
![TB-303 Acid Bass Line and Juno-60 Poly Synth with Live Jam Keyboard](docs/screenshots/synths-303-juno.png)

### Mobile-Responsive Layout (`390×844`) with Sticky Thumb Dock
<p align="center">
  <img src="docs/screenshots/mobile-808-view.png" alt="808 // STUDIO Mobile View" width="360" />
</p>

---

## Quick Start

Requires [Node.js](https://nodejs.org) (v18+ recommended).

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser and hit **`Space`** (or click **PLAY**) to start the groove.

To create an optimized production build:

```bash
npm run build
npm run preview
```

---

## How to Use 808 // STUDIO

### 1. Top Transport Bar & Global Musical Controls
- **Play / Pause (`Space`) & Stop (`■`)** — Pause holds your place; Stop resets cleanly to Step 1 and Bar 1.
- **BPM, DJ Nudge (`-` / `+`) & `TAP`** — Type a BPM, tap `TAP` to set tempo by ear, or **press and hold `-` or `+`** to momentarily pitch-bend ±3 BPM like a DJ jog wheel for beatmatching.
- **SWING** — Delays off-beat 16th notes (`0%–65%`) for electro, hip-hop, and acid house bounce.
- **Global Key & Scale** — Pick a root note (`C`–`B`) and scale (`Minor`, `Dorian`, `Phrygian`, `Min Pent`, `Harm Min`, `Major`, or `Chromatic`). Both the **TB-303** and **Juno-60** lock automatically to your key so every tweak and live jam note stays musical.
- **Curated Presets** — Load full-band presets (*Planet Rock*, *Acid 1988*, *Hawkins Lab*, *Evolving Poly*, *Trans-Europe*, *Jam On It*, *Miami Sub*, or *Init Blank*) with matching 808, 303, Juno, and FX setups.
- **OLED Scope** — Click the live waveform visualizer to cycle between **DUAL** (waveform + spectrum), **WAVE**, and **BARS**.

### 2. Knobs & Tactile Controls
All rotary knobs work identically on mouse and touchscreens:
- **Drag vertically** up/down to turn.
- **Hold `Shift` while dragging** (or scrolling) for fine precision.
- **Scroll wheel** over any knob to adjust smoothly.
- **Double-click** any knob to reset it to its default value.

---

### 3. TR-808 Rhythm Composer (1980)
Ten pure analog-modeled voices: **BD** (Bass Drum), **SD** (Snare), **CP** (Hand Clap), **CH** (Closed Hat — chokes Open Hat), **OH** (Open Hat), **CY** (Cymbal), **CB** (Cowbell), **RS** (Rimshot), **LT** (Low Tom), and **HT** (High Tom).

- **Click-and-Drag Painting** — Click and sweep across any row to paint or erase hi-hat rolls and kicks in one gesture.
- **Accents** — Switch the brush to **`ACCENT`**, or hold **`Shift + Click`** / **Right-Click** any step to paint bright accented hits (louder + punchier transient).
- **Per-Voice Analog Inspector** — Click any voice button (`BD`, `SD`, etc.) to audition it and shape its live circuit parameters: `LEVEL`, `TUNE`, `DECAY`, `TONE`, `PAN`, `REV` (reverb send), `DEL` (delay send), **`PROB`** (per-hit firing probability for subtle humanization), and **`STEPS`** (`2–16`).
- **Polymetric Grooves (`∞ POLY` & `LEN` column)** — Click any track's right-hand `LEN` badge (or hit **`∞ POLY`**) to give voices independent loop lengths (e.g., Kick `16`, Closed Hat `15`, Open Hat `12`, Rimshot `11`, Cowbell `7`). Independent cyan playheads drift against each other for endlessly evolving patterns.
- **Instant Groove Generators** — Tap `✦ ELECTRO` or `✦ ACID` for instant starter beats, or `16` to reset all track lengths back to 16.

---

### 4. TB-303 Acid Bass Line (1981)
- **Waveform & Acid Filter** — Switch between `SAW` and `SQR`, then ride `CUTOFF`, `RESO`, `ENV MOD`, `DECAY`, `ACCENT`, and `DRIVE` for classic squelching acid lines.
- **Drag-to-Pitch Sequencer** — Tap a step to toggle it on/off, or **drag vertically up/down** on any step bar to dial in scale-locked notes.
- **Step Modifiers**:
  - **`+8`** — Transpose step up one octave.
  - **`A`** — 303 Accent (extra punch + aggressive filter resonance peak).
  - **`S`** — 303 Slide (68 ms analog portamento glide into the note).
- **`✦ ACID GEN`** — Generates a fresh, scale-locked acid bassline with slides and accents in one click.

---

### 5. Juno-60 Poly-Synth, Chorus & Arpeggiator (1982)
- **Oscillators & BBD Chorus** — Blend `SAW`, `PULSE`, and `-1 oct SUB`, shape with `CUTOFF / RESO / ENV / ATK / REL`, and engage the iconic **Stereo BBD Chorus (`OFF` / `I` / `II`)**.
- **Chord & Arp Sequencer** — Tap steps to trigger chords (drag vertically for root degree; click the bottom voicing pill to cycle `NOTE`, `POW` 5th, `TRI` triad, `SEV` 7th, `SUS2`, or `OCT`).
- **Clocked Arpeggiator** — Switch from `CHORD` to **`ARP ↑`**, **`ARP ↓`**, **`U/D`**, or **`RND`**, and toggle **`1/16` / `1/8`** rate and **`1–3 OCT`** span for instant *Stranger Things* / Synthwave / Detroit arpeggios.
- **Live Jam Keyboard & Overdub Recording**:
  - Play directly on screen (mouse or mobile touch), on your **QWERTY keyboard** (`Z–M` and `A–J`), or by plugging in any **Web MIDI** controller.
  - Toggle **`1-FINGER CHORDS`** to trigger full scale-locked chords from single keys.
  - Arm **`● OVERDUB`** while playing to record your live melodies or chords straight into the running sequencer!

---

### 6. Live DJ Performance & EVOLVE Workflow

#### How to Run an Evolving Live DJ Set
1. Pick a preset like **`Evolving Poly (POLYMETRIC)`** or **`Acid 1988`** and hit **PLAY**.
2. Click **`SNAP`** in the EVOLVE bar to save your core groove as an anchor.
3. Slide **`EVOLVE`** up to `35%–70%` and keep **`🔒BD`** (Lock Kick) lit so the dancefloor stays anchored while hats, percussion, 303 slides, and Juno voicings mutate every `2B` or `4B` bars with subtle analog filter drift.
4. Use the **DJ Performance Deck**:
   - Sweep the **2D XY Pad** across **`DJ FILTER`** (Left = LPF, Right = HPF, Up = Resonance), **`303 ACID`**, or **`JUNO`** — toggle **`HOLD`** to freeze a filter wash while tweaking another synth.
   - Press and hold **`FILL`** (808 bar-end break), **`ROLL`** (1/16 stutter), **`HYPER`** (1/32 roll), or **`DUB WASH`** (massive feedback delay + plate reverb throw), or toggle **`HALF TIME`** for instant half-speed drops.
   - Slam **Stem Kills** (`KICK`, `808 ALL`, `303`, `JUNO`) to strip the beat down before a drop, then release on beat 1!
5. Want to snap straight back to your original hook? Hit **`↺ REVERT`**.

#### How to Write & Arrange a Full Song
1. Build your main groove in **Bank `A`**.
2. Click **`DUP→`** to copy Bank `A` into Bank `B`, then add extra percussion, open the 303, or change chords to create a B-section / chorus. Repeat for `C` (breakdown) and `D` (peak).
3. Tap **`+A` / `+B` / `+C` / `+D`** in the **Song Chain** to arrange your progression (e.g., `A A B B C B D D`; click any bar pill to remove it).
4. Toggle **`SONG CHAIN`** (`SONG ON`) and hit **PLAY** — the studio automatically transitions cleanly across your full arrangement.
5. Click **`SHARE`** to copy a zero-backend `#z=...` link of your entire project, or click **`WAV ↓`** to bounce the full Song Chain (or 4 bars of your active pattern) to a stereo 44.1 kHz `.wav` file!

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` | Play / Pause |
| `Z X C V B N M` | Play Juno-60 lower scale-locked octave |
| `A S D F G H J` | Play Juno-60 upper scale-locked octave |
| `Shift + Click` / `Right-Click` (on 808 step) | Toggle Accented drum hit |
| `Shift + Drag` (on knob) | Fine-tune precision |
| `Double-Click` (on knob) | Reset knob to default |

---

## Architecture

```text
src/
├── audio/
│   ├── drums808.js    # 10 pure Web Audio TR-808 analog voice circuits + hi-hat choke
│   ├── synth303.js    # Monophonic TB-303 with cascaded 24dB/oct LPF, drive & glide
│   ├── synthJuno.js   # Polyphonic Juno-60 DCO/VCF + dual-LFO stereo BBD chorus
│   ├── fxBus.js       # Stem kills, ping-pong tape delay, procedural plate reverb, DJ filter, limiter
│   ├── engine.js      # 22ms lookahead scheduler, polymetric clocks, EVOLVE drift & Offline WAV render
│   ├── theory.js      # Scale locking & chord voicing math
│   └── wavEncoder.js  # Zero-dependency 16-bit stereo PCM WAV encoder
├── state/
│   ├── presets.js     # 8 full-band presets + procedural groove/acid/chord generators & EVOLVE mutator
│   └── share.js       # Browser-native deflate-raw URL hash state compression (#z=...)
└── components/        # Svelte 5 runes UI (Transport, PatternBar, DjDeck, Drum808, Synth303, SynthJuno, Knob, Scope)
```
