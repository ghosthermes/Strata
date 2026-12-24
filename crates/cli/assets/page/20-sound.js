  // ---------- sound (items 434-438) ----------
  // Every sound is synthesized here from data: no recordings. Thesis: sound makes the realm's
  // condition felt without reading. Counter: sound that carries news alone shuts out anyone who
  // plays muted or cannot hear it, and a noisy game is tiring. Synthesis: every sting answers a
  // thing already written on the page (a legend line, a card, the year's end), the bassline is
  // kept under everything, and all of it is one menu away from off. One tonal context, set by the
  // realm's own figures, pitches every sound (item 438); each order of production has its own voice,
  // never the calendar. The engine is the sound bench's strata-sound.js, unchanged.
  // Strata sound engine (prototype). Everything audible is synthesized from the data below.
  // Layers: world-state evaluation (score, mode, tonic) -> tonal context -> instruments/bass.
  // The simulation never waits for this: callers only post events (play, setFigures, closeYear).
  (function (root) {
  'use strict';
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const SCALES = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] };
  const CFG = {
    base: 57, lo: 51, hi: 62,            // tonic home (A3) and its range; past the range it wraps an octave
    up: 0.03, down: -0.03,               // a year must beat (or trail) the last by this much to move the tonic
    toMajor: 0.08, toMinor: -0.08,       // dead band: between them the last mode holds
    weights: { prosperity: 0.30, hunger: -0.25, wages: 0.20, stability: 0.15, war: -0.10 }
  };
  // Mode of production sets character, never the calendar.
  // voices: detune in cents per layer; sub: sine an octave down; att/dur: envelope scale;
  // radio: tonal voices through a narrow band; echo: slap/hall per order; accent: a step added to each sound.
  // bass: the understated line (a short round chub: sine and triangle, a little crushed) and its pattern [step, degree, length in 16ths].
  const MOP = {
    lords: {
      name: "Lords' order", wave: 'triangle', cut: 0.6, voices: [0], sub: 0.5, att: 1, dur: 0.7, radio: 0,
      echo: { t: 0.23, fb: 0.22, mix: 0.16 },
      accent: { k: 'noise', dur: 0.035, gain: 0.07, type: 'bandpass', f0: 950, f1: 620, q: 6, send: 0.1 },
      note: 'Plucked triangle voices over a sub, a wooden knock under every sound, a long hall echo. Ambience is sparse; the bass moves in slow halves.',
      bass: { bpm: 68, det: 12, cut: 0.75, bits: 7, gain: 0.8, hold: 0.45, mood: 'plodding, old: a held root, a step to the fifth', pat: { major: [[0, 0, 6], [6, 3, 2], [8, 0, 6], [14, 2, 2]], minor: [[0, 0, 8], [8, 3, 4], [12, 1, 4]] } }
    },
    capital: {
      name: 'Capital', wave: 'square', cut: 1, voices: [0], sub: 0, att: 0.6, dur: 0.9, radio: 0,
      echo: { t: 0.125, fb: 0.18, mix: 0.1 },
      accent: { k: 'metal', deg: 0, oct: 2, dur: 0.14, gain: 0.018, send: 0.15 },
      note: 'Bright squares with a metal clank under every sound and a short machine echo. Ambience is a pulse that thickens with Industry; the bass drives in eighths.',
      bass: { bpm: 112, det: 15, cut: 1, bits: 5, gain: 0.85, hold: 0.16, mood: 'restless, climbing: eighths that keep reaching for more', pat: { major: [0, 2, 3, 5, 3, 2, 4, 3].map((d, i) => [i * 2, d, 1]), minor: [0, 0, 3, 0, 5, 3, 1, 0].map((d, i) => [i * 2, d, 1]) } }
    },
    council: {
      name: 'Council', wave: 'triangle', cut: 0.85, voices: [-11, 0, 11], sub: 0.25, att: 2.4, dur: 1.35, radio: 0,
      echo: { t: 0.34, fb: 0.36, mix: 0.24 },
      accent: { k: 'tone', deg: 2, oct: 1, wave: 'sine', att: 0.05, dur: 0.45, gain: 0.018, send: 0.4 },
      note: 'Every voice three-fold and slow to swell, with a hummed third underneath: a crowd, not a soloist. The bass walks up and down the scale.',
      bass: { bpm: 90, det: 22, cut: 0.85, bits: 6, gain: 0.8, hold: 0.3, mood: 'warm, call and answer: a walk up, a reply', pat: { major: [[0, 0, 3], [4, 2, 3], [6, 3, 1], [8, 4, 3], [12, 2, 3]], minor: [[0, 0, 3], [4, 1, 3], [8, 3, 3], [11, 2, 1], [12, 1, 3]] }, walk: 1 }
    },
    directorate: {
      name: 'Directorate', wave: 'square', cut: 0.55, voices: [0], sub: 0, att: 0.5, dur: 0.6, radio: 1,
      echo: { t: 0.085, fb: 0.42, mix: 0.14 },
      accent: { k: 'noise', dur: 0.014, gain: 0.06, type: 'highpass', f0: 4200, f1: 4200, q: 0.7, send: 0 },
      note: 'Narrow-band squares like a radio channel, a relay click before every sound, a tight metallic slapback. The bass keeps strict quarters.',
      bass: { bpm: 100, det: 9, cut: 0.7, bits: 4, gain: 0.8, hold: 0.14, mood: 'rigid, marching: the root drilled, a dotted step', pat: { major: [[0, 0, 2], [4, 0, 2], [8, 3, 2], [10, 3, 1], [12, 0, 2]], minor: [[0, 0, 2], [3, 0, 1], [4, 0, 2], [8, 4, 2], [12, 0, 2]] } }
    }
  };
  const ROOTS = { major: [0, 0, 3, 2], minor: [0, 4, 3, 0] }; // bar roots, as scale degrees
  const INSTR = {
    hover: { label: 'Hover', what: 'pointer rests on a control', family: 'ui', noaccent: 1, steps: [{ k: 'tone', deg: 4, oct: 2, dur: 0.03, gain: 0.04, wave: 'sine', send: 0 }] },
    select: { label: 'Select', what: 'a choice is taken', family: 'ui', steps: [{ k: 'tone', deg: 0, oct: 1, dur: 0.12, gain: 0.11 }, { k: 'tone', at: 0.07, deg: 2, oct: 1, dur: 0.24, gain: 0.11 }] },
    back: { label: 'Back', what: 'a window closes', family: 'ui', steps: [{ k: 'tone', deg: 2, oct: 0, dur: 0.08, gain: 0.1, cut: 900 }, { k: 'tone', at: 0.06, deg: 0, oct: 0, dur: 0.18, gain: 0.1, cut: 650 }] },
    tab: { label: 'Tab', what: 'a page turns', family: 'ui', steps: [{ k: 'noise', dur: 0.12, gain: 0.14, f0: 500, f1: 3500, q: 4, type: 'bandpass' }, { k: 'tone', at: 0.05, deg: 1, oct: 1, dur: 0.06, gain: 0.05, wave: 'sine' }] },
    menu: { label: 'Menu', what: 'a window opens', family: 'ui', steps: [{ k: 'tone', deg: 0, oct: 0, att: 0.02, dur: 0.6, gain: 0.07, send: 0.35 }, { k: 'tone', at: 0.015, deg: 2, oct: 0, att: 0.02, dur: 0.6, gain: 0.06, send: 0.35 }, { k: 'tone', at: 0.03, deg: 4, oct: 0, att: 0.02, dur: 0.7, gain: 0.05, send: 0.35 }, { k: 'tone', at: 0.05, deg: 0, oct: 2, dur: 0.5, gain: 0.03, wave: 'sine', send: 0.4 }] },
    warning: { label: 'Warning', what: 'a figure crossed a line', family: 'ui', steps: [0, 0.09, 0.18, 0.27].map((t, i) => ({ k: 'tone', at: t, deg: i % 2 ? 3 : 4, oct: 1, dur: 0.07, gain: 0.07, wave: 'square', cut: 1800, q: 3, bp: 1, send: 0.1 })) },
    law: { label: 'Law passed', what: 'stamp, ring, settle', family: 'ev', steps: [{ k: 'noise', dur: 0.05, gain: 0.3, type: 'lowpass', f0: 700, f1: 200 }, { k: 'kick', f0: 95, f1: 45, dur: 0.18, gain: 0.45 }, { k: 'metal', at: 0.02, deg: 0, oct: -1, dur: 1.4, gain: 0.1, send: 0.4 }, { k: 'tone', at: 0.26, deg: 0, oct: 0, dur: 0.3, gain: 0.09 }, { k: 'tone', at: 0.26, deg: 4, oct: -1, dur: 0.55, gain: 0.07 }] },
    // (law and works open often too, so each order says them its own way)
    strike: { label: 'Strike', what: 'the work stops, unevenly', family: 'ev', steps: [[0, 2], [0.11, 1], [0.19, 2], [0.41, 0], [0.49, 3], [0.72, 1]].flatMap(([t, d], i) => [{ k: 'noise', at: t, deg: d, oct: 1, dur: 0.07, gain: 0.22, q: 6, type: 'bandpass' }, ...(i % 3 === 0 ? [{ k: 'kick', at: t, f0: 70, f1: 40, dur: 0.14, gain: 0.35 }] : [])]) },
    rising: { label: 'Rising', what: 'a movement climbs', family: 'ev', steps: [0, 0.22, 0.4, 0.55, 0.67, 0.77, 0.85, 0.92].map((t, i) => ({ k: 'tone', at: t, deg: i, oct: -1, dur: i === 7 ? 1.3 : 0.16, gain: 0.06 + i * 0.006, wave: 'sawtooth', cut: 500 + i * 380, send: i === 7 ? 0.5 : 0.15 })).concat([{ k: 'metal', at: 0.92, deg: 2, oct: 0, dur: 1.6, gain: 0.05, send: 0.5 }]) },
    war: { label: 'War', what: 'drums, a low call', family: 'ev', steps: [{ k: 'kick', f0: 110, f1: 35, dur: 0.5, gain: 0.6 }, { k: 'noise', dur: 2, gain: 0.12, type: 'lowpass', f0: 220, f1: 90, send: 0.4 }, { k: 'kick', at: 0.36, f0: 110, f1: 35, dur: 0.5, gain: 0.55 }, { k: 'tone', at: 0.7, deg: 0, oct: -1, att: 0.25, dur: 1.6, gain: 0.08, wave: 'sawtooth', cut: 900, send: 0.5 }, { k: 'tone', at: 0.7, deg: 3, oct: -1, att: 0.3, dur: 1.6, gain: 0.06, wave: 'sawtooth', cut: 800, send: 0.5 }, { k: 'tone', at: 0.7, deg: -5, oct: 0, att: 0.3, dur: 1.8, gain: 0.08, wave: 'sine', send: 0.3 }] },
    shift: { label: 'Key shift', what: 'the tonal context changed', family: 'ev', noaccent: 1, steps: [{ k: 'metal', deg: 0, oct: 1, dur: 1.2, gain: 0.035, send: 0.6 }, { k: 'tone', at: 0.14, deg: 4, oct: 1, dur: 0.5, gain: 0.04, wave: 'sine', send: 0.6 }] },
    // situational stings
    famine: { label: 'Famine', what: 'the granaries are empty', family: 'st', steps: [{ k: 'noise', dur: 2.6, att: 0.6, gain: 0.07, type: 'bandpass', f0: 300, f1: 700, q: 2, send: 0.5 }, { k: 'tone', deg: 0, oct: 0, att: 0.4, dur: 1.4, gain: 0.06, wave: 'sine', send: 0.5 }, { k: 'tone', at: 0.7, deg: -1, oct: 0, att: 0.4, dur: 1.8, gain: 0.05, wave: 'sine', send: 0.5 }, { k: 'tone', at: 1.4, deg: -2, oct: 0, att: 0.5, dur: 2, gain: 0.045, wave: 'sine', send: 0.6 }] },
    plenty: { label: 'Plenty', what: 'the harvest is in', family: 'st', steps: [{ k: 'tone', deg: 0, oct: 0, dur: 0.3, gain: 0.07 }, { k: 'tone', at: 0.12, deg: 3, oct: 0, dur: 0.3, gain: 0.07 }, { k: 'tone', at: 0.24, deg: 5, oct: 0, dur: 0.9, gain: 0.07, send: 0.4 }, { k: 'tone', at: 0.24, deg: 2, oct: 0, dur: 0.9, gain: 0.04, send: 0.4 }] },
    crash: { label: 'Crash', what: 'a market falls', family: 'st', steps: [6, 5, 4, 3, 2, 1, 0, -1].map((d, i) => ({ k: 'tone', at: i * 0.065, deg: d, oct: 1, dur: 0.09, gain: 0.07, cut: 2600 - i * 260 })).concat([{ k: 'kick', at: 0.55, f0: 80, f1: 30, dur: 0.6, gain: 0.5 }, { k: 'metal', at: 0.55, deg: 0, oct: -2, dur: 1.8, gain: 0.08, send: 0.5 }, { k: 'noise', at: 0.55, dur: 0.6, gain: 0.12, type: 'lowpass', f0: 2000, f1: 120, send: 0.3 }]) },
    built: { label: 'Works opens', what: 'a building is finished', family: 'st', steps: [0, 0.14, 0.28].map((t) => ({ k: 'noise', at: t, dur: 0.04, gain: 0.16, type: 'bandpass', f0: 2100, f1: 1600, q: 5 })).concat([{ k: 'tone', at: 0.42, deg: 0, oct: 0, dur: 0.18, gain: 0.08 }, { k: 'tone', at: 0.52, deg: 3, oct: 0, dur: 0.18, gain: 0.08 }, { k: 'tone', at: 0.62, deg: 5, oct: 0, dur: 0.5, gain: 0.08, send: 0.3 }]) },
    arrivals: { label: 'Arrivals', what: 'people come looking for work', family: 'st', steps: [{ k: 'noise', dur: 0.9, att: 0.3, gain: 0.04, type: 'bandpass', f0: 500, f1: 900, q: 3 }, { k: 'tone', at: 0.1, deg: 4, oct: 0, dur: 0.25, gain: 0.06 }, { k: 'tone', at: 0.35, deg: 3, oct: 0, dur: 0.25, gain: 0.06 }, { k: 'tone', at: 0.6, deg: 4, oct: 0, dur: 0.6, gain: 0.06, send: 0.4 }] },
    crackdown: { label: 'Crackdown', what: 'doors shut, a march put down', family: 'st', steps: [{ k: 'kick', f0: 140, f1: 50, dur: 0.25, gain: 0.55 }, { k: 'metal', deg: 1, oct: -2, dur: 0.5, gain: 0.12, send: 0.5 }, { k: 'noise', dur: 0.22, gain: 0.2, type: 'lowpass', f0: 900, f1: 100 }, { k: 'tone', at: 0.32, deg: 1, oct: -1, dur: 0.1, gain: 0.07, wave: 'square', cut: 700 }, { k: 'tone', at: 0.47, deg: 0, oct: -1, dur: 0.5, gain: 0.07, wave: 'square', cut: 500, send: 0.3 }] },
    peace: { label: 'Peace', what: 'the guns fall quiet', family: 'st', steps: [{ k: 'tone', deg: 3, oct: 0, att: 0.15, dur: 0.8, gain: 0.05, wave: 'sine', send: 0.5 }, { k: 'tone', deg: 1, oct: 0, att: 0.15, dur: 0.8, gain: 0.04, wave: 'sine', send: 0.5 }, { k: 'tone', at: 0.75, deg: 0, oct: 0, att: 0.25, dur: 2, gain: 0.06, wave: 'sine', send: 0.6 }, { k: 'tone', at: 0.75, deg: 2, oct: 0, att: 0.25, dur: 2, gain: 0.045, wave: 'sine', send: 0.6 }, { k: 'tone', at: 0.75, deg: 4, oct: 0, att: 0.25, dur: 2, gain: 0.035, wave: 'sine', send: 0.6 }] },
    revolution: { label: 'Revolution', what: 'the old order breaks', family: 'st', steps: [{ k: 'noise', dur: 0.35, gain: 0.25, type: 'highpass', f0: 1500, f1: 300, send: 0.4 }, { k: 'kick', f0: 120, f1: 30, dur: 0.7, gain: 0.6 }, ...[0, 2, 4, 5, 7].map((d, i) => ({ k: 'tone', at: 0.8 + i * 0.09, deg: d, oct: -1, att: 0.08, dur: 2.2 - i * 0.2, gain: 0.05, wave: 'sawtooth', cut: 1400, send: 0.6 })), { k: 'metal', at: 0.8, deg: 0, oct: 0, dur: 2.4, gain: 0.05, send: 0.6 }] },
    yearend: {
      label: "Year's end", what: 'the ledger closes', family: 'st', noaccent: 1,
      steps: [{ k: 'metal', deg: 0, oct: 1, dur: 1.4, gain: 0.04, send: 0.5 }, { k: 'tone', at: 0.1, deg: 2, oct: 1, dur: 0.25, gain: 0.05, wave: 'sine', send: 0.4 }, { k: 'tone', at: 0.2, deg: 4, oct: 1, dur: 0.25, gain: 0.05, wave: 'sine', send: 0.4 }, { k: 'tone', at: 0.3, deg: 5, oct: 1, dur: 0.9, gain: 0.05, wave: 'sine', send: 0.5 }],
      // each order closes its year in its own way
      byMop: {
        lords: [ // the tithe counted: two knocks on the barn door, a plucked rising fourth over a fifth drone
          { k: 'noise', dur: 0.04, gain: 0.12, type: 'bandpass', f0: 800, f1: 520, q: 6 }, { k: 'noise', at: 0.2, dur: 0.04, gain: 0.1, type: 'bandpass', f0: 760, f1: 500, q: 6 },
          { k: 'tone', at: 0.02, deg: 0, oct: -1, att: 0.3, dur: 1.8, gain: 0.04, wave: 'triangle', send: 0.4 }, { k: 'tone', at: 0.02, deg: 3, oct: -1, att: 0.3, dur: 1.8, gain: 0.03, wave: 'triangle', send: 0.4 },
          { k: 'tone', at: 0.42, deg: 0, oct: 1, dur: 0.35 }, { k: 'tone', at: 0.62, deg: 2, oct: 1, dur: 0.35 }, { k: 'tone', at: 0.82, deg: 3, oct: 1, dur: 0.9, send: 0.4 }],
        capital: [ // the books balanced: four type strikes, a till's ring, a quick square run up
          ...[0, 0.07, 0.14, 0.24].map((t) => ({ k: 'noise', at: t, dur: 0.02, gain: 0.1, type: 'bandpass', f0: 3200, f1: 2600, q: 4 })),
          { k: 'metal', at: 0.34, deg: 4, oct: 2, dur: 0.8, gain: 0.035, send: 0.3 },
          { k: 'tone', at: 0.36, deg: 0, oct: 1, dur: 0.08, gain: 0.07 }, { k: 'tone', at: 0.44, deg: 2, oct: 1, dur: 0.08, gain: 0.07 }, { k: 'tone', at: 0.52, deg: 4, oct: 1, dur: 0.08, gain: 0.07 }, { k: 'tone', at: 0.6, deg: 5, oct: 1, dur: 0.5, gain: 0.07, send: 0.3 }],
        council: [ // the assembly rises: a hall of soft claps under a swelling held chord, a hummed top note
          ...[0, 0.05, 0.11, 0.14, 0.2, 0.27, 0.31, 0.4].map((t, i) => ({ k: 'noise', at: t, dur: 0.025, gain: 0.05 + (i % 3) * 0.015, type: 'bandpass', f0: 1400 + i * 90, f1: 1200, q: 2, send: 0.4 })),
          { k: 'tone', at: 0.1, deg: 0, oct: 0, att: 0.2, dur: 1.4, gain: 0.06, send: 0.5 }, { k: 'tone', at: 0.1, deg: 2, oct: 0, att: 0.2, dur: 1.4, gain: 0.05, send: 0.5 }, { k: 'tone', at: 0.1, deg: 4, oct: 0, att: 0.2, dur: 1.4, gain: 0.045, send: 0.5 },
          { k: 'tone', at: 0.55, deg: 5, oct: 0, att: 0.25, dur: 1.1, gain: 0.035, wave: 'sine', send: 0.6 }],
        directorate: [ // the plan reported: three relay clicks on a strict grid, a narrow signal, a low plate
          ...[0, 0.12, 0.24].map((t) => ({ k: 'noise', at: t, dur: 0.012, gain: 0.08, type: 'highpass', f0: 4500, f1: 4500, q: 0.7 })),
          { k: 'tone', at: 0.36, deg: 0, oct: 1, dur: 0.07, gain: 0.07 }, { k: 'tone', at: 0.48, deg: 0, oct: 1, dur: 0.07, gain: 0.07 }, { k: 'tone', at: 0.6, deg: 3, oct: 1, dur: 0.07, gain: 0.07 }, { k: 'tone', at: 0.72, deg: 5, oct: 1, dur: 0.6, gain: 0.07, send: 0.25 },
          { k: 'metal', at: 0.72, deg: 0, oct: -1, dur: 1.2, gain: 0.05, send: 0.4 }]
      },
      // and what kind of year it was adds its own layer on top
      layers: [
        { when: 'better', label: 'a better year', steps: [{ k: 'tone', at: 1.0, deg: 7, oct: 0, att: 0.05, dur: 0.9, gain: 0.04, wave: 'sine', send: 0.5 }] },
        { when: 'worse', label: 'a worse year', steps: [{ k: 'tone', at: 1.0, deg: -1, oct: 0, att: 0.1, dur: 0.5, gain: 0.04, wave: 'sine', send: 0.5 }, { k: 'tone', at: 1.3, deg: -2, oct: 0, att: 0.1, dur: 1.1, gain: 0.04, wave: 'sine', send: 0.5 }] },
        { when: 'war', label: 'at war', steps: [{ k: 'kick', f0: 90, f1: 38, dur: 0.45, gain: 0.35 }, { k: 'kick', at: 0.5, f0: 90, f1: 38, dur: 0.45, gain: 0.3 }, { k: 'tone', at: 0.5, deg: 0, oct: -2, att: 0.2, dur: 1.4, gain: 0.05, wave: 'sawtooth', cut: 500, send: 0.4 }] },
        { when: 'hunger', label: 'hungry', steps: [{ k: 'noise', dur: 2.2, att: 0.5, gain: 0.05, type: 'bandpass', f0: 280, f1: 620, q: 2, send: 0.5 }] },
        { when: 'plenty', label: 'plenty', steps: [{ k: 'metal', at: 0.95, deg: 4, oct: 2, dur: 1.2, gain: 0.025, send: 0.6 }, { k: 'tone', at: 1.05, deg: 9, oct: 0, dur: 0.6, gain: 0.03, wave: 'sine', send: 0.6 }] },
        { when: 'unrest', label: 'unrest', steps: [0.15, 0.37, 0.46, 0.81].map((t) => ({ k: 'noise', at: t, dur: 0.05, gain: 0.07, type: 'bandpass', f0: 600, f1: 300, q: 5 })) }
      ]
    },
  };
  INSTR.law.byMop = {
    lords: [{ k: 'noise', dur: 0.05, gain: 0.2, type: 'bandpass', f0: 700, f1: 400, q: 4 }, { k: 'tone', at: 0.05, deg: 0, oct: -1, att: 0.15, dur: 1.4, gain: 0.05, wave: 'triangle', send: 0.5 }, { k: 'tone', at: 0.25, deg: 3, oct: 0, dur: 0.4 }, { k: 'tone', at: 0.5, deg: 0, oct: 0, dur: 0.8, send: 0.4 }],
    council: [{ k: 'noise', dur: 0.3, att: 0.05, gain: 0.06, type: 'bandpass', f0: 900, f1: 1500, q: 1.5, send: 0.4 }, { k: 'tone', at: 0.2, deg: 0, oct: 0, att: 0.1, dur: 0.9, gain: 0.06, send: 0.5 }, { k: 'tone', at: 0.2, deg: 2, oct: 0, att: 0.1, dur: 0.9, gain: 0.05, send: 0.5 }, { k: 'tone', at: 0.45, deg: 4, oct: 0, att: 0.1, dur: 0.9, gain: 0.05, send: 0.5 }],
    directorate: [{ k: 'kick', f0: 140, f1: 60, dur: 0.1, gain: 0.4 }, { k: 'noise', at: 0.1, dur: 0.015, gain: 0.08, type: 'highpass', f0: 4500, f1: 4500 }, { k: 'tone', at: 0.15, deg: 0, oct: 0, dur: 0.1, gain: 0.08 }, { k: 'tone', at: 0.3, deg: 0, oct: 0, dur: 0.1, gain: 0.08 }, { k: 'metal', at: 0.45, deg: 0, oct: -1, dur: 1, gain: 0.08, send: 0.4 }]
  };
  INSTR.built.byMop = {
    lords: [{ k: 'noise', dur: 0.06, gain: 0.14, type: 'bandpass', f0: 600, f1: 450, q: 5 }, { k: 'noise', at: 0.3, dur: 0.06, gain: 0.12, type: 'bandpass', f0: 600, f1: 450, q: 5 }, { k: 'tone', at: 0.5, deg: 0, oct: 0, dur: 0.3 }, { k: 'tone', at: 0.7, deg: 3, oct: 0, dur: 0.7, send: 0.3 }],
    council: [...[0, 0.1, 0.17, 0.3].map((t, i) => ({ k: 'noise', at: t, dur: 0.04, gain: 0.1, type: 'bandpass', f0: 1800 + i * 200, f1: 1500, q: 4 })), { k: 'tone', at: 0.45, deg: 0, oct: 0, att: 0.1, dur: 0.8, send: 0.4 }, { k: 'tone', at: 0.45, deg: 2, oct: 0, att: 0.1, dur: 0.8, send: 0.4 }],
    directorate: [{ k: 'kick', f0: 70, f1: 40, dur: 0.3, gain: 0.4 }, ...[0.1, 0.2, 0.3].map((t) => ({ k: 'noise', at: t, dur: 0.03, gain: 0.12, type: 'bandpass', f0: 2600, f1: 2600, q: 6 })), { k: 'tone', at: 0.45, deg: 0, oct: 0, dur: 0.12 }, { k: 'tone', at: 0.6, deg: 5, oct: 0, dur: 0.5, send: 0.3 }]
  };
  // what kind of year it was, read from the figures and the last year's end
  const WHEN = {
    better: () => S.lastDir > 0, worse: () => S.lastDir < 0, war: () => S.v.war > 55, hunger: () => S.v.hunger > 55,
    plenty: () => S.v.prosperity > 70 && S.v.hunger < 30, unrest: () => S.v.stability < 35
  };
  const BASE = JSON.parse(JSON.stringify(INSTR));
  const S = { retro: 'ps1', lastDir: 0, v: { prosperity: 60, hunger: 20, wages: 50, stability: 60, war: 10, industry: 50 }, mop: 'capital', tonic: CFG.base, mode: 'major', prev: null, vol: 0.7, sfx: 1, mus: 0.5, muted: false, el: { bass: 1, pad: 1, amb: 1, ev: 1, ui: 1 } };
  const nm = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function pitch(deg, oct, ctx) { const sc = SCALES[ctx.mode], n = sc.length, o = Math.floor(deg / n), i = ((deg % n) + n) % n; return ctx.tonic + 12 * ((oct || 0) + o) + sc[i]; }
  function score() { let s = 0; for (const k in CFG.weights) s += CFG.weights[k] * ((S.v[k] ?? 50) - 50) / 50; return Math.round(s * 100) / 100; }

  // Item 454 (Raven, 6 Dec 10:56 AM PT: "The individual music elements should have individual volume
  // sliders"): each element has its own level, set before its sends, so its echo and hall follow it.
  let bus = null; const BUS = {}, EL = {};
  let retroLp, retroNode = null, padIn, A, master, sfx, dry, wet, echoIn, echoD, echoFb, musG, bassIn, bassF, crush, noiseBuf, lfo;
  const hooks = { play: null, bar: null, mode: null };
  function boot() {
    if (A) { if (A.state !== 'running') A.resume(); return A; }
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
    A = new AC();
    const comp = A.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(A.destination);
    // the retro stage: everything passes a sample-and-hold at an old console's rate and depth, then a soft top
    retroLp = A.createBiquadFilter(); retroLp.type = 'lowpass'; retroLp.Q.value = 0.5; retroLp.connect(comp);
    master = A.createGain(); master.connect(retroLp); retroLoad();
    sfx = A.createGain(); sfx.connect(master);
    dry = A.createGain(); dry.connect(sfx);
    const conv = A.createConvolver(), len = A.sampleRate * 2.6, ir = A.createBuffer(2, len, A.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = lp * Math.pow(1 - i / len, 3.2); } }
    conv.buffer = ir; wet = A.createGain(); wet.gain.value = 0.8; wet.connect(conv).connect(master);
    echoIn = A.createGain(); echoD = A.createDelay(1); echoFb = A.createGain(); const echoLp = A.createBiquadFilter(); echoLp.frequency.value = 2600;
    echoIn.connect(echoD); echoD.connect(echoLp).connect(echoFb).connect(echoD); echoLp.connect(sfx);
    noiseBuf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // the bass bus: reese voices -> moving lowpass -> bit crush -> soft top -> music gain
    musG = A.createGain(); musG.connect(master);
    bassIn = A.createGain(); bassIn.gain.value = 0.9;
    bassF = A.createBiquadFilter(); bassF.type = 'lowpass'; bassF.Q.value = 0.9;
    lfo = A.createOscillator(); lfo.frequency.value = 0.09; const lg = A.createGain(); lg.gain.value = 40; lfo.connect(lg).connect(bassF.frequency); lfo.start();
    crush = A.createWaveShaper(); const top = A.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 1900;
    const bassOut = A.createGain(); bassOut.gain.value = 0.5; // understated: sits under the sounds
    EL.bass = A.createGain(); bassIn.connect(bassF).connect(crush).connect(top).connect(bassOut).connect(EL.bass).connect(musG);
    const bs = A.createGain(); bs.gain.value = 0.12; EL.bass.connect(bs).connect(wet);
    // the pad bus: slow doubled saw chords -> soft lowpass -> Juno-style chorus (two swaying short delays, panned apart)
    padIn = A.createGain(); const pf = A.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 1100; pf.Q.value = 0.5;
    const padOut = A.createGain(); padOut.gain.value = 0.55; padIn.connect(pf); pf.connect(padOut);
    [[0.0052, 0.51, -0.6], [0.0071, 0.63, 0.6]].forEach(([d, r, pan]) => { const dl = A.createDelay(0.05); dl.delayTime.value = d; const lf = A.createOscillator(); lf.frequency.value = r; const lfg = A.createGain(); lfg.gain.value = 0.0022; lf.connect(lfg).connect(dl.delayTime); lf.start(); const p = A.createStereoPanner(); p.pan.value = pan; pf.connect(dl).connect(p).connect(padOut); });
    EL.pad = A.createGain(); padOut.connect(EL.pad).connect(musG); const ps = A.createGain(); ps.gain.value = 0.6; EL.pad.connect(ps).connect(wet);
    for (const k of ['amb', 'ev', 'ui']) BUS[k] = { d: A.createGain(), w: A.createGain(), e: A.createGain() };
    for (const k in BUS) { BUS[k].d.connect(dry); BUS[k].w.connect(wet); BUS[k].e.connect(echoIn); }
    applyMop(); applyVol();
    return A;
  }
  const RETRO = {
    clean: { name: 'Clean', rate: 0, bits: 0, top: 18000, note: 'No limit: the full rate and depth of this computer.' },
    ps1: { name: '32-bit era', rate: 22050, bits: 12, top: 9500, note: 'About what a disc-era console mixed at: half the rate, a softened top, a faint grain.' },
    cart: { name: '16-bit era', rate: 16000, bits: 10, top: 6500, note: 'Cartridge-era: a lower rate, a muffled top, more grain.' },
    chip: { name: '8-bit era', rate: 11025, bits: 7, top: 4200, note: 'Lower still: a narrow, gritty band.' }
  };
  const RETRO_SRC = `class StrataRetro extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{ name: 'rate', defaultValue: 22050 }, { name: 'bits', defaultValue: 12 }]; }
    constructor() { super(); this.ph = 1; this.h = [0, 0]; }
    process(ins, outs, p) {
      const x = ins[0], y = outs[0], r = p.rate[0], q = 2 ** (p.bits[0] - 1), step = r > 0 ? r / sampleRate : 1;
      if (!x || !x.length) { for (const c of y) c.fill(0); return true; }
      for (let n = 0; n < y[0].length; n++) {
        this.ph += step;
        if (this.ph >= 1) { this.ph -= 1; for (let c = 0; c < y.length; c++) { const v = (x[c] || x[0])[n]; this.h[c] = p.bits[0] > 0 ? Math.round(v * q) / q : v; } }
        for (let c = 0; c < y.length; c++) y[c][n] = this.h[c];
      }
      return true;
    }
  }
  registerProcessor('strata-retro', StrataRetro);`;
  function retroLoad() {
    // (a worklet where the browser allows one; without it only the top is softened)
    if (!A.audioWorklet || typeof Blob === 'undefined') { applyRetro(); return; }
    const url = URL.createObjectURL(new Blob([RETRO_SRC], { type: 'application/javascript' }));
    A.audioWorklet.addModule(url).then(() => {
      retroNode = new AudioWorkletNode(A, 'strata-retro', { outputChannelCount: [2] });
      master.disconnect(); master.connect(retroNode).connect(retroLp); applyRetro();
    }).catch(() => applyRetro());
    applyRetro();
  }
  function applyRetro() {
    if (!A) return; const r = RETRO[S.retro] || RETRO.clean, t = A.currentTime;
    retroLp.frequency.setTargetAtTime(Math.min(r.top, A.sampleRate / 2 - 100), t, 0.02);
    if (retroNode) { retroNode.parameters.get('rate').setValueAtTime(r.rate, t); retroNode.parameters.get('bits').setValueAtTime(r.bits, t); }
  }
  function crushCurve(bits) { const n = 4096, c = new Float32Array(n), st = 2 ** (bits - 1); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.round(x * st) / st; } return c; }
  function applyMop() {
    if (!A) return; const p = MOP[S.mop], t = A.currentTime;
    echoD.delayTime.setTargetAtTime(p.echo.t, t, 0.05); echoFb.gain.setTargetAtTime(p.echo.fb, t, 0.05);
    bassF.frequency.setTargetAtTime(520 * p.bass.cut, t, 0.3); crush.curve = crushCurve(p.bass.bits + 4);
  }
  function applyVol() { if (!A) return; const t = A.currentTime; master.gain.setTargetAtTime(S.muted ? 0 : S.vol * 0.9, t, 0.03); sfx.gain.setTargetAtTime(S.sfx, t, 0.03); musG.gain.setTargetAtTime(S.mus, t, 0.08); for (const k in EL) EL[k].gain.setTargetAtTime(S.el[k] ?? 1, t, 0.05); for (const k in BUS) for (const n of ['d', 'w', 'e']) BUS[k][n].gain.setTargetAtTime(S.el[k] ?? 1, t, 0.05); }
  function out(g, send, pal) { const b = bus && BUS[bus]; g.connect(b ? b.d : dry); if (send) { const s = A.createGain(); s.gain.value = send; g.connect(s).connect(b ? b.w : wet); } if (pal && pal.echo.mix) { const e = A.createGain(); e.gain.value = pal.echo.mix; g.connect(e).connect(b ? b.e : echoIn); } }
  function env(g, t, att, dur, gain) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(gain, 0.0002), t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + dur); }
  function tone(t, m, p, pal) {
    const own = !!p.wave, voices = own ? [0] : pal.voices, att = (p.att || 0.005) * (own ? 1 : pal.att), dur = (p.dur || 0.2) * (own ? 1 : pal.dur), gain = (p.gain || 0.1) * (voices.length > 1 ? 1.4 / voices.length : 1);
    const layers = voices.map((d) => [m, d, own ? p.wave : pal.wave, gain]);
    if (!own && pal.sub) layers.push([m - 12, 0, 'sine', gain * pal.sub]);
    for (const [mm, det, wave, gg] of layers) {
      const o = A.createOscillator(); o.type = wave; o.frequency.value = hz(mm); o.detune.value = det;
      const f = A.createBiquadFilter();
      if (!own && pal.radio && !p.bp) { f.type = 'bandpass'; f.frequency.value = Math.max(hz(mm) * 2, 900); f.Q.value = 0.9; }
      else { f.type = p.bp ? 'bandpass' : 'lowpass'; f.frequency.value = (p.cut || 5000) * (own ? 1 : pal.cut); f.Q.value = p.q || 0.7; }
      const g = A.createGain(); env(g, t, att, dur, gg);
      o.connect(f).connect(g); out(g, p.send ?? 0.15, pal); o.start(t); o.stop(t + att + dur + 0.05);
    }
  }
  function noise(t, m, p, pal) {
    const s = A.createBufferSource(); s.buffer = noiseBuf; const f = A.createBiquadFilter(); f.type = p.type || 'bandpass'; f.Q.value = p.q || 1;
    const d = p.dur || 0.1, f0 = m != null ? hz(m) : p.f0 || 1000, f1 = m != null ? hz(m) : p.f1 || f0;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d);
    const g = A.createGain(); env(g, t, p.att || 0.003, d, p.gain || 0.1); s.connect(f).connect(g); out(g, p.send ?? 0.1, pal); s.start(t, Math.random() * 1.5); s.stop(t + (p.att || 0) + d + 0.1);
  }
  function metal(t, m, p, pal) { [1, 2.76, 5.4, 8.93].forEach((r, i) => { const o = A.createOscillator(); o.frequency.value = hz(m) * r; const g = A.createGain(); env(g, t, 0.002, (p.dur || 1) / (1 + i * 0.7), (p.gain || 0.08) / (1 + i * 0.8)); o.connect(g); out(g, p.send ?? 0.3, pal); o.start(t); o.stop(t + (p.dur || 1) + 0.1); }); }
  function kick(t, p, pal) { const o = A.createOscillator(); o.frequency.setValueAtTime(p.f0 || 100, t); o.frequency.exponentialRampToValueAtTime(p.f1 || 40, t + (p.dur || 0.3)); const g = A.createGain(); env(g, t, 0.003, p.dur || 0.3, p.gain || 0.4); o.connect(g); out(g, p.send ?? 0.1, null); o.start(t); o.stop(t + (p.dur || 0.3) + 0.05); }
  function step(p, t, ctx, pal) {
    const m = p.deg != null ? pitch(p.deg, p.oct, ctx) : null;
    if (p.k === 'tone') tone(t, m, p, pal); else if (p.k === 'noise') noise(t, m, p, pal); else if (p.k === 'metal') metal(t, m, p, pal); else if (p.k === 'kick') kick(t, p, pal);
    return m;
  }
  function play(id, ctx) {
    const ins = INSTR[id]; if (!ins || !A || S.muted) return null;
    ctx = ctx || S; const pal = MOP[ctx.mop || S.mop], t0 = A.currentTime + 0.02, notes = []; bus = ins.family === 'ui' ? 'ui' : 'ev';
    if (!ins.noaccent && pal.accent) step(pal.accent, t0, ctx, pal);
    const mop = ctx.mop || S.mop, own = ins.byMop && ins.byMop[mop], steps = (own || ins.steps).slice(), tags = [];
    for (const l of ins.layers || []) if (WHEN[l.when] && WHEN[l.when]()) { steps.push(...l.steps); tags.push(l.label); }
    for (const p of steps) { const m = step(p, t0 + (p.at || 0) + (ins.noaccent ? 0 : 0.012), ctx, pal); if (m != null && !notes.includes(m)) notes.push(m); }
    const info = { id, label: ins.label, what: ins.what, tags, tonic: ctx.tonic, mode: ctx.mode, notes };
    bus = null; if (hooks.play && id !== 'hover') hooks.play(info);
    return info;
  }
  // --- background bass ---
  let musT = null, nextT = 0, st = 0, bar = 0, barCtx = null;
  const lay = { bass: false, pad: false };
  function sync() {
    const want = lay.bass || lay.pad;
    if (want && A && !musT) { nextT = A.currentTime + 0.1; st = 0; bar = 0; musT = setInterval(schedule, 40); }
    if (!want && musT) { clearInterval(musT); musT = null; }
  }
  function padChord(t, ctx, len) {
    // a slow, soft chord on the bar's root: three scale tones, two saws each, long swell and release
    for (const d of [0, 2, 4]) {
      const m = pitch(ctx.root + d, -1, ctx), g = A.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022, t + 1.8); g.gain.setValueAtTime(0.022, t + len - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + len + 2.4);
      // doubled: an inner pair a few cents apart and an outer pair wider, each its own saw
      for (const det of [-5, 4, -15, 13]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; o.connect(g); o.start(t); o.stop(t + len + 2.5); }
      g.connect(padIn);
    }
  }
  function bassNote(t, m, len, b) {
    // a short, round chub: sine and triangle on one pitch, a small drop into the note, a quick fall
    const d = Math.min(len, b.hold || 0.26), g = A.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3 * b.gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.08);
    [['sine', 1], ['triangle', 0.45]].forEach(([w, a]) => { const o = A.createOscillator(); o.type = w; o.frequency.setValueAtTime(hz(m + 2.5), t); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.025); const og = A.createGain(); og.gain.value = a; o.connect(og).connect(g); o.start(t); o.stop(t + d + 0.1); });
    g.connect(bassIn);
  }
  function schedule() {
    if (!A) return; const p = MOP[S.mop], b = p.bass, ind = (S.v.industry ?? 50) / 100;
    const sdur = 60 / (b.bpm * (0.92 + 0.16 * ind)) / 4;
    while (nextT < A.currentTime + 0.2) {
      if (st === 0) { barCtx = { tonic: S.tonic, mode: S.mode, mop: S.mop }; const root = ROOTS[barCtx.mode][bar % 4]; barCtx.root = root; if (hooks.bar) hooks.bar({ bar, root: pitch(root, -2, barCtx), mode: barCtx.mode, mop: S.mop }); }
      // material conditions shape the line's structure, not its loudness
      let pat = (Array.isArray(b.pat) ? b.pat : b.pat[barCtx.mode] || b.pat.major).map((x) => x.slice());
      if (b.walk && bar % 2) pat = pat.map(([s, d, l]) => [s, -d + 3, l]);
      if (S.v.hunger > 60) pat = pat.filter((_, i) => i % 2 === 0);                         // want thins the line
      if (S.v.stability < 35) pat = pat.map(([s, d, l], i) => [i % 2 ? Math.min(15, s + 1) : s, d, l]); // disorder pushes notes off the beat
      if (S.v.war > 55) pat.push([15, 0, 1]);                                                 // war adds a pickup into each bar
      if (S.v.prosperity > 70) pat.push([14, 1, 1]);
      if (st === 0 && bar % 2 === 0 && lay.pad) padChord(nextT, barCtx, 32 * sdur);
      if (lay.bass) for (const [s, d, l] of pat) if (s === st) bassNote(nextT, pitch(barCtx.root + d, -2, barCtx), l * sdur, b);
      nextT += sdur; st = (st + 1) % 16; if (st === 0) bar++;
    }
  }
  // --- ambience bed (optional): drones on the tonic, wind, and each order's own texture ---
  let ambT = null, ast = 0, drones = [];
  function ambOn() {
    if (!A || ambT) return; bus = 'amb';
    drones = [0, 3].map((d, i) => { const o = A.createOscillator(); o.type = i ? 'triangle' : 'sine'; o.frequency.value = hz(pitch(d, -2, S)); const g = A.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(i ? 0.014 : 0.028, A.currentTime, 1.5); o.connect(g); out(g, 0.3, null); o.start(); return { o, g, d }; });
    const w = A.createBufferSource(); w.buffer = noiseBuf; w.loop = true; const wf = A.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = 1.2; wf.frequency.value = 400;
    const l = A.createOscillator(); l.frequency.value = 0.07; const lg = A.createGain(); lg.gain.value = 250; l.connect(lg).connect(wf.frequency); l.start();
    const wg = A.createGain(); wg.gain.value = 0; wg.gain.setTargetAtTime(0.025, A.currentTime, 2); w.connect(wf).connect(wg); out(wg, 0.4, null); w.start();
    drones.push({ o: w, g: wg }, { o: l, g: lg });
    bus = null; ambT = setInterval(ambStep, 250);
  }
  function ambOff() { clearInterval(ambT); ambT = null; if (!A) return; for (const d of drones) { d.g.gain.setTargetAtTime(0, A.currentTime, 0.4); d.o.stop(A.currentTime + 2); } drones = []; }
  function retune() { if (!A) return; for (const d of drones) if (d.d != null) d.o.frequency.setTargetAtTime(hz(pitch(d.d, -2, S)), A.currentTime, 1.2); }
  function ambStep() {
    if (!A || S.muted) return; ast++; bus = 'amb'; const pal = MOP[S.mop], ind = (S.v.industry ?? 50) / 100, t = A.currentTime + 0.05, r = Math.random();
    const soft = { k: 'tone', dur: 0.9, att: 0.12, gain: 0.022, send: 0.6 };
    if (S.mop === 'lords') { if (r < 0.07) step({ ...soft, deg: Math.floor(r * 70) % 5, oct: 0 }, t, S, pal); }
    else if (S.mop === 'capital') { const k = Math.max(1, 8 - Math.round(ind * 7)); if (ast % k === 0) { step({ k: 'noise', deg: ast % 3, oct: 1, dur: 0.04, gain: 0.04 + ind * 0.04, q: 8 }, t, S, pal); if (ast % (k * 4) === 0) step({ k: 'metal', deg: 0, oct: -1, dur: 0.5, gain: 0.022, send: 0.4 }, t, S, pal); } }
    else if (S.mop === 'council') { if (r < 0.16) step({ ...soft, deg: Math.floor(r * 100) % 7, oct: 0, dur: 1.4 }, t, S, pal); }
    else if (S.mop === 'directorate') { if (ast % 4 === 0) step({ k: 'tone', deg: 0, oct: 0, dur: 0.05, gain: 0.025, send: 0.2 }, t, S, pal); }
    if (S.v.war > 55 && ast % 8 === 0) kick(t, { f0: 80, f1: 40, dur: 0.3, gain: 0.07 + S.v.war / 800 }, null);
    bus = null;
  }
  // --- tonal state ---
  function evalMode() { const s = score(), was = S.mode; if (s > CFG.toMajor) S.mode = 'major'; else if (s < CFG.toMinor) S.mode = 'minor'; const changed = was !== S.mode; if (changed) retune(); if (changed && hooks.mode) hooks.mode(S.mode); return changed; }
  function closeYear() {
    const s = score(); let dir = 0, wrap = 0;
    if (S.prev != null) { const d = s - S.prev; dir = d > CFG.up ? 1 : d < CFG.down ? -1 : 0; }
    S.tonic += dir; if (S.tonic > CFG.hi) { S.tonic -= 12; wrap = -1; } if (S.tonic < CFG.lo) { S.tonic += 12; wrap = 1; }
    S.prev = s; S.lastDir = dir; retune(); return { dir, wrap, tonic: S.tonic, mode: S.mode, score: s };
  }
  const API = {
    NAMES, SCALES, CFG, WHEN, RETRO, MOP, INSTR, BASE, ROOTS, S, hooks, nm, hz, pitch, score, boot, play, evalMode, closeYear,
    setFigures(v) { Object.assign(S.v, v); return evalMode(); },
    setMop(m) { if (MOP[m]) { S.mop = m; applyMop(); } },
    setRetro(k) { if (RETRO[k]) { S.retro = k; applyRetro(); } },
    get retroLive() { return !!retroNode; },
    setVolume(o) { Object.assign(S, o); applyVol(); },
    ambience(on) { if (on) ambOn(); else ambOff(); return !!ambT; },
    music(on) { lay.bass = !!on; sync(); return lay.bass; },
    pad(on) { lay.pad = !!on; sync(); return lay.pad; },
    get playing() { return !!musT; },
    get layers() { return { ...lay }; },
    get ctx() { return A; },
    // (items 701-705) the soundtrack in 29-music.js plays into the same buses, so one set of levels rules both
    get nodes() { return A ? { mus: musG, bass: bassIn, pad: padIn, wet, echo: echoIn } : null; },
    tap(which) { if (!A) return null; const an = A.createAnalyser(); an.fftSize = 2048; (which === 'music' ? musG : master).connect(an); return an; },
    reset() { S.tonic = CFG.base; S.prev = null; retune(); }
  };
  root.StrataSound = API;
  })(typeof window !== 'undefined' ? window : globalThis);
  const SND = window.StrataSound;
  // the defaults are Raven's own settings (6 Dec 2026: "these should be the default sound settings for new players")
  const sndSet = { retro: "cart", on: true, vol: 0.75, mus: 0.95, tune: true, bass: true, pad: true, amb: true, hover: true, el: { tune: 1, bass: 1, pad: 1, amb: 1, ev: 1, ui: 1 } };
  // Item 437: a player who asks the system for less motion gets a quieter first hearing too: half
  // the volume and no hover ticks, until they set the sound themselves (then their settings stand).
  // (inside try: a browser that refuses storage throws on the mere read, and this line runs at start)
  try { if (!localStorage.getItem("strata-sound") && matchMedia("(prefers-reduced-motion: reduce)").matches) Object.assign(sndSet, { vol: 0.4, hover: false }); } catch (e) {}
  // (item 994: a kept setting of another kind than its default is left out: a damaged one stopped the sound with a script error)
  try {
    const kept = JSON.parse(localStorage.getItem("strata-sound") || "{}") || {}, sort = v => v === null ? "null" : typeof v, sound = (o, d) => Object.fromEntries(Object.entries(o).filter(([k, v]) => !(k in d) || sort(v) === sort(d[k])));
    const el = Object.assign({}, sndSet.el, sound(kept.el || {}, sndSet.el)); Object.assign(sndSet, sound(kept, sndSet), { el });
  } catch (e) {}
  const sndSave = () => { try { localStorage.setItem("strata-sound", JSON.stringify(sndSet)); } catch (e) {} };
  const SND_MOP = ["lords", "capital", "council", "directorate", "lords"];
  // which legend kinds are heard, and which wins when several land in one month
  // (kinds: crates/sim/src/society.rs EventKind; only the player's own realm is heard)
  const SND_KIND = { 11: "revolution", 13: "war", 20: "war", 21: "peace", 5: "rising", 14: "rising", 10: "crash", 7: "famine", 6: "crackdown", 3: "crackdown", 1: "strike", 19: "law", 8: "built", 22: "warning", 23: "arrivals", 24: "warning" };
  const SND_RANK = [11, 13, 20, 21, 5, 14, 10, 7, 6, 3, 1, 19, 8, 23, 22];
  let sndLast = 0, sndYear = null;
  function sndApply() {
    SND.setVolume({ vol: sndSet.vol, mus: sndSet.mus, muted: !sndSet.on, el: Object.assign({ bass: 1, pad: 1, amb: 1, ev: 1, ui: 1 }, sndSet.el) }); SND.setRetro(sndSet.retro);
    if (!SND.ctx) return;
    const tune = musApply();   // (29-music.js) the soundtrack, when it plays, carries the bass and the pad itself
    SND.music(sndSet.on && sndSet.bass && started && !tune); SND.pad(sndSet.on && sndSet.pad && started && !tune); SND.ambience(sndSet.on && sndSet.amb && started);
  }
  function sndPlay(id) { if (sndSet.on && SND.ctx) SND.play(id); }
  // the realm's figures as the sound reads them: 0 to 100, 50 is middling
  function sndFigures() {
    const s = F && F.seat; if (!s || s.over) return;
    const realm = F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0), pop = realm.reduce((a, i) => a + F.r[i][2], 0) || 1;
    const avg = k => realm.reduce((a, i) => a + (F.r[i][k] || 0) * F.r[i][2], 0) / pop;
    const ser = s.series || [], cur = ser.length ? ser[ser.length - 1][1] : 0, old = ser.length > 5 ? ser[ser.length - 6][1] : cur;
    const grow = old ? (cur - old) / Math.abs(old) : 0;
    const atWar = Object.keys(threads).some(k => /^war:/.test(k) && threads[k].y >= F.y - 1);
    const mop = SND_MOP[s.mode] || "lords";
    const c = x => Math.max(0, Math.min(100, Math.round(x)));
    SND.setMop(mop);
    SND.setFigures({ prosperity: c(50 + grow * 250), hunger: c(avg(15) * 100), wages: c(50 + grow * 120), stability: c(100 - avg(4) * 100 - Math.max(0, ...realm.map(i => F.r[i][13])) * 8), war: atWar ? 80 : 5, industry: { capital: 75, directorate: 60, council: 40, lords: 15 }[mop] });
  }
  function sndHear(evs) {
    if (!started || !F || !F.seat || F.seat.over) return;
    sndFigures();
    const me = F.pn[F.seat.polity], mine = evs.filter(e => e[0] === F.y && SND_KIND[e[2]] && ((e[1] >= 0 && F.r[e[1]] && F.r[e[1]][14]) || (typeof e[3] === "string" && e[3].includes(me))));
    if (!mine.length || performance.now() - sndLast < 1500) return;
    mine.sort((a, b) => SND_RANK.indexOf(a[2]) - SND_RANK.indexOf(b[2]));
    sndLast = performance.now(); sndPlay(SND_KIND[mine[0][2]]);
  }
  // hooks: each wraps a function the page already calls, so no other part changes for sound
  let sndWas = false;
  const sndPull = pull; pull = function () { const n = events.length; sndPull(); if (started !== sndWas) { sndWas = started; if (SND.ctx) sndApply(); } sndHear(events.slice(n)); };
  const sndYearCard = yearCard; yearCard = function (a, b) {
    if (started && F.seat && sndYear !== F.y) { sndYear = F.y; SND.closeYear(); earYear(); if (lvupOn && !F.seat.over) sndPlay("yearend"); }
    return sndYearCard(a, b);
  };
  const sndDilemma = dilemmaCard; dilemmaCard = function () { sndPlay("warning"); return sndDilemma.apply(this, arguments); };
  const sndEventCard = eventCard; eventCard = function (key) { sndPlay("menu"); return sndEventCard(key); };
  // the interface: a press selects, a tab turns, a back button closes; hover ticks only if asked
  document.addEventListener("pointerdown", () => { if (sndSet.on && !(SND.ctx && SND.ctx.state === "running")) { SND.boot(); sndApply(); } }, true);
  document.addEventListener("click", e => {
    const b = e.target.closest("button, [data-tab], [data-sub], [data-sub-go]"); if (!b) return;
    if (!SND.ctx) { SND.boot(); sndApply(); }
    const id = b.id || "";
    if (b.dataset.tab != null || b.dataset.rail != null || b.dataset.sub != null || b.dataset.subGo != null) sndPlay("tab");
    else if (/back|resume|goon/.test(id)) sndPlay("back");
    else if (id === "brand" || id === "menubtn") sndPlay("menu");
    else sndPlay("select");
  }, true);
  // (item 810) What ticks under the pointer is one list, HOVER_SEL. The page's stylesheet (hover.css)
  // gives everything on it a visible answer, and tools/page/hover.js fails on any that has none.
  const HOVER_SEL = "button:not(:disabled)"; window.strataHover = HOVER_SEL;
  document.addEventListener("pointerover", e => { const b = e.target.closest(HOVER_SEL); if (b && sndSet.hover && SND.ctx && e.pointerType === "mouse" && !(e.relatedTarget && b.contains(e.relatedTarget))) sndPlay("hover"); });
  function soundCard() {
    pause();   // (a card over the game stops its clock: item 516)
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    const ck = (id, on, t) => '<label class="muted"><input type="checkbox" id="' + id + '" ' + (on ? "checked" : "") + "> " + t + "</label>";
    const sl = (id, v, t, max) => '<label class="muted">' + t + ' <input type="range" id="' + id + '" min="0" max="' + (max || 100) + '" value="' + Math.round(v * 100) + '"></label>';
    c.innerHTML = '<div><h2>Sound</h2><div class="muted">' + rich("Every sound is made as it plays. Its key follows your realm: a better year raises it, a worse one lowers it, and want turns it minor. Each order has its own voice and its own tune. The theme at the title menu takes after the years played on this device. Nothing is told by sound alone. Kept on this device.") + "</div>" +
      '<div class="row">' + ck("snd-on", sndSet.on, "sound") + sl("snd-vol", sndSet.vol, "volume") + "</div>" +
      '<div class="row">' + sl("snd-mus", sndSet.mus, "all music") + "</div>" +
      // each element on its own, with its own level (item 454)
      '<div class="sndels">' + [["tune", "soundtrack", "tune"], ["bass", "bassline", "bass"], ["pad", "slow pad", "pad"], ["amb", "ambience", "amb"], ["hover", "hover ticks", "ui"]].map(([on, t, k]) => ck("snd-" + on, sndSet[on], t) + sl("snd-el-" + k, (sndSet.el || {})[k] ?? 1, "level", 150)).join("") + "<span></span>" + sl("snd-el-ev", (sndSet.el || {}).ev ?? 1, "events and news", 150) + "</div>" +
      '<div class="row">' +
      '<label class="muted">instruments <select id="snd-kit">' + kitRank().order.map(k => '<option value="' + k + '"' + (k === kitNow() ? " selected" : "") + ">" + esc(SND.Music.SETS[k].name) + "</option>").join("") + "</select></label>" +
      '<label class="muted" title="Without this, each launch of the game picks a different set of instruments."><input type="checkbox" id="snd-lock"' + (kitLocked() ? " checked" : "") + "> keep these instruments</label>" +
      '<label class="muted">age <select id="snd-retro">' + Object.entries(SND.RETRO).map(([k, r]) => '<option value="' + k + '"' + (k === sndSet.retro ? " selected" : "") + ">" + esc(r.name) + "</option>").join("") + "</select></label></div>" +
      '<div class="row"><button id="snd-stk">Soundtrack</button><button id="snd-back" aria-pressed="true">' + (started ? "Back to the game" : "Back") + "</button></div></div>";
    const bind = (id, k, f) => { $(id).onchange = $(id).oninput = e => { sndSet[k] = f(e.target); sndSave(); if (!SND.ctx) SND.boot(); sndApply(); sndMark(); }; };
    bind("snd-on", "on", t => t.checked); bind("snd-vol", "vol", t => t.value / 100); bind("snd-mus", "mus", t => t.value / 100);
    bind("snd-tune", "tune", t => t.checked); bind("snd-bass", "bass", t => t.checked); bind("snd-pad", "pad", t => t.checked); bind("snd-amb", "amb", t => t.checked); bind("snd-hover", "hover", t => t.checked); bind("snd-retro", "retro", t => t.value); bind("snd-kit", "kit", t => { sndSet.lock = kitLocked(); return (kitPick = t.value); }); bind("snd-lock", "lock", t => { if (t.checked) sndSet.kit = kitNow(); return t.checked; });
    for (const k of ["tune", "bass", "pad", "amb", "ui", "ev"]) $("snd-el-" + k).onchange = $("snd-el-" + k).oninput = e => { sndSet.el = Object.assign({}, sndSet.el, { [k]: e.target.value / 100 }); sndSave(); if (!SND.ctx) SND.boot(); sndApply(); };
    $("snd-stk").onclick = () => soundtrackCard(soundCard);
    $("snd-back").onclick = () => { if (started) c.hidden = true; else startCard(); };
  }
  // Item 437: the sound is always one press away. Thesis: the Sound card holds every setting.
  // Counter: it is two presses deep (Menu, then Sound), and a player who needs quiet now (a call,
  // a sleeping house, a sound that grates) should not have to hunt. Synthesis: a Sound button
  // beside Dyslexic in the top bar and the M key, both turning all sound off and on; the card
  // keeps the rest. The button sits after #dys so the top bar's own markup is not touched.
  function sndToggle() { sndSet.on = !sndSet.on; sndSave(); if (sndSet.on && !SND.ctx) SND.boot(); sndApply(); sndMark(); }
  function sndMark() { const b = $("mutebtn"); if (b) { b.setAttribute("aria-pressed", sndSet.on); b.title = (sndSet.on ? "Sound on" : "Sound off") + ". Press M to turn it " + (sndSet.on ? "off" : "on") + "."; } const o = $("snd-on"); if (o) o.checked = sndSet.on; }
  (() => {
    const d = $("dys"); if (!d || $("mutebtn")) return;
    const b = document.createElement("button"); b.id = "mutebtn"; b.textContent = "Sound";
    b.onclick = e => { e.stopPropagation(); sndToggle(); };
    d.after(b); sndMark();
    document.addEventListener("keydown", e => { if ((e.key === "m" || e.key === "M") && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) sndToggle(); });
  })();
