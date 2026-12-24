// Page test, items 869 and 872: the pool of helper engines.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/helpers.js
// Or one part of it, so parts can run side by side: node tools/page/helpers.js pool | refused | continue
// Thesis: a copy of an engine on another core is the same engine. Counter: it is a copy of its
// memory, taken while a game runs, and one wrong byte would show as a forecast slightly off that
// nobody could ever catch by eye. Synthesis: hold it to the letter. A forecast answered by a helper
// is the text the page's own engine gives, for levers and works, in two worlds; the strips of a page of
// levers read the same with the pool and without it; a game continued by way of a helper has the
// checksum, the frame and the legends of the same game replayed on the page; and where workers are
// refused, at once or later, everything still comes, the plain way. Then the pool is put away.
const path = require('path');
const { chromium } = require('playwright');
const FILE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const PART = process.argv[2] || '', part = k => !PART || PART === k;
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || got === undefined ? '' : ': ' + JSON.stringify(got).slice(0, 600))); if (!ok) failed++; };
const answer = () => { const c = document.querySelector('#card'); if (c && !c.hidden) { const b = [...c.querySelectorAll('button')].filter(e => !e.disabled && e.offsetParent && !/Leave|Abdicate|New|Load|Main menu/i.test(e.textContent))[0]; if (b) b.click(); } };
const CORES = n => `Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => ${n} });`;
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (query, world, init, store) => {
    const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }), p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
    await p.addInitScript(CORES(4)); if (init) await p.addInitScript(init);
    if (store) await p.addInitScript(s => { if (!sessionStorage.getItem('put')) { sessionStorage.setItem('put', '1'); for (const k in s) localStorage.setItem(k, s[k]); } }, store);
    await p.goto(FILE + '?turbo&bench&noahead' + query + (world || '')); await p.waitForSelector(store ? '#continue' : '#begin', { timeout: 180000 });
    return p;
  };
  const begin = async p => { await p.click('#begin'); await p.waitForTimeout(400); for (let m = 0; m < 5; m++) { await p.evaluate(() => window.__strata.month()); await p.evaluate(answer); } };
  const strips = p => p.evaluate(() => [...document.querySelectorAll('#pane-realm .lever .fore')].map(e => e.textContent));
  // the Budget page's strips once every setting has its figures, and how long that took
  const fill = async p => {
    const t0 = Date.now(); await p.evaluate(() => window.strataPanel.open('realm', 'budget'));
    await p.waitForFunction(() => { const f = [...document.querySelectorAll('#pane-realm .lever .fore')]; return f.length && !f.some(e => /…/.test(e.textContent)) && !window.__strata.foreStat().job; }, null, { timeout: 180000, polling: 100 });
    return { ms: Date.now() - t0, text: await strips(p) };
  };
  const cont = async p => { await p.click('#continue'); await p.waitForFunction(() => document.getElementById('card').hidden && !!window.__strata.frame() && document.getElementById('loading').hidden, null, { timeout: 180000 }); return p.evaluate(() => ({ sum: window.STRATA_BENCH.sum(), held: window.STRATA_BENCH.held(), n: window.STRATA_BENCH.help.count, warn: [...document.querySelectorAll('.toast.warn')].map(x => x.textContent) })); };

  // --- a forecast from a helper is the page's own engine's forecast, to the letter ---
  const same = async (seed, era) => {
    const p = await open('', `#world=${seed}&era=${era}`); await begin(p);
    const r = await p.evaluate(async () => {
      const B = window.STRATA_BENCH, S = window.__strata, F = S.frame(), L = F.seat.levers, jobs = [], sum = B.sum();
      for (const k of [0, Math.floor(L.length / 2), L.length - 1]) for (const v of [L[k][1], L[k][2]]) for (const roll of [0, 1, 2]) jobs.push(['lever', 'forecast', [k, v, 5, 1, roll], [k, v, 5, roll]]);
      for (const [g, m] of [[0, -1], [3, -1], [99, 1]]) jobs.push(['works', 'forecast_works', [g, F.seat.region, m, 10, 1], [g, F.seat.region, m, 10, 1]]);
      const far = await Promise.all(jobs.map(j => B.helpAsk(j[1], j[2]))), bad = [];
      jobs.forEach((j, i) => { const near = S.foreBoth(j[0], j[3], 45).whole; if (JSON.stringify(JSON.parse(far[i])) !== near || near === 'null') bad.push([j, near.slice(0, 150), far[i].slice(0, 150)]); });
      return { n: jobs.length, bad, still: sum === B.sum(), c: Object.assign({}, B.help.count), list: B.help.list.length };
    });
    check(`world ${seed}, year ${era}: ${r.n} forecasts from helpers read as the page's own engine writes them`, r.bad.length === 0, r.bad[0]);
    check(`world ${seed}: two helpers on four cores, one copy of the world taken, the live world untouched`, r.list === 2 && r.c.started === 2 && r.c.copies === 1 && r.still && r.c.faults === 0, r);
    return p;
  };
  // --- the strips with the pool, without it, and with workers refused at once or later ---
  const poolSide = async () => {
    const p = await same(1015, 80), withPool = await fill(p);
    // (872) the meter's report
    const rep = await p.evaluate(async () => { window.__strata.meterSet(true); await new Promise(r => setTimeout(r, 1500)); const t = window.__strata.meter().report; window.__strata.meterSet(false); return t; });
    check('(872) the meter says the cores, what the helpers did and what the host allows', /· 4 threads\nhelpers: \d running, up to 2 · forecasts [1-9]\d*, replays 0, faults 0 · world copied \d+ times?, longest \d+ ms · worlds made beside the page \d+\nshared memory: (not )?allowed by this host\n/.test(rep), rep.slice(0, 700));
    await p.waitForTimeout(11500);
    check('left alone, the pool is put away and its world let go', await p.evaluate(() => { const H = window.STRATA_BENCH.help; return H.list.length === 0 && H.now === null && H.on; }));
    // the works forecast, by hovering its button
    await p.evaluate(() => window.strataPanel.open('realm', 'build')); await p.waitForTimeout(500);
    await p.evaluate(() => { const e = [...document.querySelectorAll('#pane-realm [data-order]')].find(x => !x.disabled && x.getAttribute('aria-disabled') !== 'true'); e.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); });
    check('a build button\'s forecast fills its three throws', await p.waitForFunction(() => { const e = document.querySelector('#pane-realm [data-wfore]'); return e && /3 of 3 throws/.test(e.textContent) && !!e.querySelector('ul.wf li'); }, null, { timeout: 30000 }).then(() => true, () => false));
    await p.context().close(); return withPool;
  };
  const other = async (query, init) => { const p = await open(query, '#world=1015&era=80', init); await begin(p); const f = await fill(p); f.n = await p.evaluate(() => window.STRATA_BENCH.help.count); await p.context().close(); return f; };
  let plain = null;
  if (part('pool')) {
  const pool = await poolSide(); plain = await other('&nohelp');
  check('a page of levers reads the same with the pool and without', pool.text.length > 0 && JSON.stringify(pool.text) === JSON.stringify(plain.text), [pool.text, plain.text]);
  console.log(`     strips filled in ${pool.ms} ms with two helpers, ${plain.ms} ms on the page alone`);
  await same(1007, 240).then(p => p.context().close());
  }
  if (part('refused')) {
  if (!plain) plain = await other('&nohelp');
  const [no, late] = await Promise.all([
    other('', () => { window.Worker = function () { throw new Error('refused'); }; }),
    // (worlds are made beside the page, and only then does the host refuse)
    other('', () => { const W = window.Worker; let n = 0; window.Worker = function (u) { if (++n < 2) return new W(u); const w = { terminate() {}, postMessage() { setTimeout(() => w.onerror && w.onerror({ preventDefault() {} }), 20); } }; return w; }; })]);
  check('with workers refused the strips fill on the page, the same', JSON.stringify(no.text) === JSON.stringify(plain.text) && no.n.rolls === 0, no);
  check('and with a helper that fails once started, the same', JSON.stringify(late.text) === JSON.stringify(plain.text) && late.n.refused === 1, late);

  }
  if (part('continue')) {
  // --- a kept game continued by way of a helper ---
  const g = await open('', '#world=1015&era=80'); await g.click('#begin'); await g.waitForTimeout(300);
  // three years with orders among the days, kept as the page keeps it
  for (let m = 0; m < 36; m++) { await g.evaluate(() => window.__strata.month()); await g.evaluate(answer); if (m === 4) { await g.evaluate(() => window.strataPanel.open('realm', 'budget')); await g.waitForTimeout(400); await g.evaluate(() => { const b = [...document.querySelectorAll('#pane-realm .lever .steps button[aria-pressed="false"]')].find(x => !x.disabled); if (b) b.click(); }); } }
  const store = await g.evaluate(() => { window.dispatchEvent(new Event('pagehide')); const o = {}; for (const k of ['strata-save', 'strata-save-meta', 'strata-game']) if (localStorage.getItem(k)) o[k] = localStorage.getItem(k); return o; });
  const kept = JSON.parse(Buffer.from(store['strata-save'].replace(/^STRATA\./, '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')); await g.context().close();
  check('a game of three years with an order in it was kept', kept.log.some(o => Array.isArray(o)) && kept.log.reduce((a, o) => a + (typeof o === 'number' ? o : 0), 0) >= 1000, kept.log);
  const [H, P] = await Promise.all(['', '&nohelp'].map(q => open(q, '', null, store)));
  const tH = Date.now(), h = await cont(H), tP = Date.now(), pl = await cont(P); console.log(`     Continue, nothing made ahead: ${tP - tH} ms with a helper, ${Date.now() - tP} ms with the replay on the page`);
  check('Continue has its replay from a helper', h.n.replays === 1 && pl.n.replays === 0, [h.n, pl.n]);
  check('and the game is the one kept, by its checksum', h.sum === kept.k && pl.sum === kept.k && !h.warn.length, { h: h.sum, p: pl.sum, kept: kept.k, warn: h.warn });
  check('its frame, legends, seat and list are those of the plain replay', JSON.stringify(h.held) === JSON.stringify(pl.held), [h.held.slice(0, 4), pl.held.slice(0, 4)]);
  await Promise.all([H, P].map(p => p.evaluate(() => { for (let m = 0; m < 6; m++) window.__strata.month(); })));
  const on = await Promise.all([H, P].map(p => p.evaluate(() => window.STRATA_BENCH.sum())));
  check('and six months played on from it are the same six months', on[0] === on[1], on);
  // made ahead: the title menu has the game played before Continue is pressed
  const A = await open('', '', null, store).then(async p => { await p.goto(FILE + '?turbo&bench'); await p.waitForSelector('#continue'); return p; });
  check('the title menu replays the kept game ahead', await A.waitForFunction(() => window.STRATA_BENCH.help.count.replays === 1, null, { timeout: 120000 }).then(() => true, () => false));
  const t0 = Date.now(), a = await cont(A);
  check('and Continue then plays nothing again', a.sum === kept.k && a.n.replays === 1, a.n); console.log(`     Continue, played ahead: ${Date.now() - t0} ms`);
  }
  check('no script error', errs.length === 0, errs);
  await b.close(); console.log(failed ? `helpers: ${failed} FAILED` : 'helpers: all pass'); process.exit(failed ? 1 : 0);
})();
