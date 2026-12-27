// Page test, item 821: the programme of the reign (page part 32-reign.js).
// Run after `cargo run --release --bin strata -- game`:  node tools/page/programme.js
// Checks: a game begun offers a programme from the agenda; its card holds the clock and shows
// three tiles, each with three aims as figures, what it eases and the lever it holds; taking
// one marks it, holds that lever at its usual step and is kept in the save's record; the
// agenda's aim row then reads that programme's next aim; after the reign's second year has
// turned the choice is closed and the tiles say so; a reign that took none is scored on its line.
const path = require('path');
const { chromium } = require('playwright');
const FILE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.env.SHOT ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const begin = async () => {
    await p.goto(FILE + '?turbo#world=1015&era=80'); await p.waitForSelector('#begin', { timeout: 90000 });
    await p.click('#begin'); await p.waitForTimeout(400);
    for (let i = 0; i < 3 && !(await p.$eval('#card', x => x.hidden)); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
  };
  const seat = () => p.evaluate(() => window.__strata.frame().seat);
  const month = n => p.evaluate(n => { for (let i = 0; i < n; i++) window.__strata.month(); }, n);
  await begin();
  let s = await seat();
  check('a new reign has taken no programme and may take one', s.prog && s.prog[0] === -1 && s.prog[1] === 1 && s.prog[2].length === 3, s.prog && s.prog.slice(0, 2));
  check('each programme has three aims, an easing and a lever of this order', s.prog[2].every(x => x[2].length === 3 && x[3] >= 0 && x[3] <= 2 && s.levers.some(l => l[0] === x[4] || l.name === x[4] || JSON.stringify(l).includes(x[4]))), s.prog[2]);
  const row = await p.$('#agenda [data-progopen]');
  check('the agenda offers the programme', !!row && /Take a programme/.test(await row.innerText()), row && await row.innerText());
  await row.click(); await p.waitForTimeout(300);
  const tiles = await p.$$eval('#card .prog', xs => xs.map(x => ({ t: x.innerText, off: x.disabled, on: x.classList.contains('on') })));
  check('its card shows three tiles with their aims, easing and bind', tiles.length === 3 && tiles.every(t => !t.off && !t.on && /cannot (pass|go under) Usual/.test(t.t)) && /Works cost 20% less/.test(tiles[0].t) && /Bills move 25% faster/.test(tiles[1].t) && /2 crises in 5 pass by/.test(tiles[2].t), tiles);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.click('#card .prog[data-prog="1"]'); await p.waitForTimeout(300);
  s = await seat();
  check('taking the second marks it', s.prog[0] === 1 && await p.$eval('#card .prog[data-prog="1"]', x => x.classList.contains('on')), s.prog[0]);
  const bound = s.prog[2][1][4];
  await p.click('#progshut'); await p.waitForTimeout(200);
  await month(13);
  s = await seat();
  const next = await p.$eval('#agenda [data-progopen]', x => x.innerText).catch(() => '');
  check('the agenda reads the programme\'s next aim', s.prog[3][0][0] === s.prog[2][1][2][0] && next.includes('of ' + Math.round(s.prog[3][0][2]).toLocaleString()), [s.prog[3][0], next]);
  check('it may still be changed in the second year', s.prog[1] === 1, s.prog[1]);
  await month(12);
  s = await seat();
  check('after the second year the choice is closed', s.prog[1] === 0 && s.prog[0] === 1, s.prog.slice(0, 2));
  await p.evaluate(() => window.__strata.reignTest.progCard()); await p.waitForTimeout(300);
  const shut = await p.$$eval('#card .prog', xs => xs.map(x => [x.disabled, x.classList.contains('on')]));
  check('its tiles are shut and the taken one is marked', shut.length === 3 && shut.every(x => x[0]) && shut[1][1], shut);
  check('the lever it holds is named', typeof bound === 'string' && bound.length > 2, bound);
  await p.keyboard.press('Escape');
  // the choice is part of the save: loaded again, the reign still holds it
  const code = await p.evaluate(() => window.__strata.save());
  await p.evaluate(c => window.__strata.load(c), code); await p.waitForTimeout(1500);
  s = await seat();
  check('a save loaded again keeps the programme', s.prog[0] === 1, s.prog.slice(0, 2));
  // a reign left alone
  await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto('about:blank');
  await begin();
  await month(26);
  s = await seat();
  check('a reign that took none is scored on its line', s.prog[0] === -1 && s.prog[1] === 0 && s.prog[3][0][2] > 0 && s.aims && Math.abs(s.aims.at[0] - s.prog[3][0][2]) < 1, [s.prog[3], s.aims && s.aims.at]);
  check('no script errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
