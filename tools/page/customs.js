// Page test: customs by good and trade agreements (items 715, 716). Thesis: under a trade law each
// good that crossed has five steps on the Market page, neighbours who would sign an agreement
// have a button, and the peace table and the war goals carry an open door. Counter: buttons can
// drift from the rules they stand for. Synthesis: press each and read the engine back.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/customs.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=7';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch(), errs = [];
  const seat = async (era, n) => {
    const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
    await p.addInitScript(() => { try { localStorage.setItem('strata-tutor', JSON.stringify({ off: true })); } catch (e) {} });
    await p.goto(PAGE + '&era=' + era + '&seat=' + n);
    await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(1500);
    await p.click('#begin'); await p.waitForTimeout(800);
    await p.evaluate(() => strataPanel.open('realm', 'market')); await p.waitForTimeout(500);
    return p;
  };
  const read = p => p.evaluate(() => { const w = STRATA_BENCH.worldMarket(); return { cu: w.j.cu, ac: w.j.ac, of: w.j.of, am: w.j.am }; });

  // (which seats have what moves with every change of balance: the first that fits is taken)
  const find = async (eras, fits) => {
    for (const era of eras) for (let n = 0; n < 36; n += 3) {
      const three = await Promise.all([n, n + 1, n + 2].map(k => seat(era, k).then(async p => [p, fits(await read(p))], () => [null, false])));
      const hit = three.find(x => x[1]);
      for (const [p] of three) if (p && p !== (hit && hit[0])) await p.context().close();
      if (hit) return hit[0];
    }
    throw new Error('no seat fits');
  };

  // a mercantile seat: duties and bounties
  const p = await find([80, 160, 240], r => r.cu && r.cu[0] === -2 && r.cu[1] === 2);
  let r = await read(p);
  ok(r.cu && r.cu[0] === -2 && r.cu[1] === 2, 'Mercantilism opens all five steps');
  const crossed = r.cu[2].map((_, g) => g).filter(g => r.cu[3][g] + r.cu[4][g] >= 0.5);
  ok(await p.$$eval('.cuk [data-cuopen]', x => x.length) === crossed.length, `each good that crossed has a row, and no other (${crossed.length})`);
  const g = +(await p.$eval('.cuk [data-cuopen]', x => x.dataset.cuopen));
  await p.click(`.cuk [data-cuopen="${g}"]`); await p.waitForTimeout(200);
  ok(await p.$$eval('.curow [data-customs]:not([disabled])', x => x.length) === 5, 'a row opens on its five steps');
  for (const step of [1, 0, -1, -2, 2]) {
    await p.click(`.curow [data-customs="${g},${step}"]`); await p.waitForTimeout(150);
    r = await read(p);
    ok(r.cu[2][g] === step && await p.$eval(`.curow [data-customs="${g},${step}"]`, x => x.getAttribute('aria-pressed')) === 'true', `step ${step} is set in the engine and shown`);
  }
  if (process.env.SHOT) { await p.evaluate(() => document.querySelector('.cuk').scrollIntoView({ block: 'center' })); await p.screenshot({ path: process.env.SHOT + '-customs.png' }); }

  // a seat with neighbours who would sign
  const q = await find([160, 80], r => r.cu && r.cu[0] === r.cu[1] && r.ac.length < r.am[0] && r.of.some(o => o[1].some(f => f[1] === 0 && f[3] + f[4] >= 0.5)));
  r = await read(q);
  ok(!await q.$('.cuk'), 'with no trade law there is no customs house to set');
  const offers = r.of.filter(o => o[1].some(f => f[1] === 0 && f[3] + f[4] >= 0.5)).length;
  ok(offers > 0 && await q.$$eval('.wmk .wmrow:not(.acc) > button[data-accord]:not([data-deal])', x => x.length) >= Math.min(3, offers), `each neighbour who would sign has a button (${offers})`);
  if (process.env.SHOT) { await q.evaluate(() => document.querySelector('.gi2').scrollIntoView({ block: 'center' })); await q.screenshot({ path: process.env.SHOT + '-accords.png' }); }
  const had = r.ac.map(a => a[0]);   // (a seat may inherit agreements its rulers signed)
  await q.click('.wmk .wmrow > button[data-accord]:not([data-deal])'); await q.waitForTimeout(400);
  r = await read(q);
  const made = r.ac.filter(a => !had.includes(a[0]));
  ok(made.length === 1 && made[0][3] === 0, 'pressing Sign signs it, both ways');
  const who = made[0][0];
  ok(!!await q.$(`[data-unaccord="${who}"]`), 'and the agreement stands on the board with its year and a way out');
  await q.evaluate(() => STRATA_BENCH.worldMarketSkip(6));
  await q.evaluate(() => strataPanel.open('realm', 'market')); await q.waitForTimeout(300);
  await q.click(`[data-unaccord="${who}"]`); await q.waitForTimeout(400);
  r = await read(q);
  const back = r.of.find(o => o[0] === who);
  ok(!r.ac.some(a => a[0] === who) && (!back || back[1].every(f => f[1] === 1 || f[1] === 2 || f[1] === 3)), 'broken, it is gone, and they will not sign again');

  // the open door as a war's goal
  await q.evaluate(() => { const n = __strata.frame().near[0][0]; const e = document.createElement('button'); e.dataset.declare = n; document.body.append(e); e.click(); e.remove(); });
  await q.waitForTimeout(400);
  const doors = await q.$$eval('[data-goal]', x => x.filter(y => /Open door/.test(y.textContent)).length);
  ok(doors === 1, 'an open door can be named as what a war is for');
  ok(errs.length === 0, 'no errors on the page' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  console.log(failed ? `${failed} FAILED` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
