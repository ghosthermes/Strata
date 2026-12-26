// Page test: the world market as a board (items 710 to 714). Thesis: the Market page shows the
// world's price beside the realm's, openings with the choice that bears on each, standing by
// good, dependence both ways and the trade's account. Counter: a board worked out on the page
// can drift from the engine it reads, and an opening that never answers is a list. Synthesis:
// check the board's figures against the engine's own read-out (the lanes of trade_json and the
// seat's market), that it moves nothing, that an opening taken is kept and answers a year on,
// and that a place won among the first three is told.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/market.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=7&era=160&seat=14';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('strata-tutor', JSON.stringify({ off: true })); } catch (e) {} });
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.evaluate(() => strataPanel.open('realm', 'market')); await p.waitForTimeout(600);

  const W = await p.evaluate(() => STRATA_BENCH.worldMarket());
  ok(!!W && W.j.me >= 0 && W.j.w.length === 8 && W.j.pol.length > 3, `the engine hands over the world market (${W && W.j.pol.length} realms)`);
  const mine = W.j.pol.find(x => x[0] === W.j.me);
  // the world's price lies between the cheapest and the dearest realm, and made adds up
  ok(W.j.w.every(([pw, made], g) => { const ps = W.j.pol.filter(x => x[4][g] > 0).map(x => x[2][g]); const sum = W.j.pol.reduce((a, x) => a + x[1][g], 0); return pw >= Math.min(...ps) - 0.002 && pw <= Math.max(...ps) + 0.002 && Math.abs(sum - made) < 0.5 + 0.001 * made; }), "the world's price of each good lies between the cheapest realm's and the dearest's, and what the realms make adds up to the world's");
  // the goods table carries it
  const cells = await p.$$eval('#pane-realm table.goods.ctl td.wmw', xs => xs.map(x => +x.textContent));
  ok(cells.length === 8 && cells.every((c, g) => Math.abs(c - W.j.w[g][0]) < 0.006), 'the goods table shows the world price of all eight goods beside the realm\'s');
  // what crossed, against the lanes the map draws
  const T = await p.evaluate(() => { const t = STRATA_BENCH.trade(); const pol = STRATA_BENCH.living().per; return { l: t.l }; });
  const polOf = await p.evaluate(() => STRATA_BENCH.worldMarketRealms());
  const net = new Array(8).fill(0);
  for (const [a, bb, , q] of T.l) { const pa = polOf[a], pb = polOf[bb]; if (pa === pb) continue; if (pb === W.j.me) q.forEach((v, g) => net[g] += v); else if (pa === W.j.me) q.forEach((v, g) => net[g] -= v); }
  const xs = new Array(8).fill(0); for (const [, v] of W.j.x) v.forEach((y, g) => xs[g] += y);
  ok(net.every((v, g) => Math.abs(v - xs[g]) < 1 + 0.01 * Math.abs(v)), `what crossed the realm's borders is the sum of its lanes (${xs.map(x => Math.round(x)).join(' ')})`);
  // standing
  ok(W.stand.every(s => { const rank = W.j.pol.filter(x => x[1][s.g] > mine[1][s.g]).length + 1; return mine[1][s.g] <= 0.05 ? s.place === 0 : s.place === rank || Math.abs(s.place - rank) <= 1; }) && W.stand.every(s => s.share >= 0 && s.share <= 1), `standing is the realm's place by what it makes (${W.stand.map(s => s.place).join(' ')})`);
  ok(await p.$$eval('.wmk .wmstand .wmrow', x => x.length) === 8, 'the board ranks the realm in all eight goods');
  // openings: each is a real gap across a door that is not open, and names a choice that exists
  ok(W.openings.every(o => o.gap >= 0.15 && (o.kind === 'make' ? o.who === 'hand' : o.door > 0 && W.borders.some(x => x[0] === o.q))), `every opening is a gap of 15 in 100 or more across a door that is not open (${W.openings.length})`);
  const btns = await p.$$eval('.wmk .wmrow button[data-deal]', xs => xs.map(x => [x.dataset.deal, !!(x.dataset.border || x.dataset.lawopen || x.dataset.handopen || x.dataset.accord || x.dataset.cuopen)]));
  ok(btns.every(x => x[1]), `every opening's button is a choice the game already has (${btns.length} buttons)`);
  // the board moves nothing: the engine's figures are the same after it is drawn many times
  const before = await p.evaluate(() => JSON.stringify(STRATA_BENCH.worldMarket().j));
  await p.evaluate(() => { for (let i = 0; i < 5; i++) { strataPanel.open('realm', 'overview'); strataPanel.open('realm', 'market'); } });
  ok(before === await p.evaluate(() => JSON.stringify(STRATA_BENCH.worldMarket().j)), 'drawing the board changes nothing in the engine');
  // an opening taken is kept, and answers when a year has passed
  if (btns.length) {
    await p.click('.wmk .wmrow button[data-deal]'); await p.waitForTimeout(400);
    if (await p.evaluate(() => !document.getElementById('card').hidden)) await p.keyboard.press('Escape');
    const d = await p.evaluate(() => STRATA_BENCH.worldMarket().deals);
    ok(d.length === 1 && !d[0].done && d[0].p0 > 0, 'an opening acted on is kept with the price it was taken at');
    await p.evaluate(() => strataPanel.open('realm', 'market')); await p.waitForTimeout(300);
    ok(await p.$$eval('.wmk .wmrow.acted', x => x.length) === 1, 'and shows on the board as waiting for its answer');
    const yr = await p.evaluate(() => STRATA_BENCH.worldMarketSkip(13));
    const d2 = await p.evaluate(() => STRATA_BENCH.worldMarket().deals);
    ok(d2.length === 1 && d2[0].done > 0 && typeof d2[0].p1 === 'number' && typeof d2[0].f1 === 'number', `a year on it answers with the price and what crosses (${d2[0] && d2[0].p0} to ${d2[0] && d2[0].p1}, ${d2[0] && d2[0].f0} to ${d2[0] && d2[0].f1} a month${d2[0] && d2[0].shut ? ', door still shut' : ''}) at year ${yr}`);
  } else ok(false, 'the test world offers an opening with a button');
  // a place won among the first three is told
  const told = await p.evaluate(() => new Promise(res => { document.addEventListener('strata:standing', e => res(e.detail), { once: true }); STRATA_BENCH.worldMarketWin(); setTimeout(() => res(null), 500); }));
  ok(told && told.won && told.to >= 1 && told.to <= 3, 'a place won among the first three raises the standing event and its banner');
  const near = await p.evaluate(() => new Promise(res => { document.addEventListener('strata:standing', e => res(e.detail), { once: true }); STRATA_BENCH.worldMarketNear(); setTimeout(() => res(null), 500); }));
  ok(near && near.won && near.rung === 1 && near.rungWas === 0, 'the nearest rung, first among the realms on the borders, is told when it is won');
  ok(W.stand.every(s => !s.nb || W.borders.every(x => { const q = W.j.pol.find(y => y[0] === x[0]); return !q || q[1][s.g] <= mine[1][s.g]; })), `first on the borders means no neighbour makes more (${W.stand.filter(s => s.nb).length} goods)`);
  // it fits the docked page
  await p.evaluate(() => strataPanel.open('realm', 'market')); await p.waitForTimeout(300);
  const fit = await p.evaluate(() => { const k = document.querySelector('.wmk'), pane = document.getElementById('pane-realm'); return k.scrollWidth <= pane.clientWidth + 1 && [...k.querySelectorAll('.wmrow')].every(r => r.scrollWidth <= r.clientWidth + 1); });
  ok(fit, 'the board fits the docked page without spilling sideways');
  ok(errs.length === 0, 'no errors on the page' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  console.log(failed ? `${failed} FAILED` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
