// Page test, 0.117.0 (item 426): lines that read the world, after the outside QA report of 5 Dec
// 2026 ("What the owners drew" was its favourite line; it asked for more). Run after
// `cargo run --release --bin strata -- game`:   node tools/page/reading.js
// Checks: the start card reads the seat's nearest limit and the danger next door; the
// contradictions box carries at most one reading, which holds still while paused (rule 388);
// every region reads cleanly against the realm; no line carries a broken figure.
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
  // a realm of several regions, so a region can be set against the rest
  for (let k = 0; k < 30 && (await p.evaluate(() => __strata.frame().r.filter(r => r[14]).length)) < 3; k++) { await p.click('#nextpol'); await p.waitForTimeout(250); }
  const card = await p.$$eval('#card .order .reading', xs => xs.map(x => x.textContent));
  check('the start card reads the seat: ' + card[0], card.length === 1 && /strain/.test(card[0]) && /arms|at war/.test(card[0]) && !broken(card[0]), card);
  check('and sets no task', card.length === 1 && !/\b(you should|you must|try to|build|raise|lower)\b/i.test(card[0]), card);
  await p.click('#begin'); await p.waitForTimeout(600);
  const box = await p.$$eval('.feeding .reading', xs => xs.map(x => x.textContent));
  check('the contradictions box carries at most one reading' + (box[0] ? ': ' + box[0] : ''), box.length <= 1 && !box.some(broken), box);
  await p.waitForTimeout(1200);
  const box2 = await p.$$eval('.feeding .reading', xs => xs.map(x => x.textContent));
  check('paused, it holds still', JSON.stringify(box) === JSON.stringify(box2), [box, box2]);
  const regs = await p.evaluate(() => __strata.frame().r.map((r, i) => [i, !!r[14], __strata.reading(i).region]));
  const said = regs.filter(x => x[2]);
  check('regions read against the realm (' + said.length + ' of ' + regs.length + ')', said.length > 0 && !said.some(x => broken(x[2])), said.slice(0, 3));
  check('your own regions are set against the rest of your realm', said.filter(x => x[1]).every(x => /the rest of your realm/.test(x[2])) && said.filter(x => !x[1]).every(x => /yours do/.test(x[2])), said.filter(x => x[1]).slice(0, 3));
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
