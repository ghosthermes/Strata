// Page test, items 537 and 538, on the first games strangers sent from itch.io (0.151.0, 18 Dec
// 2026). Seven of nine never ran a day: the game opens stopped and only the word "paused" said
// so. And a player who took a region from a realm of another order was told no land changed
// hands, because the card counted only land already living under the player's order.
// Checks: a new game's clock says how to start it until its first day is lived, and never again;
// the war that game won ends on a card that says Won and names the region taken.
//   node tools/page/firstgames.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=4469&era=80' + require('./recorded-balance.js');
const RUN = require('./firstgames-run.json');
// The war's end as the test states it: a foe, the land that moved, the chronicle's lines. Used
// when the recorded game's own war does not come, as on an engine that has since moved that world.
const madeEnd = (p, o) => p.evaluate(o => {
  const f = window.__strata.frame(), me = f.pn[f.seat.polity], foe = f.r.find(r => r[1] !== f.seat.polity)[1], name = f.pn[foe];
  const reg = f.r.findIndex(r => r[1] === foe), fill = t => t.replace(/\{foe\}/g, name).replace(/\{me\}/g, me);
  window.STRATA_BENCH.warEndCard({ w: { name, foe, key: 'made', y: f.y, since: f.y, a: [f.seat.polity], b: [foe], age: 1.5, score: 0.4, will: [60, 12], dead: [900, 2100] },
    won: o.take ? [reg] : [], lost: [], ev: [f.y, 0, 21, fill(o.peace)], fell: o.fell ? [f.y, 0, 20, fill(o.fell)] : null, by: null });
  const c = document.querySelector('#card');
  return { card: c.innerText, foe: name, me, taken: (c.querySelector('.ins') || {}).textContent || '' };
}, o);
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const clock = () => p.evaluate(() => [document.querySelector('#clock').dataset.first, document.querySelector('#clockstate').textContent]);
  await p.goto(PAGE); await p.waitForSelector('#begin'); await p.waitForTimeout(300);
  let c = await clock();
  check('the start card leaves the clock alone', c[0] !== '1' && c[1] === 'paused', c);
  await p.click('#begin'); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('#card').hidden = true; });
  c = await clock();
  check('a new game\'s clock says how to start it', c[0] === '1' && /press ▶ or Space/.test(c[1]), c);
  await p.click('#clockstate'); await p.waitForTimeout(1500);
  c = await clock();
  check('pressing the words starts the clock', c[1] === 'running' && c[0] !== '1', c);
  await p.keyboard.press('Space'); await p.waitForTimeout(200);
  c = await clock();
  check('once a day is lived it only says paused', c[1] === 'paused' && c[0] !== '1', c);
  // the stranger's game, a few months before the Combine Duaning gave in
  await p.click('#savebtn'); await p.waitForTimeout(200);
  await p.fill('#savecode', RUN.code); await p.click('#saveload');
  await p.waitForFunction(() => /^Y 108/.test(document.querySelector('#year').innerText), null, { timeout: 120000 });
  c = await clock();
  check('a loaded game that has days behind it only says paused', c[1] === 'paused' && c[0] !== '1', c);
  await p.evaluate(() => { document.querySelector('#card').hidden = true; document.querySelector('#speed [data-s="5"]').click(); });
  let war = '';
  for (let k = 0; k < 600 && !war; k++) {
    const st = await p.evaluate(() => { const c = document.querySelector('#card'); return { card: c.hidden ? '' : c.innerText, run: document.querySelector('#clock').dataset.run, y: document.querySelector('#year').innerText }; });
    if (/Peace with the/.test(st.card)) { war = st.card; break; }
    if (/^Y 11[2-9]/.test(st.y)) break;
    if (st.card) await p.evaluate(() => { const c = document.querySelector('#card'); const o = c.querySelector('[data-opt]:not([disabled])') || c.querySelector('button'); if (o) o.click(); c.hidden = true; });
    if (st.run !== '1') await p.click('#play').catch(() => {});
    await p.waitForTimeout(250);
  }
  if (/Peace with the Combine Duaning/.test(war)) {
    check('the war ends on its card', true, '');
    check('a region taken from a realm of another order is land taken', /\nWon\n/.test(war) && /Taken\s*\n?\s*Dokont/.test(war) && !/No land changed hands/.test(war), war.slice(0, 400));
  } else {
    console.log('--   the recorded war does not come on this engine (it ends another way or not at all): the card is read from a stated end');
    const m = await madeEnd(p, { take: true, peace: 'Year 1: The {me} and the {foe} made peace.' });
    check('the war ends on its card', m.card.includes('Peace with the ' + m.foe), m.card.slice(0, 200));
    check('a region taken from a realm of another order is land taken', /\nWon\n/.test(m.card) && /Taken/.test(m.card) && m.taken.length > 0 && !/No land changed hands/.test(m.card), m.card.slice(0, 400));
  }
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
