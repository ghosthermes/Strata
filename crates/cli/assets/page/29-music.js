  // ---------- the soundtrack (items 701-705) ----------
  // Raven, 22 Dec 2026: "a thread should work on soundtrack styles for everything. as well as main
  // menu music. made as live synths like everything else is, i believe. it lends a very retro sheen
  // appeal", and "the way a player tends to play should affect their main menu theme over time subtly."
  // Thesis: each order of production gets a piece of its own and the title menu a theme, all played
  // by oscillators as the game runs, no recordings. Counter: a tune that loops for hours wears out,
  // a tune in its own key fights the stings, and music that ignores the realm is wallpaper. Synthesis:
  // every piece is data (scale degrees, chord roots, drum rows) read in the engine's own key, so tune
  // and sting agree; the form adds and drops parts as it goes round; the realm's figures change the
  // arrangement (war, want, unrest, plenty), never the loudness; a change of order breaks the tune
  // and starts the new order's. The title theme is one tune passed between the four orders' voices,
  // and what a player's past years were like decides which voices and colours lean in.
  // Raven on the first pass, the same day: "inspired by the runescape soundtrack and the runescape
  // ost vaporwave edits from years later. so just reverb and haze basically", "preserve what you
  // have now", the bass "feels a little out of place", and "different instrumentation might be
  // worth exploring for variety across the board of the dynamics". So the notes stay and the
  // instruments are a set that can be changed: Cartridge is the first pass, Hall plays the same
  // parts on softer instruments in a larger room, Haze slows and lowers Hall, shuts its top and
  // lets it drift like a worn tape. The bass is new in all three. And a tune changes hands: every
  // other time round, and when the realm is in want.
  // Raven on the three sets and the bench: "the runescape haze version is perfect imo", so Haze is
  // what a new player hears. And: "now just come up with like, 3-10 total 'songs' for the
  // soundtrack. this dynamic system is really beautiful and should be included as a playground in
  // the main menu." Nine songs: the title theme, one for each order, and one each for war, want,
  // unrest and plenty. The playground is soundtrackCard, below.
  // Raven, later the same evening: "add another 3 instrument set options. various retro styles.
  // I'm feeling final fantasy... perhaps others?", "pokemon?". Three more sets, each a kind of old
  // machine and no one game's sound: Crystal is the 16-bit cartridge orchestra (harp, pan pipe,
  // trumpet, strings, an echo on everything), Arcade is two-operator FM, Handheld is two pulses, a
  // coarse wave for the bass and noise for drums, with no pad at all.
  // Items 761 and 762 (Ghosthermes, 22 Dec, choosing from ten offered: "1, 2, 3, 4, 5 (leaning
  // bladerunner), 6, 7, 8, 9" and "haze could be made a little hazier"): nine more sets, each a
  // kind of machine or band and never one game's sound. Tracker, Disc, Sound card, Canvas, Neon,
  // Music box, Tape choir, Dungeon, Workers' band. A set may now also name its own drums (kit),
  // shut its top (cut), sway in pitch (wow), double itself (chorus) and coarsen its steps (bits).
  // Item 765 (Ghosthermes, 22 Dec, on The Tithe Road: "i just wish there was a little bolder riff
  // flourish occasionally. the restraint is good, but it almost never releases ... if a melody has
  // repeated a few times why not have fun with it"): a tune may carry a riff, bolder bars that
  // take the place of its plain ones on a round of the form marked riff (1: every time round,
  // 'odd': every other time). A bar left null stays plain. The same evening: "think like... prog
  // rock", "but not literally rock instruments", "across all songs btw". So a riff bar counts in
  // threes against the beat, the bass leaves its own line to run with the tune in unison, the
  // running line stands back, and the last bar of a riffed round gets a fill on the toms.
  // Item 802 (Ghosthermes, 22 Dec: "tempo soft step gravitates between tempo integers of 5 between
  // say.. 65 bpm and 135 bpm depending on how hasty the player plays; ie the average speed the
  // player keeps the game at. we don't want tempo to slide around mid motif too severely", and
  // "maybe it updates on the minute?"). A song's pace sits on a step of five beats a minute. The
  // speed the player has kept over the last minute pulls it toward 65 or 135, and it moves one
  // step at a time, at most once a minute, and only where a round of the form begins.
  // Item 805 (Ghosthermes, 23 Dec: "do the prog rock inspired riffs happen semi organically, semi
  // randomly? or are the songs just pre written midi entirely? i was kinda hoping it was actually
  // like you're writing chord progressions, and suggesting arpeggios etc.", and "the engine
  // determines the motion still but maybe differently"). The riffs are now made as they play, see
  // riffBar(): a rhythm that counts in threes, walked over the chord underneath from where the
  // written bar begins to where it ends. Nothing in it is chance. The realm's figures shape it:
  // a year that went better climbs and a worse one falls, industry and prosperity make it busier,
  // war and unrest make it leap, want thins it. The same realm in the same bar plays the same riff,
  // and a different year plays another. The written riff bars stay as one of the things it may play.
  // The running lines turn too: each time round the form they are played as written, backwards, or
  // a chord tone higher.
  // Item 806 (Ghosthermes, 23 Dec: "songs like the tithe road and title theme are really solid but
  // I'd almost like more songs like those"). Four more in that vein, slow and modal, a tune over a
  // running line with a second line answering: Long Furrows, Ledger by Lamplight, Slow Rivers,
  // What the Ground Keeps. They belong to no order. In a game one of them takes a turn after the
  // order's own piece whenever no war, want, unrest or plenty has a song to play (see song()).
  // Item 807 (Ghosthermes, 23 Dec: "give the buttons for each style its own distinctive visual for
  // its button"). Each set carries a mark, eight pixels square, drawn from sixteen hex digits a row
  // at a time: a cartridge, a hall's columns, drifting waves, a crystal, a stick, a pocket machine,
  // a pattern's steps, a disc, a chip, an easel, a low sun, a box with its crank, a tape's reels,
  // a barred arch, a horn. One ink, the button's own.
  // strata-music: begin
  (function (root) {
  'use strict';
  const SND = root.StrataSound, hz = SND.hz;
  // seven-note scales, each holding the engine's five-note scale of the same mood
  const SC = { ion: [0, 2, 4, 5, 7, 9, 11], mix: [0, 2, 4, 5, 7, 9, 10], lyd: [0, 2, 4, 6, 7, 9, 11], aeo: [0, 2, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10], phr: [0, 1, 3, 5, 7, 8, 10] };
  const TONES = [0, 2, 4, 7, 9, 11, 14];   // a chord's tones above its root, in scale steps: what an arp token indexes
  // An instrument set: which instrument answers each name a piece writes, the bass, how much of
  // the engine's own room each voice is sent to, the drums' level, the pace and the pitch.
  const HALL = { saw: 'strings', pulse: 'flute', reed: 'oboe', pluck: 'harp', radio: 'clav', bell: 'glock', brass: 'horn', sq: 'pizz' };
  const SETS = {
    cart: { name: 'Cartridge', icon: '7E81BDBD81FFAAAA', map: {}, bass: 'round', send: 1, drums: 1, tempo: 1, shift: 0 },
    hall: { name: 'Hall', icon: '187EFFA5A5A5A5FF', map: HALL, bass: 'upright', send: 0.6, drums: 0.75, tempo: 1, shift: 0 },
    haze: { name: 'Haze', icon: '44AA110044AA1100', map: HALL, bass: 'sub', send: 0.5, drums: 0.5, tempo: 0.86, shift: -2, gain: 0.6 },   // (its room and echo add up on long notes: measured on the title theme, where it ran near three times the other sets at 1)
    crystal: { name: 'Crystal', icon: '1824428142241800', map: { saw: 'cstr', pulse: 'pan', reed: 'oboe', pluck: 'harp', radio: 'trumpet', bell: 'celesta', brass: 'trumpet', sq: 'harp' }, bass: 'upright', send: 0.5, drums: 0.8, tempo: 1, shift: 0, room: 0.14, echo: { t: 0.27, fb: 0.38, mix: 0.3 } },
    arcade: { name: 'Arcade', icon: '183C1818187EFFFF', map: { saw: 'fmlead', pulse: 'fmlead', reed: 'fmreed', pluck: 'fmpluck', choir: 'fmorgan', radio: 'fmbrass', bell: 'fmbell', brass: 'fmbrass', sq: 'fmpluck' }, bass: 'fmbass', send: 0.5, drums: 1, tempo: 1, shift: 0, room: 0.06 },
    handheld: { name: 'Handheld', icon: '7E81BDBD81A3E57E', map: { saw: 'p50', choir: 'p50', radio: 'pulse', bell: 'blip', brass: 'p50', pluck: 'blip', sq: 'blip' }, bass: 'wave', send: 0, drums: 0.8, tempo: 1, shift: 0, pad: 0, noise: 1, gain: 1.3, echo: { t: 0.17, fb: 0.2, mix: 0.3 } },
    tracker: { name: 'Tracker', icon: 'C0300C30C00C030C', map: { saw: 'tstr', pulse: 'tlead', reed: 'tlead', pluck: 'tpluck', choir: 'tstr', radio: 'tpluck', bell: 'fmbell', brass: 'tstr', sq: 'tpluck' }, bass: 'tbass', send: 0.2, drums: 1.15, gain: 1.1, tempo: 1.04, shift: 0, pad: 0, bits: 8, cut: 5200, kit: { kick: 'punch', snare: 'crack' }, echo: { t: 0.19, fb: 0.3, mix: 0.22 } },
    disc: { name: 'Disc', icon: '3C4299A5A599423C', map: { saw: 'strings', pulse: 'softlead', reed: 'oboe', pluck: 'epiano', radio: 'epiano', bell: 'bell', brass: 'horn', sq: 'pizz' }, bass: 'slap', send: 0.6, drums: 0.8, gain: 0.85, tempo: 0.97, shift: 0, room: 0.42, chorus: 1, echo: { t: 0.33, fb: 0.3, mix: 0.2 } },
    card: { name: 'Sound card', icon: '2A7EC342C3427E2A', map: { saw: 'oplorg', pulse: 'oplreed', reed: 'oplreed', pluck: 'oplpluck', choir: 'oplorg', radio: 'oplbuzz', bell: 'oplpluck', brass: 'oplbuzz', sq: 'oplpluck' }, bass: 'oplbass', send: 0.1, drums: 0.8, gain: 0.8, tempo: 1, shift: 0, pad: 0, noise: 1, cut: 6000 },
    canvas: { name: 'Canvas', icon: 'FF81899DBDFF4281', map: { saw: 'cstr', pulse: 'flute', reed: 'oboe', pluck: 'clav', radio: 'clav', bell: 'glock', brass: 'horn', sq: 'pizz', choir: 'strings' }, bass: 'cello', send: 0.35, drums: 0.9, tempo: 1, shift: 0, room: 0.1, kit: { kick: 'timp', frame: 'timp', tom: 'timp', hat: 'click' } },
    neon: { name: 'Neon', icon: '3C7EFF00FF007E00', map: { saw: 'cs', pulse: 'glide', reed: 'glide', pluck: 'epiano', choir: 'cs', radio: 'epiano', bell: 'bell', brass: 'cs', sq: 'epiano' }, bass: 'moog', send: 0.6, drums: 0.7, tempo: 0.88, shift: -1, room: 0.7, chorus: 1, cut: 4200, kit: { snare: 'gate', clap: 'gate', kick: 'punch' }, gain: 0.5, echo: { t: 0.41, fb: 0.45, mix: 0.3 } },
    box: { name: 'Music box', icon: '06047E81ABAB817E', map: { saw: 'comb', pulse: 'comb', reed: 'comb', pluck: 'comb', choir: 'comb', radio: 'comb', bell: 'celesta', brass: 'comb', sq: 'comb' }, bass: 'tine', send: 0.4, drums: 0, gain: 2.6, tempo: 0.94, shift: 5, pad: 0, room: 0.3 },
    tape: { name: 'Tape choir', icon: '00FF81A5A581BDFF', map: { saw: 'strings', pulse: 'tflute', reed: 'tflute', pluck: 'tflute', radio: 'tflute', bell: 'glock', brass: 'strings', sq: 'pizz' }, bass: 'upright', send: 0.5, drums: 0.6, gain: 0.8, tempo: 0.95, shift: 0, room: 0.3, cut: 2700, wow: { d: 0.0016, r: 0.7, f: 0.0003 } },
    dungeon: { name: 'Dungeon', icon: '3C7EDBDBDBDBDBFF', map: { saw: 'organ', pulse: 'organ', reed: 'oboe', pluck: 'tubular', choir: 'organ', radio: 'horn', bell: 'tubular', brass: 'horn', sq: 'pizz' }, bass: 'pedal', send: 0.6, drums: 0.55, tempo: 0.82, shift: -4, room: 1.1, cut: 2400, kit: { kick: 'frame', snare: 'tom', clap: 'tom', hat: 'click' }, gain: 0.75 },
    band: { name: "Workers' band", icon: '000257FFFF070200', map: { saw: 'squeeze', pulse: 'trumpet', reed: 'clar', pluck: 'squeeze', choir: 'squeeze', radio: 'trumpet', bell: 'glock', brass: 'horn', sq: 'clar' }, bass: 'tuba', send: 0.3, drums: 1, tempo: 1, shift: 0, room: 0.12, kit: { snare: 'march', clap: 'march', frame: 'kick', knock: 'march' } }
  };
  // A piece: bpm and div (steps to a beat), spb (steps to a bar), the scale for each mood, sections
  // (chord roots by bar; [a, b] is two chords to the bar), parts, and a form (which parts play each
  // time round). A tune is written "degree:steps" with r for a rest; a bass line the same, counted
  // from the chord's root; an arp is a row of chord-tone numbers; a drum row is one mark a step
  // (X loud, x, o soft). when/not name a condition of the realm. alt is the instrument that takes
  // a tune every other time round the form; sw the one that takes it under a condition.
  // unrest: a low tick that will not settle, the root and the step above it
  const tick = (spb) => ({ k: 'mel', v: 'radio', oct: 0, g: 0.3, when: 'unrest', send: 0.05, all: Array.from({ length: spb / 2 }, (_, i) => (i % 3 === 1 ? 1 : 0) + ':1 r:1').join(' ') });
  const ORDER_FORM = [
    { s: 'A', p: ['pad', 'bass'] }, { s: 'A', p: ['pad', 'bass', 'arp'] }, { s: 'A', p: ['pad', 'bass', 'arp', 'lead', 'drum'] },
    { s: 'B', p: '*' }, { s: 'A', p: '*', riff: 1 }, { s: 'B', p: '*', riff: 'odd' }, { s: 'A', p: ['pad', 'bass', 'arp', 'drum'] }
  ];
  const QUIET_FORM = [
    { s: 'A', p: ['pad', 'bass'] }, { s: 'A', p: ['pad', 'bass', 'arp'] }, { s: 'A', p: ['pad', 'bass', 'arp', 'lead', 'drum'] },
    { s: 'B', p: '*' }, { s: 'A', p: '*', riff: 1 }, { s: 'B', p: '*', riff: 'odd' }, { s: 'A', p: ['pad', 'bass', 'arp', 'counter'] }
  ];
  const QUIET = ['furrows', 'lamplight', 'rivers', 'keep'];
  const PIECES = {
    // The title theme, in A minor. Strata: it is laid down a layer at a time. The bridge hands one
    // phrase to each order's voice in turn. Parts marked with an order or a condition are the
    // player's own colours: silent with no history, leaning in as the years on this device add up.
    menu: {
      name: 'Strata', what: 'the title theme', bpm: 76, div: 4, spb: 16, scale: { major: 'aeo', minor: 'aeo' }, loop: 1,
      sec: {
        I: [0, 0, 5, 5],
        A: [0, 5, [2, 6], 0, 5, 6, 0, 4],
        B: [5, 6, 0, 0, 5, 6, 3, 4]
      },
      parts: {
        pad: { k: 'pad' },
        drone: { k: 'bass', pat: '0:16' },
        bass: { k: 'bass', pat: '0:6 0:2 4:4 7:4' },
        arp: { k: 'arp', v: 'bell', oct: 0, g: 0.8, len: 2, pat: '0 2 3 4 3 2 1 2', send: 0.5, thin: 'want' },
        lead: { k: 'mel', v: 'saw', oct: 1, send: 0.35, echo: 0.2, A: ['0:8 4:4 7:4', '9:6 7:2 5:8', '4:4 2:4 3:4 1:4', '0:12 r:4', '2:4 4:4 7:8', '8:6 7:2 6:8', '4:4 6:4 7:4 9:4', '8:12 r:4'], riff: { A: [null, null, null, '0:4 2:2 4:2 7:2 9:2 7:4', null, null, '4:3 6:3 7:2 9:3 11:3 9:2', '8:8 11:2 10:2 8:4'] } },
        high: { k: 'mel', v: 'pulse', oct: 2, g: 0.5, send: 0.4, echo: 0.3, of: 'lead' },
        perc: { k: 'drum', g: 0.6, kit: { kick: 'x.......x.....o.', hat: '..o...o...o...o.' } },
        // the counter-melody (item 763): it moves where the tune holds, and goes down where the tune goes up
        counter: { k: 'mel', v: 'reed', oct: 0, g: 0.75, send: 0.4, echo: 0.15, A: ['r:4 4:2 3:2 2:4 0:4', '5:4 7:4 r:2 7:2 8:2 9:2', '2:2 3:2 4:4 6:2 7:2 8:4', '7:2 6:2 4:4 2:2 4:2 5:2 4:2', '9:4 7:4 r:2 5:2 4:2 2:2', '3:4 r:2 5:2 r:2 3:2 5:2 6:2', '9:2 7:2 6:2 4:2 2:4 0:4', '4:2 6:2 8:2 6:2 4:4 r:4'] },
        // the bridge: one phrase, four orders
        vlords: { k: 'mel', v: 'pluck', oct: 1, lean: 'lords', send: 0.4, B: ['7:2 5:2 7:2 9:2 7:4 5:4', '8:2 6:2 8:2 10:2 8:8', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16'] },
        vcapital: { k: 'mel', v: 'pulse', oct: 1, lean: 'capital', send: 0.3, echo: 0.2, B: ['r:16', 'r:16', '9:2 7:2 9:2 11:2 9:4 7:4', '11:4 9:4 7:8', 'r:16', 'r:16', 'r:16', 'r:16'] },
        vcouncil: { k: 'mel', v: 'choir', oct: 1, lean: 'council', send: 0.5, B: ['r:16', 'r:16', 'r:16', 'r:16', '9:8 7:8', '10:8 8:8', 'r:16', 'r:16'] },
        vcouncil2: { k: 'mel', v: 'choir', oct: 1, g: 0.8, lean: 'council', send: 0.5, B: ['r:16', 'r:16', 'r:16', 'r:16', '7:8 5:8', '8:8 6:8', 'r:16', 'r:16'] },
        vdirect: { k: 'mel', v: 'radio', oct: 1, lean: 'directorate', send: 0.3, B: ['r:16', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16', '7:3 7:1 7:4 5:4 3:4', '4:3 4:1 4:4 8:8'] },
        // the player's colours
        lute: { k: 'arp', v: 'pluck', oct: 0, g: 0.9, len: 4, pat: '0 2 3 2', send: 0.3, when: 'lords' },
        engine: { k: 'arp', v: 'sq', oct: 1, g: 0.5, len: 1, pat: '0 1 2 3 2 1 2 3 0 1 2 3 4 3 2 1', send: 0.2, when: 'capital' },
        hymn: { k: 'mel', v: 'choir', oct: 0, g: 0.9, send: 0.5, when: 'council', A: ['4:8 2:8', '2:8 2:8', '2:8 1:8', '-3:12 r:4', '0:8 4:8', '6:8 3:8', '2:8 4:8', '6:12 r:4'] },
        drill: { k: 'drum', g: 0.55, when: 'directorate', kit: { snare: '....o..o....o.oo', click: 'o.o.o.o.o.o.o.o.' } },
        timp: { k: 'drum', g: 0.8, when: 'war', kit: { tom: 'X.............xx' } },
        spark: { k: 'mel', v: 'bell', oct: 2, g: 0.45, send: 0.6, when: 'plenty', of: 'lead' }
      },
      form: [
        { s: 'I', p: ['pad', 'drone'] }, { s: 'I', p: ['pad', 'drone', 'arp', 'lute'] },
        { s: 'A', p: ['pad', 'bass', 'arp', 'lead', 'lute', 'hymn', 'spark'] },
        { s: 'A', p: ['pad', 'bass', 'arp', 'high', 'counter', 'perc', 'engine', 'drill', 'timp'] },
        { s: 'B', p: ['pad', 'bass', 'arp', 'vlords', 'vcapital', 'vcouncil', 'vcouncil2', 'vdirect', 'timp'] },
        { s: 'A', p: '*', not: ['drone', 'vlords', 'vcapital', 'vcouncil', 'vcouncil2', 'vdirect'], riff: 1 }
      ]
    },
    // The lords' order: six to the bar, a reed over a lute and a drum skin, a hollow fifth held
    // under it. The harmony barely moves: the root, the step below, the root.
    lords: {
      name: 'The Tithe Road', what: "the lords' order", bpm: 66, div: 6, spb: 12, scale: { major: 'mix', minor: 'dor' }, loop: 1,
      sec: { A: [0, 6, 0, 0], B: [0, 6, 0, [6, 0]] },
      parts: {
        pad: { k: 'pad', type: 'fifth' },
        bass: { k: 'bass', pat: '0:8 4:4' },
        arp: { k: 'arp', v: 'pluck', oct: 0, len: 2, pat: '0 2 3 2 3 2', send: 0.3, not: 'hunger' },
        lead: { k: 'mel', v: 'reed', alt: 'pulse', sw: { hunger: 'pluck' }, oct: 1, send: 0.4, A: ['0:4 1:2 2:4 4:2', '3:4 2:2 1:6', '2:4 1:2 0:4 -1:2', '0:12'], B: ['4:4 4:2 7:4 4:2', '3:4 2:2 3:6', '4:4 2:2 2:2 1:2 0:2', '1:4 -1:2 0:6'],
          riff: { A: ['0:4 1:1 2:1 4:4 5:1 4:1', '3:2 4:1 3:1 2:2 1:2 3:1 2:1 1:2', '2:2 4:2 7:2 4:1 2:1 0:2 -1:2', '0:2 2:1 4:1 7:2 9:1 7:1 4:2 7:2'], B: ['4:2 7:2 4:2 7:2 9:2 7:2', '8:4 6:2 5:1 3:1 5:1 3:1 1:2', null, '1:2 3:2 -1:2 0:1 2:1 4:1 2:1 0:2'] } },
        counter: { k: 'mel', v: 'saw', oct: 0, g: 0.65, send: 0.4, not: 'hunger', A: ['4:6 2:2 1:2 0:2', '-1:4 1:2 3:6', '0:2 1:2 2:2 4:4 2:2', '4:2 2:2 1:2 2:2 1:2 0:2'], B: ['0:2 1:2 2:2 4:2 2:4', '6:6 5:2 3:2 1:2', '0:6 2:2 4:4', '3:4 1:2 2:2 1:2 0:2'] },
        drum: { k: 'drum', not: ['war', 'hunger'], kit: { frame: 'x.....o.....', knock: '....o.....o.' } },
        wardrum: { k: 'drum', when: 'war', kit: { frame: 'X..o..X..oxx' } },
        horn: { k: 'mel', v: 'brass', oct: -1, g: 0.9, when: 'war', send: 0.4, A: ['0:12', '-1:12', '0:12', '0:6 4:6'], B: ['4:12', '-1:12', '0:12', '-1:6 0:6'] },
        spark: { k: 'mel', v: 'bell', oct: 2, g: 0.4, send: 0.6, when: 'plenty', of: 'lead' },
        tick: tick(12)
      },
      form: ORDER_FORM
    },
    // Capital: a line that keeps climbing. The same figure is carried up the chords bar after bar,
    // sixteenths run under it like a works, and the bass drives in eighths.
    capital: {
      name: 'Line Goes Up', what: 'capital', bpm: 112, div: 4, spb: 16, scale: { major: 'ion', minor: 'aeo' }, loop: 1,
      sec: { A: [0, 5, 3, 4], B: [3, 4, 5, 0] },
      parts: {
        pad: { k: 'pad' },
        bass: { k: 'bass', pat: '0:2 0:2 7:2 0:2 0:2 0:2 7:2 4:2' },
        arp: { k: 'arp', v: 'sq', oct: 0, g: 0.8, len: 1, pat: '0 1 2 3 2 1 2 3 0 1 2 3 4 3 2 1', send: 0.15, not: 'hunger' },
        lead: { k: 'mel', v: 'pulse', alt: 'saw', sw: { hunger: 'reed' }, oct: 1, send: 0.25, echo: 0.25, A: ['0:2 2:2 4:2 2:2 4:2 7:2 4:4', '5:2 7:2 9:2 7:2 9:2 12:2 9:4', '10:2 9:2 7:2 5:2 7:2 9:2 10:4', '11:2 10:2 8:2 6:2 8:6 r:2'], B: ['7:6 5:2 3:4 5:4', '8:6 6:2 4:4 6:4', '9:6 7:2 5:4 7:2 9:2', '11:4 9:4 7:8'],
          riff: { A: [null, null, '10:3 9:3 7:2 5:3 7:3 9:2', '11:3 10:3 8:2 6:1 8:1 10:1 11:1 13:2 15:2'], B: [null, null, '9:3 7:3 5:2 7:3 9:3 12:2', '11:2 9:2 11:1 9:1 7:2 9:1 7:1 4:2 7:4'] } },
        counter: { k: 'mel', v: 'reed', oct: 0, g: 0.7, send: 0.3, not: 'hunger', A: ['4:8 2:4 0:4', '9:8 7:4 5:4', '3:4 5:4 7:8', '4:4 6:4 8:4 6:2 4:2'], B: ['r:2 3:2 5:2 7:2 r:2 9:2 7:2 5:2', 'r:2 4:2 6:2 8:2 r:2 10:2 8:2 6:2', 'r:2 5:2 7:2 9:2 r:2 11:2 9:2 7:2', 'r:2 0:2 2:2 4:2 2:2 4:2 7:4'] },
        drum: { k: 'drum', not: ['war', 'hunger'], kit: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'o.o.o.o.o.o.o.o.', clank: '..........o.....' } },
        wardrum: { k: 'drum', when: 'war', kit: { kick: 'X..x..x.X..x..x.', snare: '....x.......x.xx' } },
        horn: { k: 'mel', v: 'brass', oct: 0, g: 0.9, when: 'war', send: 0.3, A: ['0:3 0:1 r:12', '5:3 5:1 r:12', '3:3 3:1 r:12', '4:3 4:1 4:4 r:8'], B: ['3:3 3:1 r:12', '4:3 4:1 r:12', '5:3 5:1 r:12', '0:8 r:8'] },
        spark: { k: 'mel', v: 'bell', oct: 2, g: 0.35, send: 0.6, when: 'plenty', of: 'lead' },
        tick: tick(16)
      },
      form: ORDER_FORM
    },
    // Council: a broad march for massed low voices. (Rewritten, item 800. Ghosthermes, 22 Dec, on
    // the first one: "kinda sucks. its a little annoyingly saccharine and simple", "council music
    // should have a flair of red army choir".) The tune is sung low and doubled an octave under,
    // tenors answer a third away, a plucked string shivers on one chord tone at a time, the bass
    // steps root and fifth, and a snare keeps the column moving. Its major mood has a flat seventh
    // and its minor is the plain one: neither is sweet.
    council: {
      name: 'The Hall Answers', what: 'the council', bpm: 84, div: 4, spb: 16, scale: { major: 'mix', minor: 'aeo' }, loop: 1,
      sec: { A: [0, 3, 4, 0], B: [5, 6, 3, [4, 0]] },
      parts: {
        pad: { k: 'pad' },
        bass: { k: 'bass', pat: '0:4 4:4 0:4 4:4' },
        arp: { k: 'arp', v: 'pluck', oct: 0, g: 0.5, len: 1, pat: '0 0 0 0 1 1 1 1 2 2 2 2 1 1 1 1', send: 0.3, not: 'hunger' },
        lead: { k: 'mel', v: 'choir', alt: 'saw', sw: { hunger: 'reed' }, oct: 0, g: 1, send: 0.55, A: ['0:4 2:3 4:1 7:8', '7:3 5:1 3:4 5:6 r:2', '4:4 6:3 8:1 11:8', '9:3 7:1 4:4 7:8'], B: ['9:6 7:2 5:4 7:4', '10:6 8:2 6:4 8:4', '7:4 5:4 3:4 5:2 7:2', '8:6 6:2 7:8'],
          riff: { A: ['0:3 2:3 4:2 7:3 9:3 7:2', null, '4:3 6:3 8:2 11:3 13:3 11:2', null] } },
        basses: { k: 'mel', v: 'choir', oct: -1, g: 0.7, with: 'lead', send: 0.5, of: 'lead' },
        harm: { k: 'mel', v: 'choir', oct: 0, g: 0.8, with: 'lead', send: 0.55, A: ['r:16', '9:3 7:1 5:4 7:6 r:2', 'r:16', '11:3 9:1 7:4 9:8'], B: ['7:6 5:2 7:4 5:4', '8:6 6:2 8:4 6:4', '5:4 3:4 0:4 3:2 5:2', '6:6 4:2 4:8'] },
        counter: { k: 'mel', v: 'reed', oct: 1, g: 0.5, send: 0.4, not: 'hunger', A: ['r:8 4:2 2:2 4:2 5:2', 'r:8 7:2 8:2 10:2 8:2', 'r:8 8:2 6:2 8:2 9:2', 'r:8 4:2 2:2 1:2 0:2'], B: ['r:2 5:2 7:2 9:2 12:4 r:4', 'r:2 6:2 8:2 10:2 13:4 r:4', '10:4 12:4 14:4 12:4', 'r:8 4:2 2:2 4:2 7:2'] },
        drum: { k: 'drum', not: ['war', 'hunger'], kit: { kick: 'x...x...x...x...', snare: '....x..o....x.oo' } },
        wardrum: { k: 'drum', when: 'war', kit: { kick: 'X...x...X...x...', snare: '..x...x...x.xxxx' } },
        horn: { k: 'mel', v: 'brass', oct: -1, g: 0.9, when: 'war', send: 0.4, A: ['0:16', '3:16', '4:16', '0:16'], B: ['5:16', '6:16', '3:16', '4:8 0:8'] },
        spark: { k: 'mel', v: 'bell', oct: 2, g: 0.3, send: 0.6, when: 'plenty', of: 'lead' },
        tick: tick(16)
      },
      form: ORDER_FORM
    },
    // Directorate: a march on a narrow band. Dotted steps on one note, a snare that never loosens,
    // relay clicks for a hi-hat. The lowered second of its minor mood is the order's shadow.
    directorate: {
      name: 'Order of the Day', what: 'the directorate', bpm: 100, div: 4, spb: 16, scale: { major: 'mix', minor: 'phr' }, loop: 1,
      sec: { A: [0, 0, 1, 0], B: [3, 3, 6, [1, 0]] },
      parts: {
        pad: { k: 'pad', type: 'fifth' },
        bass: { k: 'bass', pat: '0:4 0:4 0:4 0:2 4:2' },
        arp: { k: 'arp', v: 'radio', oct: 0, g: 0.7, len: 2, pat: '0 0 2 0 0 0 2 0', gate: 0.45, send: 0.1, not: 'hunger' },
        lead: { k: 'mel', v: 'radio', alt: 'pulse', sw: { hunger: 'reed' }, oct: 1, send: 0.2, echo: 0.3, A: ['0:3 0:1 0:4 4:3 4:1 4:4', '2:3 2:1 4:4 2:4 0:4', '1:3 1:1 1:4 5:3 5:1 5:4', '4:4 2:4 0:8'], B: ['7:6 5:2 3:4 5:4', '7:6 5:2 3:8', '6:6 8:2 10:4 8:4', '8:4 5:4 7:8'],
          riff: { A: [null, '2:3 2:1 4:3 4:1 7:3 7:1 4:2 2:1 0:1', null, '4:2 2:1 4:1 2:2 0:1 2:1 0:3 0:1 0:2 4:2'], B: [null, null, '6:3 8:3 10:2 13:3 10:3 8:2', null] } },
        counter: { k: 'mel', v: 'reed', oct: 0, g: 0.65, send: 0.2, not: 'hunger', A: ['4:4 2:4 0:2 1:2 2:4', '0:4 -1:2 0:2 4:4 2:4', '5:4 3:4 1:2 2:2 3:4', '0:4 2:4 4:2 2:2 4:2 2:2'], B: ['r:2 3:2 5:2 7:2 5:4 3:4', 'r:2 5:2 3:2 5:2 7:2 5:2 7:2 9:2', '10:4 8:4 6:4 8:4', '3:4 1:4 2:2 4:2 2:4'] },
        drum: { k: 'drum', not: ['war', 'hunger'], kit: { kick: 'x...x...x...x...', snare: '....x..o....x.oo', click: 'o.o.o.o.o.o.o.o.' } },
        wardrum: { k: 'drum', when: 'war', kit: { kick: 'X.x.x...X.x.x...', snare: '..x...x...x.xxxx', click: 'o.o.o.o.o.o.o.o.' } },
        horn: { k: 'mel', v: 'brass', oct: -1, g: 0.9, when: 'war', send: 0.3, A: ['0:8 0:8', '0:8 0:8', '1:8 1:8', '0:16'], B: ['3:16', '3:16', '-1:16', '1:8 0:8'] },
        spark: { k: 'mel', v: 'bell', oct: 2, g: 0.35, send: 0.6, when: 'plenty', of: 'lead' },
        tick: tick(16)
      },
      form: ORDER_FORM
    },
    // Four songs of the quiet years (item 806), which any order may hear.
    // Long Furrows: the fields. Six to the bar like The Tithe Road, a pipe over a lute, the chord a step below never far off.
    furrows: {
      name: 'Long Furrows', what: 'the fields', bpm: 63, div: 6, spb: 12, scale: { major: 'mix', minor: 'dor' }, loop: 1,
      sec: { A: [0, 3, 0, 6], B: [3, 0, 6, [6, 0]] },
      parts: {
        pad: { k: 'pad', type: 'fifth' },
        bass: { k: 'bass', pat: '0:8 4:4' },
        arp: { k: 'arp', v: 'pluck', oct: 0, len: 2, pat: '0 2 3 2 1 2', send: 0.3, not: 'hunger' },
        lead: { k: 'mel', v: 'reed', alt: 'pulse', sw: { hunger: 'pluck' }, oct: 1, send: 0.4, A: ['4:4 2:2 4:4 7:2', '5:4 7:2 5:6', '4:4 2:2 0:4 2:2', '1:6 3:4 1:2'], B: ['7:4 9:2 7:4 5:2', '4:6 2:2 4:2 6:2', '8:4 6:2 5:4 3:2', '3:4 1:2 0:6'] },
        counter: { k: 'mel', v: 'saw', oct: 0, g: 0.65, send: 0.4, not: 'hunger', A: ['r:6 2:2 1:2 0:2', '3:6 2:2 3:2 5:2', '0:2 2:2 4:2 r:6', '6:4 5:2 3:6'], B: ['3:2 5:2 7:2 r:6', '0:4 r:2 2:2 4:2 2:2', '3:6 5:2 6:2 8:2', '6:4 5:2 4:6'] },
        drum: { k: 'drum', not: ['hunger'], kit: { frame: 'x.....o.....', knock: '....o.....o.' } },
        spark: { k: 'mel', v: 'bell', oct: 2, g: 0.4, send: 0.6, when: 'plenty', of: 'lead' },
        tick: tick(12)
      },
      form: QUIET_FORM
    },
    // Ledger by Lamplight: the counting house at night. A bell runs the chord, one voice adds up slowly, another checks the sum.
    lamplight: {
      name: 'Ledger by Lamplight', what: 'the counting house', bpm: 80, div: 4, spb: 16, scale: { major: 'ion', minor: 'aeo' }, loop: 1,
      sec: { A: [0, 3, 5, 4], B: [5, 3, 0, 4] },
      parts: {
        pad: { k: 'pad' },
        bass: { k: 'bass', pat: '0:8 4:4 2:4' },
        arp: { k: 'arp', v: 'bell', oct: 0, g: 0.7, len: 2, pat: '0 1 2 1 3 2 1 2', send: 0.5, thin: 'hunger' },
        lead: { k: 'mel', v: 'saw', alt: 'reed', oct: 1, send: 0.4, echo: 0.2, A: ['4:6 2:2 0:4 2:4', '5:6 7:2 9:8', '9:4 7:4 5:4 4:4', '6:6 4:2 8:8'], B: ['7:8 9:4 12:4', '10:6 9:2 7:8', '9:4 7:4 4:4 2:4', '1:6 3:2 4:8'] },
        counter: { k: 'mel', v: 'reed', oct: 0, g: 0.7, send: 0.4, echo: 0.15, A: ['r:2 0:2 2:2 4:2 r:8', 'r:8 7:2 5:2 3:2 5:2', '5:4 7:4 9:4 11:4', 'r:8 4:2 6:2 4:2 3:2'], B: ['r:2 5:2 7:2 5:2 4:4 r:4', 'r:8 3:2 5:2 7:2 5:2', '0:4 2:4 4:4 6:4', 'r:8 8:2 6:2 4:2 6:2'] },
        drum: { k: 'drum', g: 0.6, not: ['hunger'], kit: { kick: 'x.........x.....', hat: '..o...o...o...o.' } },
        spark: { k: 'mel', v: 'bell', oct: 2, g: 0.35, send: 0.6, when: 'plenty', of: 'lead' },
        tick: tick(16)
      },
      form: QUIET_FORM
    },
    // Slow Rivers: the roads and the water. Three to the bar, a tune that keeps going downstream and is answered from the bank.
    rivers: {
      name: 'Slow Rivers', what: 'the roads and rivers', bpm: 96, div: 4, spb: 12, scale: { major: 'ion', minor: 'dor' }, loop: 1,
      sec: { A: [0, 4, 5, 3], B: [5, 3, 0, [4, 0]] },
      parts: {
        pad: { k: 'pad' },
        bass: { k: 'bass', pat: '0:8 4:4' },
        arp: { k: 'arp', v: 'pluck', oct: 0, len: 2, pat: '0 1 2 3 2 1', send: 0.3, not: 'hunger' },
        lead: { k: 'mel', v: 'pulse', alt: 'reed', sw: { hunger: 'pluck' }, oct: 1, send: 0.4, echo: 0.2, A: ['0:4 2:2 4:6', '6:4 4:2 8:6', '9:4 7:2 5:4 7:2', '5:6 7:2 5:4'], B: ['7:4 9:2 12:6', '10:4 9:2 7:6', '9:4 7:2 4:4 2:2', '1:4 3:2 0:6'] },
        counter: { k: 'mel', v: 'saw', oct: 0, g: 0.6, send: 0.4, not: 'hunger', A: ['r:6 4:2 2:2 0:2', '4:6 r:2 6:2 4:2', '5:2 7:2 9:2 r:6', '3:4 r:2 3:2 5:2 7:2'], B: ['5:6 r:2 7:2 5:2', '3:2 5:2 7:2 r:6', '0:4 2:2 4:4 r:2', '4:4 6:2 4:6'] },
        drum: { k: 'drum', g: 0.7, not: ['hunger'], kit: { frame: 'x...........', knock: '....o...o...' } },
        spark: { k: 'mel', v: 'bell', oct: 2, g: 0.35, send: 0.6, when: 'plenty', of: 'lead' },
        tick: tick(12)
      },
      form: QUIET_FORM
    },
    // What the Ground Keeps: the long years. The title theme's kin: slow, a layer at a time, the chord a step below the root.
    keep: {
      name: 'What the Ground Keeps', what: 'the long years', bpm: 70, div: 4, spb: 16, scale: { major: 'mix', minor: 'aeo' }, loop: 1,
      sec: { A: [0, 6, 5, 0], B: [3, 6, 0, [4, 0]] },
      parts: {
        pad: { k: 'pad' },
        bass: { k: 'bass', pat: '0:8 0:4 4:4' },
        arp: { k: 'arp', v: 'bell', oct: 0, g: 0.7, len: 2, pat: '0 2 4 2 3 2 1 2', send: 0.5, thin: 'hunger' },
        lead: { k: 'mel', v: 'saw', alt: 'choir', oct: 1, send: 0.45, echo: 0.2, A: ['0:8 2:4 4:4', '5:6 3:2 1:8', '4:4 5:4 7:8', '6:4 4:4 2:8'], B: ['7:8 5:4 3:4', '8:8 6:4 5:4', '4:4 7:4 9:8', '8:8 7:8'] },
        counter: { k: 'mel', v: 'reed', oct: 0, g: 0.7, send: 0.4, echo: 0.15, A: ['r:4 4:2 2:2 0:4 r:4', 'r:2 6:2 8:2 6:2 5:2 3:2 5:4', 'r:8 9:2 7:2 5:2 7:2', '0:2 2:2 4:4 r:2 4:2 2:2 0:2'], B: ['r:2 3:2 5:2 7:2 r:8', 'r:2 6:2 8:2 10:2 r:8', '0:4 2:4 r:2 4:2 2:2 4:2', '4:2 6:2 4:4 r:2 2:2 4:4'] },
        drum: { k: 'drum', g: 0.5, not: ['hunger'], kit: { tom: 'x...............', hat: '....o.......o...' } },
        spark: { k: 'mel', v: 'bell', oct: 2, g: 0.35, send: 0.6, when: 'plenty', of: 'lead' },
        tick: tick(16)
      },
      form: QUIET_FORM
    },
    // Four songs of the realm's condition. In a game each takes a turn with the order's own piece
    // while its condition holds (see song()).
    // The Front: war. A horn call over a drum that does not stop, low strings holding under it.
    war: {
      name: 'The Front', what: 'war', bpm: 92, div: 4, spb: 16, scale: { major: 'mix', minor: 'aeo' }, loop: 1,
      sec: { A: [0, 0, 6, 0], B: [5, 6, 0, [4, 0]] },
      parts: {
        pad: { k: 'pad', type: 'fifth' },
        bass: { k: 'bass', pat: '0:4 0:2 0:2 0:4 4:4' },
        arp: { k: 'arp', v: 'sq', oct: 0, g: 0.7, len: 2, pat: '0 0 2 0 0 0 2 0', send: 0.15 },
        lead: { k: 'mel', v: 'brass', alt: 'saw', oct: 0, g: 1.1, send: 0.4, echo: 0.2, A: ['0:6 0:2 4:8', '4:6 2:2 0:8', '6:6 8:2 10:4 8:4', '7:12 r:4'], B: ['9:4 7:4 5:8', '10:4 8:4 6:8', '7:6 9:2 11:8', '8:8 7:8'], riff: { A: [null, '4:6 2:2 0:3 0:1 2:2 4:2', null, '7:3 9:3 7:2 4:3 7:3 9:2'] } },
        low: { k: 'mel', v: 'saw', oct: -1, g: 0.8, send: 0.4, A: ['2:16', '2:16', '1:16', '2:16'], B: ['0:16', '1:16', '2:16', '1:8 2:8'] },
        counter: { k: 'mel', v: 'pulse', oct: 1, g: 0.55, send: 0.4, echo: 0.2, A: ['r:8 7:2 6:2 4:4', 'r:8 2:2 4:2 7:4', '10:4 8:4 6:4 r:4', '2:2 4:2 2:2 0:2 2:4 r:4'], B: ['r:8 5:2 7:2 9:4', 'r:8 6:2 8:2 10:4', '4:4 2:4 0:8', '6:4 4:4 2:4 0:4'] },
        drum: { k: 'drum', kit: { kick: 'X..x..x.X..x..x.', snare: '....x.......x.xx', tom: '..............o.' } }
      },
      form: [{ s: 'A', p: ['pad', 'bass', 'drum'] }, { s: 'A', p: ['pad', 'bass', 'drum', 'arp', 'lead'] }, { s: 'B', p: '*' }, { s: 'A', p: '*', riff: 1 }, { s: 'B', p: '*' }]
    },
    // Empty Granaries: want. Three slow beats, one voice, a string picked now and then. No drum.
    lament: {
      name: 'Empty Granaries', what: 'want', made: 0, bpm: 58, div: 4, spb: 12, scale: { major: 'mix', minor: 'aeo' }, loop: 1,
      sec: { A: [0, 5, 3, 0], B: [3, 0, 5, [4, 0]] },
      parts: {
        pad: { k: 'pad', type: 'fifth' },
        bass: { k: 'bass', pat: '0:12' },
        arp: { k: 'arp', v: 'pluck', oct: 0, g: 0.8, len: 2, pat: '0 r 2 r 3 r', send: 0.5 },
        lead: { k: 'mel', v: 'reed', alt: 'pluck', oct: 1, send: 0.6, echo: 0.3, A: ['4:6 2:2 0:4', '7:8 5:4', '5:6 3:6', '4:4 2:2 0:6'], B: ['7:6 5:2 3:4', '4:8 2:4', '5:6 7:6', '6:6 7:6'], riff: { A: [null, '7:4 9:2 7:2 5:4', null, '4:2 5:1 4:1 2:2 0:6'] } }
      },
      form: [{ s: 'A', p: ['pad', 'bass'] }, { s: 'A', p: ['pad', 'bass', 'lead'] }, { s: 'B', p: '*' }, { s: 'A', p: '*', riff: 1 }, { s: 'B', p: ['pad', 'bass', 'lead'] }]
    },
    // The Street: unrest. A crowd's chant on short notes, claps, a bass that leaves holes.
    rising: {
      name: 'The Street', what: 'unrest', bpm: 126, div: 4, spb: 16, scale: { major: 'mix', minor: 'dor' }, loop: 1,
      sec: { A: [0, 6, 3, 0], B: [3, 6, 0, [6, 0]] },
      parts: {
        pad: { k: 'pad' },
        bass: { k: 'bass', pat: '0:2 0:2 r:2 0:2 4:2 0:2 r:2 7:2' },
        arp: { k: 'arp', v: 'pluck', oct: 0, g: 0.8, len: 2, pat: '0 2 3 2 0 2 3 2', send: 0.2 },
        lead: { k: 'mel', v: 'choir', alt: 'pulse', oct: 1, g: 1.1, send: 0.4, A: ['0:2 0:2 2:2 4:4 2:2 4:4', '3:2 3:2 1:2 3:4 1:2 -1:4', '5:2 5:2 3:2 5:4 7:2 5:4', '4:4 2:4 0:8'], B: ['7:4 5:2 7:2 10:8', '8:4 6:2 8:2 10:8', '9:4 7:2 9:2 11:8', '10:4 8:4 7:8'], riff: { A: [null, null, null, '4:3 2:3 4:2 7:3 4:3 0:2'] } },
        harm: { k: 'mel', v: 'choir', oct: 1, g: 0.8, with: 'lead', send: 0.4, B: ['5:4 3:2 5:2 7:8', '6:4 3:2 6:2 8:8', '7:4 4:2 7:2 9:8', '8:4 6:4 4:8'] },
        drum: { k: 'drum', kit: { kick: 'x...x...x...x...', clap: '....x.......x...', snare: '..........o...oo', hat: 'o.o.o.o.o.o.o.o.' } }
      },
      form: [{ s: 'A', p: ['bass', 'drum'] }, { s: 'A', p: ['pad', 'bass', 'drum', 'arp', 'lead'] }, { s: 'B', p: '*' }, { s: 'A', p: '*', riff: 1 }, { s: 'B', p: '*' }]
    },
    // Harvest Home: plenty. A round dance, six to the bar, a pipe over a harp, a bell on the turns.
    harvest: {
      name: 'Harvest Home', what: 'plenty', bpm: 80, div: 6, spb: 12, scale: { major: 'ion', minor: 'dor' }, loop: 1,
      sec: { A: [0, 3, 4, 0], B: [3, 0, 1, [4, 0]] },
      parts: {
        pad: { k: 'pad' },
        bass: { k: 'bass', pat: '0:6 4:6' },
        arp: { k: 'arp', v: 'pluck', oct: 0, len: 2, pat: '0 1 2 3 2 1', send: 0.3 },
        lead: { k: 'mel', v: 'pulse', alt: 'reed', oct: 1, send: 0.4, echo: 0.2, A: ['0:2 2:2 4:2 7:4 4:2', '5:2 7:2 5:2 3:6', '6:2 8:2 6:2 4:4 6:2', '7:4 4:2 0:6'], B: ['7:4 5:2 3:4 5:2', '4:4 2:2 0:4 2:2', '3:4 5:2 8:6', '6:4 4:2 7:6'],
          riff: { A: [null, '5:2 7:2 9:2 10:1 9:1 7:2 5:2', null, '7:2 9:1 7:1 4:2 2:1 4:1 2:1 1:1 0:2'], B: [null, null, '3:2 5:2 8:2 10:2 8:2 5:2', '6:2 8:2 4:2 7:2 9:1 7:1 4:1 2:1'] } },
        counter: { k: 'mel', v: 'saw', oct: 0, g: 0.6, send: 0.4, A: ['4:6 2:2 1:2 0:2', '3:6 5:2 6:2 7:2', '8:6 6:2 5:2 4:2', '0:2 2:2 4:2 2:2 1:2 0:2'], B: ['3:2 5:2 7:2 5:4 3:2', '0:2 2:2 4:2 2:4 0:2', '5:4 3:2 1:6', '4:2 6:2 8:2 4:2 2:2 0:2'] },
        bell: { k: 'arp', v: 'bell', oct: 1, g: 0.5, len: 2, pat: '3 r r 4 r r', send: 0.6 },
        drum: { k: 'drum', kit: { frame: 'x.....o.....', knock: '....o.....o.' } }
      },
      form: [{ s: 'A', p: ['pad', 'bass', 'arp'] }, { s: 'A', p: ['pad', 'bass', 'arp', 'lead', 'drum'] }, { s: 'B', p: '*' }, { s: 'A', p: '*', riff: 1 }, { s: 'B', p: '*', riff: 'odd' }]
    }
  };

  // --- reading a piece ---
  function tune(str, spb) {
    const ev = []; let s = 0;
    for (const tok of str.trim().split(/\s+/)) { const [d, l] = tok.split(':'), len = +l; if (!(len > 0)) throw new Error('bad note "' + tok + '"'); if (d !== 'r') { if (isNaN(+d)) throw new Error('bad note "' + tok + '"'); ev.push([s, +d, len]); } s += len; }
    if (s !== spb) throw new Error('a bar of ' + s + ' steps, not ' + spb + ': "' + str + '"');
    return ev;
  }
  function row(str, len, spb) {
    const toks = str.trim().split(/\s+/); if (toks.length * len !== spb) throw new Error('an arp of ' + toks.length * len + ' steps, not ' + spb);
    return toks.map((x, i) => x === 'r' ? null : [i * len, +x, len]).filter(Boolean);
  }
  const VEL = { X: 1.25, x: 1, o: 0.55 };
  function read(piece) {
    if (piece.read) return piece.read;
    const out = {};
    for (const [name, p] of Object.entries(piece.parts)) {
      const src = p.of ? piece.parts[p.of] : p, r = out[name] = {};
      if (p.k === 'mel') for (const s in piece.sec) { const bars = src.all ? piece.sec[s].map(() => src.all) : src[s]; if (!bars) continue; if (bars.length !== piece.sec[s].length) throw new Error(name + ' has ' + bars.length + ' bars in ' + s + ', the section has ' + piece.sec[s].length); r[s] = bars.map((b) => tune(b, piece.spb)); }
      if (p.k === 'mel' && src.riff) { r.riff = {}; for (const s in src.riff) { if (!piece.sec[s] || src.riff[s].length !== piece.sec[s].length) throw new Error(name + "'s riff does not fit " + s); r.riff[s] = src.riff[s].map((b) => b ? tune(b, piece.spb) : null); } }
      else if (p.k === 'bass') r.pat = tune(p.pat, piece.spb);
      else if (p.k === 'arp') r.pat = row(p.pat, p.len, piece.spb);
      else if (p.k === 'drum') { r.kit = {}; for (const d in p.kit) { if (p.kit[d].length !== piece.spb) throw new Error(name + '.' + d + ' is ' + p.kit[d].length + ' steps, not ' + piece.spb); if (!DRUM[d]) throw new Error('no drum ' + d); r.kit[d] = [...p.kit[d]].map((c) => VEL[c] || 0); } }
      for (const v of [p.v, p.alt, ...Object.values(p.sw || {})]) if (v && !VOICE[v]) throw new Error('no voice ' + v);
    }
    for (const f of piece.form) { if (!piece.sec[f.s]) throw new Error('no section ' + f.s); if (f.p !== '*') for (const n of f.p) if (!piece.parts[n]) throw new Error('no part ' + n); }
    return (piece.read = out);
  }
  // every piece reads cleanly and no note sits a step off its chord on a strong beat: for the tests
  function check() {
    const bad = [];
    for (const k in SETS) { for (const v of Object.values(SETS[k].map)) if (!VOICE[v]) bad.push(k + ': no voice ' + v); if (!BASS[SETS[k].bass]) bad.push(k + ': no bass'); }
    for (const id in PIECES) {
      const pc = PIECES[id]; delete pc.read;
      try {
        const r = read(pc);
        for (const [name, p] of Object.entries(pc.parts)) if (p.k === 'mel' && !p.all) for (const [s, bars] of [...Object.entries(r[name]).filter(([k]) => k !== 'riff'), ...Object.entries(r[name].riff || {})]) bars.forEach((bar, b) => {
          for (const [st, d, len] of bar || []) { if (len < pc.spb / 4) continue; const rt = chordAt(pc.sec[s][b], st, pc.spb), rel = (((d - rt) % 7) + 7) % 7; if (rel === 1 || rel === 3 || rel === 5) bad.push(id + '.' + name + ' ' + s + (b + 1) + ': ' + d + ' held over chord ' + rt); }
        });
      } catch (e) { bad.push(id + ': ' + e.message); }
    }
    return bad;
  }
  // --- riffs made as they play (item 805) ---
  // rhythm cells, sparse to busy; the sixteen-step ones count 3+3+2 against the beat, the twelve-step ones two against three
  const CELLS = {
    16: [[6, 2, 3, 3, 2], [3, 3, 2, 3, 3, 2], [3, 3, 3, 3, 2, 2], [2, 3, 3, 2, 3, 3], [3, 3, 2, 2, 2, 2, 2], [3, 1, 3, 1, 3, 1, 2, 2], [1, 1, 1, 3, 2, 1, 1, 1, 3, 2], [1, 1, 1, 1, 2, 2, 3, 3, 2]],
    12: [[4, 2, 4, 2], [4, 4, 2, 2], [2, 2, 2, 2, 2, 2], [3, 3, 2, 2, 2], [2, 2, 2, 3, 3], [2, 1, 1, 2, 2, 1, 1, 2], [1, 1, 2, 2, 1, 1, 2, 2], [1, 1, 1, 1, 2, 2, 1, 1, 2]]
  };
  const inChord = (d, root) => { const r = (((d - root) % 7) + 7) % 7; return r === 0 || r === 2 || r === 4; };
  const toChord = (d, root, dir) => { for (let k = 0; k < 4; k++) { if (inChord(d + k * dir, root)) return d + k * dir; if (inChord(d - k * dir, root)) return d - k * dir; } return d; };
  const nextChord = (d, root, dir) => { do d += dir; while (!inChord(d, root)); return d; };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // what the realm lends a riff: all from the figures the game hands the sound engine
  function motion() {
    const v = SND.S.v, c = (x) => Math.max(0, Math.min(1, x));
    return { rise: SND.S.lastDir || 0, busy: c(((v.industry ?? 50) + v.prosperity) / 200), bold: c(Math.max(v.war, 100 - v.stability) / 100), thin: v.hunger > 60 ? 1 : 0,
      seed: Math.round(v.prosperity) * 7 + Math.round(v.hunger) * 131 + Math.round(v.stability) * 1009 + Math.round(v.wages ?? 50) * 8191 + (SND.S.tonic | 0) * 65537 };
  }
  // one bar of riff for a piece's tune: sec and bar say where, m is motion(), turn counts the times round
  function riffBar(pc, sec, bar, m, turn) {
    const spb = pc.spb, cells = CELLS[spb], lead = read(pc).lead, plain = lead && lead[sec] && lead[sec][bar], spec = pc.sec[sec][bar], rnd = rng(m.seed + turn * 7919 + bar * 104729 + sec.charCodeAt(0) * 15485863 + pc.bpm);
    if (!cells || !plain || !plain.length) return null;
    const first = plain[0][1], last = plain[plain.length - 1][1];
    const span = m.thin ? 3 : cells.length, lo = m.thin ? 0 : Math.floor(m.busy * (cells.length - 3)), cell = cells[Math.min(cells.length - 1, lo + Math.floor(rnd() * Math.min(3, span)))];
    // the shape: up and over, down and back, straight on, or to and fro; a better year leans it upward
    const shape = m.rise ? (rnd() < 0.6 ? 0 : 2) : Math.floor(rnd() * 4), up = m.rise || (rnd() < 0.5 ? 1 : -1), peak = Math.max(1, Math.round(cell.length * (0.45 + 0.3 * rnd())));
    const dirAt = (i) => shape === 0 ? (i < peak ? up : -up) : shape === 1 ? (i < peak ? -up : up) : shape === 2 ? up : (i % 2 ? up : -up) * (i < peak ? 1 : -1);
    const out = []; let at = 0, d = toChord(first, chordAt(spec, 0, spb), 1);
    cell.forEach((len, i) => {
      const root = chordAt(spec, at, spb), dir = dirAt(i);
      if (i === cell.length - 1) d = toChord(last + (m.bold > 0.5 && rnd() < m.bold - 0.3 ? 7 : 0), root, dir);                 // it lands where the written bar lands
      else if (i > 0) { const r = rnd(); d = r < 0.1 + 0.35 * m.bold ? toChord(d + 4 * dir, root, dir) : r < 0.6 ? nextChord(d, root, dir) : d + dir; }   // a leap, the next chord tone, or a step
      if (len >= spb / 4 || i === 0) d = toChord(d, root, dir);                                                               // a held note is a chord tone
      while (d > first + 10) d -= 7; while (d < first - 7) d += 7;
      if (out.length && out[out.length - 1][1] === d && i < cell.length - 1) d = nextChord(d, root, dir);   // it does not sit on one note
      out.push([at, d, len]); at += len;
    });
    return out;
  }
  const chordAt = (c, step, spb) => Array.isArray(c) ? c[step < spb / 2 ? 0 : 1] : c;
  const note = (deg, oct, ctx) => { const sc = ctx.scale, o = Math.floor(deg / 7), i = ((deg % 7) + 7) % 7; return ctx.tonic + 12 * ((oct || 0) + o) + sc[i]; };

  // --- the instruments ---
  let A = null, N = null, tuneG = null, fadeG = null, duckG = null, drumG = null, bassG = null, padG = null, noiseBuf = null, PW25 = null, PW12 = null, PW50 = null, WAVE = null, SET = SETS.band;   // (item 764. Ghosthermes, 22 Dec: "i think the worker's band style should be the default for new players"; before that it was Haze)
  const path = {};
  function pulseWave(duty) { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = 2 * Math.sin(k * Math.PI * duty) / (k * Math.PI); return A.createPeriodicWave(re, im); }
  function ensure() {
    A = SND.ctx; if (!A) return false;
    if (tuneG && tuneG.context === A) return true;
    N = SND.nodes;
    duckG = A.createGain(); duckG.connect(N.mus);
    fadeG = A.createGain(); fadeG.connect(duckG);
    tuneG = A.createGain(); tuneG.gain.value = st.level * TRIM * st.nv;
    drumG = A.createGain(); drumG.connect(tuneG);
    bassG = A.createGain(); bassG.gain.value = st.el.bass; bassG.connect(tuneG);
    // the pad of the Hall and Haze sets: a soft top, then the set's own room (Cartridge keeps the engine's chorus pad)
    padG = A.createGain(); padG.gain.value = st.el.pad * 0.8; const pf = lp(1000, 0.5); pf.connect(padG).connect(tuneG); padG.in = pf;
    // a larger, darker room than the engine's, for Hall and Haze
    const room = A.createConvolver(), len = Math.floor(A.sampleRate * 4.2), ir = A.createBuffer(2, len, A.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < len; i++) { l = l * 0.82 + (Math.random() * 2 - 1) * 0.18; d[i] = l * Math.pow(1 - i / len, 2.6) * 1.6; } }
    room.buffer = ir; room.connect(fadeG);
    // Cartridge: straight through
    path.cart = A.createGain(); tuneG.connect(path.cart).connect(fadeG);
    // Hall: straight through, and a share to the room
    path.hall = A.createGain(); tuneG.connect(path.hall).connect(fadeG); const hs = A.createGain(); hs.gain.value = 0.3; path.hall.connect(hs).connect(room);
    // Haze: the top shut, a slow drift in pitch (a short delay whose length sways), a long echo, most of it in the room
    path.haze = A.createGain(); const zl = lp(1750, 0.6), wow = A.createDelay(0.1), wl = A.createOscillator(), wg = A.createGain(), wl2 = A.createOscillator(), wg2 = A.createGain();
    wow.delayTime.value = 0.03; wl.frequency.value = 0.37; wg.gain.value = 0.0032; wl.connect(wg).connect(wow.delayTime); wl.start(); wl2.frequency.value = 3.1; wg2.gain.value = 0.00012; wl2.connect(wg2).connect(wow.delayTime); wl2.start();
    const zd = A.createGain(); zd.gain.value = 0.62; tuneG.connect(path.haze).connect(zl).connect(wow).connect(zd).connect(fadeG);
    const zs = A.createGain(); zs.gain.value = 1; wow.connect(zs).connect(room);
    const ze = A.createDelay(1), zf = A.createGain(), zel = lp(1300), zo = A.createGain(); ze.delayTime.value = 0.43; zf.gain.value = 0.47; zo.gain.value = 0.38; wow.connect(ze).connect(zel).connect(zf).connect(ze); zel.connect(zo).connect(fadeG);
    // the later sets: straight through, a share to the room, and each set's own echo
    for (const k in SETS) {
      if (path[k]) continue; const q = SETS[k]; path[k] = A.createGain(); tuneG.connect(path[k]); let end = path[k];
      if (q.bits) { const w = A.createWaveShaper(), n = 8192, c = new Float32Array(n), L = Math.pow(2, q.bits - 1); for (let i = 0; i < n; i++) c[i] = Math.round((i / (n - 1) * 2 - 1) * L) / L; w.curve = c; end = end.connect(w); }
      if (q.cut) end = end.connect(lp(q.cut, 0.6));
      if (q.wow) { const d = A.createDelay(0.1), l = A.createOscillator(), g = A.createGain(), l2 = A.createOscillator(), g2 = A.createGain(); d.delayTime.value = 0.02; l.frequency.value = q.wow.r; g.gain.value = q.wow.d; l.connect(g).connect(d.delayTime); l.start(); l2.frequency.value = 6.3; g2.gain.value = q.wow.f || 0; l2.connect(g2).connect(d.delayTime); l2.start(); end = end.connect(d); }
      end.connect(fadeG);
      if (q.chorus) { const d = A.createDelay(0.1), l = A.createOscillator(), g = A.createGain(), o = A.createGain(); d.delayTime.value = 0.021; l.frequency.value = 0.55; g.gain.value = 0.0028; o.gain.value = 0.6; l.connect(g).connect(d.delayTime); l.start(); end.connect(d).connect(o).connect(fadeG); }
      if (q.room) { const r = A.createGain(); r.gain.value = q.room; end.connect(r).connect(room); }
      if (q.echo) { const d = A.createDelay(1), fb = A.createGain(), l = lp(2600), o = A.createGain(); d.delayTime.value = q.echo.t; fb.gain.value = q.echo.fb; o.gain.value = q.echo.mix; end.connect(d).connect(l).connect(fb).connect(d); l.connect(o).connect(fadeG); }
    }
    PW50 = pulseWave(0.5); const wr = new Float32Array(17), wi = new Float32Array(17), stair = Array.from({ length: 32 }, (_, n) => Math.round((n < 16 ? n : 31 - n)) / 7.5 - 1);
    for (let h = 1; h < 17; h++) for (let n = 0; n < 32; n++) { wr[h] += stair[n] * Math.cos(2 * Math.PI * h * n / 32) / 16; wi[h] += stair[n] * Math.sin(2 * Math.PI * h * n / 32) / 16; }
    WAVE = A.createPeriodicWave(wr, wi);
    for (const k in path) path[k].gain.value = SETS[k] === SET ? SET.gain || 1 : 0; drumG.gain.value = 0.9 * SET.drums;   // (item 994: at once, not eased: a new path stands open, and the first note went through all fifteen)
    noiseBuf = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    PW25 = pulseWave(0.25); PW12 = pulseWave(0.125);
    return true;
  }
  function applySet() { if (!tuneG) return; const t = A.currentTime; for (const k in path) path[k].gain.setTargetAtTime(SETS[k] === SET ? SET.gain || 1 : 0, t, 0.08); drumG.gain.setTargetAtTime(0.9 * SET.drums, t, 0.05); }
  function osc(wave, f, t, end, det) { const o = A.createOscillator(); if (typeof wave === 'string') o.type = wave; else o.setPeriodicWave(wave); o.frequency.value = f; if (det) o.detune.value = det; o.start(t); o.stop(end); return o; }
  function lp(f, q) { const b = A.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q || 0.7; return b; }
  // attack, fall to a held level, release: the shape of every sustained voice
  function shape(t, dur, peak, a, hold, r) { const g = A.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(peak * hold, t + a, 0.08); g.gain.setTargetAtTime(0.0001, t + Math.max(dur, a), r / 3); return g; }
  function ring(t, len, peak) { const g = A.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + len); return g; }
  function send(g, p) { g.connect(tuneG); if (p.send) { const s = A.createGain(); s.gain.value = p.send * SET.send; g.connect(s).connect(N.wet); } if (p.echo) { const e = A.createGain(); e.gain.value = p.echo; g.connect(e).connect(N.echo); } }
  function vib(o, t, dur, cents) { if (dur < 0.45) return; const l = osc('sine', 5.4, t, t + dur + 0.3), lg = A.createGain(); lg.gain.setValueAtTime(0, t + 0.22); lg.gain.linearRampToValueAtTime(cents, t + 0.5); for (const x of o) l.connect(lg).connect(x.detune); }
  const VOICE = {
    // a soft doubled saw, slow to speak: the title theme's singer
    saw(t, m, dur, v, p) { const end = t + dur + 0.5, f = lp(1500), g = shape(t, dur, 0.04 * v, 0.04, 0.8, 0.25), o = [osc('sawtooth', hz(m), t, end, -7), osc('sawtooth', hz(m), t, end, 7)]; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1900, t + 0.12); for (const x of o) x.connect(f); vib(o, t, dur, 9); f.connect(g); send(g, p); },
    // a quarter-wide pulse: the cartridge lead
    pulse(t, m, dur, v, p) { const end = t + dur + 0.3, o = osc(PW25, hz(m), t, end), f = lp(3600), g = shape(t, dur, 0.05 * v, 0.006, 0.65, 0.1); vib([o], t, dur, 8); o.connect(f).connect(g); send(g, p); },
    // an eighth-wide pulse, slower to speak: a reed pipe
    reed(t, m, dur, v, p) { const end = t + dur + 0.4, o = osc(PW12, hz(m), t, end), f = lp(2300), g = shape(t, dur, 0.055 * v, 0.03, 0.8, 0.15); vib([o], t, dur, 6); o.connect(f).connect(g); send(g, p); },
    // a plucked string: triangle, a filter that shuts as it rings
    pluck(t, m, dur, v, p) { const len = Math.max(0.5, dur * 1.6), o = osc('triangle', hz(m), t, t + len + 0.05), o2 = osc('square', hz(m), t, t + len + 0.05), g2 = A.createGain(), f = lp(3000), g = ring(t, len, 0.1 * v); g2.gain.value = 0.12; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(600, t + 0.3); o.connect(f); o2.connect(g2).connect(f); f.connect(g); send(g, p); },
    // three voices a few cents apart and one an octave under: a hall singing
    choir(t, m, dur, v, p) { const end = t + dur + 0.7, f = lp(1700), g = shape(t, dur, 0.034 * v, 0.09, 0.9, 0.4); for (const d of [-11, 0, 11]) osc('triangle', hz(m), t, end, d).connect(f); const sub = A.createGain(); sub.gain.value = 0.3; osc('sine', hz(m - 12), t, end).connect(sub).connect(f); f.connect(g); send(g, p); },
    // a square through a narrow band: a voice on a wire
    radio(t, m, dur, v, p) { const end = t + dur + 0.15, o = osc('square', hz(m), t, end), f = A.createBiquadFilter(), g = shape(t, dur * (p.gate || 0.85), 0.075 * v, 0.004, 1, 0.05); f.type = 'bandpass'; f.frequency.value = Math.max(hz(m) * 2, 900); f.Q.value = 0.9; o.connect(f).connect(g); send(g, p); },
    // two sines, one bending the other: the glassy bell of a disc-era title screen
    bell(t, m, dur, v, p) { const len = Math.max(0.9, dur * 1.5), c = osc('sine', hz(m), t, t + len + 0.05), mo = osc('sine', hz(m) * 2, t, t + len + 0.05), mg = A.createGain(), g = ring(t, len, 0.05 * v); mg.gain.setValueAtTime(hz(m) * 2.2, t); mg.gain.exponentialRampToValueAtTime(hz(m) * 0.05, t + 0.35); mo.connect(mg).connect(c.frequency); c.connect(g); send(g, p); },
    // saws behind a filter that opens: a horn call
    brass(t, m, dur, v, p) { const end = t + dur + 0.4, f = lp(350, 1), g = shape(t, dur, 0.05 * v, 0.05, 0.85, 0.18); f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(1500, t + 0.09); f.frequency.setTargetAtTime(900, t + 0.09, 0.3); for (const d of [-5, 5]) osc('sawtooth', hz(m), t, end, d).connect(f); f.connect(g); send(g, p); },
    // Hall's instruments. Bowed strings: three saws behind a low filter, slow to speak
    strings(t, m, dur, v, p) { const end = t + dur + 0.8, f = lp(1300), g = shape(t, dur, 0.03 * v, 0.13, 0.9, 0.45); for (const d of [-9, 0, 8]) osc('sawtooth', hz(m), t, end, d).connect(f); f.connect(g); send(g, p); },
    // a flute: a sine with a little triangle and a breath of noise at the start
    flute(t, m, dur, v, p) { const end = t + dur + 0.4, o = osc('sine', hz(m), t, end), o2 = osc('triangle', hz(m), t, end), g2 = A.createGain(), g = shape(t, dur, 0.085 * v, 0.05, 0.85, 0.16); g2.gain.value = 0.3; vib([o, o2], t, dur, 9); o.connect(g); o2.connect(g2).connect(g);
      const n = A.createBufferSource(), nf = A.createBiquadFilter(), ng = ring(t, 0.12, 0.012 * v); n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = Math.min(hz(m) * 2, 5000); nf.Q.value = 2; n.connect(nf).connect(ng).connect(g); n.start(t, Math.random() * 0.5); n.stop(t + 0.2); send(g, p); },
    // an oboe: the reed, darker and slower
    oboe(t, m, dur, v, p) { const end = t + dur + 0.4, o = osc(PW12, hz(m), t, end), f = lp(1700, 1.2), g = shape(t, dur, 0.05 * v, 0.045, 0.85, 0.18); vib([o], t, dur, 7); o.connect(f).connect(g); send(g, p); },
    // a harp: the plucked string left to ring
    harp(t, m, dur, v, p) { const len = Math.max(1, dur * 2.2), o = osc('triangle', hz(m), t, t + len + 0.05), o2 = osc('sine', hz(m) * 2, t, t + len + 0.05), g2 = A.createGain(), f = lp(2600), g = ring(t, len, 0.1 * v); g2.gain.value = 0.2; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.5); o.connect(f); o2.connect(g2).connect(f); f.connect(g); send(g, p); },
    // plucked strings, short
    pizz(t, m, dur, v, p) { const f = lp(1500), g = ring(t, 0.24, 0.075 * v); f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(320, t + 0.14); for (const d of [-6, 6]) osc('sawtooth', hz(m), t, t + 0.3, d).connect(f); f.connect(g); send(g, p); },
    // a harpsichord: two pulses an octave apart, a quick bright pluck
    clav(t, m, dur, v, p) { const len = Math.max(0.45, dur * (p.gate ? 0.8 : 1.3)), f = lp(3800), g = ring(t, len, 0.055 * v), o2 = osc(PW12, hz(m) * 2, t, t + len + 0.05), g2 = A.createGain(); g2.gain.value = 0.4; f.frequency.setValueAtTime(3800, t); f.frequency.exponentialRampToValueAtTime(1300, t + 0.25); osc(PW25, hz(m), t, t + len + 0.05).connect(f); o2.connect(g2).connect(f); f.connect(g); send(g, p); },
    // a glockenspiel: a sine and its twelfth
    glock(t, m, dur, v, p) { const len = Math.max(1.1, dur * 1.5), g = ring(t, len, 0.05 * v), o2 = osc('sine', hz(m) * 3, t, t + len + 0.05), g2 = ring(t, len * 0.4, 0.25); osc('sine', hz(m), t, t + len + 0.05).connect(g); o2.connect(g2).connect(g); send(g, p); },
    // a horn heard from far off
    horn(t, m, dur, v, p) { const end = t + dur + 0.5, f = lp(450, 0.8), g = shape(t, dur, 0.07 * v, 0.09, 0.9, 0.25), s = A.createGain(); s.gain.value = 0.25; f.frequency.setValueAtTime(450, t); f.frequency.linearRampToValueAtTime(1100, t + 0.14); f.frequency.setTargetAtTime(750, t + 0.14, 0.4); for (const d of [-4, 4]) osc('triangle', hz(m), t, end, d).connect(f); osc('sawtooth', hz(m), t, end).connect(s).connect(f); f.connect(g); send(g, p); },
    // Crystal's instruments. Strings that speak sooner and brighter than Hall's
    cstr(t, m, dur, v, p) { const end = t + dur + 0.6, f = lp(1900), g = shape(t, dur, 0.03 * v, 0.07, 0.85, 0.3); for (const d of [-8, 0, 7]) osc('sawtooth', hz(m), t, end, d).connect(f); f.connect(g); send(g, p); },
    // a pan pipe: a sine with a puff of air on every note
    pan(t, m, dur, v, p) { const end = t + dur + 0.3, o = osc('sine', hz(m), t, end), o2 = osc('triangle', hz(m) * 2, t, end), g2 = A.createGain(), g = shape(t, dur, 0.085 * v, 0.02, 0.8, 0.12); g2.gain.value = 0.12; vib([o], t, dur, 10); o.connect(g); o2.connect(g2).connect(g);
      const n = A.createBufferSource(), nf = A.createBiquadFilter(), ng = ring(t, 0.09, 0.03 * v); n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = Math.min(hz(m) * 3, 5500); nf.Q.value = 1.2; n.connect(nf).connect(ng).connect(g); n.start(t, Math.random() * 0.5); n.stop(t + 0.15); send(g, p); },
    // a trumpet: one saw, quick to speak, a filter that opens
    trumpet(t, m, dur, v, p) { const end = t + dur + 0.3, o = osc('sawtooth', hz(m), t, end), f = lp(700, 1.5), g = shape(t, dur, 0.05 * v, 0.025, 0.85, 0.12); f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(2400, t + 0.06); f.frequency.setTargetAtTime(1700, t + 0.06, 0.2); vib([o], t, dur, 8); o.connect(f).connect(g); send(g, p); },
    // a celesta: a sine and a high partial that dies at once
    celesta(t, m, dur, v, p) { const len = Math.max(0.8, dur * 1.3), g = ring(t, len, 0.055 * v), o2 = osc('sine', hz(m) * 4, t, t + 0.3), g2 = ring(t, 0.18, 0.3); osc('sine', hz(m), t, t + len + 0.05).connect(g); o2.connect(g2).connect(g); send(g, p); },
    // Arcade's instruments: one sine bending another (see fm)
    fmlead(t, m, dur, v, p) { fm(t, m, dur, 0.05 * v, p, { ratio: 1, idx: 2.2, hold: 0.7, a: 0.008, r: 0.1, vib: 9 }); },
    fmreed(t, m, dur, v, p) { fm(t, m, dur, 0.045 * v, p, { ratio: 3, idx: 1.3, hold: 0.8, a: 0.03, r: 0.12, vib: 6 }); },
    fmorgan(t, m, dur, v, p) { fm(t, m, dur, 0.04 * v, p, { ratio: 2, idx: 0.9, hold: 1, a: 0.02, r: 0.15 }); },
    fmbrass(t, m, dur, v, p) { fm(t, m, dur, 0.05 * v, p, { ratio: 1, idx: 3.2, hold: 0.75, a: 0.05, r: 0.14, swell: 1 }); },
    fmpluck(t, m, dur, v, p) { fm(t, m, Math.max(0.3, dur), 0.06 * v, p, { ratio: 2, idx: 3, fall: 0.12, ring: 1 }); },
    fmbell(t, m, dur, v, p) { fm(t, m, Math.max(1, dur * 1.4), 0.045 * v, p, { ratio: 3.5, idx: 2.4, fall: 0.5, ring: 1 }); },
    // Handheld's instruments. A half-wide pulse with a late wobble
    p50(t, m, dur, v, p) { const end = t + dur + 0.2, o = osc(PW50, hz(m), t, end), g = shape(t, dur * 0.92, 0.035 * v, 0.004, 0.7, 0.04); vib([o], t, dur, 12); o.connect(g); send(g, p); },
    // an eighth-wide pulse that dies fast
    blip(t, m, dur, v, p) { const o = osc(PW12, hz(m), t, t + 0.3), g = ring(t, Math.min(0.22, Math.max(0.1, dur)), 0.04 * v); o.connect(g); send(g, p); },
    // Tracker's instruments: short bright samples played dry. Strings that start at once
    tstr(t, m, dur, v, p) { const end = t + dur + 0.25, f = lp(2600), g = shape(t, dur, 0.032 * v, 0.012, 0.8, 0.1); for (const d of [-12, 11]) osc('sawtooth', hz(m), t, end, d).connect(f); f.connect(g); send(g, p); },
    // a square lead that slides up into its note
    tlead(t, m, dur, v, p) { const end = t + dur + 0.2, o = osc('square', hz(m), t, end), f = lp(3200), g = shape(t, dur * 0.95, 0.036 * v, 0.004, 0.75, 0.05); o.frequency.setValueAtTime(hz(m - 1), t); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.035); vib([o], t, dur, 14); o.connect(f).connect(g); send(g, p); },
    tpluck(t, m, dur, v, p) { const o = osc('sawtooth', hz(m), t, t + 0.4), f = lp(4000, 2), g = ring(t, 0.3, 0.06 * v); f.frequency.setValueAtTime(4000, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.16); o.connect(f).connect(g); send(g, p); },
    // Disc's instruments. A soft lead: a sine with a little square in it
    softlead(t, m, dur, v, p) { const end = t + dur + 0.4, o = osc('sine', hz(m), t, end), o2 = osc(PW25, hz(m), t, end), f = lp(1800), g2 = A.createGain(), g = shape(t, dur, 0.07 * v, 0.03, 0.85, 0.16); g2.gain.value = 0.25; vib([o, o2], t, dur, 9); o.connect(g); o2.connect(f).connect(g2).connect(g); send(g, p); },
    // an electric piano: a tine and the bark at its start
    epiano(t, m, dur, v, p) { fm(t, m, Math.max(0.9, dur * 1.5), 0.06 * v, p, { ratio: 1, idx: 1.6, fall: 0.22, ring: 1 }); const len = 0.25, o = osc('sine', hz(m) * 14, t, t + len), g = ring(t, 0.06, 0.006 * v); o.connect(g); send(g, p); },
    // Sound card's instruments: FM again, thin and nasal, held flat with no swell
    oplorg(t, m, dur, v, p) { fm(t, m, dur, 0.036 * v, p, { ratio: 2, idx: 1.7, hold: 1, a: 0.004, r: 0.03 }); fm(t, m + 12, dur, 0.012 * v, p, { ratio: 1, idx: 0.5, hold: 1, a: 0.004, r: 0.03 }); },
    oplreed(t, m, dur, v, p) { fm(t, m, dur, 0.04 * v, p, { ratio: 4, idx: 1.5, hold: 0.9, a: 0.01, r: 0.04, vib: 7 }); },
    oplbuzz(t, m, dur, v, p) { fm(t, m, dur * (p.gate || 0.9), 0.04 * v, p, { ratio: 1, idx: 4.2, hold: 0.9, a: 0.006, r: 0.04 }); },
    oplpluck(t, m, dur, v, p) { fm(t, m, Math.max(0.25, dur * 0.8), 0.05 * v, p, { ratio: 5, idx: 2, fall: 0.07, ring: 1 }); },
    // Neon's instruments. A wide slow brass: saws far apart behind a filter that takes its time
    cs(t, m, dur, v, p) { const end = t + dur + 1.6, f = lp(300, 1.4), g = shape(t, dur, 0.034 * v, 0.14, 0.9, 0.9); f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(2300, t + Math.min(0.5, dur * 0.6 + 0.1)); f.frequency.setTargetAtTime(1100, t + Math.min(0.5, dur * 0.6 + 0.1), 0.6); for (const d of [-14, -4, 5, 15]) osc('sawtooth', hz(m), t, end, d).connect(f); f.connect(g); send(g, p); },
    // a lead that bends up to each note and wavers late
    glide(t, m, dur, v, p) { const end = t + dur + 0.6, o = [osc('sawtooth', hz(m), t, end, -6), osc('triangle', hz(m), t, end, 6)], f = lp(1700, 2), g = shape(t, dur, 0.045 * v, 0.03, 0.85, 0.3); for (const x of o) { x.frequency.setValueAtTime(hz(m - 2), t); x.frequency.exponentialRampToValueAtTime(hz(m), t + 0.09); x.connect(f); } vib(o, t, dur, 16); f.connect(g); send(g, p); },
    // Music box: a steel comb. A sine, a partial out of tune above it, and the tick of the pin
    comb(t, m, dur, v, p) { const len = 1.7, g = ring(t, len, 0.06 * v), o2 = osc('sine', hz(m) * 5.4, t, t + 0.4), g2 = ring(t, 0.25, 0.16), o3 = osc('sine', hz(m) * 2, t, t + len), g3 = ring(t, 0.9, 0.3); osc('sine', hz(m), t, t + len + 0.05, 3).connect(g); o2.connect(g2).connect(g); o3.connect(g3).connect(g); send(g, p); },
    // Tape choir: a flute off a strip of tape, breathy, no vibrato of its own (the tape sways for it)
    tflute(t, m, dur, v, p) { const end = t + dur + 0.4, o = osc('triangle', hz(m), t, end), o2 = osc('sine', hz(m) * 2, t, end), g2 = A.createGain(), f = lp(2000), g = shape(t, dur, 0.075 * v, 0.06, 0.95, 0.2); g2.gain.value = 0.15; o.connect(f); o2.connect(g2).connect(f); f.connect(g);
      const n = A.createBufferSource(), nf = A.createBiquadFilter(), ng = shape(t, dur, 0.006 * v, 0.03, 0.6, 0.1); n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = Math.min(hz(m) * 2, 4000); nf.Q.value = 1.5; n.connect(nf).connect(ng).connect(g); n.start(t, Math.random() * 0.5); n.stop(end); send(g, p); },
    // Dungeon's instruments. A pipe organ: ranks an octave and a twelfth apart, no swell, a slow release into the stone
    organ(t, m, dur, v, p) { const end = t + dur + 0.5, g = shape(t, dur, 0.034 * v, 0.05, 1, 0.3); [[1, 1], [2, 0.55], [3, 0.3], [4, 0.22], [0.5, 0.5]].forEach(([r, a]) => { const og = A.createGain(); og.gain.value = a; osc(r < 2 ? 'triangle' : 'sine', hz(m) * r, t, end, r * 1.5).connect(og).connect(g); }); send(g, p); },
    // a tube bell: partials that do not line up, a long way down
    tubular(t, m, dur, v, p) { const len = 2.6, g = ring(t, len, 0.05 * v); [[1, 1, 1], [2.76, 0.45, 0.5], [5.4, 0.2, 0.25], [0.5, 0.35, 1]].forEach(([r, a, l]) => { const o = osc('sine', hz(m) * r, t, t + len), og = ring(t, len * l, a); o.connect(og).connect(g); }); send(g, p); },
    // Workers' band. An accordion: two reeds a little apart, so the note beats
    squeeze(t, m, dur, v, p) { const end = t + dur + 0.25, f = lp(2400), g = shape(t, dur * (p.gate || 0.95), 0.03 * v, 0.03, 0.95, 0.08); osc(PW25, hz(m), t, end, -9).connect(f); osc(PW25, hz(m), t, end, 9).connect(f); const lo = A.createGain(); lo.gain.value = 0.4; osc(PW50, hz(m) / 2, t, end).connect(lo).connect(f); f.connect(g); send(g, p); },
    // a clarinet: a hollow square, soft at the top
    clar(t, m, dur, v, p) { const end = t + dur + 0.3, o = osc(PW50, hz(m), t, end), f = lp(1500, 0.9), g = shape(t, dur, 0.05 * v, 0.03, 0.9, 0.1); vib([o], t, dur, 6); o.connect(f).connect(g); send(g, p); },
    // a short plain square: the works running
    sq(t, m, dur, v, p) { const o = osc('square', hz(m), t, t + 0.25), f = lp(2000), g = ring(t, 0.16, 0.03 * v); o.connect(f).connect(g); send(g, p); }
  };
  // two-operator FM: the modulator at ratio times the note bends the carrier by idx; fall is how fast the bend dies
  function fm(t, m, dur, peak, p, o) {
    const f = hz(m), len = o.ring ? dur : dur + (o.r || 0.1) * 3, c = osc('sine', f, t, t + len + 0.05), mo = osc('sine', f * o.ratio, t, t + len + 0.05), mg = A.createGain();
    const g = o.ring ? ring(t, dur, peak) : shape(t, dur, peak, o.a, o.hold, o.r);
    if (o.fall) { mg.gain.setValueAtTime(f * o.idx, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + o.fall); }
    else if (o.swell) { mg.gain.setValueAtTime(f * 0.3, t); mg.gain.linearRampToValueAtTime(f * o.idx, t + 0.09); mg.gain.setTargetAtTime(f * o.idx * 0.6, t + 0.09, 0.25); }
    else { mg.gain.setValueAtTime(f * o.idx, t); mg.gain.setTargetAtTime(f * o.idx * 0.6, t, 0.2); }
    if (o.vib) vib([c, mo], t, dur, o.vib);
    mo.connect(mg).connect(c.frequency); c.connect(g); send(g, p);
  }
  function hit(t, len, peak, type, f0, f1, q) { const s = A.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = A.createBiquadFilter(); f.type = type; f.Q.value = q || 0.8; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + len); const g = ring(t, len, peak); s.connect(f).connect(g).connect(drumG); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05); return g; }
  function thud(t, len, peak, f0, f1) { const o = A.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); const g = ring(t, len, peak); o.connect(g).connect(drumG); o.start(t); o.stop(t + len + 0.05); return g; }
  const DRUM = {
    kick(t, v) { thud(t, 0.2, 0.32 * v, 120, 45); },
    snare(t, v) { hit(t, 0.13, 0.13 * v, 'bandpass', 1900, 1500, 0.8); thud(t, 0.07, 0.08 * v, 210, 170); },
    hat(t, v) { hit(t, 0.035, 0.06 * v, 'highpass', 4500); },
    click(t, v) { hit(t, 0.014, 0.07 * v, 'highpass', 4200); },
    clap(t, v) { for (const d of [0, 0.012, 0.026]) hit(t + d, 0.05, 0.07 * v, 'bandpass', 1400, 1200, 1.6); },
    knock(t, v) { hit(t, 0.04, 0.12 * v, 'bandpass', 900, 620, 6); },
    frame(t, v) { thud(t, 0.32, 0.26 * v, 95, 58); hit(t, 0.06, 0.05 * v, 'lowpass', 500, 200); },
    tom(t, v) { const g = thud(t, 0.4, 0.26 * v, 130, 72), s = A.createGain(); s.gain.value = 0.3; g.connect(s).connect(N.wet); },
    punch(t, v) { thud(t, 0.14, 0.34 * v, 170, 50); hit(t, 0.012, 0.05 * v, 'highpass', 3000); },
    crack(t, v) { hit(t, 0.1, 0.16 * v, 'bandpass', 2400, 1800, 0.6); thud(t, 0.05, 0.1 * v, 260, 190); },
    // a snare cut off by a gate: loud, flat, then gone, with the room after it
    gate(t, v) { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), w = A.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.5; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11 * v, t + 0.003); g.gain.setValueAtTime(0.08 * v, t + 0.2); g.gain.linearRampToValueAtTime(0.0001, t + 0.215); w.gain.value = 0.5; s.connect(f).connect(g).connect(drumG); g.connect(w).connect(N.wet); s.start(t, Math.random() * 0.5); s.stop(t + 0.25); thud(t, 0.09, 0.1 * v, 200, 140); },
    // a kettledrum: a low note that rings in the room
    timp(t, v) { const g = thud(t, 0.7, 0.3 * v, 104, 92), s = A.createGain(); s.gain.value = 0.4; g.connect(s).connect(N.wet); hit(t, 0.03, 0.04 * v, 'lowpass', 700, 300); },
    // a marching snare: the wires rattle on after the stroke
    march(t, v) { hit(t, 0.05, 0.13 * v, 'highpass', 2200); hit(t + 0.02, 0.16, 0.06 * v, 'bandpass', 3600, 3000, 0.7); thud(t, 0.05, 0.07 * v, 240, 190); },
    clank(t, v) { [1, 2.76, 5.4].forEach((r, i) => { const o = osc('sine', 620 * r, t, t + 0.3), g = ring(t, 0.22 / (1 + i), 0.035 * v / (1 + i)); o.connect(g).connect(drumG); }); }
  };
  // The bass, one for each set. (chub is the first pass's bass, the engine's own, kept for the bench:
  // Raven, 22 Dec: it "feels a little out of place".) Each stays above the lowest A, where a small
  // speaker still carries it.
  const BASS = {
    chub(t, m, len, v) { const d = Math.min(len * 0.9, 0.5), g = A.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.26 * v, t + 0.008); g.gain.setTargetAtTime(0.0001, t + d, 0.03);
      [['sine', 1], ['triangle', 0.45]].forEach(([w, a]) => { const o = A.createOscillator(); o.type = w; o.frequency.setValueAtTime(hz(m + 2.5), t); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.025); const og = A.createGain(); og.gain.value = a; o.connect(og).connect(g); o.start(t); o.stop(t + d + 0.25); }); g.connect(N.bass); },
    // Cartridge: a plain triangle held for its length, the bass of the cartridge era
    round(t, m, len, v) { const d = len * 0.92, f = lp(900), g = A.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.17 * v, t + 0.006); g.gain.setTargetAtTime(0.11 * v, t + 0.006, 0.12); g.gain.setTargetAtTime(0.0001, t + d, 0.025); osc('triangle', hz(m), t, t + d + 0.2).connect(f).connect(g).connect(bassG); },
    // Hall: a plucked string bass, round, dying away
    upright(t, m, len, v) { const d = Math.max(0.4, len * 1.15), f = lp(700, 0.8), g = ring(t, d, 0.2 * v), a = A.createGain(), b = A.createGain(); a.gain.value = 0.5; b.gain.value = 0.07; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(240, t + 0.25); osc('sine', hz(m), t, t + d + 0.05).connect(f); osc('triangle', hz(m), t, t + d + 0.05).connect(a).connect(f); osc('sawtooth', hz(m), t, t + d + 0.05).connect(b).connect(f); f.connect(g).connect(bassG); },
    // Haze: a soft low hum that swells into each note
    sub(t, m, len, v) { const d = len * 0.95, f = lp(420), g = A.createGain(), a = A.createGain(); a.gain.value = 0.3; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.17 * v, t + 0.04); g.gain.setTargetAtTime(0.0001, t + d, 0.09); osc('sine', hz(m), t, t + d + 0.6).connect(f); osc('triangle', hz(m), t, t + d + 0.6).connect(a).connect(f); f.connect(g).connect(bassG); },
    // Arcade: an FM bass, a hard start that rounds off at once
    fmbass(t, m, len, v) { const d = Math.min(len * 0.9, 0.45), f = hz(m), c = osc('sine', f, t, t + d + 0.2), mo = osc('sine', f, t, t + d + 0.2), mg = A.createGain(), g = A.createGain(); mg.gain.setValueAtTime(f * 3.5, t); mg.gain.exponentialRampToValueAtTime(f * 0.3, t + 0.09); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.19 * v, t + 0.005); g.gain.setTargetAtTime(0.0001, t + d, 0.03); mo.connect(mg).connect(c.frequency); c.connect(g).connect(bassG); },
    // Handheld: the wave channel, a triangle in coarse steps
    wave(t, m, len, v) { const d = len * 0.9, g = A.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13 * v, t + 0.004); g.gain.setValueAtTime(0.13 * v, t + d); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.02); osc(WAVE, hz(m), t, t + d + 0.1).connect(g).connect(bassG); }
  };
  // (the nine later sets' basses)
  Object.assign(BASS, {
    // Tracker: a short saw sample, shut quickly
    tbass(t, m, len, v) { const d = Math.min(len * 0.85, 0.32), f = lp(1400, 2.5), g = A.createGain(); f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.12); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.15 * v, t + 0.004); g.gain.setTargetAtTime(0.0001, t + d, 0.02); osc('sawtooth', hz(m), t, t + d + 0.15).connect(f).connect(g).connect(bassG); },
    // Disc: a slapped string, the snap and then the round note
    slap(t, m, len, v) { const d = Math.min(len * 0.9, 0.5), f = lp(2600, 3), g = A.createGain(), a = A.createGain(); a.gain.value = 0.45; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(320, t + 0.07); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.19 * v, t + 0.003); g.gain.setTargetAtTime(0.11 * v, t + 0.003, 0.06); g.gain.setTargetAtTime(0.0001, t + d, 0.03); osc('sawtooth', hz(m), t, t + d + 0.2).connect(a).connect(f); osc('triangle', hz(m), t, t + d + 0.2).connect(f); f.connect(g).connect(bassG); },
    // Sound card: an FM bass held buzzing
    oplbass(t, m, len, v) { const d = len * 0.85, f = hz(m), c = osc('sine', f, t, t + d + 0.1), mo = osc('sine', f * 2, t, t + d + 0.1), mg = A.createGain(), g = A.createGain(); mg.gain.value = f * 2.4; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.14 * v, t + 0.004); g.gain.setTargetAtTime(0.0001, t + d, 0.015); mo.connect(mg).connect(c.frequency); c.connect(g).connect(bassG); },
    // Canvas: a bowed cello
    cello(t, m, len, v) { const d = len * 0.95, f = lp(650, 0.9), g = A.createGain(), a = A.createGain(); a.gain.value = 0.35; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.17 * v, t + 0.05); g.gain.setTargetAtTime(0.0001, t + d, 0.06); osc('sawtooth', hz(m), t, t + d + 0.4, -4).connect(a).connect(f); osc('triangle', hz(m), t, t + d + 0.4, 4).connect(f); f.connect(g).connect(bassG); },
    // Neon: a fat filtered bass, a saw and a square behind a filter that shuts
    moog(t, m, len, v) { const d = len * 0.92, f = lp(900, 3), g = A.createGain(), a = A.createGain(); a.gain.value = 0.5; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(240, t + 0.3); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * v, t + 0.008); g.gain.setTargetAtTime(0.0001, t + d, 0.06); osc('sawtooth', hz(m), t, t + d + 0.4, 5).connect(a).connect(f); osc('square', hz(m), t, t + d + 0.4).connect(a); osc('triangle', hz(m), t, t + d + 0.4).connect(f); f.connect(g).connect(bassG); },
    // Music box: the comb's long low teeth, an octave up, since a box has no bass
    tine(t, m, len, v) { const g = ring(t, 1.4, 0.1 * v), o2 = osc('sine', hz(m + 12) * 3, t, t + 0.4), g2 = ring(t, 0.3, 0.12); osc('sine', hz(m + 12), t, t + 1.45).connect(g); o2.connect(g2).connect(g); g.connect(bassG); },
    // Dungeon: the organ's pedal, held for its whole length
    pedal(t, m, len, v) { const d = len * 0.98, g = A.createGain(), a = A.createGain(); a.gain.value = 0.3; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * v, t + 0.06); g.gain.setTargetAtTime(0.0001, t + d, 0.12); osc('sine', hz(m), t, t + d + 0.8).connect(g); osc('triangle', hz(m + 12), t, t + d + 0.8).connect(a).connect(g); g.connect(bassG); },
    // Workers' band: a tuba, short and round, the "oom" of the band
    tuba(t, m, len, v) { const d = Math.min(len * 0.7, 0.4), f = lp(200, 1), g = A.createGain(); f.frequency.setValueAtTime(200, t); f.frequency.linearRampToValueAtTime(520, t + 0.04); f.frequency.setTargetAtTime(300, t + 0.04, 0.1); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2 * v, t + 0.03); g.gain.setTargetAtTime(0.0001, t + d, 0.04); osc('sawtooth', hz(m), t, t + d + 0.3).connect(f); f.connect(g).connect(bassG); }
  });
  // Handheld has no drum but noise: every hit is a burst, low for a kick, high for a hat
  const NOISE = { kick: [0.09, 0.22, 'lowpass', 500, 90], frame: [0.12, 0.2, 'lowpass', 400, 100], tom: [0.14, 0.2, 'lowpass', 600, 150], snare: [0.09, 0.14, 'highpass', 1500], clap: [0.08, 0.12, 'highpass', 1800], knock: [0.04, 0.1, 'highpass', 2500], hat: [0.025, 0.07, 'highpass', 6000], click: [0.014, 0.07, 'highpass', 6000], clank: [0.05, 0.07, 'highpass', 4000] };
  function drum(d, t, v) { if (!SET.drums) return; if (SET.noise) { const n = NOISE[d]; hit(t, n[0], n[1] * v, n[2], n[3], n[4]); } else DRUM[SET.kit && SET.kit[d] || d](t, v); }
  function bassNote(t, m, len, v) { while (m < 33) m += 12; BASS[st.bass || SET.bass](t, m, len, v); }
  function padChord(t, ctx, rootDeg, len, type) {
    if (SET.pad === 0) return;   // (a machine with no voices to spare for a pad)
    const a = Math.min(1.4, len * 0.4);
    for (const d of type === 'fifth' ? [0, 4, 7] : [0, 2, 4]) {
      const m = note(rootDeg + d, -1, ctx), g = A.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.02, t + a); g.gain.setValueAtTime(0.02, t + len); g.gain.linearRampToValueAtTime(0.0001, t + len + 1.6);
      for (const det of [-5, 4, -15, 13]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; o.connect(g); o.start(t); o.stop(t + len + 1.7); }
      g.connect(SET === SETS.cart ? N.pad : padG.in);
    }
  }

  // One loudness for every song on every set (item 801. Ghosthermes, 22 Dec: "need to volume-center
  // the soundtracks, like how spotify does", "tape choir is loud as hell"). Each number is the gain
  // that brings that song's fullest round on that set to the same level at the master. They are
  // measured, not guessed: `node tools/sound/levels.js --write` plays all of them and writes the table.
  // levels: begin
  const LEVELS = {
    cart: { menu: 0.89, lords: 0.94, capital: 0.86, council: 0.8, directorate: 0.86, furrows: 0.96, lamplight: 0.96, rivers: 0.94, keep: 0.96, war: 0.81, lament: 1.04, rising: 0.78, harvest: 0.91 },
    hall: { menu: 0.93, lords: 1.07, capital: 0.74, council: 0.89, directorate: 1.11, furrows: 1.14, lamplight: 0.99, rivers: 0.75, keep: 1.11, war: 0.71, lament: 1.23, rising: 0.85, harvest: 0.8 },
    haze: { menu: 0.35, lords: 0.5, capital: 0.47, council: 0.64, directorate: 0.67, furrows: 0.41, lamplight: 0.54, rivers: 0.46, keep: 0.53, war: 0.63, lament: 1.04, rising: 0.63, harvest: 0.49 },
    crystal: { menu: 0.98, lords: 1, capital: 0.76, council: 0.88, directorate: 0.97, furrows: 0.98, lamplight: 0.94, rivers: 0.78, keep: 1.07, war: 0.87, lament: 0.93, rising: 0.82, harvest: 0.85 },
    arcade: { menu: 0.69, lords: 0.8, capital: 0.55, council: 0.64, directorate: 0.59, furrows: 0.81, lamplight: 0.72, rivers: 0.78, keep: 0.83, war: 0.59, lament: 1.07, rising: 0.62, harvest: 0.64 },
    handheld: { menu: 0.69, lords: 0.8, capital: 0.78, council: 0.75, directorate: 0.83, furrows: 0.8, lamplight: 0.85, rivers: 0.75, keep: 0.82, war: 0.75, lament: 0.83, rising: 0.83, harvest: 0.73 },
    tracker: { menu: 1.13, lords: 1.21, capital: 0.84, council: 1.06, directorate: 0.95, furrows: 1.23, lamplight: 1.29, rivers: 1.35, keep: 1.42, war: 0.9, lament: 1.82, rising: 0.92, harvest: 1.11 },
    disc: { menu: 0.72, lords: 0.84, capital: 0.58, council: 0.7, directorate: 0.78, furrows: 1, lamplight: 0.73, rivers: 0.72, keep: 0.82, war: 0.59, lament: 1.45, rising: 0.62, harvest: 0.71 },
    card: { menu: 1.1, lords: 1.02, capital: 1.14, council: 0.97, directorate: 1.13, furrows: 0.98, lamplight: 1.22, rivers: 1.29, keep: 1.03, war: 1.09, lament: 1.32, rising: 1.3, harvest: 1.21 },
    canvas: { menu: 0.63, lords: 0.69, capital: 0.53, council: 0.63, directorate: 0.58, furrows: 0.69, lamplight: 0.65, rivers: 0.58, keep: 0.7, war: 0.51, lament: 0.7, rising: 0.62, harvest: 0.57 },
    neon: { menu: 0.39, lords: 0.52, capital: 0.45, council: 0.49, directorate: 0.6, furrows: 0.45, lamplight: 0.59, rivers: 0.53, keep: 0.56, war: 0.47, lament: 0.45, rising: 0.5, harvest: 0.48 },
    box: { menu: 0.75, lords: 0.61, capital: 0.47, council: 0.5, directorate: 0.6, furrows: 0.6, lamplight: 0.82, rivers: 0.61, keep: 0.94, war: 0.63, lament: 1.11, rising: 0.53, harvest: 0.49 },
    tape: { menu: 1.11, lords: 1.06, capital: 0.97, council: 1.08, directorate: 0.97, furrows: 0.98, lamplight: 1.29, rivers: 0.97, keep: 1.19, war: 1.2, lament: 1.04, rising: 1.02, harvest: 0.92 },
    dungeon: { menu: 0.35, lords: 0.47, capital: 0.61, council: 0.51, directorate: 0.45, furrows: 0.46, lamplight: 0.46, rivers: 0.58, keep: 0.56, war: 0.43, lament: 0.64, rising: 0.53, harvest: 0.53 },
    band: { menu: 0.89, lords: 0.91, capital: 0.74, council: 0.81, directorate: 0.82, furrows: 0.92, lamplight: 0.99, rivers: 1.04, keep: 1.08, war: 0.64, lament: 1.17, rising: 0.87, harvest: 0.9 }
  };
  // levels: end
  // --- the player ---
  const PULL = 0.6, REACH = 25, STEP_EVERY = 60;   // how far haste may pull a song toward 65 or 135, the most beats a minute it may move a song from its own pace (a lament stays slow), and the seconds between steps
  const TRIM = 0.7;   // the tune sits under the stings: measured at the master, a full section is about twice the old bass and pad
  const st = { haste: 0, bpm: 0, bpmOf: null, bpmAt: 0, norm: true, nv: 1, want: null, id: null, piece: null, sec: 0, bar: 0, step: 0, next: 0, sd: 0.2, timer: null, ctx: null, w: {}, on: [], turn: 0, level: 1, mute: {}, prof: null, wait: 0, force: null, pass: 0, turns: 0, song: null, mop: null, fresh: false, heard: null, hold: 45, thin: 0, rest: null, restAt: 0, restGoal: 0, breaths: 0, bass: null, el: { bass: 1, pad: 1 }, voices: {} };
  const hooks = { bar: null };
  const PLAIN = { n: 0, o: { lords: 0, capital: 0, council: 0, directorate: 0 }, war: 0, want: 0, unrest: 0, plenty: 0, key: 0 };
  // The player's colours on the title theme. The record is what share of the years played on this
  // device were spent under each order, at war, in want, in unrest, in plenty. It counts for
  // nothing at first and for its whole weight after sixty years of play.
  function lean(prof) {
    const p = prof || PLAIN, sure = Math.min(1, (p.n || 0) / 60), c = (x) => Math.max(0, Math.min(1, x)), w = { voice: {} };
    for (const k in PLAIN.o) { const s = (p.o && p.o[k]) || 0; w[k] = c((s - 0.25) / 0.5) * sure; w.voice[k] = 1 + (s - 0.25) * 0.8 * sure; }
    w.war = c((p.war || 0) * 2.5) * sure; w.plenty = c((p.plenty || 0) * 2) * sure; w.want = c((p.want || 0) * 2.5) * sure; w.unrest = c((p.unrest || 0) * 2.5) * sure;
    w.tempo = 1 + 0.07 * Math.max(w.war, w.unrest) - 0.07 * w.want;
    w.key = Math.max(-2, Math.min(2, Math.round((p.key || 0) * sure)));
    return w;
  }
  function realm() {
    const v = SND.S.v, f = st.force || {}, on = (k, x) => (k in f ? f[k] : x) ? 1 : 0;
    const w = { war: on('war', v.war > 55), hunger: on('hunger', v.hunger > 60), unrest: on('unrest', v.stability < 35), plenty: on('plenty', v.prosperity > 70 && v.hunger < 30), voice: {} };
    w.tempo = w.hunger ? 0.9 : 1; w.key = 0; return w;
  }
  // Which song a game hears. The order's own piece goes once round its form; then, if the realm is
  // at war, in want, in unrest or in plenty, that condition's song takes a turn; then the order's
  // piece again. War is heard before want, want before unrest, unrest before plenty.
  // What the music has taken in of the realm (item 920. Ghosthermes, 23 Dec, after playing: "music
  // might be adapting to gameplay slightly too quickly midgame. the intro to gameplay transition is
  // okay tho"). Thesis: the music follows the realm. Counter: at the top speeds a year passes in
  // seconds, so a key that moves with each year's end and a condition read at every bar change the
  // tune under the player mid-phrase. Synthesis: the music keeps its own reading. A condition
  // (war, want, unrest, plenty) is taken up or let go only at the top of a round, and not within
  // 45 seconds of the last change. The key and the mood move only where a song's form begins
  // again, and not within 90 seconds. The first reading of a game is taken at once, a change of
  // order still breaks the tune at once, and the bench, which sets conditions by hand, hears them at once.
  const HOLD = 45;
  function hear(t) {
    const S = SND.S, h = st.heard, live = st.force || !st.hold;
    if (!h || live) return (st.heard = { w: realm(), tonic: S.tonic, mode: S.mode, at: t, keyAt: t });
    if (st.bar === 0 && !st.turn) {
      const w = realm();
      if (t - h.at >= st.hold && ['war', 'hunger', 'unrest', 'plenty'].some((k) => w[k] !== h.w[k])) { h.w = w; h.at = t; }
      if (st.sec === (st.piece && st.piece.loop || 0) && t - h.keyAt >= st.hold * 2 && (h.tonic !== S.tonic || h.mode !== S.mode)) { h.tonic = S.tonic; h.mode = S.mode; h.keyAt = t; }
    }
    return h;
  }
  function song() {
    const w = (st.heard || { w: realm() }).w, sit = w.war ? 'war' : w.hunger ? 'lament' : w.unrest ? 'rising' : w.plenty ? 'harvest' : null;
    // the order's own piece, then the song of the realm's condition; with none, one of the quiet songs, each in its turn
    return st.turns % 2 ? sit || QUIET[((st.turns >> 1) + (SND.S.tonic | 0)) % QUIET.length] : SND.S.mop;
  }
  // The breather (item 809. Ghosthermes, 23 Dec: "the music can get a little incessant. could have
  // instruments kinda strip out to just the sparse mids of any set any song, every certain
  // attention period"). Thesis: a soundtrack that never lets up is tuned out or switched off.
  // Counter: silence in a game reads as a fault, and a quiet that falls across a war flattens it.
  // Synthesis: in a game, after nine to thirteen minutes of the full music, the parts leave one
  // kind at a time, each at the top of a round: first the drums, the running line and the riffs,
  // then the bass and the ornaments, until only the pad and one middle voice are left (the
  // counter-melody where the round has one, the tune where it has not). That holds three to five
  // minutes and the parts come back the same way. The lengths come from the realm's key and the
  // count of breathers so far, so no clock can be heard in them. A war or unrest brings everything
  // back at the next round, and no breather starts under either. The title theme and a song picked
  // on the Soundtrack card are never thinned. The level is not raised to make up for the parts
  // gone: a breather is quieter.
  const REST_FULL = [540, 240], REST_THIN = [180, 120];   // seconds: the least, and the spread over it
  function restSpan(thin) { const r = rng(977 * (st.breaths = (st.breaths || 0) + 1) + (SND.S.tonic | 0))(), x = thin ? REST_THIN : REST_FULL; return x[0] + r * x[1]; }
  function breathe(t, w) {
    let goal = 0;
    if (st.rest != null) goal = st.rest ? 3 : 0;
    else if (st.id === 'order') {
      if (!st.restAt) { st.restAt = t + restSpan(false); st.restGoal = 0; }
      if (w.war || w.unrest) { st.thin = 0; st.restGoal = 0; st.restAt = t + restSpan(false); return; }
      if (t >= st.restAt) { st.restGoal = st.restGoal ? 0 : 3; st.restAt = t + restSpan(st.restGoal === 3); }
      goal = st.restGoal;
    }
    if (st.thin < goal) st.thin++; else if (st.thin > goal) st.thin--;
  }
  const holds = (w, c) => !c || [].concat(c).some((k) => (w[k] || 0) >= 0.1);
  function barStart(t) {
    let id = st.id;
    const hd = id === 'menu' ? null : hear(t);
    if (id === 'order') {
      if (st.mop && st.mop !== SND.S.mop) { st.turn = 2; st.sec = 2; st.bar = 0; st.turns = 0; st.song = SND.S.mop; st.fresh = false; }   // the order changed: break, then the new order's tune at full
      else if (!st.song || st.fresh) { const was = st.song; st.song = song(); st.fresh = false; if (st.song !== was) { st.sec = 0; st.bar = 0; } }
      st.mop = SND.S.mop; id = st.song;
    }
    if (!PIECES[id]) id = 'capital';
    const pc = st.piece = PIECES[id], rd = read(pc), menu = id === 'menu';
    const w = st.w = menu ? lean(st.prof) : hd.w;
    const mode = menu ? 'minor' : hd.mode, tonic = (menu ? 57 + w.key : hd.tonic) + SET.shift;
    st.ctx = { tonic, mode, scale: SC[pc.scale[mode]] };
    // the pace: the song's own, pulled by the player's haste, on a step of five (see item 802). A set's own slowing comes after
    const home = pc.bpm * w.tempo, h = Math.max(-1, Math.min(1, st.haste)), want = home + Math.max(-REACH, Math.min(REACH, (h > 0 ? 135 - home : home - 65) * h * PULL));
    const goal = Math.max(Math.min(65, Math.round(home / 5) * 5), Math.min(135, Math.round(want / 5) * 5));
    if (st.bpmOf !== id) { st.bpmOf = id; st.bpm = goal; st.bpmAt = t; }
    else if (st.bar === 0 && st.bpm !== goal && t - st.bpmAt >= STEP_EVERY) { st.bpm += goal > st.bpm ? 5 : -5; st.bpmAt = t; }
    st.sd = 60 / (st.bpm * SET.tempo) / pc.div;
    const f = pc.form[st.sec]; let names = (f.p === '*' ? Object.keys(pc.parts) : f.p).filter((n) => !(f.not || []).includes(n));
    if (st.bar === 0 && !st.turn) breathe(t, w);
    const sounds = (n) => { const p = pc.parts[n]; if (st.mute[n] || (p.k === 'bass' && st.mute.bass)) return false; if (p.with && !names.includes(p.with)) return false; return holds(w, p.when) && !(p.not && holds(w, p.not)); };
    if (st.thin >= 3) {   // the pad and one middle voice, whatever the round was written for
      const sings = (n) => pc.parts[n] && pc.parts[n].k === 'mel' && rd[n][f.s] && rd[n][f.s].some((b) => b && b.length);
      names = Object.keys(pc.parts).filter((n) => pc.parts[n].k === 'pad' && !pc.parts[n].when);
      const mid = ['counter', 'lead'].concat(Object.keys(pc.parts)).filter((n) => sings(n) && !pc.parts[n].with && !pc.parts[n].when && sounds(n));
      if (mid.length) names.push(mid[0]);
      if (SET.pad === 0 && mid[0] === 'counter' && sings('lead')) names.push('lead');   // (a set with no pad keeps the tune under it)
    } else if (st.thin) names = names.filter((n) => { const p = pc.parts[n]; return p.k === 'pad' || (p.k === 'mel' && (n === 'lead' || n === 'counter')) || (st.thin < 2 && p.k !== 'drum' && p.k !== 'arp'); });
    st.on = st.turn ? [] : names.filter(sounds);
    st.riff = !!f.riff && !st.turn && !st.thin && (f.riff === 1 || st.pass % 2 === 1);
    // which bars of a riffed round break out, and with what: the realm decides (see motion()); a bar where a second voice sings with the tune is left alone
    st.rbar = null;
    if (st.riff && rd.lead && rd.lead[f.s]) {
      const m = menu ? Object.assign(motion(), { rise: 0, thin: 0 }) : motion(), turnN = st.pass * 16 + st.sec, lastBar = st.bar === pc.sec[f.s].length - 1, pick = rng(m.seed + turnN * 31 + st.bar * 977)();
      const written = rd.lead.riff && rd.lead.riff[f.s] && rd.lead.riff[f.s][st.bar], sung = names.some((n) => { const p = pc.parts[n]; return p.with === 'lead' && !p.of && rd[n][f.s] && rd[n][f.s][st.bar].length; });
      if (pc.made === 0) st.rbar = written || null;
      else if (!sung && (lastBar || pick < 0.3 + 0.4 * m.busy)) st.rbar = (written && pick < 0.12) ? written : riffBar(pc, f.s, st.bar, m, turnN);
    }
    const nv = st.norm ? (LEVELS[Object.keys(SETS).find((k) => SETS[k] === SET)] || {})[id] || 1 : 1;
    if (nv !== st.nv) { st.nv = nv; tuneG.gain.setTargetAtTime(st.level * TRIM * nv, t, st.on.length ? 0.25 : 0.02); }
    // who plays what this bar: a tune changes hands every other time round, and under a condition
    st.voices = {};
    for (const n of st.on) { const p = pc.parts[n]; if (!p.v) { if (p.k === 'bass') st.voices[n] = st.bass || SET.bass; continue; } let vn = p.v; const sw = p.sw && Object.keys(p.sw).find((k) => (w[k] || 0) >= 0.5); if (sw) vn = p.sw[sw]; else if (p.alt && st.pass % 2) vn = p.alt; st.voices[n] = SET.map[vn] || vn; }
    if (hooks.bar) hooks.bar({ set: SET.name, voices: Object.assign({}, st.voices), id, name: pc.name, what: pc.what, sec: f.s, round: st.sec, bar: st.bar, bars: pc.sec[f.s].length, parts: st.on.slice(), all: Object.keys(pc.parts), w, tonic, mode, turn: st.turn, riff: !!st.rbar, rest: st.thin, bpm: st.bpm, t });
    return rd;
  }
  let rd = null;
  function playStep(t) {
    const pc = st.piece, ctx = st.ctx, f = pc.form[st.sec], w = st.w, sd = st.sd, s = st.step, id = pc === PIECES.lament ? 'lament' : '';
    if (st.turn) {   // two bars: the old tune gone, a roll that swells, a line that climbs into the new order
      const k = (2 - st.turn) * pc.spb + s, n = pc.spb * 2;
      if (k === 0) { drum('kick', t, 1.2); drum('tom', t, 1); }
      if (k >= pc.spb / 2) drum('snare', t, 0.25 + 0.9 * k / n);
      if (st.turn === 1 && s % 2 === 0) VOICE[SET.map.brass || 'brass'](t, note(Math.round(s / 2 * 8 / pc.spb * 2) - 4, 0, ctx), sd * 2, 0.9, { send: 0.4 });
      return;
    }
    const chord = chordAt(pc.sec[f.s][st.bar], s, pc.spb);
    // a riff bar of the tune, if this is one: the bass runs with it, and the round's last bar gets a fill
    const rb = st.on.includes('lead') && st.rbar;
    if (rb && id !== 'lament' && st.bar === pc.sec[f.s].length - 1 && s >= pc.spb / 2) for (const [at] of rb) if (at === s) drum('tom', t, 0.45 + 0.5 * (s / pc.spb));
    for (const n of st.on) {
      const p = pc.parts[n], r = rd[n]; let g = p.g || 1;
      if (p.when) g *= Math.min(1, [].concat(p.when).reduce((a, k) => Math.max(a, w[k] || 0), 0));
      if (p.lean) g *= w.voice[p.lean] || 1;
      if (p.k === 'mel') { const bar = (st.rbar && (n === 'lead' || p.of === 'lead') ? st.rbar : null) || (r[f.s] && r[f.s][st.bar]); if (bar) for (const [at, d, len] of bar) if (at === s) VOICE[st.voices[n]](t, note(d, p.oct, ctx), len * sd, g, p); }
      else if (p.k === 'bass' && rb && !id) { for (const [at, d, len] of rb) if (at === s) bassNote(t, note(d, -2, ctx), len * sd, g * 0.9); }
      else if (p.k === 'bass') { for (const [at, d, len] of r.pat) if (at === s) bassNote(t, note(chordAt(pc.sec[f.s][st.bar], at, pc.spb) + d, -2, ctx), len * sd, g); }
      else if (p.k === 'arp' && rb && n === 'arp') { /* stands back for the riff */ }
      else if (p.k === 'arp') (st.pass % 3 === 1 && n === 'arp' ? r.pat.map((e, k, a) => [e[0], a[a.length - 1 - k][1], e[2]]) : st.pass % 3 === 2 && n === 'arp' ? r.pat.map((e) => [e[0], Math.min(e[1] + 1, TONES.length - 1), e[2]]) : r.pat).forEach(([at, i, len], k) => {
        if (p.thin && (w[p.thin] || 0) > 0.5 && k % 2) return;                       // want thins the line
        const late = w.unrest && k % 2 ? 1 : 0;                                      // unrest pushes it off the beat
        if ((at + late) % pc.spb === s && (at + late < pc.spb)) VOICE[st.voices[n]](t, note(chord + TONES[i], p.oct, ctx), len * sd, g, p);
      });
      else if (p.k === 'pad') { if (!st.mute.pad && (s === 0 || (s === pc.spb / 2 && Array.isArray(pc.sec[f.s][st.bar])))) padChord(t, ctx, chord, (Array.isArray(pc.sec[f.s][st.bar]) ? pc.spb / 2 : pc.spb) * sd, w.hunger ? 'fifth' : p.type); }
      else if (p.k === 'drum') for (const d in r.kit) { const v = r.kit[d][s]; if (v) drum(d, t, v * g); }
    }
  }
  function run() {
    if (!A || A.state !== 'running') return;
    if (st.want !== st.id) {   // another piece is asked for: the old one fades, then the new one begins
      if (st.id && !st.wait) { st.wait = A.currentTime + 0.9; fadeG.gain.setTargetAtTime(0, A.currentTime, 0.25); return; }
      if (st.wait && A.currentTime < st.wait) return;
      st.wait = 0; st.id = st.want; st.heard = null; st.pass = 0; st.turns = 0; st.song = null; st.mop = null; st.fresh = false; st.piece = null; st.sec = 0; st.bar = 0; st.step = 0; st.turn = 0; st.next = A.currentTime + 0.12;
      fadeG.gain.cancelScheduledValues(A.currentTime); fadeG.gain.setTargetAtTime(1, A.currentTime, 0.05);
      if (!st.id) { clearInterval(st.timer); st.timer = null; return; }
    }
    if (st.next < A.currentTime - 0.5) st.next = A.currentTime + 0.05;   // (the tab slept: pick up from now)
    while (st.next < A.currentTime + 0.25) {
      if (st.step === 0) rd = barStart(st.next);
      playStep(st.next);
      st.next += st.sd; st.step++;
      if (st.step >= st.piece.spb) {
        st.step = 0;
        if (st.turn) { st.turn--; continue; }
        if (++st.bar >= st.piece.sec[st.piece.form[st.sec].s].length) { st.bar = 0; if (++st.sec >= st.piece.form.length) { st.sec = st.piece.loop || 0; st.pass++; st.turns++; st.fresh = true; } }
      }
    }
  }
  const Music = {
    PIECES, SC, SETS, VOICE, DRUM, BASS, hooks, check, lean, PLAIN,
    // the instrument set: cart, hall or haze
    use(k) { if (SETS[k] && SETS[k] !== SET) { SET = SETS[k]; applySet(); } return SET.name; },
    levels(e) { Object.assign(st.el, e); if (bassG) { bassG.gain.setTargetAtTime(st.el.bass, A.currentTime, 0.05); padG.gain.setTargetAtTime(st.el.pad * 0.8, A.currentTime, 0.05); } },
    bass(k) { st.bass = BASS[k] ? k : null; },                // (the bench tries one bass under another set)
    pass(n) { st.pass = n; },
    // 'menu', 'order' (the realm's own songs, followed as its order and condition change), one song by name, or null
    play(id) { st.want = id || null; if (!ensure()) return false; if (st.want && !st.timer) st.timer = setInterval(run, 40); return true; },
    stop() { st.want = null; },
    get playing() { return st.id; },
    get set() { return Object.keys(SETS).find((k) => SETS[k] === SET); },
    get state() { return st; },
    level(x) { st.level = x; if (tuneG) tuneG.gain.setTargetAtTime(x * TRIM * st.nv, A.currentTime, 0.05); },
    norm(on) { st.norm = !!on; }, LEVELS, riffBar, motion,
    // a set's mark as a drawing, in the colour of the text around it
    icon(k) { const h = (SETS[k] || {}).icon || ''; let r = ''; for (let y = 0; y < 8; y++) { const row = parseInt(h.substr(y * 2, 2), 16) || 0; for (let x = 0; x < 8; x++) if (row & (128 >> x)) r += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>'; } return '<svg class="kiticon" viewBox="0 0 8 8" width="16" height="16" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">' + r + '</svg>'; },
    haste(h, now) { st.haste = +h || 0; if (now) st.bpmOf = null; },   // -1 (the slowest speed kept) to 1 (the fastest); now: take it at once, for the bench
    mute(m) { st.mute = Object.assign({}, m); },
    profile(p) { st.prof = p || null; },
    // the breather: true thins the music out now, false holds it full, null leaves it to the clock (in a game only)
    rest(on, now) { st.rest = on == null ? null : !!on; if (now) st.thin = on ? 3 : 0; },
    force(f) { st.force = f || null; },
    hold(sec) { st.hold = sec == null ? HOLD : +sec; },      // (tests: 0 hears the realm at once)
    peek() { barStart(A.currentTime); return st.on.slice(); },   // (tests: what would sound in the bar st points at)                       // (the bench sets conditions by hand)
    jump(sec) { if (st.piece) { st.sec = Math.min(sec, st.piece.form.length - 1); st.bar = 0; st.step = 0; } },
    turn() { if (st.piece) { st.turn = 2; st.sec = 2; st.bar = 0; st.step = 0; } },
    // a sting is heard over the tune, not through it
    duck(sec) { if (!duckG) return; const t = A.currentTime; duckG.gain.cancelScheduledValues(t); duckG.gain.setTargetAtTime(0.55, t, 0.04); duckG.gain.setTargetAtTime(1, t + (sec || 1.5), 0.4); }
  };
  const play0 = SND.play;
  SND.play = function (id, ctx) { const r = play0(id, ctx); if (r && SND.INSTR[id].family !== 'ui' && st.id) Music.duck(id === 'yearend' ? 2.2 : 1.5); return r; };
  SND.Music = Music;
  })(typeof window !== 'undefined' ? window : globalThis);
  // strata-music: end

  // ---------- the soundtrack in the game ----------
  // The title menu, the start card and a fallen realm hear the title theme; a game in play hears its
  // order's piece. sndApply (20-sound.js) asks here first: when the soundtrack is on it carries the
  // bass and the pad itself, on the same buses, so the card's bassline and pad boxes still rule them.
  // The ear: what the title theme knows of how this device's games have gone. Kept on this device
  // only, under strata-ear; no play log carries it. A year's end moves each share a little.
  var ear = null;
  try { ear = JSON.parse(localStorage.getItem("strata-ear") || "null"); } catch (e) {}
  function earYear() {
    const S = SND.S, v = S.v, M = SND.Music; if (!M) return;
    const e = ear && ear.o ? ear : JSON.parse(JSON.stringify(M.PLAIN)), a = 1 / Math.min(e.n + 1, 80), to = (x, y) => x + ((y ? 1 : 0) - x) * a;
    for (const k in e.o) e.o[k] = to(e.o[k], k === S.mop);
    e.war = to(e.war, v.war > 55); e.want = to(e.want, v.hunger > 60); e.unrest = to(e.unrest, v.stability < 35); e.plenty = to(e.plenty, v.prosperity > 70 && v.hunger < 30);
    e.key += ((S.tonic - SND.CFG.base) - e.key) * a; e.pace = (e.pace ?? 3) + (pace - (e.pace ?? 3)) * a; e.n++;
    ear = e; try { localStorage.setItem("strata-ear", JSON.stringify(e)); } catch (x) {}
  }
  // Haste: the speed the player has kept over the last minute of running clock (a paused clock is
  // not counted), and, for the title theme, over the years on this device (ear.pace).
  var pace = 3;
  setInterval(function () { const M = SND.Music; if (!M || !started || typeof timer === "undefined" || !timer) return; pace += (speed - pace) / 60; if (M.playing === "order") M.haste((pace - 3) / 2); }, 1000);
  // The instruments (item 803. Ghosthermes, 22 Dec: "have the game pick a random instrument set
  // each time the game is restarted. offer a instrument lock in the settings if players reject
  // that"). Unlocked, each launch draws a set other than the last one; the first launch ever on
  // a device is the Workers' band (her word the same evening: it "should be the default for new
  // players"). A set picked by hand plays until the game is closed; the lock keeps it. A choice
  // saved before there was a lock counts as locked, so nobody's pick is taken from them.
  var kitPick = null;
  function kitLocked() { return sndSet.lock ?? !!sndSet.kit; }
  function kitNow() {
    const sets = SND.Music.SETS;
    if (kitLocked()) return sets[sndSet.kit] ? sndSet.kit : "band";
    if (!kitPick) { let last = null; try { last = localStorage.getItem("strata-kit-last"); } catch (e) {}
      const ks = Object.keys(sets).filter(k => k !== last); kitPick = last && sets[last] ? ks[Math.floor(Math.random() * ks.length)] : "band";
      kitDrawn = kitPick;
      try { localStorage.setItem("strata-kit-last", kitPick); } catch (e) {} }
    return kitPick;
  }
  // Which sets are played (item 808. Ghosthermes, 23 Dec: "public analytics for most popular
  // instrument sets, auto organizing the order by popularity/playtime"). Thesis: the players' own
  // hours are the fairest order for fifteen buttons. Counter: the game is built never to need a
  // server, each launch draws a set by lot, so raw hours say little, and a count nobody agreed to
  // is not hers to take. Synthesis: nothing new is gathered or asked. The play log a player has
  // already said yes to (item 533) carries, for each set, the seconds it was heard in that game
  // and how many of them were on a set the player chose by hand or kept with the lock. The
  // receiver gives out only the sums over every game, to anyone, and none until ten games carry
  // any. The copy on itch reads those sums once a day while its logs are on, and orders the set
  // buttons by them, an hour chosen weighing three hours drawn. With logs off, off itch, off the
  // network or short of data, the sets keep the order they were written in.
  var kitDrawn;
  const KIT_SUMS = "https://strata-playlog.blr-guardbot.workers.dev/sets", KIT_CHOSEN = 3;
  setInterval(function () {
    const M = SND.Music; if (!M || !PL.run || M.playing == null || !sndSet.on || !SND.ctx || SND.ctx.state !== "running" || document.visibilityState === "hidden") return;
    if (PL.kitsOf !== PL.run.id) { PL.kitsOf = PL.run.id; PL.kits = {}; }
    const k = PL.kits[M.set] || (PL.kits[M.set] = [0, 0]); k[0]++; if (kitLocked() || M.set !== kitDrawn) k[1]++;
  }, 1000);
  function kitRank() {
    let r = null; try { r = JSON.parse(localStorage.getItem("strata-kit-rank") || "null"); } catch (e) {}
    const sets = SND.Music.SETS, sums = r && r.sets && typeof r.sets === "object" ? r.sets : {};
    const score = k => { const x = sums[k]; return x && x.secs > 0 ? x.secs + (KIT_CHOSEN - 1) * (x.chosen || 0) : 0; };
    const keys = Object.keys(sets), all = keys.reduce((t, k) => t + score(k), 0);
    const order = keys.map((k, i) => [k, score(k), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);
    return { order, share: k => (all > 0 ? score(k) / all : 0), known: all > 0 };
  }
  function kitFetch() {
    if (!PL.net || !plogOn || !plogPick) return;
    let r = null; try { r = JSON.parse(localStorage.getItem("strata-kit-rank") || "null"); } catch (e) {}
    if (r && Date.now() - r.at < 86400000) return;
    try { fetch(KIT_SUMS, { credentials: "omit", referrerPolicy: "no-referrer" }).then(x => (x.ok ? x.json() : null)).then(d => {
      if (!d || !d.sets || typeof d.sets !== "object") return;
      const sets = {}; for (const k of Object.keys(SND.Music.SETS)) { const x = d.sets[k]; if (x && x.secs > 0) sets[k] = { secs: +x.secs || 0, chosen: +x.chosen || 0 }; }
      try { localStorage.setItem("strata-kit-rank", JSON.stringify({ at: Date.now(), sets })); } catch (e) {}
    }, () => {}); } catch (e) {}
  }
  kitFetch();
  window.__strata.kitRank = kitRank; window.__strata.kitHeard = () => PL.kits || {};
  function musApply() {
    const M = SND.Music; if (!M || !SND.ctx) return false;
    M.level((sndSet.el || {}).tune ?? 1); M.mute({ bass: !sndSet.bass, pad: !sndSet.pad }); M.use(kitNow()); M.levels({ bass: (sndSet.el || {}).bass ?? 1, pad: (sndSet.el || {}).pad ?? 1 });
    if (!sndSet.on || sndSet.tune === false) { M.stop(); return false; }
    if (started && F && F.seat && !F.seat.over) M.play("order"); else { M.profile(ear); M.haste((((ear && ear.pace) || 3) - 3) / 2 * Math.min(1, ((ear && ear.n) || 0) / 20)); M.play("menu"); }
    return true;
  }
  // The theme starts with the page where the browser lets it; elsewhere the first press starts it.
  try { if (sndSet.on && sndSet.tune !== false && !SND.ctx) { SND.boot(); sndApply(); } } catch (e) {}

  // ---------- the playground (item 707) ----------
  // Every song, every instrument set and every condition on switches, with the parts that are
  // sounding lit as they play. Opened from the title menu and from the Sound card.
  const SONG_ORDER = ["menu", "lords", "capital", "council", "directorate", "furrows", "lamplight", "rivers", "keep", "war", "lament", "rising", "harvest"];
  const PART_NAME = { pad: "Pad", drone: "Drone", bass: "Bass", arp: "Running line", lead: "Tune", high: "Tune, an octave up", perc: "Soft drums", drum: "Drums", harm: "Second voice", basses: "Low voices", counter: "Counter-melody", low: "Low strings", bell: "Bell",
    vlords: "Lords' voice", vcapital: "Capital's voice", vcouncil: "Council's voice", vcouncil2: "Council's second voice", vdirect: "Directorate's voice",
    lute: "Lute", engine: "Works running", hymn: "Hymn", drill: "Drill snare", timp: "War drum", spark: "Bell on top", wardrum: "War drums", horn: "Horn", tick: "Tick" };
  const VOICE_NAME = { saw: "soft saw", pulse: "pulse", reed: "reed pipe", pluck: "plucked string", choir: "voices", radio: "voice on a wire", bell: "bell", brass: "brass", sq: "square", strings: "strings", flute: "flute", oboe: "oboe", harp: "harp", pizz: "plucked strings", clav: "harpsichord", glock: "glockenspiel", horn: "far horn", round: "triangle bass", upright: "string bass", sub: "soft hum", cstr: "strings", pan: "pan pipe", trumpet: "trumpet", celesta: "celesta", fmlead: "FM lead", fmreed: "FM reed", fmorgan: "FM organ", fmbrass: "FM brass", fmpluck: "FM pluck", fmbell: "FM bell", tstr: "sampled strings", tlead: "square lead", tpluck: "sampled pluck", softlead: "soft lead", epiano: "electric piano", oplorg: "FM organ", oplreed: "FM reed", oplbuzz: "FM buzz", oplpluck: "FM pluck", cs: "slow brass", glide: "gliding lead", comb: "steel comb", tflute: "tape flute", organ: "pipe organ", tubular: "tube bell", squeeze: "accordion", clar: "clarinet", tbass: "sampled bass", slap: "slap bass", oplbass: "FM bass", cello: "cello", moog: "filtered bass", tine: "low comb", pedal: "organ pedal", tuba: "tuba", p50: "square pulse", blip: "blip", fmbass: "FM bass", wave: "wave channel" };
  // (Item 804. Ghosthermes, 22 Dec: "the soundtrack menu war want unrest plenty hard years options should be
  // removed, and ensured they're implented to be dynamically called in game". The card no longer sets a
  // condition by hand: the realm's own figures bring each one in, see realm() and song(). The bench keeps its switches.)
  var stkSong = null;
  function soundtrackCard(back) {
    pause();
    const M = SND.Music, c = $("card"), rank = kitRank(); c.hidden = false; c.classList.remove("start", "title"); c.classList.add("stk");
    const btn = (attr, on, t, small) => "<button " + attr + ' aria-pressed="' + !!on + '"><span>' + esc(t) + "</span>" + (small ? "<small>" + esc(small) + "</small>" : "") + "</button>";
    c.innerHTML = '<div><h2>Soundtrack</h2><div class="muted">' + rich("Every note is made as it plays. Pick a song and what plays it. War, want, unrest and plenty change the music by themselves as the realm meets them.") + "</div>" +
      '<div class="stkgrid"><div><div class="decs stksongs">' + SONG_ORDER.map(k => btn('data-song="' + k + '"', stkSong === k, M.PIECES[k].name, M.PIECES[k].what)).join("") + "</div></div>" +
      '<div><div class="row" id="stksets">' + rank.order.map(k => '<button data-set="' + k + '" aria-pressed="' + (k === M.set) + '"' + (rank.share(k) > 0 ? ' title="' + esc(Math.round(rank.share(k) * 100) + "% of the hours players have logged") + '"' : "") + ">" + M.icon(k) + "<span>" + esc(M.SETS[k].name) + "</span>" + (rank.share(k) >= 0.005 ? '<small class="fig">' + Math.round(rank.share(k) * 100) + "%</small>" : "") + "</button>").join("") + "</div>" +
      (rank.known ? '<div class="muted stkrank">' + esc("In order of the hours players have logged on each.") + "</div>" : "") +
      '<div class="fig" id="stknow"></div><div class="muted" id="stkwhere"></div><ul id="stklayers"></ul></div></div>' +
      '<div class="row"><button id="stkstop">Stop</button><button id="stkback" aria-pressed="true">Back</button></div></div>';
    const press = (sel, hit) => { for (const b of c.querySelectorAll(sel)) b.setAttribute("aria-pressed", hit(b)); };
    const start = k => { if (!sndSet.on) return; if (!SND.ctx) SND.boot(); sndApply(); stkSong = k; if (k === "menu") M.profile(ear); M.play(k); press("[data-song]", b => b.dataset.song === k); };
    for (const b of c.querySelectorAll("[data-song]")) b.onclick = () => start(b.dataset.song);
    for (const b of c.querySelectorAll("[data-set]")) b.onclick = () => { sndSet.lock = kitLocked(); sndSet.kit = kitPick = b.dataset.set; sndSave(); M.use(sndSet.kit); press("[data-set]", x => x === b); };
    let shown = null;
    M.hooks.bar = b => setTimeout(() => {
      if (!$("stklayers") || M.playing == null) return;
      $("stknow").textContent = b.name + " · " + b.set;
      $("stkwhere").textContent = b.turn ? "The order has changed: the old tune breaks." : (b.riff ? "A riff. " : "") + "Time round " + (b.round + 1) + ", bar " + (b.bar + 1) + " of " + b.bars + ". Key of " + SND.nm(b.tonic) + ", " + b.mode + ". " + b.bpm + " beats a minute.";
      if (shown !== b.id) { shown = b.id; $("stklayers").innerHTML = b.all.map(n => '<li data-p="' + n + '"><i></i><b>' + esc(PART_NAME[n] || n) + "</b><span></span></li>").join(""); }
      for (const li of $("stklayers").children) { const on = b.parts.includes(li.dataset.p); li.classList.toggle("on", on); li.lastChild.textContent = on ? VOICE_NAME[b.voices[li.dataset.p]] || "" : ""; }
    }, Math.max(0, (b.t - SND.ctx.currentTime) * 1000));
    if (!sndSet.on) $("stknow").textContent = "Sound is off. Turn it on with the Sound button or the M key.";
    const leave = () => { M.hooks.bar = null; stkSong = null; c.classList.remove("stk"); if (SND.ctx) { if (started) sndFigures(); sndApply(); } };
    $("stkstop").onclick = () => { M.stop(); stkSong = null; press("[data-song]", () => false); $("stknow").textContent = ""; $("stkwhere").textContent = ""; };
    $("stkback").onclick = () => { leave(); if (typeof back === "function") back(); else if (started) c.hidden = true; else startCard(); };
  }
  // a Soundtrack row on the title menu, under whatever rows it has
  const stkTitle = titleCard; titleCard = function () {
    const r = stkTitle.apply(this, arguments), d = $("card").querySelector(".decs");
    if (d && !$("titlesound")) { const b = document.createElement("button"); b.id = "titlesound"; b.title = "Thirteen songs and fifteen sets of instruments."; b.innerHTML = "<span>Soundtrack</span>"; b.onclick = () => soundtrackCard(titleCard); const a = $("titleabout"); if (a) a.before(b); else d.append(b); }
    return r;
  };
