// Page test, item 995: every word on the screen can be read, in every theme pack. Ghosthermes,
// 24 Dec 2026: "polish, polish, polish". Run after `cargo run --release --bin strata -- game`:
//   node tools/page/readable.js            all ten packs' inks, and Pigment and Gruvbox measured on the page
//   node tools/page/readable.js all        every pack measured on the page (a few minutes)
// Checks: each pack's inks for words (--red-t, --loss-t and the rest, page/01-core.js) stand at
// least 4.5 to 1 on the lightest ground words are set on, and a gain is a clear step apart from a
// loss to an eye that does not part red from green; no rule sets words in a fill's ink; and on the
// realm's pages, the menu, the theme and view cards and the map's list of views, each piece of
// text is measured against the pixels behind it.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=6963&era=160';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
const lin = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// how far apart two inks stand to a red-green blind eye (Machado's matrix for deuteranopia, then Oklab, times 100)
const deutan = c => [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]].map(r => Math.max(0, Math.min(1, r[0] * lin(c[0]) + r[1] * lin(c[1]) + r[2] * lin(c[2]))));
const lab = c => { const l = Math.cbrt(0.4122 * c[0] + 0.5363 * c[1] + 0.0514 * c[2]), m = Math.cbrt(0.2119 * c[0] + 0.6807 * c[1] + 0.1074 * c[2]), s = Math.cbrt(0.0883 * c[0] + 0.2817 * c[1] + 0.63 * c[2]); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const apart = (a, b) => { const x = lab(deutan(a)), y = lab(deutan(b)); return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
(async () => {
  // no stylesheet rule puts words in a fill's ink
  const dir = path.resolve(__dirname, '../../crates/cli/assets/page'), bad = [];
  for (const f of fs.readdirSync(dir)) (fs.readFileSync(path.join(dir, f), 'utf8').match(/(^|[^-\w])color: ?var\(--(red|green|yellow|blue|purple|aqua|orange|gray|hunger|growth|loss|perf-up|perf-down|conflict|accent|faint)\)/gm) || []).forEach(m => bad.push(f + ' ' + m.trim()));
  check('words wear the inks made for words (-t)', bad.length === 0, bad.slice(0, 6));
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), eye = await b.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
    await p.click('#begin'); await p.waitForTimeout(400);
    await p.evaluate(() => { const t = document.getElementById('tut-off'); if (t) t.click(); });
    const theme = async n => { const got = await p.evaluate(n => { document.getElementById('menubtn').click(); document.getElementById('m-theme').click(); const all = [...document.querySelectorAll('[data-pack]')]; if (n) all.find(x => x.dataset.pack === n).click(); document.getElementById('th-back').click(); return all.map(x => x.dataset.pack); }, n); await p.waitForTimeout(200); return got; };
    const packs = await theme(null);
    for (const n of packs) {
      await theme(n);
      const v = await p.evaluate(() => { const s = getComputedStyle(document.documentElement), o = {}; for (const k of ['panel', 'line2', 'dim', 'faint-text', ...['red', 'green', 'yellow', 'blue', 'purple', 'aqua', 'orange', 'gray', 'hunger', 'growth', 'loss', 'class-2', 'class-3'].map(x => x + '-t')]) o[k] = s.getPropertyValue('--' + k).trim(); return o; });
      const seat = rgb(v.panel).map((x, i) => x * 0.7 + rgb(v.line2)[i] * 0.3), low = Object.entries(v).filter(([k]) => !/^(panel|line2)$/.test(k)).filter(([, c]) => !/^#[0-9a-f]{6}$/.test(c) || ratio(rgb(c), seat) < 4.5);
      check(n + ': every ink for words reads on a window', low.length === 0, low);
      const d = apart(rgb(v['growth-t']), rgb(v['loss-t']));
      check(n + ': a gain and a loss stay apart without red and green', d >= 7, +d.toFixed(1));
    }
    // the page itself, words against pixels
    const measure = async () => {
      const items = await p.evaluate(() => {
        document.body.classList.add('calm');
        const out = [], g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), px = c => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
        const w = document.createTreeWalker(document.getElementById('frame'), NodeFilter.SHOW_TEXT); let n;
        while (n = w.nextNode()) {
          if (!n.textContent.trim()) continue;
          const e = n.parentElement, cs = getComputedStyle(e); if (cs.visibility !== 'visible' || e.closest('#toasts, #lvup, button:disabled')) continue;   // (toasts and the year's card fade in and out)
          const r = document.createRange(); r.selectNodeContents(n); const q = [...r.getClientRects()].find(q => q.width > 2 && q.height > 4); if (!q) continue;
          const x = q.left + q.width / 2, y = q.top + q.height / 2, top = document.elementFromPoint(x, y); if (!top || !(e.contains(top) || top.contains(e))) continue;
          let op = 1, clip = null; for (let a = e; a && a.id !== 'frame'; a = a.parentElement) { const s = getComputedStyle(a); op *= +s.opacity; if (!clip && s.webkitBackgroundClip.includes('text')) clip = s.backgroundColor; }
          const c = px(clip || cs.webkitTextFillColor), fs = parseFloat(cs.fontSize); if (c[3] < 10 || op < 0.05) continue;
          out.push({ t: n.textContent.trim().slice(0, 30), at: (e.parentElement.className || e.parentElement.id || '') + ' > ' + e.tagName + '.' + e.className, b: [q.left, q.top, q.width, q.height].map(Math.round), c: c.slice(0, 3), a: op * c[3] / 255, need: fs >= 24 || (fs >= 18.6 && +cs.fontWeight >= 700) ? 3 : 4.5 });
        }
        return out;
      });
      const off = await p.addStyleTag({ content: '#frame *, #frame *::before, #frame *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; } .chip { background: none !important; }' });
      const shot = (await p.screenshot()).toString('base64'); await off.evaluate(s => s.remove()); await p.evaluate(() => document.body.classList.remove('calm'));
      const grounds = await eye.evaluate(async ([shot, bs]) => { const im = new Image(); im.src = 'data:image/png;base64,' + shot; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
        return bs.map(([x, y, w, h]) => { x = Math.max(0, x); y = Math.max(0, y); const d = g.getImageData(x, y, Math.max(1, Math.min(w, im.width - x)), Math.max(1, Math.min(h, im.height - y))).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; return s.map(v => v / (d.length / 4)); }); }, [shot, items.map(i => i.b)]);
      return items.map((i, k) => ({ ...i, r: ratio(i.c.map((v, j) => v * i.a + grounds[k][j] * (1 - i.a)), grounds[k]) }));
    };
    for (const n of process.argv[2] === 'all' ? packs : ['Pigment', 'Gruvbox']) {
      await theme(n); let runs = 0; const faint = [];
      const take = async at => { for (const i of await measure()) { runs++; if (i.r < i.need * 0.93) faint.push([at, i.at, i.t, +i.r.toFixed(2)]); } };   // (the ground under a word is grained and lit: a hair of slack)
      for (const s of ['overview', 'build', 'budget', 'market', 'causes', 'classes', 'laws', 'hegemony', 'war', 'region', 'legends']) { await p.evaluate(s => s === 'region' || s === 'legends' ? strataPanel.open(s) : strataPanel.open('realm', s), s); await p.waitForTimeout(150); await take(s); }
      await p.evaluate(() => strataPanel.close());
      for (const id of ['m-resume', 'm-theme', 'm-view', 'm-sound']) { await p.evaluate(id => { document.getElementById('menubtn').click(); if (id !== 'm-resume') document.getElementById(id).click(); }, id); await p.waitForTimeout(150); await take(id); await p.evaluate(() => { document.getElementById('card').hidden = true; }); }
      await p.evaluate(() => document.getElementById('modebtn').click()); await p.waitForTimeout(150); await take('map views'); await p.evaluate(() => document.getElementById('modebtn').click());
      check(n + ': ' + runs + ' pieces of text measured, none too faint', runs > 900 && faint.length === 0, [runs, faint.length, faint.slice(0, 8)]);
    }
    check('no page errors', errs.length === 0, errs);
  } finally { await b.close(); }
  console.log(failed ? 'readable: FAILED ' + failed : 'readable: all pass'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
