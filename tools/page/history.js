// Page test, 0.118.0 (item 424): a history that opens, after the outside QA report of 5 Dec 2026
// ("let me click the historical events and inspect the economic and social conditions that
// produced them"). Run after `cargo run --release --bin strata -- game`:   node tools/page/history.js
// Checks: a line of the story on the start card opens onto its region's figures, the year before
// and that year, and closes again; a legend line opens by pointer and by key and stays open as
// the month turns; a game loaded from its save code opens the same line onto the same figures.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
const broken = t => /NaN|undefined|Infinity|null/.test(t);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 60000 });
  const li = await p.$('#card .story [data-ev]');
  check('the story on the start card has lines that open', !!li, null);
  if (li) {
    await li.click(); await p.waitForTimeout(200);
    const t = await p.$$eval('#card .story .legfig tr', xs => xs.map(x => x.textContent));
    check('a story line opens onto its region, the year before and that year (' + (t.length - 1) + ' rows)', t.length === 8 && !t.some(broken), t);
    await (await p.$('#card .story [data-ev][aria-expanded="true"]')).click(); await p.waitForTimeout(200);
    check('and closes again', (await p.$$('#card .story .legfig')).length === 0, null);
  }
  await p.click('#begin'); await p.waitForTimeout(500);
  await p.evaluate(() => { const t = [...document.querySelectorAll('button, [role=tab]')].find(x => /legend/i.test(x.textContent)); if (t) t.click(); });
  await p.waitForTimeout(800);
  const first = await p.$('#events [data-ev]');
  // (item 355) a chronicle: each year stands once in the margin, at the first line under it
  const yrs = await p.$$eval('#events li .y', xs => xs.map(x => x.textContent.trim()).filter(Boolean));
  check('each year is written once in the margin', yrs.length > 0 && new Set(yrs).size === yrs.length, yrs.slice(0, 12));
  check('legend lines open', !!first, null);
  const k = first && await first.getAttribute('data-ev');
  // (by its year: a word in the line may be a term, and a term opens its own entry instead)
  if (first) await (await first.$('.y')).click(); await p.waitForTimeout(200);
  const open = () => p.$$eval('#events [data-ev="' + k + '"] .legfig', xs => xs.map(x => x.textContent));
  const a = await open();
  check('a legend line opens by pointer', a.length === 1 && !broken(a[0]), a);
  await p.evaluate(() => __strata.month()); await p.waitForTimeout(300);
  check('and stays open as the month turns', (await open()).length === 1, null);
  await p.focus('#events [data-ev="' + k + '"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  check('Enter closes it', (await open()).length === 0, null);
  await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  const before = await open();
  check('and opens it again', before.length === 1, null);
  await p.click('#savebtn'); await p.waitForTimeout(200);
  const code = await p.$eval('#savecode', t => t.value);
  await p.fill('#savecode', code); await p.click('#saveload'); await p.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const g = document.querySelector('#goon'); if (g) g.click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const t = [...document.querySelectorAll('button, [role=tab]')].find(x => /legend/i.test(x.textContent)); if (t) t.click(); });
  await p.waitForTimeout(300);
  const again = await p.$('#events [data-ev="' + k + '"]');
  if (again && !(await open()).length) { await (await again.$('.y')).click(); await p.waitForTimeout(200); }
  const after = await open();
  check('loaded from its save code, the same line opens onto the same figures', after.length === 1 && after[0] === before[0], [before, after]);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
