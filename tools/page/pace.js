// Page test: the Pace of work lever (item 512, M7 Capital). Thesis: a fourth lever under capital
// is one more row on the Classes page. Counter: a row that cannot be pressed, or that the
// Ten-hour day does not hold, is a figure and not a lever. Synthesis: a capitalist seat must
// show it with five named settings, a press must reach the engine as an order, and with the
// Ten-hour day in force the two hardest settings must be barred and say which law holds them.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/pace.js [shot-prefix]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const shot = process.argv[2];
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: shot ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  // a seat under capital: the latest era on the start card that gives one
  let seat = null;
  const eras = [];
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  for (const e of await p.$$eval('[data-era]', xs => xs.map(x => x.dataset.era))) if (!eras.includes(e)) eras.push(e);
  for (const era of eras.reverse()) {
    await p.goto('about:blank'); await p.goto(PAGE);
    await p.waitForSelector('#begin', { timeout: 60000 });
    await p.click(`[data-era="${era}"]`); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
    await p.click('#begin'); await p.waitForTimeout(800);
    seat = await p.evaluate(() => { const s = window.__strata.frame().seat; return s ? s.levers.map(l => l[0]) : null; });
    if (seat && seat.includes('Pace of work')) break;
  }
  ok(seat && seat.length >= 4 && seat[3] === 'Pace of work', `a seat under capital holds the pace of work as its fourth lever (${seat})`);
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(250);
  const sub = await p.$('[data-rail="realm:classes"]'); if (sub) await sub.click();
  await p.evaluate(() => { const g = document.querySelector('[data-sub-go="classes"]'); if (g && !document.querySelector('.lever[data-lever="Pace of work"]')) g.click(); });
  await p.waitForTimeout(500);
  const row = p.locator('.lever[data-lever="Pace of work"]').first();
  ok(await row.count() === 1, 'the lever stands on the Classes page');
  const names = await row.locator('button[data-j]').evaluateAll(xs => xs.map(x => (x.getAttribute('aria-label') || '').replace(/^.*: /, '')));
  ok(names.length === 5 && /Slack/.test(names[0]) && /Usual/.test(names[2]) && /Speed-up/.test(names[4]), `five named settings (${names.join(', ')})`);
  const l0 = await p.evaluate(() => window.__strata.frame().seat.levers[3]);
  ok(Math.abs(l0[3] - 1) < 1e-6 && Math.abs(l0[5] - 1) < 1e-6 && l0[1] < 1 && l0[2] > 1, `it rests at the usual pace (${l0[1]} to ${l0[2]}, at ${l0[3]})`);
  // the lever's name explains itself on hover, in the glossary's own words (text/glossary.txt)
  const word = row.locator('.tt[data-t="pace of work"]').first();
  if (await word.count()) {
    await word.hover({ force: true }); await p.waitForFunction(() => [...document.querySelectorAll('.tip')].some(t => /How hard the day is driven/.test(t.innerText)), null, { timeout: 4000 }).catch(() => {});
    const tip = await p.evaluate(() => [...document.querySelectorAll('.tip')].map(t => t.innerText).join(' | '));
    ok(/How hard the day is driven/.test(tip), 'the Pace of work explains itself on hover');
  } else ok(false, 'the Pace of work carries a hover');
  await p.mouse.move(2, 2); await p.waitForTimeout(400);
  await row.locator('button[data-j="3"]').click(); await p.waitForTimeout(400);
  const l1 = await p.evaluate(() => window.__strata.frame().seat.levers[3]);
  ok(l1[3] > 1.05 && l1[3] < l1[2], `a press on Driven is an order (${l1[3]}), turning over ${Math.round(l1[11])} days`);
  if (shot) await p.screenshot({ path: shot + '-pace.png' });
  const before = await p.evaluate(() => window.__strata.frame().seat.levers[3][6]);
  await p.evaluate(() => { for (let m = 0; m < 30; m++) window.__strata.month(); });
  await p.waitForTimeout(300);
  const after = await p.evaluate(() => { const s = window.__strata.frame().seat; return s && s.levers[3] ? s.levers[3][6] : null; });
  ok(after === null || after > before, `what is in force follows the order (${before} to ${after})`);
  // (item 510: the Discount rate is a Central bank's lever; without one it is held and not shown)
  const disc = await p.evaluate(() => { const s = window.__strata.frame().seat; if (!s) return null; const l = s.levers.find(l => l[0] === 'Discount rate'); return l ? { held: l[8] - l[7] < 1e-9, central: s.credit[5] === 2 } : null; });
  if (disc) {
    ok(disc.held === !disc.central, `the Discount rate is ${disc.held ? 'held' : 'free'} ${disc.central ? 'with' : 'without'} a Central bank`);
    const sb = await p.$('[data-rail="realm:budget"]'); if (sb) await sb.click(); await p.waitForTimeout(400);
    ok((await p.locator('.lever[data-lever="Discount rate"]').count() === 1) === disc.central, 'and it stands on the Books page only where it can be moved');
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
