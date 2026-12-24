// Page test, item 863: the frame meter's long holds. With the meter off nothing is kept. On, a
// piece of the page's work that holds it 50 ms or more is kept with what was inside it, the
// longest of each kind, and the report says so in lines a player can paste. A hold made on
// purpose here (months run back to back with a page of levers open, until one beat is long)
// must be named, with its parts.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/holds.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  let failed = 0; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  await p.goto(PAGE + '?bench#world=1015&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin'); await p.waitForTimeout(500);
  // off: months go by and nothing is kept
  for (let m = 0; m < 3; m++) await p.evaluate(() => window.__strata.month());
  const off = await p.evaluate(() => window.__strata.holds());
  check(off.n === 0 && off.frames === 0 && !off.watching, 'meter off: no hold is kept and no frame is watched');
  await p.evaluate(() => window.__strata.meterSet(true));
  check(/long holds, 50 ms and over: none/.test(await p.evaluate(() => window.__strata.meter().report)), 'meter on: the report has a line for the long holds, none yet');
  // a hold made on purpose: months run back to back until a beat is long
  await p.evaluate(() => { window.strataPanel.open('realm', 'budget'); });
  let h = null;
  for (let k = 0; k < 40 && !(h && h.n); k++) { await p.evaluate(() => { for (let m = 0; m < 3; m++) window.__strata.month(); const c = document.querySelector('#card'); if (c && !c.hidden) { const b = [...c.querySelectorAll('button')].filter(e => !e.disabled && e.offsetParent && !/Leave|Abdicate|New|Load|Main menu/i.test(e.textContent))[0]; if (b) b.click(); } }); h = await p.evaluate(() => window.__strata.holds()); }
  check(h.n > 0, `a long piece of work is kept (${h.n}): ${h.list[0] || ''}`);
  check(h.list.some(l => /^(beat|page|map|globe|light) \d+/.test(l)), 'a hold is named by its kind and its length');
  check(h.list.some(l => /\(.+ \d+/.test(l)) || h.list.every(l => /^(map|globe|light|movers) /.test(l)), 'a hold of the beat or the page says what was inside it');
  const rep = await p.evaluate(() => window.__strata.meter().report);
  check(/long holds, 50 ms and over: \d+ \(/.test(rep) && /the longest of each:\n  /.test(rep), 'the report lists the longest of each kind');
  check(rep.split('\n').every(l => l.length < 400), 'no line of the report runs on');
  await p.evaluate(() => window.__strata.meterSet(false));
  const again = await p.evaluate(() => window.__strata.holds());
  check(again.n === 0 && !again.watching, 'turned off, the holds are let go');
  check(errs.length === 0, 'no script error' + (errs.length ? ' ' + JSON.stringify(errs) : ''));
  await b.close(); console.log(failed ? `holds: ${failed} FAILED` : 'holds: all pass'); process.exit(failed ? 1 : 0);
})();
