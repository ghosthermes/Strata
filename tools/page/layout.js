// Page test, items 960 to 965: every page keeps its shape. Ghosthermes on the rate of profit window,
// 23 Dec 2026: it must be plain which number belongs to which label. Run after
// `cargo run --release --bin strata -- game`:
//   node tools/page/layout.js
// Checks, in play at 1280, 1366, 1600 and 1920 wide: no page is wider than its panel; every figure
// in the top bar is in sight; the want and unrest bars are tall enough to read; the page's two
// window buttons stand together at its head's end; a gauge's figure stands on its name's line; a
// tall button's light comes once; and with the largest text nothing is wider than its place.
// Item 1090: from 1280 to 3840 wide, at every text size, with a new realm's figures and with a
// great empire's at war, nothing in the top bar is cut off, overlaps, or leaves its line.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench&turbo#world=1015&era=80';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 }); await p.click('#begin'); await p.waitForTimeout(300);
  // two years on, so that the changes and lines under the figures are there
  await p.evaluate(() => { for (let i = 0; i < 26; i++) { __strata.month(); const c = document.getElementById('card'), a = [...c.querySelectorAll('.decs button:not(:disabled)')].pop(); if (!c.hidden && a) a.click(); c.hidden = true; } document.getElementById('lvup').hidden = true; });
  for (const w of [1280, 1366, 1600, 1920]) {
    await p.setViewportSize({ width: w, height: Math.round(w * 9 / 16) }); await p.waitForTimeout(250);
    const wide = [];
    for (const [t, s] of [...['overview', 'build', 'budget', 'market', 'causes', 'classes', 'laws', 'hegemony', 'war'].map(s => ['realm', s]), ...['overview', 'buildings', 'works', 'market', 'classes', 'hegemony', 'city'].map(s => ['region', s]), ['legends']]) {
      const over = await p.evaluate(([t, s]) => { document.getElementById('card').hidden = true; strataPanel.open(t, s); const e = document.getElementById('pane-' + t); return e.scrollWidth - e.clientWidth; }, [t, s]);
      if (over > 1) wide.push([t, s, over]);
    }
    check(w + ': no page is wider than its panel', !wide.length, wide);
    const r = await p.evaluate(() => {
      strataPanel.open('realm', 'overview');
      const box = e => e.getBoundingClientRect(), tk = document.getElementById('ticker'), end = box(tk).right;
      const lost = [...tk.querySelectorAll('.res')].filter(e => box(e).right > end + 1).map(e => e.dataset.fig);
      const bars = [...tk.querySelectorAll('.res.juicy > .bar')].map(e => Math.round(box(e).height)), low = [...tk.querySelectorAll('.res.juicy > .bar')].some(e => box(e).bottom > box(document.getElementById('top')).bottom);
      const a = box(document.getElementById('panelwide')), z = box(document.getElementById('panelclose')), head = box(document.getElementById('panelhead'));
      const adrift = [...document.querySelectorAll('.feeding .meter > span')].filter(m => { const l = m.querySelector('.ml'), v = m.querySelector('b'); return l && v && Math.abs(box(l).bottom - box(v).bottom) > 10; }).map(m => m.textContent);
      return { lost, bars, low, gap: z.left - a.right, end: head.right - z.right, adrift };
    });
    check(w + ': every figure in the top bar is in sight', !r.lost.length, r.lost);
    check(w + ': want and unrest have bars tall enough to read, inside the bar (' + r.bars.join(', ') + ' px)', r.bars.length === 2 && r.bars.every(h => h >= 8) && !r.low, r);
    check(w + ': the page\'s two window buttons stand together at its end', r.gap >= 0 && r.gap < 20 && r.end < 20, r);
    check(w + ': a gauge\'s figure stands on its name\'s line', !r.adrift.length, r.adrift);
  }
  // (item 969) the largest text of the View card, on the narrowest screen and on a common one
  for (const w of [1280, 1600]) {
    await p.setViewportSize({ width: w, height: Math.round(w * 9 / 16) });
    await p.evaluate(() => { __strata.uiSize(1.3); }); await p.waitForTimeout(300);
    const wide = await p.evaluate(() => ['market', 'war', 'overview', 'build'].filter(s => { strataPanel.open('realm', s); const e = document.getElementById('pane-realm'); return e.scrollWidth > e.clientWidth + 1; }));
    check(w + ', largest text: no page is wider than its panel', !wide.length, wide);
    const cut = await p.evaluate(() => { strataPanel.open('realm', 'laws'); const tk = document.getElementById('ticker'), end = tk.getBoundingClientRect().right; return [...[...document.querySelectorAll('#paneltabs button')].filter(e => e.scrollWidth > e.clientWidth + 1), ...[...tk.querySelectorAll('.res')].filter(e => e.getBoundingClientRect().right > end + 1)].map(e => e.dataset.fig || e.textContent); });
    check(w + ', largest text: the pages of politics and the top bar are read whole', !cut.length, cut);
  }
  // (item 1091) the interface size slider: from its largest the way back can be seen and pressed, and
  // no page is wider than its panel at either end
  for (const w of [1280, 1600, 1920, 2560, 3840]) {
    await p.setViewportSize({ width: w, height: Math.round(w * 9 / 16) }); await p.waitForTimeout(250);
    const got = [];
    for (const end of ['End', 'Home']) {
      await p.evaluate(() => strataPanel.close()); await p.click('#menubtn'); await p.click('#m-view'); await p.focus('#vw-uis'); await p.keyboard.press(end); await p.waitForTimeout(300);
      const at = await p.evaluate(() => { const r = document.getElementById('vw-uis0').getBoundingClientRect(), c = document.getElementById('card'), s = c.querySelector(':scope > div'); return { size: document.getElementById('frame').style.getPropertyValue('--uis'), said: document.querySelector('#vw-uis + output').textContent, seen: r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, wide: s.scrollWidth - s.clientWidth }; });
      if (Math.round(at.size * 100) + '%' !== at.said || !at.seen || at.wide > 1) got.push([end, at]);
      await p.evaluate(() => { document.getElementById('card').hidden = true; });
      const wide = await p.evaluate(() => ['overview', 'build', 'budget', 'market', 'causes', 'classes', 'laws', 'hegemony', 'war'].filter(s => { strataPanel.open('realm', s); const e = document.getElementById('pane-realm'); return e.scrollWidth > e.clientWidth + 1; }));
      if (wide.length) got.push([end, at.size, wide]);
      await p.evaluate(() => strataPanel.close()); await p.click('#menubtn', { timeout: 5000 }); await p.click('#m-view', { timeout: 5000 }); await p.click('#vw-uis0', { timeout: 5000 }); await p.waitForTimeout(200);
      if (await p.evaluate(() => document.getElementById('frame').style.getPropertyValue('--uis')) !== '1') got.push([end, 'Reset does not put it back']);
      await p.evaluate(() => { document.getElementById('card').hidden = true; });
    }
    check(w + ': the interface size goes to both its ends and back', !got.length, got);
  }
  // (item 1090, Ghosthermes at 1920 wide: "some top bar graphics start to get weird, cut off,
  // overlapping") the whole top bar on every width and text size, small figures and then great ones
  await p.evaluate(() => { __strata.uiSize(1); strataPanel.close(); });
  for (const great of [false, true]) {
    if (great) await p.evaluate(() => __strata.topGreat());
    for (const w of [1280, 1600, 1920, 2560, 3840]) {
      await p.setViewportSize({ width: w, height: Math.round(w * 9 / 16) });
      const bad = [];
      for (const u of [0.8, 0.9, 1, 1.15, 1.3, 2]) {
        await p.evaluate(u => __strata.uiSize(u), u); await p.waitForTimeout(700);
        const got = await p.evaluate(() => {
          const box = e => e.getBoundingClientRect(), T = box(document.getElementById('top')), tk = document.getElementById('ticker'), end = box(tk).right, out = [];
          for (const c of tk.querySelectorAll('.res')) {
            const name = c.dataset.fig || 'war', parts = [...c.children].filter(e => e.tagName !== 'CANVAS' && box(e).height > 0 && box(e).width > 0);
            if (box(c).right > end + 1) out.push(name + ' is cut off at the end');
            for (const e of parts) if (box(e).bottom > T.bottom - 1.5 || box(e).top < T.top - 0.5) out.push(name + ' ' + e.className + ' leaves the bar');
            parts.forEach((e, i) => parts.slice(i + 1).forEach(f => { const a = box(e), d = box(f); if (Math.min(a.right, d.right) - Math.max(a.left, d.left) > 1 && Math.min(a.bottom, d.bottom) - Math.max(a.top, d.top) > 2) out.push(name + ' ' + e.className + ' over ' + f.className); }));
          }
          return out;
        });
        if (got.length) bad.push([u, got]);
      }
      check(w + (great ? ', a great empire at war' : '') + ': the top bar is whole at every text size', !bad.length, bad);
    }
  }
  await p.evaluate(() => __strata.uiSize(1)); await p.setViewportSize({ width: 1600, height: 900 }); await p.waitForTimeout(300);
  await p.evaluate(() => strataPanel.close()); await p.click('#menubtn'); await p.waitForTimeout(200);
  const light = await p.$eval('#m-main', e => getComputedStyle(e).backgroundSize);
  check('a tall button\'s light comes once', /^100% 100%/.test(light), light);
  check('no page errors', !errs.length, errs);
  await b.close();
  console.log(failed ? failed + ' FAILED' : 'layout: all pass'); process.exit(failed ? 1 : 0);
})();
