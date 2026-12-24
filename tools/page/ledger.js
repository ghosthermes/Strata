// Page test: the windows behind food, product and the treasury (item 491). Thesis: a tap on any
// of the three figures in the top row opens a window, as hunger and unrest do. Counter: a window
// that only repeats the tooltip is nothing gained. Synthesis: each must carry its figure, the
// rows that make it, a place to go, and buttons that lead to the page that moves it; the product
// window's regions must add up to the whole; and the clock stops while it is open and runs again
// when it shuts.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/ledger.js [shot-prefix]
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
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="80"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.evaluate(() => { const S = window.__strata; for (let m = 0; m < 14; m++) S.month(); });
  await p.waitForTimeout(400);
  const sums = await p.evaluate(() => { const F = window.__strata.frame(); const mine = F.r.filter(r => r[14]); return { cols: F.r[0].length, byRegion: mine.reduce((a, r) => a + r[19], 0), people: mine.reduce((a, r) => a + r[2], 0) }; });
  ok(sums.cols >= 20 && sums.byRegion > 0, `every region says what it makes (${Math.round(sums.byRegion)} a month across the realm)`);
  for (const [key, title, sub] of [['food store', 'Food in store', 'market'], ['total product', 'Product', 'build'], ['treasury', 'Treasury', 'budget']]) {
    await p.click(`#ticker .res[data-fig="${key}"] .v`); await p.waitForTimeout(300);
    const w = await p.evaluate(() => { const f = document.querySelector('#card .ledgerwin'); return f ? { h: f.querySelector('h2').textContent, heads: [...f.querySelectorAll('h3')].map(x => x.textContent), rows: f.querySelectorAll('.live > div').length, btns: [...f.querySelectorAll('.row [data-sub-go]')].map(x => x.dataset.subGo), fits: f.getBoundingClientRect().bottom <= innerHeight + 1 || f.scrollHeight > 0, pct: [...f.querySelectorAll('.live')].map(l => [...l.querySelectorAll('b')].map(x => x.textContent)) } : null; });
    ok(!!w && w.h.startsWith(title) && /\d/.test(w.h), `${title}: the window opens on its figure (${w && w.h})`);
    ok(!!w && w.rows >= 3 && w.heads.includes('What you can do'), `${title}: ${w && w.rows} rows under ${w && w.heads.slice(0, 2).join(' / ')}`);
    ok(!!w && w.btns.includes(sub), `${title}: a button leads to the ${sub} page`);
    if (key === 'total product' && w) {
      const shares = (w.pct[1] || []).map(x => parseInt(x, 10)).filter(x => !isNaN(x)), tot = shares.reduce((a, x) => a + x, 0);
      ok(shares.length > 0 && tot <= 101 && tot >= 60, `Product: the regions' shares come to ${tot}% of the realm (six at most are listed)`);
    }
    if (shot) await p.screenshot({ path: `${shot}-${key.replace(/ /g, '-')}.png` });
    if (key === 'food store') {
      await p.click('#card [data-figopen="hunger"]'); await p.waitForTimeout(200);
      ok(await p.locator('#card .figwin[data-fig="hunger"]').count() === 1, 'Food: the Hunger button steps to the hunger window');
      await p.click('#figclose'); await p.waitForTimeout(200);
      continue;
    }
    await p.click(`#card .row [data-sub-go="${sub}"]`); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.querySelector('#card').hidden) && await p.locator(`[data-rail="realm:${sub}"][aria-pressed="true"]`).count() === 1, `${title}: the button closes the window on the ${sub} page`);
  }
  // the clock: stopped while a window is open, running again after
  await p.keyboard.press('Space'); await p.waitForTimeout(300);
  const d0 = await p.evaluate(() => { const F = window.__strata.frame(); return F.y * 360 + F.mo * 30 + F.d; });
  await p.click('#ticker .res[data-fig="treasury"] .v'); await p.waitForTimeout(900);
  const d1 = await p.evaluate(() => { const F = window.__strata.frame(); return F.y * 360 + F.mo * 30 + F.d; });
  await p.waitForTimeout(900);
  const d2 = await p.evaluate(() => { const F = window.__strata.frame(); return F.y * 360 + F.mo * 30 + F.d; });
  ok(d2 === d1, 'the clock holds still while the window is open');
  await p.keyboard.press('Escape'); await p.waitForTimeout(1200);
  const d3 = await p.evaluate(() => { const F = window.__strata.frame(); return F.y * 360 + F.mo * 30 + F.d; });
  ok(d3 > d2, `closing it starts the clock again (${d3 - d2} days on)`);
  // item 495: a treasury in debt says who it owes and what a year of the debt costs
  const debt = await p.evaluate(() => { const F = window.__strata.frame(), c = F.seat.credit; const was = c.slice(); F.seat.treasury = -40; c[4] = 40; c[5] = 1; document.querySelector('#ticker .res[data-fig="treasury"] .v').click(); const f = document.querySelector('#card .ledgerwin'); return { was, text: f ? f.textContent : '' }; });
  ok(debt.was.length === 6 && { '-1': 60, 0: 80, 1: 40, 2: 15 }[debt.was[5]] === debt.was[4], `the frame carries the lender and the interest (bank law ${debt.was[5]}, ${debt.was[4] / 10} in 100)`);
  ok(/to the chartered bank at 4 in 100 a year/.test(debt.text), 'Treasury: a debt names its lender and its interest');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // the credit triangle, slice 1: the Product window says what the works owe and how the surplus divides
  const owe = await p.evaluate(() => { const F = window.__strata.frame(), cols = F.r[0].length; const set = () => { for (const r of window.__strata.frame().r) if (r[14]) { r[20] = 0.6; r[21] = 60; r[22] = 0.2; r[23] = 0.6; r[24] = 0.7; } }; set(); document.querySelector('#ticker .res[data-fig="total product"] .v').click(); /* (opening a window stops the clock, and a stopped clock reads the frame afresh: the figures are set again and the open window drawn again) */ set(); document.querySelector('#ticker .res[data-fig="total product"] .v').click(); const f = document.querySelector('#card .ledgerwin'); return { cols, text: f ? f.textContent : '' }; });
  ok(owe.cols >= 24, `every region carries its works' debt, rate, profit and credit tension (${owe.cols} columns)`);
  ok(owe.cols >= 25 && /a few houses hold 70% of the plant/.test(owe.text), 'Product: where capital is concentrated, how much a few houses hold (item 514)');
  ok(/The works owe the banks 60 in 100 of a year's product/.test(owe.text) && /profit of enterprise/.test(owe.text) && /interest takes 60%/.test(owe.text), 'Product: the works\' debt, the division of the surplus and the region where interest bites');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
