  // ---------- how sharp the map is drawn (item 896, the setting) ----------
  // Thesis (the speed design): the flat map moves to the drawing the globe has, its canvases go, and
  // a setting lets a weak machine draw at half the sharpness. Counter, measured on this build: with
  // no graphics card the flat map runs four to seven times as fast as the globe's drawing does (29
  // frames a second in play against 4, in a window of 1920 by 1080), and it is the map a new player
  // starts on. Synthesis: the flat map keeps its canvases, and the setting comes for both. What costs
  // most there is painted by shaders: the light over the land and the sea, and on the projected maps
  // the picture itself. At half those take one dot where there were four, each dot doubled cleanly.
  // (Item 1092 below: the setting is a slider now and takes the flat map whole.)
  // "By itself" draws full until the machine shows it cannot: under SHARP_LEAST frames a second for
  // SHARP_LONG seconds of play. It then stays at half until the page is opened again or a choice is
  // made, so it never flickers from one to the other.
  // Map resolution (item 1092). Ghosthermes, 24 Dec 2026: "a quick resolution percentage slider too ...
  // nearest neighbor, hard pixelation/dither". The setting above is now that slider, over the whole map:
  // land, sea, light, borders, towns and movers take one dot for every 2, 3 or 4 screen pixels each way,
  // and the browser enlarges the dots with hard edges. It stops only at 25, 33, 50 and 100 percent, where
  // a dot is a whole number of pixels: at 75 some would come out twice as wide as their neighbours. On
  // every map the names keep the screen's own dots, and so does the page.
  const RES_STOPS = [4, 3, 2, 1, 0], RES_AUTO = 4;   // the slider's places: screen pixels to a dot, and last "by itself"
  const resPct = k => Math.round(100 / k) + "%";
  const resSaid = v => RES_STOPS[v] ? resPct(RES_STOPS[v]) : "By itself, " + resPct(sharpK());
  // the slider's row on the View card, under the interface's size
  const resRow = () => '<div class="row vslide"><span class="muted">' + esc("Map resolution") + '</span><input type="range" id="vw-res" min="0" max="' + RES_AUTO + '" step="1" value="' + VIEW.res + '" aria-label="' + esc("Map resolution") + '" aria-valuetext="' + esc(resSaid(VIEW.res)) + '"><output for="vw-res">' + esc(resSaid(VIEW.res)) + '</output><button id="vw-res0"' + (VIEW.res === RES_AUTO ? " hidden" : "") + ">Reset</button></div>" +
    '<div class="muted small">' + esc("Lower draws the map in larger, harder dots and runs faster. Names and panels stay sharp. By itself goes to 50% after eight slow seconds.") + "</div>";
  function resWire() {
    const i = $("vw-res"), b = $("vw-res0"), set = v => {
      VIEW.res = v; viewApply(); i.value = v; i.setAttribute("aria-valuetext", resSaid(v)); i.nextElementSibling.textContent = resSaid(v); b.hidden = v === RES_AUTO; sharpNow();
    };
    i.oninput = () => set(+i.value); b.onclick = () => { set(RES_AUTO); i.focus(); };
  }
  // dots drawn for a CSS pixel on the map's own sheets (a projected map's are read by the card and keep all)
  const mapDpr = () => (window.devicePixelRatio || 1) / (typeof PJ !== "undefined" && pjOn() ? 1 : sharpK());
  // a sheet of the map cut to its box; with larger dots it is shown at their size, so every dot is as wide as the next
  function dotsFit(cv, bw, bh) {
    const d = mapDpr(), wide = d < (window.devicePixelRatio || 1), w = wide ? Math.ceil(bw * d) : Math.round(bw * d), h = wide ? Math.ceil(bh * d) : Math.round(bh * d);
    const sw = wide ? w / d + "px" : "", sh = wide ? h / d + "px" : "";
    if (cv.style.width !== sw) cv.style.width = sw; if (cv.style.height !== sh) cv.style.height = sh;
    if (cv.width === w && cv.height === h) return false;
    cv.width = w; cv.height = h; return true;
  }
  // the flat map's names on a sheet of their own while the map's dots are large; null while they are not
  const NAMES_CV = { cv: null };
  function namesApart(bw, bh) {
    const on = !pjOn() && sharpK() > 1; let cv = NAMES_CV.cv;
    if (cv) cv.hidden = !on; if (!on) return null;
    if (!cv) { cv = NAMES_CV.cv = document.createElement("canvas"); cv.id = "mapnames"; cv.setAttribute("aria-hidden", "true"); map.after(cv); }
    const d = window.devicePixelRatio || 1, w = Math.round(bw * d), h = Math.round(bh * d), g = cv.getContext("2d");
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, bw, bh); return g;
  }
  const SHARP = { low: false, on: !BENCH, n: 0, t: 0, bad: 0, last: 0 }, SHARP_LEAST = 27, SHARP_LONG = 8, SHARP_SPAN = 2000;
  // screen pixels to a dot, 1 to 4
  const resAsked = () => typeof VIEW !== "undefined" && VIEW ? RES_STOPS[VIEW.res] || 0 : 0;
  function sharpK() { return resAsked() || (SHARP.low ? 2 : 1); }
  function sharpNow() { SEA_GL.last = 0; PLATE.was = ""; sparkStill = ""; if (pjOn()) PJ.dirty |= 31; else sizeMap(); mapSoon(); }
  // one span of play told: `fps` frames a second over SHARP_SPAN
  function sharpTold(fps) {
    SHARP.bad = fps < SHARP_LEAST ? SHARP.bad + 1 : 0;
    if (SHARP.bad * SHARP_SPAN < SHARP_LONG * 1000 || SHARP.low) return;
    SHARP.low = true; sharpNow();
  }
  function sharpFrame(now) {
    requestAnimationFrame(sharpFrame);
    // (counted while the clock runs and the page is seen; a gap of half a second is a stop and not a slow frame)
    if (!SHARP.on || SHARP.low || resAsked() || !timer || document.hidden || now - SHARP.last > 500) { SHARP.last = now; SHARP.t = now; SHARP.n = 0; return; }
    SHARP.last = now; SHARP.n++;
    if (now - SHARP.t >= SHARP_SPAN) { sharpTold(SHARP.n * 1000 / (now - SHARP.t)); SHARP.t = now; SHARP.n = 0; }
  }
  requestAnimationFrame(sharpFrame);
  if (BENCH) { BENCH.sharp = v => { if (v !== undefined) { VIEW.res = RES_STOPS.indexOf(v); sharpNow(); } return { k: sharpK(), low: SHARP.low, bad: SHARP.bad }; }; BENCH.sharpTold = (fps, n = 1) => { for (let i = 0; i < n; i++) sharpTold(fps); return sharpK(); }; BENCH.sharpWatch = v => { SHARP.on = !!v; }; }
