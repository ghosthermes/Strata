  // The map's performance harness (item 401, tools/page/perf.js) opens the page with ?bench and
  // reads these figures; without the flag nothing is kept and nothing is exposed.
  const BENCH = /[?&]bench\b/.test(location.search) ? { boot: [], frameBytes: 0, worldBytes: 0, wasmBytes: () => X.memory.buffer.byteLength } : null;
  if (BENCH) { window.STRATA_BENCH = BENCH; BENCH.made = MADE; BENCH.sum = () => worldSum(); }   // (made: worlds made beside the page, item 865)
  const read = () => { if (BENCH) BENCH.frameBytes = X.out_len(); return JSON.parse(new TextDecoder().decode(new Uint8Array(X.memory.buffer, X.out_ptr(), X.out_len()))); };
  // where each good came from and went at the last market (items 525 and 529), or null before a game
  const flowPull = () => { try { X.flows_json(); const j = read(); return j && j.g ? j : null; } catch (e) { return null; } };
  // the orders of the customs house and the trade agreements (items 715, 716)
  const tradeOrder = { customs: (g, step) => X.set_customs(g, step), sign: (q, g) => X.sign_accord(q, g), unsign: q => X.break_accord(q), press: (q, ask) => X.press(q, ask) };
  // who holds each region's offices and what they keep (item 930), a row a region
  const tiersPull = () => { X.tiers_json(); return read() || []; };
  // the reign's programme, taken (item 821): true if the engine took the order. And, for the page's
  // tests, the last act raised as it would be on a fall (820).
  const programmeOrder = k => !!X.programme(k), lastActStage = () => RAW.test_last_act();
  // (item 718) and a supplier's demand put on the desk, refused the day after
  const leanSeat = kind => RAW.test_lean_seat(kind);
  const demandStage = () => { const r = RAW.test_demand(); pull(); return !!r; }, demandRefuse = () => { X.answer(1); X.step(); X.step(); pull(); };

  const MODES = ["tributary", "capitalist", "communal", "directorate", "collapsed"];
  // (item 1146) what each order is called from outside. It leads where class is the point (map keys,
  // counts, another realm's chip); on a realm's own screens its own name leads and this stands under it
  const OUTSIDE = ["feudal lords", "capitalists", "communists", "state capitalists", "warlords"];
  const MODE_COL = [C("yellow"), C("blue"), C("red"), C("purple"), C("gray")];
  // (item 995: the same five as words wear them)
  const MODE_WORD = ["yellow", "blue", "red", "purple", "gray"].map(k => "var(--" + k + "-t)");
  const ROT_COL = [C("orange"), C("purple"), C("aqua"), C("green")];
  const CLASSES = ["lords", "peasants", "traders", "capital", "petty owners", "proletariat", "unwaged", "commoners", "cadre", "landlords"];
  const SUBS = ["atomised", "aware", "reaction", "vanguard"];
  // (read again when the theme changes)
  const semCache = {}, semProbe = document.createElement("i"); semProbe.style.display = "none"; document.documentElement.appendChild(semProbe);
  const S = n => {
    if (semCache[n]) return semCache[n];
    semProbe.style.color = "var(--" + n + ")"; let c = getComputedStyle(semProbe).color;
    const m = c.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/); if (m) c = "rgb(" + [m[1], m[2], m[3]].map(v => Math.round(+v * 255)).join(", ") + ")";
    return (semCache[n] = c);
  };
  const recolour = () => { for (const k in semCache) delete semCache[k]; MODE_COL.splice(0, 5, C("yellow"), C("blue"), C("red"), C("purple"), C("gray")); ROT_COL.splice(0, 4, C("orange"), C("purple"), C("aqua"), C("green")); };
  const BIOME_COL = ["#3b5f63", "#4f7a78", "#d5c4a1", "#d79921", "#b57614", "#98971a", "#79740e", "#427b58", "#689d6a", "#a89984", "#bdae93", "#ebdbb2"];
  const BIOMES = ["ocean", "shallows", "beach", "desert", "steppe", "grassland", "forest", "jungle", "wetland", "tundra", "mountain", "snow"];
  const POL_COL = ["#fabd2f", "#83a598", "#fb4934", "#d3869b", "#8ec07c", "#fe8019", "#b8bb26", "#458588", "#b16286", "#689d6a", "#d65d0e", "#cc241d", "#98971a", "#d79921"];
  // (item 978) the peoples' inks, the first ones as far apart as they come: taken by threes from the list above, two neighbours were both orange
  const CUL_COL = [1, 0, 3, 4, 2, 7, 5, 8, 6, 9, 11, 12, 10, 13].map(k => POL_COL[k]), culCol = c => CUL_COL[c % CUL_COL.length];
  const KCLASS = k => k === 11 || k === 14 ? "k-trans" : k === 10 || k === 20 || k === 24 ? "k-crisis" : k === 19 ? "k-dec" : k === 15 ? "k-epoch" : "";

  let W, H, world, F = null, sel = -1, events = [], openEv = new Set(), figures = [], overlay = "realm", tab = "realm", lfilter = "realm";
  // (item 463, Raven 9 Dec: the bionic button barely did anything; hidden until the accessibility
  // pass after 1.0, and a saved choice of it set aside meanwhile, so nobody is left with it on)
  const BIONIC_SHOWN = false;
  // (item 539, Raven's card of 18 Dec 2026: "Year 80 for a first visit". A first visit opened on
  // year 160, the era its own button calls harder; four of the first nine games sent from itch.io
  // began there and three of those never ran a day. It opens on the era marked "a good first
  // game", and a player who has begun a game comes back to the era they last began in.)
  let era = 80, bionicOn = false, bionicPick = false, timer = null, started = false, seed = 1 + Math.floor(Math.random() * 9999), pauseOn = true, lvupOn = true, plogOn = false, plogPick = false, plogV = 0, dayMin = 4, wxOn = true;
  try { const s = JSON.parse(localStorage.getItem("strata-game") || "{}"); if (s.bionicPick === true) { bionicPick = true; bionicOn = s.bionic === true && BIONIC_SHOWN; } if (s.pause === false) pauseOn = false; if ([0, 80, 160, 240].includes(s.era)) era = s.era; if (s.dysfont === true) document.body.classList.add("dysfont"); if (s.fold) document.body.classList.add("mapfold"); if (s.lvup === false) lvupOn = false; if ([0, 2, 4, 8].includes(s.day)) dayMin = s.day; if (s.wx === false) wxOn = false; if (s.plogPick === true) { plogPick = true; plogOn = s.plog === true; plogV = +s.plogV || 1; } } catch (e) {}
  let eraKept = era;   // (the era last begun in, not the one being looked at on the start card)
  // (item 865) The first world is asked for here, while the rest of the page is still being set
  // up: the world a link names, or the one a first visit opens on. With a game kept and no link
  // the page opens on the title menu, which asks for its own (aheadTitle).
  try { const lw = linkWorld(); if (MADE.on && (lw || !hasSave())) worldWant(lw ? lw.seed : seed, lw ? lw.era : era, lw && lw.gen >= 1 && lw.gen <= RAW.gen() ? lw.gen : RAW.gen(), triesFor(null), false); } catch (e) {}
  const save = () => { try { localStorage.setItem("strata-game", JSON.stringify({ bionic: bionicOn, bionicPick, dysfont: document.body.classList.contains("dysfont"), theme, pause: pauseOn, lvup: lvupOn, plog: plogOn, plogPick, plogV, day: dayMin, wx: wxOn, era: eraKept, fold: document.body.classList.contains("mapfold") })); } catch (e) {} };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // Bionic reading fixes the eye on the words that carry the sentence. Little words are left
  // light (Raven, 4 Dec 1:57 PM PT: "uninportant words in menus get highlighted bright in bionic
  // if their neighbors are"), and an escaped entity (&amp;) is never split.
  const BN_SKIP = new Set("a an the of to in on at by for and or but nor as is it its be am are was were been if so no not from with that this these those than then into onto per via up out off over do does did has have had he she they we you i me my our your their his her them us".split(" "));
  const bionic = s => esc(s).replace(/(?<![&#])[A-Za-zÀ-ɏ]+/g, w => {
    if (!bionicOn || BN_SKIP.has(w.toLowerCase())) return w;
    const n = w.length <= 3 ? 1 : Math.ceil(w.length * 0.45);
    return '<b class="bn">' + w.slice(0, n) + "</b>" + w.slice(n);
  });
  const pct = x => Math.round(x * 100) + "%";
  const strip = t => t.replace(/^Year \d+: /, "");

