// Page test: the trusts (item 514, the credit Update). Thesis: a law question written in
// laws.txt reaches the page by itself. Counter: a question whose answers the Laws page does not
// list cannot be put by the player, however well it bites in the engine. Synthesis: under a
// capitalist seat the Laws page must name the question and both its answers, the frame must
// carry each region's concentration, and nothing on the way may throw.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/trusts.js [shot-prefix]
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
  ok(seat && seat.includes('Pace of work'), 'a seat under capital');
  const conc = await p.evaluate(() => window.__strata.frame().r.map(r => r[24]));
  ok(conc.length > 0 && conc.every(c => typeof c === 'number' && c >= 0 && c <= 1), `every region carries its concentration, 0 to 1 (${conc.length} regions, highest ${Math.max(...conc)})`);
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(250);
  const sub = await p.$('[data-rail="realm:laws"]'); if (sub) await sub.click();
  await p.evaluate(() => { const g = document.querySelector('[data-sub-go="laws"]'); if (g) g.click(); });
  await p.waitForTimeout(600);
  const text = await p.evaluate(() => document.body.innerText);
  ok(/The trusts/i.test(text), 'the Laws page names the question, The trusts');
  ok(/Anti-trust act/i.test(text), 'and its first answer, the Anti-trust act');
  ok(/Compulsory cartels/i.test(text), 'and its second, Compulsory cartels');
  // a question the glossary knows explains itself where it is asked
  const hov = await p.evaluate(() => [...document.querySelectorAll('.lawqh .tt')].map(t => t.dataset.t));
  ok(hov.includes('a few houses') && hov.includes('bank law'), `The trusts and The banks carry their explanations (${hov.join(', ')})`);
  // each law's row says which classes are for it and which against (item 527)
  const sides = await p.$$eval('.lawrow .lawsides', xs => xs.map(x => x.textContent));
  ok(sides.length > 3 && sides.every(t => /^(for: |against: )/.test(t)), `law rows name who is for and who against (${sides.length} rows, e.g. "${sides[0]}")`);
  // a law's own words carry the glossary too: Limited liability speaks of a bank run
  const row = p.locator('.lawrow', { hasText: 'Limited liability' }).first();
  if (await row.count()) {
    await row.scrollIntoViewIfNeeded(); await row.click(); await p.waitForTimeout(500);
    const terms = await p.evaluate(() => [...document.querySelectorAll('#card .lawwin .tt')].map(t => t.dataset.t));
    ok(terms.includes('bank run'), `the Limited liability card explains a bank run on hover (${[...new Set(terms)].join(', ')})`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => { const c = document.querySelector('#card'); if (c && !c.hidden) c.hidden = true; });
  } else ok(false, 'the Laws page lists Limited liability');
  // (for the shot, the question is brought to the top of the pane)
  await p.evaluate(() => { const all = [...document.querySelectorAll('#pane *, .pane *, body *')].filter(e => e.children.length === 0 && /^The trusts$/i.test(e.textContent.trim())); if (all[0]) all[0].scrollIntoView({ block: 'start' }); });
  await p.waitForTimeout(300);
  if (shot) await p.screenshot({ path: shot + '-trusts.png' });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
