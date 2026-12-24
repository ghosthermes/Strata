// Page test, items 865 and 866: a world is made beside the page, and the likely next ones ahead.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/premake.js
// Checks: the first world is made in a worker and the page's thread is never held for it; the
// world is the same world, by the engine's checksum and its first frame, as the one the page makes
// with "?nomake"; the start card makes the other eras and the next new world ahead, the later
// eras run on from the world in hand (item 867), and an era
// then asked for is a copy (under a second) and the same world as made the plain way; a typed
// seed is the same world both ways; beginning a game lets go of what was made ahead; a game
// played, kept and continued from the title menu comes back with the checksum it was kept with;
// and with workers refused the page makes its world as before.
const path = require('path');
const { chromium } = require('playwright');
const FILE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const WORLD = '#world=1015&era=80';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
// the world in hand: checksum, and its frame's realms (who holds what, how many people)
const state = p => p.evaluate(() => { const f = window.__strata.frame(); return { sum: window.STRATA_BENCH.sum(), y: f.y, r: JSON.stringify(f.r).length, head: JSON.stringify(f.r).slice(0, 4000), boot: window.STRATA_BENCH.boot[window.STRATA_BENCH.boot.length - 1] }; });
const longest = p => p.evaluate(() => Math.max(0, ...window.__lt));
const watch = p => p.addInitScript(() => { window.__lt = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] }); } catch (e) {} });
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const open = async (query, hash, init) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await watch(p); if (init) await p.addInitScript(init);
    await p.goto(FILE + query + hash); await p.waitForSelector('#begin', { timeout: 120000 });
    return p;
  };
  // --- the same world, made beside the page and made the plain way ---
  const A = await open('?turbo&bench', WORLD), P = await open('?turbo&bench&nomake', WORLD);
  let a = await state(A), pl = await state(P);
  check('the first world is made beside the page', a.boot.made === true && a.boot.engine < 500, a.boot);
  check('with ?nomake it is made on the page, as before', pl.boot.made === false && pl.boot.engine > 500, pl.boot);
  check('and it is the same world: checksum and realms', a.sum === pl.sum && a.head === pl.head && a.r === pl.r, { a: a.sum, p: pl.sum });
  const la = await longest(A), lp = await longest(P);
  check('the page is not held while the world is made (longest task under half the plain way\'s)', la < lp / 2, { beside: la, plain: lp });
  // --- made ahead: the other eras and the next new world ---
  await A.waitForFunction(() => window.STRATA_BENCH.made.kept.size >= 5, null, { timeout: 240000 });
  const keys = await A.evaluate(() => [...window.STRATA_BENCH.made.kept.keys()]);
  check('the start card made the other three eras and the next new world ahead', ['1015/0/', '1015/160/', '1015/240/'].every(k => keys.some(x => x.startsWith(k))) && keys.some(x => !x.startsWith('1015/')), keys);
  const ran = await A.evaluate(() => Object.assign({}, window.STRATA_BENCH.made.count));
  check('the later eras were run on from the world of the earlier one, not made whole (item 867)', ran.on === 2 && ran.made >= 5, ran);
  const next = await A.evaluate(() => window.STRATA_BENCH.made.next);
  for (const era of [160, 240, 0]) {
    const t0 = Date.now();
    await A.click('[data-era="' + era + '"]'); await A.waitForFunction(e => window.STRATA_BENCH.boot.length && window.STRATA_BENCH.boot[window.STRATA_BENCH.boot.length - 1].era === e && !!document.getElementById('begin'), era, { timeout: 60000 });
    const ms = Date.now() - t0;
    await P.click('[data-era="' + era + '"]'); await P.waitForFunction(e => window.STRATA_BENCH.boot.length && window.STRATA_BENCH.boot[window.STRATA_BENCH.boot.length - 1].era === e && !!document.getElementById('begin'), era, { timeout: 120000 });
    a = await state(A); pl = await state(P);
    check('year ' + era + ' asked for is a copy of the world made ahead, not a wait', a.boot.made === true && ms < 2500, { ms, boot: a.boot });
    check('and year ' + era + ' is the same world as made the plain way', a.sum === pl.sum && a.head === pl.head, { a: a.sum, p: pl.sum });
  }
  // --- the next new world, and a typed one ---
  await A.evaluate(() => document.getElementById('reseed').click()); await A.waitForFunction(n => window.STRATA_BENCH.boot[window.STRATA_BENCH.boot.length - 1].seed === n && !!document.getElementById('begin'), next, { timeout: 120000 });
  a = await state(A);
  check('a new world asked for is the one made ahead', a.boot.made === true && a.boot.seed === next, a.boot);
  await P.evaluate(n => { document.getElementById('seed').value = String(n); document.getElementById('reseed').click(); }, next); await P.waitForFunction(n => window.STRATA_BENCH.boot[window.STRATA_BENCH.boot.length - 1].seed === n && !!document.getElementById('begin'), next, { timeout: 120000 });
  pl = await state(P);
  check('and it is the same world as that number typed in the plain way', a.sum === pl.sum && a.head === pl.head, { a: a.sum, p: pl.sum });
  // --- a seat taken, a game played, kept and continued ---
  const pick = async p => { await p.click('#nextpol'); await p.waitForTimeout(300); await p.click('#nextpol'); await p.waitForTimeout(400); };
  await pick(A); await pick(P);
  a = await state(A); pl = await state(P);
  check('another seat picked is the same game both ways', a.sum === pl.sum, { a: a.sum, p: pl.sum });
  await A.click('#begin'); await A.waitForTimeout(300);
  const rest = await A.evaluate(() => ({ kept: window.STRATA_BENCH.made.kept.size, going: window.STRATA_BENCH.made.going.size, queue: window.STRATA_BENCH.made.queue.length }));
  check('a game begun lets go of every world made ahead', rest.kept === 0 && rest.going === 0 && rest.queue === 0, rest);
  await A.click('#play');
  await A.waitForFunction(() => !!localStorage.getItem('strata-save'), null, { timeout: 60000 });
  await A.waitForTimeout(800); await A.click('#play'); await A.waitForTimeout(300);
  await A.click('#menubtn'); await A.waitForTimeout(200); await A.click('#m-main'); await A.waitForSelector('#continue');
  const kept = await A.evaluate(() => { const c = localStorage.getItem('strata-save'); return JSON.parse(decodeURIComponent(escape(atob(c.replace(/^STRATA\./, '').replace(/-/g, '+').replace(/_/g, '/'))))); });
  await A.waitForFunction(() => window.STRATA_BENCH.made.kept.size >= 1, null, { timeout: 120000 });
  const tkeys = await A.evaluate(() => [...window.STRATA_BENCH.made.kept.keys()]);
  check('the title menu makes the kept game\'s world ahead', tkeys.some(k => k.startsWith(kept.seed + '/' + kept.era + '/')), tkeys);
  const t0 = Date.now();
  await A.click('#continue'); await A.waitForFunction(() => document.getElementById('card').hidden && !!window.__strata.frame(), null, { timeout: 120000 });
  const back = await A.evaluate(() => ({ sum: window.STRATA_BENCH.sum(), boot: window.STRATA_BENCH.boot[window.STRATA_BENCH.boot.length - 1], warn: [...document.querySelectorAll('.toast.warn')].map(x => x.textContent) }));
  check('Continue takes the world made ahead and replays only the days played', back.boot.made === true, { ms: Date.now() - t0, boot: back.boot });
  check('and the game comes back with the checksum it was kept with', back.sum === kept.k && !back.warn.length, { back: back.sum, kept: kept.k, warn: back.warn });
  // --- workers refused: the plain way, and the same world ---
  const R = await open('?turbo&bench', WORLD, () => { window.Worker = function () { throw new Error('refused'); }; });
  const r = await state(R);
  const first = await (async () => { const q = await open('?turbo&bench&nomake', WORLD); const s = await state(q); await q.context().close(); return s; })();
  check('with workers refused the world is made on the page, the same world', r.boot.made === false && r.sum === first.sum, { r: r.boot, sum: r.sum, plain: first.sum });
  // a host that refuses the worker only once it is running (a content policy does it so)
  const R2 = await open('?turbo&bench', WORLD, () => { window.Worker = function () { const w = { terminate() {}, postMessage() { setTimeout(() => w.onerror && w.onerror({ preventDefault() {} }), 20); } }; return w; }; });
  const r2 = await state(R2);
  check('and with a worker that fails once started, the same', r2.boot.made === false && r2.sum === first.sum, { r: r2.boot, sum: r2.sum });
  // --- nothing is taken in during the wait: two eras asked for at once make one world ---
  const H = await open('?turbo&bench&noahead', WORLD);
  await H.click('[data-era="0"]'); await H.waitForTimeout(150);
  const during = await H.evaluate(() => { const n = window.STRATA_BENCH.boot.length; const b = document.querySelector('[data-era="160"]'); if (b) b.click(); document.getElementById('map').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 600, clientY: 300 })); window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); return { n, busy: window.STRATA_BENCH.made.busy }; });
  await H.waitForFunction(() => window.STRATA_BENCH.boot.length >= 2 && !!document.getElementById('begin'), null, { timeout: 120000 }); await H.waitForTimeout(500);
  const h = await H.evaluate(() => ({ boots: window.STRATA_BENCH.boot.map(x => x.era), busy: window.STRATA_BENCH.made.busy, playing: document.getElementById('play').getAttribute('aria-pressed') }));
  check('during the wait the page takes nothing in, and one world is made', during.busy === 1 && h.busy === 0 && h.boots.join() === '80,0', { during, h });
  // --- an engine that cannot be started for a save's figures: the menu says so, the save is kept ---
  const old = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'old-saves', 's147-cap80.json'), 'utf8')).code;
  const E = await open('?turbo&bench', WORLD);
  await E.evaluate(c => localStorage.setItem('strata-save', c), old);
  await E.goto('about:blank'); await E.goto(FILE + '?turbo&bench'); await E.waitForSelector('#continue', { timeout: 120000 });
  await E.evaluate(() => { WebAssembly.instantiate = () => Promise.reject(new Error('refused here')); });
  await E.click('#continue'); await E.waitForFunction(() => document.getElementById('loading').hidden && (document.getElementById('titlemsg') || {}).textContent, null, { timeout: 120000 }).catch(() => {});
  const ef = await E.evaluate(c => ({ msg: (document.getElementById('titlemsg') || {}).textContent || '', title: document.getElementById('card').classList.contains('title'), kept: localStorage.getItem('strata-save') === c, world: !!(window.__strata && window.__strata.frame()) }), old);
  check('an engine that cannot start for a save is said on the title menu, and nothing is opened', ef.title && /could not be started/.test(ef.msg) && /refused here/.test(ef.msg) && !ef.world, ef);
  check('and the save is still kept as it was', ef.kept, ef);
  check('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(failed ? 'premake: ' + failed + ' FAILED' : 'premake: all pass');
  process.exit(failed ? 1 : 0);
})();
