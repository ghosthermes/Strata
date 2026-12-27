// Page test: who leans on whom (item 718). Thesis: a realm that leans on this one has a Press
// button with its odds, and what it may be asked under it. Counter: odds on a button can drift
// from the throw behind them, and a demand on her own desk can name the wrong realm or good.
// Synthesis: press each kind of seat's button and read the engine back; put a demand to a seat
// and read its card, then refuse it and find the border shut.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/dependence.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async at => {
    const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
    await p.addInitScript(() => { try { localStorage.setItem('strata-tutor', JSON.stringify({ off: true })); } catch (e) {} });
    await p.goto(PAGE + at);
    await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(1500);
    return p;
  };
  const read = p => p.evaluate(() => { const w = STRATA_BENCH.worldMarket(); return { dp: w.j.dp, em: w.j.em, pr: w.j.pr, hx: w.j.hx, names: __strata.frame().pn }; });
  // (which seats have what moves with every change of balance: the engine is asked for one)
  const find = async kind => {
    for (const world of [7, 3, 5, 11]) for (const era of [160, 80, 240]) {
      const at = '#world=' + world + '&era=' + era, look = await open(at), n = await look.evaluate(k => STRATA_BENCH.testLeanSeat(k), kind);
      await look.context().close();
      if (n < 0) continue;
      const p = await open(at + '&seat=' + n);
      await p.click('#begin'); await p.waitForTimeout(800);
      await p.evaluate(() => strataPanel.open('realm', 'market')); await p.waitForTimeout(500);
      return p;
    }
    throw new Error('no seat fits');
  };

  // a seat somebody leans on
  const p = await find(0);
  let r = await read(p);
  const can = r.pr.filter(x => x[2] || x[3] || x[4]);
  ok(await p.$$eval('[data-lean]', x => x.length) === can.length, `each realm that may be pressed has one button (${can.length})`);
  const [q, odds, ...asks] = can[0];
  await p.click(`[data-lean="${q}"]`); await p.waitForTimeout(200);
  ok((await p.textContent(`[data-lean="${q}"]`)).includes(Math.round(100 * odds) + '%'), 'with its odds on it');
  ok(await p.$$eval('[data-press]', x => x.length) === asks.filter(Boolean).length, 'and what it may be asked, no more, under it');
  if (process.env.SHOT) { await p.evaluate(() => document.querySelector('.leanask').scrollIntoView({ block: 'center' })); await p.screenshot({ path: process.env.SHOT + '-press.png' }); }
  await p.click('[data-press]'); await p.waitForTimeout(400);
  r = await read(p);
  const shut = r.em.find(e => e[0] === q);
  ok(!r.pr.some(x => x[0] === q), 'pressed, it is not pressed again');
  ok(!shut || (shut[2] === 1 && await p.$$eval('.wmrow', x => x.filter(y => /embargo/.test(y.textContent)).length) > 0), shut ? 'it refused, and the embargo is on the board' : 'it gave way');

  // a seat that leans on another, and a demand on its desk
  const d = await find(1);
  ok(await d.evaluate(() => STRATA_BENCH.testDemand()), 'a demand is put to the seat');
  await d.waitForTimeout(900);
  const card = await d.evaluate(() => { const f = __strata.frame(); return f.seat.pending; });
  r = await read(d);
  ok(card && !/[{}]/.test(card.title + card.text) && r.names.some(n => n && card.text.includes(n)), 'its card names the realm, the share and the good');
  ok(card && card.options.length === 2 && /for 5 years/.test(JSON.stringify(card.options[1])), 'and says what refusing costs');
  if (process.env.SHOT) { await d.waitForTimeout(600); await d.screenshot({ path: process.env.SHOT + '-demand.png' }); }
  await d.evaluate(() => STRATA_BENCH.testRefuse()); await d.waitForTimeout(400);
  r = await read(d);
  ok(r.em.length > 0 && r.em.some(e => e[2] === 0), 'refused, the other realm shuts the border');
  ok(errs.length === 0, 'no errors on the page' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  console.log(failed ? `${failed} FAILED` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
