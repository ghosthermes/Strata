// Page test, item 658: the word said where a seat is chosen is the word its page opens on.
// On 22 Dec 2026 the start card called the seat offered first "A calm seat, a good place to
// learn" and the realm's page then opened on a rupture meter reading Tense or Breaking, in
// seven of ten worlds: the card measured hunger, unrest and strain, the meter how near the
// order's sharpest contradiction stands to its limit. Checks, over a few worlds: the seat
// offered first is calm on the card and Calm on the meter; and for other seats of the same
// world the card's word is the meter's word (item 1095: until then the card could be the more
// alarmed of the two). A calm seat with high want is not called a good place to learn.
//   node tools/page/calmseat.js
const path = require('path');
const { chromium } = require('playwright');
const FILE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const CARD = ['A calm seat', 'A tense seat', 'A seat on the edge'], METER = ['Calm', 'Tense', 'Breaking'];
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const read = async (p) => {
    const [lead, tag] = await p.$eval('#card .hard', x => [x.querySelector('b').textContent, x.querySelector('.muted').textContent]);
    const card = tag === 'but the seat is calm' ? CARD[0] : lead; // (a figure at its red mark is said first)
    await p.click('#begin'); await p.waitForTimeout(400);
    await p.evaluate(() => { const c = document.querySelector('#card'); if (!c.hidden) c.hidden = true; });
    const meter = await p.evaluate(() => { const m = document.querySelector('.side').innerText.match(/Risk of a crisis\s*\n\s*(\w+)/); return m && m[1]; });
    return [CARD.indexOf(card), METER.indexOf(meter), card, meter];
  };
  for (const w of [11, 4469, 6963]) {
    let p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto(FILE + '#world=' + w + '&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(200);
    let r = await read(p);
    check('world ' + w + ': the seat offered first is calm on the card and on the meter', r[0] === 0 && r[1] === 0, r);
    await p.close();
    // three seats further round the same world
    p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto(FILE + '#world=' + w + '&era=80'); await p.waitForSelector('#begin', { timeout: 120000 });
    for (let k = 0; k < 3; k++) { await p.click('#card button:has-text("▶")'); await p.waitForTimeout(700); }
    r = await read(p);
    check('world ' + w + ': another seat has the same word on the card and on the meter', r[0] >= 0 && r[0] === r[1], r);
    await p.close();
  }
  // ---- seats in want or in anger whose order is far from its limits: calm on both, and the trouble is named
  // (looked for, not pinned: each change of balance moves which seat it is)
  for (const said of [/^A calm seat but want is high$/, /^(Want|Unrest|Strain) is very high but the seat is calm$/]) {
    let r = null, at = '';
    for (const w of [4469, 6963, 11, 7, 1, 42, 101, 5]) {
      const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
      await p.goto(FILE + '#world=' + w + '&era=80'); await p.waitForSelector('#begin', { timeout: 120000 });
      for (let i = 0; i < 24 && !r; i++) {
        const got = await p.$eval('#card .hard', x => x.querySelector('b').textContent + ' ' + x.querySelector('.muted').textContent);
        if (said.test(got)) { at = got + ', world ' + w + ', ' + i + ' round'; r = await read(p); break; }
        await p.click('#card button:has-text("▶")'); await p.waitForTimeout(700);
      }
      await p.close();
      if (r) break;
    }
    check(said.source + ': such a seat is calm on the card and on the meter (' + at + ')', !!r && r[0] === 0 && r[1] === 0, r);
  }
  // ---- the top bar while a seat is chosen, and the world's line of counts
  {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto(FILE + '#world=4469&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(200);
    const bar = await p.evaluate(() => ({ clock: document.querySelector('#clock').getClientRects().length, year: document.querySelector('#year').getClientRects().length }));
    check('no clock stands on the screen while a seat is chosen, and the date does', bar.clock === 0 && bar.year > 0, bar);
    await p.keyboard.press('5'); await p.keyboard.press('Space'); await p.waitForTimeout(300);
    const st = await p.evaluate(() => [document.querySelector('#speed [aria-current]').dataset.s, document.querySelector('#clock').dataset.run]);
    check('its keys do nothing there', st[0] === '3' && st[1] === '0', st);
    const line = await p.$eval('#card .badges.world', x => x.innerText.replace(/\s+/g, ' '));
    const realms = +(line.match(/(\d+) realms/) || [])[1], parts = [...line.matchAll(/(\d+) (tributary|capitalist|communal|directorate|collapsed)/g)].map(m => +m[1]);
    check('the counts by order add up to the realms', realms > 0 && parts.reduce((a, x) => a + x, 0) === realms, line);
    await p.click('#begin'); await p.waitForTimeout(400);
    check('the clock is back once the game begins', await p.evaluate(() => document.querySelector('#clock').getClientRects().length) > 0, null);
    await p.close();
  }
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
