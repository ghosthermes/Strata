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
  // Theme packs (item 371): a base palette and the five order accents (tributary yellow,
  // capital blue, councils red, Directorate purple, ruin gray), from the look concept. Gruvbox is
  // the default; every pack stays light on dark. Chosen in the menu and kept on this device.
  const PACKS = {
    "Gruvbox": ["Default. Warm, lean, dark.", { bg: "#1d2021", panel: "#282828", deep: "#141617", line: "#3c3836", line2: "#504945", fg: "#ebdbb2", dim: "#a89984", faint: "#7c6f64", green: "#b8bb26", red: "#fb4934", yellow: "#fabd2f", orange: "#fe8019", blue: "#83a598", purple: "#d3869b", gray: "#928374", aqua: "#8ec07c" }],
    "Phosphor": ["Amber and green tubes.", { bg: "#0c100b", panel: "#131a12", deep: "#070a07", line: "#223021", line2: "#33472f", fg: "#cdf5c4", dim: "#8fb487", faint: "#5f7d59", green: "#7dff6a", red: "#ff5a3c", yellow: "#ffbf3f", orange: "#ff8a3c", blue: "#5fd6b0", purple: "#b8a2ff", gray: "#6f8a69", aqua: "#9be8c8" }],
    "Mimeograph": ["Spirit duplicator violet.", { bg: "#16121d", panel: "#1f1a29", deep: "#0f0c14", line: "#2f2840", line2: "#433a58", fg: "#e6dcf5", dim: "#ab9fc2", faint: "#7a6f91", green: "#a6d189", red: "#ff6f7d", yellow: "#efc87a", orange: "#f59e6b", blue: "#8fb3e8", purple: "#c99bf0", gray: "#8b8399", aqua: "#9fd6c4" }],
    "Situation room": ["Cold blue night.", { bg: "#0e1218", panel: "#151b23", deep: "#090c10", line: "#232c38", line2: "#334052", fg: "#d8dfe8", dim: "#9aa7b6", faint: "#6b7889", green: "#8fd18f", red: "#f47067", yellow: "#e2c25c", orange: "#f0a35e", blue: "#6cb6ff", purple: "#dcbdfb", gray: "#7d8796", aqua: "#7fd1c7" }],
  };
  // Each pack's material (item 385, Raven: "keeping theme variance in mind!"): the strength of its
  // grain and the size of its texel (the mimeograph's paper is coarser), how much light falls on
  // a window's top edge, and the palette colour its corners and plates are cast in.
  const MAT = {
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
    const v = PACKS[theme][1], m = MAT[theme] || MAT.Gruvbox, dpr = window.devicePixelRatio || 1, t = Math.max(1, Math.round(dpr)), css = t / dpr;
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
    st.setProperty("--grain", tile(64, 64, (i, j) => { const r = hash(i, j) + hash(j + 97, i + 31) - 1; return r > 0 ? [255, 255, 255, m.grain * r * 1.6] : [0, 0, 0, m.grain * -r * 2.4]; }, m.gs));
    st.setProperty("--weave-0", tile(8, 8, (i, j) => i === j || i === 7 - j ? ink(v.yellow, 0.06) : null));
    st.setProperty("--weave-1", tile(8, 8, (i, j) => j === 0 ? ink(v.blue, 0.085) : i === 0 ? ink(v.blue, 0.055) : null));
    st.setProperty("--weave-2", tile(8, 8, (i, j) => (i + j) % 8 < 2 ? ink(v.red, 0.065) : null));
    st.setProperty("--weave-3", tile(4, 3, (i, j) => j === 0 ? ink(v.purple, 0.06) : null));
    const RUBBLE = { "1,2": 1, "9,4": 1, "5,9": 1, "12,11": 1, "3,13": 1, "6,1": -1, "11,7": -1, "2,6": -1, "8,12": -1, "13,1": -1 };
    st.setProperty("--weave-4", tile(14, 14, (i, j) => { const r = RUBBLE[i + "," + j]; return r > 0 ? ink(v.fg, 0.07) : r < 0 ? [0, 0, 0, 0.3] : null; }));
  }
  let theme = "Gruvbox";
  const applyTheme = name => {
    if (!PACKS[name]) return; theme = name; cKept.clear(); const v = PACKS[name][1], m = MAT[name] || MAT.Gruvbox, st = document.documentElement.style;
    for (const k in v) st.setProperty("--" + k, v[k]);
    st.setProperty("--metal", "var(--" + m.metal + ")"); st.setProperty("--lift", m.lift + "%");
    paintTextures();
  };
  try { const t = JSON.parse(localStorage.getItem("strata-game") || "{}").theme; if (t && PACKS[t]) theme = t; } catch (e) {}
  applyTheme(theme);
  // a new screen density (another monitor, the browser's zoom) gets textures drawn for it
  const onDensity = () => { const q = matchMedia("(resolution: " + (window.devicePixelRatio || 1) + "dppx)"); q.addEventListener("change", () => { paintTextures(); onDensity(); }, { once: true }); };
  onDensity();
  const bytes = Uint8Array.from(atob(WASM_B64), c => c.charCodeAt(0));
  let instance;
  try { ({ instance } = await WebAssembly.instantiate(bytes, {})); }
  catch (e) { $("card").innerHTML = '<div><h2>The engine could not start</h2><div>This page runs the simulation as WebAssembly, and this browser or host refused it: ' + String(e.message || e).replace(/[<>&]/g, "") + '</div></div>'; return; }
  // Every choice that reaches the engine is written down. A save is the world's seed plus
  // that list, replayed: the engine draws the same history from the same choices.
  const VERSION = "0.144.1", ENGINE = "/*ENGINE*/";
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
