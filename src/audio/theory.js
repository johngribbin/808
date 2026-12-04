// Music theory helpers: scale locking, chord voicing, MIDI/frequency conversion

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SCALES = {
  major: { name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
  lydian: { name: 'Lydian', intervals: [0, 2, 4, 6, 7, 9, 11] },
  pentMajor: { name: 'Maj Pent', intervals: [0, 2, 4, 7, 9] },
  minor: { name: 'Minor', intervals: [0, 2, 3, 5, 7, 8, 10] },
  dorian: { name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10] },
  phrygian: { name: 'Phrygian', intervals: [0, 1, 3, 5, 7, 8, 10] },
  pentMinor: { name: 'Min Pent', intervals: [0, 3, 5, 7, 10] },
  harmMinor: { name: 'Harm Min', intervals: [0, 2, 3, 5, 7, 8, 11] },
  chromatic: { name: 'Chromatic', intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
};

export const CHORD_MODES = {
  note: { name: '1 Note', degrees: [0] },
  power: { name: 'Power 5th', degrees: [0, 4] },
  triad: { name: 'Triad', degrees: [0, 2, 4] },
  seventh: { name: '7th', degrees: [0, 2, 4, 6] },
  add9: { name: 'Add9', degrees: [0, 2, 4, 8] },
  maj9: { name: 'Maj9', degrees: [0, 2, 4, 6, 8] },
  sus2: { name: 'Sus2', degrees: [0, 1, 4] },
  oct: { name: 'Octaves', degrees: [0, 7] }
};

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToName(midi) {
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

/**
 * Convert a scale degree (can be negative or > scale length) to a MIDI note.
 * baseOctave: e.g. 2 for bass (C2 = 36), 3 for Juno chords (C3 = 48).
 */
export function scaleDegreeToMidi(rootIndex, scaleKey, degree, baseOctave = 2) {
  const scale = SCALES[scaleKey] || SCALES.minor;
  const len = scale.intervals.length;
  const octShift = Math.floor(degree / len);
  const idx = ((degree % len) + len) % len;
  const rootMidi = (baseOctave + 1) * 12 + (rootIndex % 12);
  return rootMidi + octShift * 12 + scale.intervals[idx];
}

/**
 * Build a scale-locked chord (array of MIDI notes) from a root degree.
 */
export function buildScaleChord(rootIndex, scaleKey, degree, chordMode = 'triad', baseOctave = 3) {
  const mode = CHORD_MODES[chordMode] || CHORD_MODES.triad;
  if (scaleKey === 'chromatic') {
    const base = scaleDegreeToMidi(rootIndex, 'chromatic', degree, baseOctave);
    const semitoneMap = {
      note: [0],
      power: [0, 7],
      triad: [0, 4, 7],
      seventh: [0, 4, 7, 11],
      add9: [0, 4, 7, 14],
      maj9: [0, 4, 7, 11, 14],
      sus2: [0, 2, 7],
      oct: [0, 12]
    };
    return (semitoneMap[chordMode] || [0, 4, 7]).map((s) => base + s);
  }
  // Pentatonic has 5 degrees/octave, so keep chords lush & open within 5-note scale
  if (scaleKey === 'pentMajor' || scaleKey === 'pentMinor') {
    const pentMap = {
      note: [0],
      power: [0, 3],
      triad: [0, 2, 3],
      seventh: [0, 2, 3, 4],
      add9: [0, 1, 3, 5],
      maj9: [0, 1, 2, 3, 5],
      sus2: [0, 1, 3],
      oct: [0, 5]
    };
    return (pentMap[chordMode] || [0, 2, 3]).map((offset) =>
      scaleDegreeToMidi(rootIndex, scaleKey, degree + offset, baseOctave)
    );
  }
  return mode.degrees.map((offset) =>
    scaleDegreeToMidi(rootIndex, scaleKey, degree + offset, baseOctave)
  );
}
