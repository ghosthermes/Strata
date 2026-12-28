const WASM_B64 = "/*WASM*/";
// The page's words, from crates/cli/assets/text/ (item 345): TEXT.<file>.<key> is
// { voice, title?, text: [paragraphs] }. Set in by the build.
const TEXT = /*TEXT*/null;
(async function () {
  const $ = id => document.getElementById(id);
  const css = getComputedStyle(document.documentElement);
  // (each name is read once per theme and kept: the map reads its colours many times a frame,
  // and a style read after any change on the page made the browser work out every style again)
  const cKept = new Map();
  const C = n => { let v = cKept.get(n); if (v === undefined) { v = css.getPropertyValue("--" + n).trim(); cKept.set(n, v); } return v; };
  // Theme packs (item 371; item 466, Raven 9 Dec: "I'd like a wider range of theme options by 1.0").
  // A base palette and the five order inks (tributary yellow, capital blue, councils red,
  // Directorate purple, ruin gray), then hunger (below subsistence) and growth (rising output).
  // Pigment is the default (art direction gate A, Raven's card, 8 Dec): earth pigments on carbon.
  // Every pack stays light on dark. The third field is the shelf it stands on in the theme card.
  // The press packs are written short (bg, panel, line2, fg, dim, five inks, hunger, growth) and
  // the rest is mixed from them, so a new pack is one line.
  const mixh = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  const press = (bg, panel, line2, fg, dim, [yellow, blue, red, purple, gray], hunger, growth, x = {}) => Object.assign({ bg, panel, deep: mixh(bg, "#000000", 0.3), line: mixh(bg, line2, 0.5), line2, fg, dim, faint: mixh(dim, bg, 0.38),
    green: growth, red, yellow, orange: mixh(yellow, red, 0.45), blue, purple, gray, aqua: mixh(growth, fg, 0.35), hunger, growth,
    "class-0": fg, "class-1": dim, "class-2": mixh(dim, bg, 0.38), "class-3": mixh(dim, bg, 0.62) }, x);
  const PACKS = {
    "Pigment": ["Default. Earth pigments on carbon.", press("#1a1513", "#231c19", "#5a4739", "#e9dcc2", "#b9aa8f", ["#d3a03a", "#4d82b6", "#d4492b", "#9b6aa6", "#7d746b"], "#a8333b", "#5fa38b",
      { deep: "#120e0d", line: "#3a2e28", faint: "#857a6c", "class-2": "#857a6c", "class-3": "#574d44" }), "Press"],
    "Cyanotype": ["The engineer's blueprint. Prussian ground, white line.", press("#0f2236", "#152b43", "#36587a", "#e4eef5", "#a7bccd", ["#e0c36a", "#cfe8ff", "#ee7a62", "#c3a3e0", "#8496a8"], "#d0566a", "#7fcfb4"), "Press"],
    "Risograph": ["The zine. Bright inks, a hair off register.", press("#1b1b1f", "#24242a", "#4a4a55", "#f2efe6", "#b8b4aa", ["#ffd23f", "#3b7dd8", "#ff5a6e", "#a06cd5", "#8a8a90"], "#e0303f", "#2fbf9b"), "Press"],
    "Woodblock": ["The carved block. Black ink, one seal red.", press("#141210", "#1c1916", "#47403a", "#f0e8d8", "#b7ad9c", ["#c9a45a", "#6f8fa8", "#c8322a", "#8c6c8c", "#6e6862"], "#9e2a2a", "#7a9a6a"), "Press"],
    "Bookcloth": ["The bound report. Oxblood cloth, bone type.", press("#1e1416", "#281b1d", "#5a4043", "#eadfcf", "#bba997", ["#c99b45", "#5b86a8", "#d0563c", "#9a7aa8", "#7d7270"], "#b23a48", "#6fa58a"), "Press"],
    "Signal": ["Plain contrast, safe for colour blindness.", press("#101010", "#1a1a1a", "#555555", "#ffffff", "#c8c8c8", ["#e69f00", "#56b4e9", "#d55e00", "#cc79a7", "#707070"], "#f0e442", "#009e73"), "Press"],
    "Mimeograph": ["Spirit duplicator violet.", { bg: "#16121d", panel: "#1f1a29", deep: "#0f0c14", line: "#2f2840", line2: "#433a58", fg: "#e6dcf5", dim: "#ab9fc2", faint: "#7a6f91", green: "#a6d189", red: "#ff6f7d", yellow: "#efc87a", orange: "#f59e6b", blue: "#8fb3e8", purple: "#c99bf0", gray: "#8b8399", aqua: "#9fd6c4" }, "Press"],
    "Gruvbox": ["Warm, lean, dark. Strata's first look.", { bg: "#1d2021", panel: "#282828", deep: "#141617", line: "#3c3836", line2: "#504945", fg: "#ebdbb2", dim: "#a89984", faint: "#7c6f64", green: "#b8bb26", red: "#fb4934", yellow: "#fabd2f", orange: "#fe8019", blue: "#83a598", purple: "#d3869b", gray: "#928374", aqua: "#8ec07c" }, "Terminal"],
    "Phosphor": ["Amber and green tubes.", { bg: "#0c100b", panel: "#131a12", deep: "#070a07", line: "#223021", line2: "#33472f", fg: "#cdf5c4", dim: "#8fb487", faint: "#5f7d59", green: "#7dff6a", red: "#ff5a3c", yellow: "#ffbf3f", orange: "#ff8a3c", blue: "#5fd6b0", purple: "#b8a2ff", gray: "#6f8a69", aqua: "#9be8c8" }, "Terminal"],
    "Situation room": ["Cold blue night.", { bg: "#0e1218", panel: "#151b23", deep: "#090c10", line: "#232c38", line2: "#334052", fg: "#d8dfe8", dim: "#9aa7b6", faint: "#6b7889", green: "#8fd18f", red: "#f47067", yellow: "#e2c25c", orange: "#f0a35e", blue: "#6cb6ff", purple: "#dcbdfb", gray: "#7d8796", aqua: "#7fd1c7" }, "Terminal"],
  };
  // The older packs had no hunger or growth ink: theirs stay what they were (hunger the warm
  // mix the sheet gave it, growth their green, a loss their red), and their class ramp stays
  // mixed in the sheet. In a press pack a loss is the hunger ink, not the councils' red.
  for (const n in PACKS) { const v = PACKS[n][1]; if (!v.hunger) { v.hunger = mixh(v.yellow, v.orange, 0.38); v.growth = v.green; v.loss = v.red; } else v.loss = v.hunger; }
  // ---------- map colours for every eye (item 1113) ----------
  // Measured over the ten packs with Machado's matrices: to an eye that does not part red from green
  // capital's blue and the Directorate's purple are one colour in most of them (0.9 to 6 apart in
  // Oklab, where 2 can just be told side by side). Thesis: Signal is the pack for that. Counter: a
  // player should not have to give up the look to read the map, and Signal's own pair is 9.6 apart.
  // Synthesis: a setting that lays these five order inks into whichever pack is on. They were
  // searched for, not picked: every pair stands at least 16 apart to all four kinds of sight, since
  // they part by lightness as well as by hue. tools/page/comfort.js holds them to it.
  const SAFE_INK = { yellow: "#efd07b", blue: "#71add5", red: "#ea6c3e", purple: "#ac23c4", gray: "#585552" };
  let safeOn = false; try { safeOn = JSON.parse(localStorage.getItem("strata-view") || "{}").cb === 1; } catch (e) {}
  const packOf = n => safeOn ? Object.assign({}, PACKS[n][1], SAFE_INK) : PACKS[n][1];
  const PACK_OPT = ["class-0", "class-1", "class-2", "class-3"];
  // Each pack's material (item 385, Raven: "keeping theme variance in mind!"): the strength of its
  // grain and the size of its texel (the mimeograph's paper is coarser), how much light falls on
  // a window's top edge, and the palette colour its corners and plates are cast in. The press
  // packs (item 466) cast nothing: their corners are cut lines (line2), and each has its own
  // stuff under the grain: paper tooth, wood, cloth, or a riso's ink a hair off register.
  const MAT = {
    "Pigment": { grain: 0.035, gs: 1, lift: 5, metal: "line2" },
    "Cyanotype": { grain: 0.03, gs: 2, lift: 4, metal: "line2", tex: "tooth" },
    "Risograph": { grain: 0.05, gs: 2, lift: 6, metal: "line2", tex: "riso" },
    "Woodblock": { grain: 0.025, gs: 1, lift: 5, metal: "line2", tex: "wood" },
    "Bookcloth": { grain: 0.02, gs: 1, lift: 6, metal: "line2", tex: "cloth" },
    "Signal": { grain: 0, gs: 1, lift: 0, metal: "line2", tex: "plain" },
    "Gruvbox": { grain: 0.04, gs: 1, lift: 8, metal: "yellow" },
    "Phosphor": { grain: 0.035, gs: 1, lift: 7, metal: "yellow" },
    // (the mimeograph's grain at 0.055 read as noise over the words: Raven, 5 Dec 3:42 PM PT, "it
    // probably just needs to be made more subtle, not removed". The paper stays coarse, fainter.)
    "Mimeograph": { grain: 0.03, gs: 2, lift: 6, metal: "purple" },
    "Situation room": { grain: 0.03, gs: 1, lift: 11, metal: "blue" },
  };
  // Textures drawn texel by texel, per pack and per screen density (item 385). A texel is a whole
  // number of device pixels, so the weaves' lines and the grain's specks stay sharp at any zoom: the
  // gradients they replace drew diagonals and dots soft. The five weaves are the orders' cloth (they
  // carry meaning: tributary crossed hatch, capital's ruled grid, the communes' banner stripe, the
  // Directorate's ruled lines, the wastes' scattered rubble); the grain is the pack's own material.
  function paintTextures() {
    const m = MAT[theme] || MAT.Gruvbox, v = packOf(theme), dpr = window.devicePixelRatio || 1, t = Math.max(1, Math.round(dpr)), css = t / dpr;
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const tile = (w, h, at, sc = 1) => {
      const k = t * sc, c = document.createElement("canvas"); c.width = w * k; c.height = h * k;
      const g = c.getContext("2d", { willReadFrequently: true }), img = g.createImageData(c.width, c.height), d = img.data;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const px = at(i, j); if (!px || px[3] <= 0) continue;
        for (let y = j * k; y < (j + 1) * k; y++) for (let x = i * k; x < (i + 1) * k; x++) { const o = (y * c.width + x) * 4; d[o] = px[0]; d[o + 1] = px[1]; d[o + 2] = px[2]; d[o + 3] = Math.round(px[3] * 255); }
      }
      g.putImageData(img, 0, 0);
      return 'url("' + c.toDataURL() + '") 0 0 / ' + +(w * css * sc).toFixed(4) + "px " + +(h * css * sc).toFixed(4) + "px";
    };
    const ink = (hex, a) => [...rgb(hex), a];
    // the grain: a fixed hash, so the same specks every time; most texels near nothing, a few strong
    const hash = (i, j) => { let x = (i * 374761393 + j * 668265263) ^ 0x5bd1e995; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
    const st = document.documentElement.style;
    // the grain, and under it the pack's stuff: wood runs in long wavering rows, cloth in a two
    // by two weave, paper tooth in short upright fibres; plain (Signal) has none at all
    const stuff = (i, j) => m.tex === "wood" ? 0.035 * Math.sin((j + 2.2 * Math.sin(i * 0.098 + j * 0.05)) * 1.3) * (0.6 + 0.4 * hash(j, 7))
      : m.tex === "cloth" ? ((((i >> 1) + (j >> 1)) & 1) ? 0.03 : -0.03) * (i & 1 ? 0.7 : 1)
      : m.tex === "tooth" ? (hash(i, j >> 2) > 0.9 ? 0.018 : 0) : 0;
    st.setProperty("--grain", m.tex === "plain" ? "none" : tile(64, 64, (i, j) => { const r = (hash(i, j) + hash(j + 97, i + 31) - 1) * m.grain + stuff(i, j); return r > 0 ? [255, 255, 255, r * 1.6] : [0, 0, 0, -r * 2.4]; }, m.gs));
    st.setProperty("--weave-0", tile(8, 8, (i, j) => i === j || i === 7 - j ? ink(v.yellow, 0.06) : null));
    st.setProperty("--weave-1", tile(8, 8, (i, j) => j === 0 ? ink(v.blue, 0.085) : i === 0 ? ink(v.blue, 0.055) : null));
    st.setProperty("--weave-2", tile(8, 8, (i, j) => (i + j) % 8 < 2 ? ink(v.red, 0.065) : null));
    st.setProperty("--weave-3", tile(4, 3, (i, j) => j === 0 ? ink(v.purple, 0.06) : null));
    const RUBBLE = { "1,2": 1, "9,4": 1, "5,9": 1, "12,11": 1, "3,13": 1, "6,1": -1, "11,7": -1, "2,6": -1, "8,12": -1, "13,1": -1 };
    st.setProperty("--weave-4", tile(14, 14, (i, j) => { const r = RUBBLE[i + "," + j]; return r > 0 ? ink(v.fg, 0.07) : r < 0 ? [0, 0, 0, 0.3] : null; }));
  }
  // ---------- inks for words (item 995) ----------
  // Ghosthermes, 24 Dec 2026: "polish, polish, polish"; every text in every pack was measured against
  // the pixels behind it. Thesis: a pack's pigment is its character, so words wear it as it is.
  // Counter: a pigment that fills a bar well (Pigment's loss red, its Prussian blue) is too dark to
  // read as small letters: a loss on the top bar stood at 2.5 to 1 where 4.5 is the reading floor.
  // Synthesis: fills keep the pigment, and words take the same hue only as much lighter as the floor
  // asks. Each ink has a twin named with -t for words; an ink that already reads is its own twin, so
  // a new pack needs nothing written for it. The floor is taken on the lightest ground words stand
  // on: a window's lit upper part.
  const lumOf = h => [1, 3, 5].reduce((a, i, k) => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return a + [0.2126, 0.7152, 0.0722][k] * (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); }, 0);
  const contrast = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const lighter = (h, l) => {   // the same hue at lightness l (0 to 1); a true colour gains strength on the way, or a lifted red goes pink
    const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mx = Math.max(...c), mn = Math.min(...c), d = mx - mn, l0 = (mx + mn) / 2, s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0, s = Math.min(Math.max(s0, 0.72), s0 * (1 + 2.4 * Math.max(0, l - l0))), r = s * (1 - Math.abs(2 * l - 1));
    return "#" + c.map(v => Math.round(Math.max(0, Math.min(1, l + (d ? (v - l0) / d * r : 0))) * 255).toString(16).padStart(2, "0")).join("");
  };
  const hexOf = c => c[0] === "#" ? c : "#" + (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(x => Math.round(+x).toString(16).padStart(2, "0")).join("");
  const READS = 4.6;   // (the floor for small text is 4.5 to 1)
  // A lifted loss comes as light as a gain, and to an eye that does not part red from green the
  // two were then one colour. So a gain's words stand a clear step lighter than a loss's.
  const READS_GOOD = 6.8;
  const wordInk = (c, reads = READS) => {
    const v = packOf(theme), seat = mixh(mixh(v.panel, v.line2, 0.3), v.fg, (MAT[theme] || MAT.Gruvbox).lift / 250); let h = hexOf(c);
    const c0 = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); let l = (Math.max(...c0) + Math.min(...c0)) / 2;
    const h0 = h; while (contrast(h, seat) < reads && l < 0.98) h = lighter(h0, l += 0.01);
    return h;
  };
  let theme = "Pigment";
  const applyTheme = name => {
    if (!PACKS[name]) return; theme = name; cKept.clear(); safeOn = typeof VIEW === "undefined" || !VIEW ? safeOn : VIEW.cb === 1; const v = packOf(name), m = MAT[name] || MAT.Gruvbox, st = document.documentElement.style;
    for (const k of PACK_OPT) st.removeProperty("--" + k);
    for (const k in v) st.setProperty("--" + k, v[k]);
    // (item 995) the words' twins; the quiet inks are only for words, so they are lifted in place
    for (const k in v) if (!/^(bg|panel|deep|line)$/.test(k)) st.setProperty("--" + k + "-t", wordInk(v[k], k === "growth" || k === "green" ? READS_GOOD : READS));
    // (a pack that leaves its class ramp to the sheet has its ramp's words mixed here the same way)
    ["fg", "dim", "faint", "line2"].forEach((k, i) => { if (!v["class-" + i]) st.setProperty("--class-" + i + "-t", wordInk(mixh(v[m.metal], v[k], [0.8, 0.76, 0.7, 0.76][i]))); });
    st.setProperty("--dim", wordInk(v.dim)); st.setProperty("--faint-text", wordInk(mixh(v.faint, v.fg, 0.3)));
    st.setProperty("--metal", "var(--" + m.metal + ")"); st.setProperty("--lift", m.lift + "%");
    // a pack that casts no metal has cut corners: the bronze is its line2, unmixed
    if (m.metal === "line2") st.setProperty("--bronze", "var(--line2)"); else st.removeProperty("--bronze");
    document.documentElement.dataset.mat = m.tex || "";
    paintTextures();
  };
  try { const t = JSON.parse(localStorage.getItem("strata-game") || "{}").theme; if (t && PACKS[t]) theme = t; } catch (e) {}
  applyTheme(theme);
  // a new screen density (another monitor, the browser's zoom) gets textures drawn for it
  const onDensity = () => { const q = matchMedia("(resolution: " + (window.devicePixelRatio || 1) + "dppx)"); q.addEventListener("change", () => { paintTextures(); onDensity(); }, { once: true }); };
  onDensity();
  // ---------- the loading banner (item 522) ----------
  // Raven, 17 Dec 2026: "there should be a loading banner when the game is loading especially on
  // startup". Thesis: the page is drawn once the world is made. Counter: reading the engine and
  // running history to the year of arrival take seconds, and until then the window showed an empty
  // frame that could be a broken page. Synthesis: a plate stands in the shell itself, so it is on
  // screen before any script runs; it says which step is under way, and goes when the first screen
  // is drawn. The same plate covers a save being replayed. It holds still (rule 388): the step's
  // name changes, nothing spins.
  const loading = (what, note) => { const l = $("loading"); if (!l) return; l.hidden = !what; if (what) { $("loadwhat").textContent = what; $("loadnote").textContent = note || ""; loadTip(); } };
  // (item 556) Raven, 22 Dec: "loading screens have tips too", as Victoria 3's do. Thesis: a wait
  // is dead time. Counter: a tip written for the wait is one more text to keep true. Synthesis:
  // the plate shows one entry of the game's own glossary, the same words a tooltip gives, with a
  // button for another. Until the glossary is read (the first plate) there is no tip.
  let loadTipAt = -1;
  function loadTip(next) {
    const box = $("loadtip"); if (!box) return;
    // (item 1105: a wait has time for more than a tooltip's one line, so the entry's next one stands under it)
    const words = k => G[k].slice(1, 3).join(" ");
    let keys = [];
    try { keys = Object.keys(G).filter(k => !k.startsWith("own:") && !k.startsWith("view-") && G[k] && G[k][0] && G[k][1] && words(k).length >= 60 && words(k).length <= 420); } catch (e) {}
    if (!keys.length) { box.hidden = true; return; }
    if (next || loadTipAt < 0) loadTipAt = (loadTipAt < 0 ? Math.floor(Math.random() * keys.length) : loadTipAt + 1) % keys.length;
    const k = keys[loadTipAt % keys.length];
    $("loadtiph").textContent = G[k][0]; $("loadtipb").innerHTML = rich(words(k)); for (const t of $("loadtipb").querySelectorAll(".tt")) t.replaceWith(t.textContent); box.hidden = false;
  }
  $("loadtipnext").onclick = () => loadTip(true);
  // (the plate is painted before the work it announces begins)
  // (a tab in the background is given no frames: the wait ends on its own there)
  const painted = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 150); });
  const slowly = (what, note, work) => { loading(what, note); painted().then(() => { try { work(); } finally { loading(null); } }); };
  // (item 720) the same, with the engine first set to the balance figures the work needs: those
  // a save was made on (sheet), or the sheet as written for a new world (null)
  // (item 865) and holding the world the work is about to boot (spec, or the page's seed and era), made beside the page
  // (item 865) An engine that cannot be started for this work must not be passed over in silence:
  // the work would then run on whatever engine was there, on other figures. A caller that can
  // say so itself gives spec.fail (a load does: the save stays kept and the menu says why); for
  // the rest the engine's own card says it, unless the engine in place is already the right one.
  const engineFailed = (sheet, e) => {
    if (triesKey(triesFor(sheet)) === triesKey(ENG.tries)) return false;
    const c = $("card"); c.hidden = false; c.classList.remove("title");
    c.innerHTML = '<div><h2>The engine could not start</h2><div>This page runs the simulation as WebAssembly, and this browser or host refused it: ' + String((e && e.message) || e).replace(/[<>&]/g, "") + '</div></div>';
    return true;
  };
  const slowlyOn = (what, note, sheet, work, spec) => {
    try { if (typeof pause === "function") pause(); } catch (_) {}
    loading(what, note);
    painted().then(() => worldOn(sheet, spec)).then(() => null, e => e || new Error("engine")).then(e => {
      // (item 865, 24 Dec) The plate stays up until the map the work leads to has been drawn once, and on
      // a projected map painted once: the first drawing of a world takes about half a second and
      // the first globe frame as long again, and both showed as a held frame just after a saved
      // game opened (Ghosthermes' frame reports, 23 Dec). Behind the plate they are part of the
      // wait. Never longer than PLATE_HOLD_MS, and not at all where the work ends on the title menu.
      let n0 = 0, f0 = 0, ran = false;
      try { n0 = MAPN.drawn; f0 = (PJ && PJ.frames) || 0; } catch (_) {}
      try { if (e && spec && spec.fail) spec.fail(e); else if (!(e && engineFailed(sheet, e))) { work(); ran = true; } }
      finally {
        const t0 = performance.now();
        const shown = () => { try { return blank || MAPN.drawn > n0 && (!pjOn() || ((PJ && PJ.frames) || 0) > f0); } catch (_) { return true; } };
        const lift = () => { if (!ran || shown() || performance.now() - t0 > PLATE_HOLD_MS) { clearTimeout(cap); requestAnimationFrame(() => loading(null)); setTimeout(() => loading(null), 60); } else requestAnimationFrame(lift); };
        const cap = setTimeout(() => loading(null), PLATE_HOLD_MS + 100);   // (a tab in the background is given no frames)
        lift();
      }
    });
  };
  const PLATE_HOLD_MS = 2500;
  await painted();
  const bytes = Uint8Array.from(atob(WASM_B64), c => c.charCodeAt(0));
  // (item 720) the engine is compiled once and can be started afresh: its balance sheet is read
  // once in an engine's life, so a save made on other figures gets an engine of its own
  let wasmModule, EXP;
  try { wasmModule = await WebAssembly.compile(bytes); EXP = (await WebAssembly.instantiate(wasmModule, {})).exports; }
  catch (e) { loading(null); $("card").hidden = false; $("card").innerHTML = '<div><h2>The engine could not start</h2><div>This page runs the simulation as WebAssembly, and this browser or host refused it: ' + String(e.message || e).replace(/[<>&]/g, "") + '</div></div>'; return; }
  // Every choice that reaches the engine is written down. A save is the world's seed plus
  // that list, replayed: the engine draws the same history from the same choices.
  const VERSION = "0.208.0", ENGINE = "/*ENGINE*/";
  // (item 222) If the engine ever stops on a fault, say so and hold the clock, instead of
  // leaving a page that looks alive and does nothing. The game up to the last autosave stays.
  let broken = null;
  const engineStopped = e => {
    if (broken) return; broken = String((e && e.message) || e);
    try { if (typeof pause === "function") pause(); } catch (_) {}
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div><h2>The engine stopped</h2><div>The simulation hit a fault it cannot go on from. Your game is kept as it was at its last autosave, at the start of a month: reload the page to go back to it.</div><small>Engine ' + VERSION + ', fault: ' + broken.replace(/[<>&]/g, "") + '</small></div>';
  };
  const guard = f => (...a) => { if (broken) throw new Error("engine stopped"); try { return f(...a); } catch (e) { if (e instanceof WebAssembly.RuntimeError) engineStopped(e); throw e; } };
  const RAW = Object.fromEntries(Object.entries(EXP).map(([k, f]) => [k, typeof f === "function" ? guard((...a) => EXP[k](...a)) : f]));
  Object.defineProperty(RAW, "memory", { get: () => EXP.memory, enumerable: true });
  // (Item 570: the engine's balance sheet, crates/sim/data/balance.txt, can be tried from the
  // address: "#world=7&era=160&balance=custom_years_down:25,question_gap:2". It is read once,
  // before the first world is made. A page test that replays a recorded game names the figures
  // the game was recorded on, so a rebalance does not unmake its history.)
  //
  // ---------- a save keeps the figures it was played on (item 720) ----------
  // Found 22 Dec 2026, the day Continue shipped: every save made on 0.151 came back in 0.155 as
  // another realm, because the first rebalance (0.154) moved two figures and a save is replayed.
  // Thesis: keep the whole world in the save, so no rule can bend it. Counter: the engine cannot
  // write its world out, and that is engine work; meanwhile every rebalance would do this again.
  // Synthesis: a rebalance moves figures on the sheet and nothing else, so a save carries the
  // sheet it was played on (bal) and is replayed on an engine started with those figures. A save
  // from before this carries none: it gets the sheet of its engine from SHEETS, and any build
  // older than the sheet gets the figures the rules had before the sheet existed. A change to
  // the rules themselves is not cured by this: the checksum catches it and a card says so (721).
  const BALANCE_TRIED = {}, WRITTEN = {};
  let BAL_NAMES = [];
  try {
    RAW.balance_json();
    for (const [k, v] of JSON.parse(new TextDecoder().decode(new Uint8Array(RAW.memory.buffer, RAW.out_ptr(), RAW.out_len())))) { BAL_NAMES.push(k); WRITTEN[k] = v; }
  } catch (e) { BAL_NAMES = []; }
  {
    const m = /[#&]balance=([^&]*)/.exec(String(location.hash || ""));
    let asked = ""; try { asked = m ? decodeURIComponent(m[1]) : ""; } catch (e) {}   // (a link cut short is no reason not to start)
    for (const kv of asked.split(",")) {
      const [k, v] = kv.split(":");
      if (BAL_NAMES.includes(k) && v !== "" && isFinite(+v)) BALANCE_TRIED[k] = +v;
    }
  }
  // The sheet of each engine that shipped before saves carried their own. When a figure on the
  // sheet changes, the sheet as it stood goes here under the engine it shipped in, once.
  const SHEET_154 = { custom_years_up: 25, custom_years_down: 12, question_chance: 0.45, question_gap: 3, reel_spares: 0.8, calm_from: 6, calm_adds: 0.08, strike_months: 12, strike_regroup: 24, rising_spent: 60, strike_costs_strength: 0.2, strike_leaves_org: 0.02, rising_costs_strength: 0.5, rising_leaves_org: 0.03, rising_leaves_sway: 0.06, bread_concession: 0.3, buyoff_cut: 0.25, repress_cut: 0.3, closed_borders_tools: -0.24 };
  const SHEETS = { "51271aaf": SHEET_154 };
  // before the sheet (every build up to 0.153): the two figures the first rebalance moved
  const SHEET_BEFORE = Object.assign({}, SHEET_154, { custom_years_down: 25, closed_borders_tools: -0.2 });
  // A figure that joins the sheet later was a fixed number in the rules until then, and a save
  // from before it joined, with a sheet of its own or without, has no value for it. JOINED holds
  // that fixed number for every figure not on the first sheet: a buy-off's price, soldiers sent
  // for no pay, two sites at once whatever a realm holds (571, 574). A figure new to the sheet
  // goes here once, at what the rules held; tools/page/sheets.js fails until it does (724).
  // (From corvee_capacity on, item 575: the one effect each thin option is measured by, as the data files held it.)
  // (reign_arc on, items 820 to 822: before the arc no fall waited on a last act, no aim asked for calm and
  // the questions marked `arc` were not asked. With reign_arc at 0 only a programme reads the other
  // figures, and no save from before it has taken one.)
  const JOINED = { buyoff_cost_base: 10, buyoff_cost_strength: 40, repress_cost_base: 0, repress_cost_strength: 0, sites_base: 2, sites_per_region: 0,
    corvee_capacity: 0.1, corvee_tools: 0.05, combination_org: -0.25, emergency_org: -0.25, short_week_tools: -0.12, staple_tools: -0.15, kings_peace_unity: -0.16, one_man_tools: 0.15, papers_tools: -0.14, state_press_clarity: -0.06, established_church_clarity: -0.17, plan_reserve_bread: -0.16, extra_shift_tools: 0.08, glut_wage_cut_bread: 0.15, glut_write_off_tools: -0.07, engineers_struck_tools: 0.05, lower_quota_tools: -0.08, board_seat_org: 0.06, virgin_lands_capacity: 0.4, new_commons_tools: 0.07, party_propaganda: 0.45, party_org_ruling: 0.12, literacy_info: 0.6, literacy_skill: 4, revival_propaganda: 3.5, closed_list_unrest: 0.14, settle_tools: 0.08, press_licensing_clarity: -0.17, rival_shrine_unity: 0.05, port_draws_people: 0.045, arrivals_work_wage: -0.15, inherited_floors: 1,
    want_memory: 1, want_wear: 0, want_worn_most: 0, want_turns: 0, causes_pass: 0, water_saves: 0.006,
    reign_arc: 0, toleration_org: 0, last_fight_base: 0.1, last_fight_org: 0.45, last_fight_repression: 0.35, last_fight_unrest: 0.35, last_hold_org: 0.7, last_hold_unrest: 0.1, last_hold_years: 6, last_fall_tools: 0.9, last_fall_treasury: 40, last_bargain_share: 0.5, last_bargain_cap: 300, last_bargain_reeling: 0.4, last_bargain_unrest: 0.85, last_aside_unrest: 0.7, last_aside_reeling: 0.7, prog_works: 0.8, prog_bills: 1.25, prog_crisis: 0.6, prog_quiet_want: 0.15, prog_quiet_unrest: 0.25, prog_line_unrest: 2,
    plots_yield: 0, plots_years: 10, plots_custom: 1,
    binding_plan_tools: 0.14, tier_keeps: 0, tier_org: 0, tier_defies: 0, tier_force: 0, tier_hold: 0, tier_law: 0, tier_held_org: 0, tier_charter: 0,
    customs_by_good: 0, duty_lets_in: 0.5, bounty_widens: 0.8, bounty_pays: 0.3, bounty_outlet: 1, duty_draws: 0, bounty_draws: 0, customs_side: 0, customs_clout: 0, accords: 0, accord_widens: 2, accord_draws: 0, accord_reach: 0.03, accord_plan: 1.5, accord_own_plan: 1.9, accord_rulers: 0.1, accord_anger: 0, accord_cheer: 0, forge_gain: 0, arrivals_work_v: 0.14, union_known_wage: 0.14, general_met_grip: -0.06, turned_back_v: 0.09, turned_back_hunger: 0, union_known_bread: 0, raise_wage: 0.12, raise_bread: 0, grades_wage: 0.06, grades_bread: 0, arrivals_work_bread: 0, pace_low: 0.8, standing_pays: 0, carry_pays: 0, carry_most: 0.1, leans: 0, lean_war: 1, press_base: 0.2, press_lean: 0.8, press_rulers: 0, drain_cause: 0, drain_reach: 0.1, open_door: 0 };
  // the figures this engine runs on that differ from the sheet as written, and what was asked
  // of it: {} is the sheet as written
  const triesFor = sheet => { const t = {}; if (sheet) for (const k of BAL_NAMES) if (typeof sheet[k] === "number" && isFinite(sheet[k]) && sheet[k] !== WRITTEN[k]) t[k] = sheet[k]; return Object.assign(t, BALANCE_TRIED); };
  const triesKey = t => Object.keys(t).sort().map(k => k + ":" + t[k]).join(",");
  const ENG = { tries: {}, fresh: true, made: null };   // (made: the world this engine holds unseated, made beside the page, item 865)
  const tryAll = t => { for (const k of Object.keys(t)) RAW.balance_try(BAL_NAMES.indexOf(k), t[k]); ENG.tries = t; };
  if (BAL_NAMES.length && RAW.balance_try) tryAll(triesFor(null));
  // the sheet the running engine plays on, whole: what a save carries
  const sheetNow = () => Object.assign({}, WRITTEN, ENG.tries);
  // an engine on this sheet (null: as written): the one running if it already is, or a new one
  async function engineOn(sheet) {
    if (!BAL_NAMES.length || !RAW.balance_try) return false;
    const t = triesFor(sheet);
    if (triesKey(t) === triesKey(ENG.tries)) return false;
    EXP = (await WebAssembly.instantiate(wasmModule, {})).exports;
    ENG.fresh = true; ENG.made = null; tryAll(t);
    return true;
  }
  // ---------- a world made beside the page (items 865, 866) ----------
  // Raven, 23 Dec 2026, on where the game lags: "I think it's when the world is new". Thesis: a
  // world is made by the engine in one call, on the page's own thread, so for the five to ten
  // seconds it takes the page is dead: the plate's "another" button does nothing, the music
  // stalls, and each era or new world asked for on the start card is the same wait again.
  // Counter: the engine's answers must not move by a bit (a save is its seed replayed), and the
  // engine cannot be changed without an approved design. Synthesis: the same engine, unchanged,
  // makes the world in a worker of its own; what it holds afterwards (its whole memory) is copied
  // into a fresh engine on the page, which is then the engine that made it, byte for byte. The
  // page stays alive through the wait (865). And since a worker costs the page nothing, the worlds
  // most likely to be asked for next are made ahead while a card is being read: the other eras of
  // the world on the start card and the next new world; from the title menu, the game Continue
  // would load and the world New game would make (866). Asked for, they are a copy, not a wait.
  // Where a worker cannot be had (a host that forbids it), the world is made as before.
  // "?nomake" in the address turns all of this off; "?noahead" only the making ahead.
  const MADE = {
    on: typeof Worker === "function" && !/[?&]nomake\b/.test(location.search),
    lanes: /[?&]noahead\b/.test(location.search) || navigator.deviceMemory < 4 ? 0 : (navigator.hardwareConcurrency || 2) >= 8 ? 2 : (navigator.hardwareConcurrency || 2) >= 4 ? 1 : 0,
    max: 5, busy: 0, url: null, kept: new Map(), going: new Map(), queue: [], back: null,
    next: 1 + Math.floor(Math.random() * 9999), count: { made: 0, ahead: 0, hit: 0, plain: 0, on: 0 },
  };
  // (item 867) A later era is the same world run on, so where an earlier era of it is held the
  // worker starts from that one's memory and runs only the years between; should the engine
  // decline (it answers 0), the world is made whole.
  const MAKER = 'onmessage = async e => { try { const d = e.data, X = (await WebAssembly.instantiate(d.mod, {})).exports; let on = 0; if (d.from) { const need = d.from.byteLength - X.memory.buffer.byteLength; if (need > 0) X.memory.grow(Math.ceil(need / 65536)); new Uint8Array(X.memory.buffer).set(new Uint8Array(d.from)); on = X.run_on(d.era); } else for (const [i, v] of d.tries) X.balance_try(i, v); if (!on) X.new_game_gen(d.seed, -1, d.era, d.gen); const b = X.memory.buffer.slice(0); postMessage({ buf: b, on }, [b]); } catch (x) { postMessage({ err: String((x && x.message) || x) }); } };';
  const madeKey = (sd, er, gen, t) => sd + "/" + er + "/" + gen + "/" + triesKey(t);
  // the latest earlier era held of the world a job asks for, if any: its memory, to be run on from
  const madeBefore = job => { let at = -1, buf = null; for (const e of ERAS_AHEAD) if (e < job.era && e > at) { const b = MADE.kept.get(madeKey(job.seed, e, job.gen, job.t)); if (b) { at = e; buf = b; } } return buf; };
  // the next new world's number, known ahead so that world can be made ahead
  const rollSeed = () => { const n = MADE.next; MADE.next = 1 + Math.floor(Math.random() * 9999); return n; };
  function madeStart(job) {
    let w;
    try {
      if (!MADE.url) MADE.url = URL.createObjectURL(new Blob([MAKER], { type: "text/javascript" }));
      w = new Worker(MADE.url);
      job.w = w; MADE.going.set(job.key, job);
      const end = () => { try { w.terminate(); } catch (_) {} if (MADE.going.get(job.key) === job) MADE.going.delete(job.key); };
      w.onmessage = e => {
        end();
        if (e.data && e.data.buf) { MADE.kept.delete(job.key); MADE.kept.set(job.key, e.data.buf); while (MADE.kept.size > MADE.max) MADE.kept.delete(MADE.kept.keys().next().value); MADE.count.made++; if (e.data.on) MADE.count.on++; job.yes(e.data.buf); }
        else job.no(new Error((e.data && e.data.err) || "no world"));
        madePump();
      };
      // (a host that forbids workers says so here or in the catch below: no more are tried)
      w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); MADE.on = false; end(); job.no(new Error("worker refused")); madeRest(); };
      w.postMessage({ mod: wasmModule, seed: job.seed, era: job.era, gen: job.gen, from: madeBefore(job), tries: Object.keys(job.t).map(k => [BAL_NAMES.indexOf(k), job.t[k]]) });
    } catch (e) { MADE.on = false; if (w) { try { w.terminate(); } catch (_) {} } MADE.going.delete(job.key); job.no(e); }
  }
  const madePump = () => { while (MADE.on && MADE.queue.length && [...MADE.going.values()].filter(j => j.ahead).length < MADE.lanes) madeStart(MADE.queue.shift()); };
  // the memory of an engine that has made this world and seated nobody: now, or (ahead) when a lane is free
  function worldWant(sd, er, gen, t, ahead) {
    const key = madeKey(sd, er, gen, t);
    if (MADE.kept.has(key)) { const b = MADE.kept.get(key); MADE.kept.delete(key); MADE.kept.set(key, b); if (!ahead) MADE.count.hit++; return Promise.resolve(b); }
    let job = MADE.going.get(key);
    if (job) { if (!ahead) { if (job.ahead) MADE.count.hit++; job.ahead = false; } return job.p; }
    const qi = MADE.queue.findIndex(j => j.key === key);
    if (qi >= 0) { job = MADE.queue[qi]; if (ahead) return job.p; MADE.queue.splice(qi, 1); }
    else { job = { key, seed: sd, era: er, gen, t, ahead: !!ahead }; job.p = new Promise((yes, no) => { job.yes = yes; job.no = no; }); job.p.catch(() => {}); }
    if (ahead) { if (qi < 0) MADE.count.ahead++; MADE.queue.push(job); madePump(); }
    else { job.ahead = false; madeStart(job); }
    return job.p;
  }
  // Worlds worth making ahead, likeliest first: `list` is rows of [seed, era, gen, tries]. What
  // was waiting from an earlier card and is no longer wanted is dropped; what is being made is
  // left to finish, since its world may be asked for yet.
  function worldAhead(list) {
    if (!MADE.on || !MADE.lanes) return;
    MADE.queue = [];
    for (const [sd, er, gen, t] of list) worldWant(sd, er, gen, t, true);
  }
  // A game has begun: nothing is made ahead while it is played, and what was made is let go
  // (each world held is the engine's whole memory, some fifty megabytes).
  function madeRest() {
    MADE.queue = [];
    for (const j of [...MADE.going.values()]) if (j.ahead) { try { j.w.terminate(); } catch (_) {} MADE.going.delete(j.key); j.no(new Error("let go")); }
    MADE.kept.clear(); replayRest();   // (item 869: and a kept game being replayed ahead)
  }
  // a fresh engine holding this memory
  async function engineFrom(buf) {
    const E = (await WebAssembly.instantiate(wasmModule, {})).exports, need = buf.byteLength - E.memory.buffer.byteLength;
    if (need > 0) E.memory.grow(Math.ceil(need / 65536));
    new Uint8Array(E.memory.buffer).set(new Uint8Array(buf));
    return E;
  }
  // The engine on the page becomes one that holds this world, made beside the page: true if it
  // does. spec names the world ({seed, era, gen}), or the world the page is about to boot. On
  // false nothing has changed and the caller makes the world the plain way.
  async function worldMade(t, spec) {
    ENG.made = null; MADE.back = null;
    if (!MADE.on || !BAL_NAMES.length) return false;
    const sd = spec && spec.seed !== undefined ? spec.seed : seed, er = spec && spec.era !== undefined ? spec.era : era, gen = (spec && spec.gen) || RAW.gen();
    // (a load that fails goes back to the game on screen: its code is taken before its engine goes)
    let back = null;
    if (spec && spec.back && started && !ENG.fresh && triesKey(t) === triesKey(ENG.tries)) { try { back = saveCode(); } catch (e) {} }
    try {
      const E = await engineFrom(await worldWant(sd, er, gen, t, false));
      EXP = E; ENG.tries = t; ENG.fresh = true; ENG.made = madeKey(sd, er, gen, t); MADE.back = back;
      return true;
    } catch (e) { MADE.count.plain++; return false; }
  }
  // an engine on this sheet holding this world if it can be made beside the page, else an engine on this sheet
  // While a world is being made beside it the page is alive, and so would answer a second era
  // asked for, a click on the map under the card, the space bar: each would start work on an
  // engine about to be replaced. As before this change, when the page was simply held, nothing is
  // taken in during the wait; the loading plate's own tip (another, please) is the one exception.
  const holdInput = e => { if (MADE.busy && !(e.target && e.target.closest && e.target.closest("#loadtip"))) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); } };
  for (const k of ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "keydown", "keyup", "wheel", "contextmenu", "touchstart", "touchend"]) window.addEventListener(k, holdInput, { capture: true, passive: false });
  const whileMade = async work => { MADE.busy++; try { return await work(); } finally { MADE.busy--; } };
  const worldOn = (sheet, spec) => whileMade(async () => { if (!(await worldMade(triesFor(sheet), spec))) await engineOn(sheet); else if (spec && spec.replay) await replayReady(spec.replay); });
  // What each card makes ahead (item 866). The start card: the later eras of its world, then the
  // earlier ones, each in order of time since each is run on from the one before (item 867), then
  // the next new world at this era. The title menu: the game Continue would load,
  // then the world New game would make.
  const ERAS_AHEAD = [0, 80, 160, 240];
  function aheadStart() {
    if (!MADE.on || !MADE.lanes || started) return;
    try {
      const t = triesFor(null), list = [...ERAS_AHEAD.filter(e => e > era), ...ERAS_AHEAD.filter(e => e < era)].map(e => [seed, e, bootGen, t]);
      list.push([MADE.next, era, RAW.gen(), t]);
      worldAhead(list);
    } catch (e) {}
  }
  function aheadTitle() {
    if (!MADE.on || !MADE.lanes || started) return;
    try {
      const list = [], last = lastSave(), d = last && last.code ? openCode(last.code) : null;
      if (d && typeof d !== "string") list.push([d.seed, d.era | 0, d.g >= 1 && d.g <= RAW.gen() ? d.g : RAW.gen(), triesFor(sheetOf(d))]);
      list.push([seed, era, RAW.gen(), triesFor(null)]);
      worldAhead(list);
      if (d && typeof d !== "string") replayWant(d, true);   // (item 869) and the kept game is played again on it, ahead
    } catch (e) {}
  }
  // the sheet a parsed save was played on
  // (item 720) The seat a save is replayed from. A game begun on the seat its world offered has
  // no seat of its own (-1), and the engine's choice of that seat is a rule that can change, as
  // item 658 changed it. So every save now carries the seat that was offered (`sa`). A save from
  // before that gets the seat as it was offered before 658 (the engine's seat -2), unless the
  // build that made it already offered by 658's rule.
  const SEAT_658 = new Set(["89a3078f"]);
  const seatOf = d => d.seat >= 0 ? d.seat : d.sa >= 0 ? d.sa | 0 : d.e === ENGINE || SEAT_658.has(d.e) ? -1 : -2;
  const sheetOf = d => d && d.bal && typeof d.bal === "object" ? Object.assign({}, JOINED, d.bal) : !d || d.e === ENGINE ? null : Object.assign({}, JOINED, SHEETS[d.e] || SHEET_BEFORE);
  // ---------- an older build beside this one (item 723) ----------
  // Thesis: keep every old engine inside the page, so any save opens under its own rules.
  // Counter: an engine is two megabytes, and the page is one file. Synthesis: where the game is
  // served as a folder (the itch.io upload), the last build before a change of rules rides
  // beside this page as a second file. Both read the same device's saves. OLDER is where it is
  // and which version, set when the upload is packed (null: there is none, as in the offline
  // file); OLD says this page is itself that older build, opened from its folder.
  const OLDER = (() => { const set = /*OLDER*/null; if (set) return set; const m = /[?&]older=([\w.\/-]+):([\d.]+)/.exec(location.search); return m ? { at: m[1], v: m[2] } : null; })();
  const OLD = /\/legacy\/[^\/]*$/.test(location.pathname);
  // A save is a seed and a list of what you did, replayed on load. That only gives back the same
  // history on the same engine, so each save carries the engine's fingerprint and a checksum of the
  // world as it stood; after replaying, the checksum says whether history really came out the same.
  const worldSum = () => (RAW.checksum() >>> 0).toString(16).padStart(8, "0");
  const OPS = ["step", "set_lever", "decide", "answer", "propose", "push_bill", "withdraw_bill", "declare_war", "call_ally", "make_peace", "set_trade", "set_hand", "set_carry_on", "stand_for", "act", "build", "halt_work", "set_border", "answer_cause", "sponsor_cause", "propose_repeal", "order_building", "cancel_site", "hurry_site", "answer_offer", "propose_peace", "throw_off", "declare_for", "set_bloc", "promise_law", "sell_building", "buy_building", "set_method", "remake", "stop_remake", "raise_apparatus", "set_line", "set_intel_target", "call_congress", "start_drive", "set_call", "set_pays", "set_war_plan", "back_down", "programme", "set_customs", "sign_accord", "break_accord", "press"];
  let LOG = [], seatAt = -1, bootSeat = -1, bootGen = 1, fallen = false;
  // The clock's smallest tick is a day. RAN: the days of the month reached just after something
  // other than the front and the treasury has moved (building sites weekly, causes on the 9th,
  // markets on the 16th, the books on the 30th), when the world is worth reading again.
  const DAYS = 30, RAN = new Set([0, 1, 8, 9, 15, 16, 22]);
  const X = {};
  Object.defineProperty(X, "memory", { get: () => EXP.memory, enumerable: true });
  for (const k of Object.keys(RAW)) {
    if (k === "memory") continue;
    const i = OPS.indexOf(k), f = RAW[k];
    X[k] = i < 0 ? f : (...a) => { const r = f(...a); if (i === 0) { if (typeof LOG[LOG.length - 1] === "number") LOG[LOG.length - 1]++; else LOG.push(1); if (r === 0) autosave(); } else LOG.push([i, ...a]); return r; };
  }
  // an order given (an answer, a decision) is carried out the next day: read the world again then
  let orderDue = false;
  for (const k of ["decide", "answer"]) { const f = X[k]; X[k] = (...a) => { const r = f(...a); if (r) orderDue = true; return r; }; }
  const b64 = { to: s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), from: s => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/")))) };
