  // ---------- how sharp the map is drawn (item 896, the setting) ----------
  // Thesis (the speed design): the flat map moves to the drawing the globe has, its canvases go, and
  // a setting lets a weak machine draw at half the sharpness. Counter, measured on this build: with
  // no graphics card the flat map runs four to seven times as fast as the globe's drawing does (29
  // frames a second in play against 4, in a window of 1920 by 1080), and it is the map a new player
  // starts on. Synthesis: the flat map keeps its canvases, and the setting comes for both. What costs
  // most there is painted by shaders: the light over the land and the sea, and on the projected maps
  // the picture itself. At half those take one dot where there were four, each dot doubled cleanly;
  // names and the page stay as sharp as they were, and on the flat map so does all but the light.
  // "By itself" draws full until the machine shows it cannot: under SHARP_LEAST frames a second for
  // SHARP_LONG seconds of play. It then stays at half until the page is opened again or a choice is
  // made, so it never flickers from one to the other.
  const SHARP = { low: false, on: !BENCH, n: 0, t: 0, bad: 0, last: 0 }, SHARP_LEAST = 27, SHARP_LONG = 8, SHARP_SPAN = 2000;
  // screen pixels to a dot, 1 or 2
  function sharpK() { const v = typeof VIEW !== "undefined" && VIEW ? VIEW.sharp || 0 : 0; return v === 2 || (!v && SHARP.low) ? 2 : 1; }
  function sharpNow() { SEA_GL.last = 0; PLATE.was = ""; if (pjOn()) PJ.dirty |= 31; mapSoon(); }
  // one span of play told: `fps` frames a second over SHARP_SPAN
  function sharpTold(fps) {
    SHARP.bad = fps < SHARP_LEAST ? SHARP.bad + 1 : 0;
    if (SHARP.bad * SHARP_SPAN < SHARP_LONG * 1000 || SHARP.low) return;
    SHARP.low = true; sharpNow();
  }
  function sharpFrame(now) {
    requestAnimationFrame(sharpFrame);
    // (counted while the clock runs and the page is seen; a gap of half a second is a stop and not a slow frame)
    if (!SHARP.on || SHARP.low || VIEW.sharp || !timer || document.hidden || now - SHARP.last > 500) { SHARP.last = now; SHARP.t = now; SHARP.n = 0; return; }
    SHARP.last = now; SHARP.n++;
    if (now - SHARP.t >= SHARP_SPAN) { sharpTold(SHARP.n * 1000 / (now - SHARP.t)); SHARP.t = now; SHARP.n = 0; }
  }
  requestAnimationFrame(sharpFrame);
  if (BENCH) { BENCH.sharp = v => { if (v !== undefined) { VIEW.sharp = v; sharpNow(); } return { k: sharpK(), low: SHARP.low, bad: SHARP.bad }; }; BENCH.sharpTold = (fps, n = 1) => { for (let i = 0; i < n; i++) sharpTold(fps); return sharpK(); }; BENCH.sharpWatch = v => { SHARP.on = !!v; }; }
