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
    "Signal": ["Plain contrast, safe for colour blindness.", press("#101010", "#1a1a1a", "#555555", "#ffffff", "#c8c8c8", ["#e69f00", "#56b4e9", "#d55e00", "#cc79a7", "#999999"], "#f0e442", "#009e73"), "Press"],
    "Mimeograph": ["Spirit duplicator violet.", { bg: "#16121d", panel: "#1f1a29", deep: "#0f0c14", line: "#2f2840", line2: "#433a58", fg: "#e6dcf5", dim: "#ab9fc2", faint: "#7a6f91", green: "#a6d189", red: "#ff6f7d", yellow: "#efc87a", orange: "#f59e6b", blue: "#8fb3e8", purple: "#c99bf0", gray: "#8b8399", aqua: "#9fd6c4" }, "Press"],
    "Gruvbox": ["Warm, lean, dark. Strata's first look.", { bg: "#1d2021", panel: "#282828", deep: "#141617", line: "#3c3836", line2: "#504945", fg: "#ebdbb2", dim: "#a89984", faint: "#7c6f64", green: "#b8bb26", red: "#fb4934", yellow: "#fabd2f", orange: "#fe8019", blue: "#83a598", purple: "#d3869b", gray: "#928374", aqua: "#8ec07c" }, "Terminal"],
    "Phosphor": ["Amber and green tubes.", { bg: "#0c100b", panel: "#131a12", deep: "#070a07", line: "#223021", line2: "#33472f", fg: "#cdf5c4", dim: "#8fb487", faint: "#5f7d59", green: "#7dff6a", red: "#ff5a3c", yellow: "#ffbf3f", orange: "#ff8a3c", blue: "#5fd6b0", purple: "#b8a2ff", gray: "#6f8a69", aqua: "#9be8c8" }, "Terminal"],
    "Situation room": ["Cold blue night.", { bg: "#0e1218", panel: "#151b23", deep: "#090c10", line: "#232c38", line2: "#334052", fg: "#d8dfe8", dim: "#9aa7b6", faint: "#6b7889", green: "#8fd18f", red: "#f47067", yellow: "#e2c25c", orange: "#f0a35e", blue: "#6cb6ff", purple: "#dcbdfb", gray: "#7d8796", aqua: "#7fd1c7" }, "Terminal"],
  };
  // The older packs had no hunger or growth ink: theirs stay what they were (hunger the warm
  // mix the sheet gave it, growth their green, a loss their red), and their class ramp stays
  // mixed in the sheet. In a press pack a loss is the hunger ink, not the councils' red.
  for (const n in PACKS) { const v = PACKS[n][1]; if (!v.hunger) { v.hunger = mixh(v.yellow, v.orange, 0.38); v.growth = v.green; v.loss = v.red; } else v.loss = v.hunger; }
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
    const m = MAT[theme] || MAT.Gruvbox, v = PACKS[theme][1], dpr = window.devicePixelRatio || 1, t = Math.max(1, Math.round(dpr)), css = t / dpr;
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const tile = (w, h, at, sc = 1) => {
      const k = t * sc, c = document.createElement("canvas"); c.width = w * k; c.height = h * k;
      const g = c.getContext("2d"), img = g.createImageData(c.width, c.height), d = img.data;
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
  let theme = "Pigment";
  const applyTheme = name => {
    if (!PACKS[name]) return; theme = name; cKept.clear(); const v = PACKS[name][1], m = MAT[name] || MAT.Gruvbox, st = document.documentElement.style;
    for (const k of PACK_OPT) st.removeProperty("--" + k);
    for (const k in v) st.setProperty("--" + k, v[k]);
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
    let keys = [];
    try { keys = Object.keys(G).filter(k => !k.startsWith("own:") && !k.startsWith("view-") && G[k] && G[k][0] && G[k][1] && G[k][1].length >= 60 && G[k][1].length <= 420); } catch (e) {}
    if (!keys.length) { box.hidden = true; return; }
    if (next || loadTipAt < 0) loadTipAt = (loadTipAt < 0 ? Math.floor(Math.random() * keys.length) : loadTipAt + 1) % keys.length;
    const g = G[keys[loadTipAt % keys.length]];
    $("loadtiph").textContent = g[0]; $("loadtipb").innerHTML = rich(g[1]); for (const t of $("loadtipb").querySelectorAll(".tt")) t.replaceWith(t.textContent); box.hidden = false;
  }
  $("loadtipnext").onclick = () => loadTip(true);
  // (the plate is painted before the work it announces begins)
  // (a tab in the background is given no frames: the wait ends on its own there)
  const painted = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 150); });
  const slowly = (what, note, work) => { loading(what, note); painted().then(() => { try { work(); } finally { loading(null); } }); };
  await painted();
  const bytes = Uint8Array.from(atob(WASM_B64), c => c.charCodeAt(0));
  let instance;
  try { ({ instance } = await WebAssembly.instantiate(bytes, {})); }
  catch (e) { loading(null); $("card").hidden = false; $("card").innerHTML = '<div><h2>The engine could not start</h2><div>This page runs the simulation as WebAssembly, and this browser or host refused it: ' + String(e.message || e).replace(/[<>&]/g, "") + '</div></div>'; return; }
  // Every choice that reaches the engine is written down. A save is the world's seed plus
  // that list, replayed: the engine draws the same history from the same choices.
  const VERSION = "0.155.0", ENGINE = "/*ENGINE*/";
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
  const RAW = Object.fromEntries(Object.entries(instance.exports).map(([k, f]) => [k, typeof f === "function" ? guard(f) : f]));
  // (Item 570: the engine's balance sheet, crates/sim/data/balance.txt, can be tried from the
  // address: "#world=7&era=160&balance=custom_years_down:25,question_gap:2". It is read once,
  // before the first world is made, and holds for the page load; a save does not carry it. A
  // page test that replays a recorded game names the figures the game was recorded on, so a
  // rebalance does not unmake its history.)
  const BALANCE_TRIED = {};
  {
    const m = /[#&]balance=([^&]*)/.exec(String(location.hash || ""));
    if (m && RAW.balance_json && RAW.balance_try) {
      RAW.balance_json();
      const names = JSON.parse(new TextDecoder().decode(new Uint8Array(RAW.memory.buffer, RAW.out_ptr(), RAW.out_len()))).map(r => r[0]);
      for (const kv of decodeURIComponent(m[1]).split(",")) {
        const [k, v] = kv.split(":"), i = names.indexOf(k);
        if (i >= 0 && v !== "" && isFinite(+v) && RAW.balance_try(i, +v)) BALANCE_TRIED[k] = +v;
      }
    }
  }
  // A save is a seed and a list of what you did, replayed on load. That only gives back the same
  // history on the same engine, so each save carries the engine's fingerprint and a checksum of the
  // world as it stood; after replaying, the checksum says whether history really came out the same.
  const worldSum = () => (RAW.checksum() >>> 0).toString(16).padStart(8, "0");
  const OPS = ["step", "set_lever", "decide", "answer", "propose", "push_bill", "withdraw_bill", "declare_war", "call_ally", "make_peace", "set_trade", "set_hand", "set_carry_on", "stand_for", "act", "build", "halt_work", "set_border", "answer_cause", "sponsor_cause", "propose_repeal", "order_building", "cancel_site", "hurry_site", "answer_offer", "propose_peace", "throw_off", "declare_for", "set_bloc", "promise_law", "sell_building", "buy_building", "set_method", "remake", "stop_remake", "raise_apparatus", "set_line", "set_intel_target", "call_congress", "start_drive", "set_call", "set_pays", "set_war_plan", "back_down"];
  let LOG = [], bootSeat = -1, bootGen = 1, fallen = false;
  // The clock's smallest tick is a day. RAN: the days of the month reached just after something
  // other than the front and the treasury has moved (building sites weekly, causes on the 9th,
  // markets on the 16th, the books on the 30th), when the world is worth reading again.
  const DAYS = 30, RAN = new Set([0, 1, 8, 9, 15, 16, 22]);
  const X = {};
  for (const k of Object.keys(RAW)) {
    const i = OPS.indexOf(k), f = RAW[k];
    X[k] = i < 0 ? f : (...a) => { const r = f(...a); if (i === 0) { if (typeof LOG[LOG.length - 1] === "number") LOG[LOG.length - 1]++; else LOG.push(1); if (r === 0) autosave(); } else LOG.push([i, ...a]); return r; };
  }
  // an order given (an answer, a decision) is carried out the next day: read the world again then
  let orderDue = false;
  for (const k of ["decide", "answer"]) { const f = X[k]; X[k] = (...a) => { const r = f(...a); if (r) orderDue = true; return r; }; }
  const b64 = { to: s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), from: s => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/")))) };
