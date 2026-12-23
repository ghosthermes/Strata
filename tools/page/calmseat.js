// Page test, item 658: the word said where a seat is chosen is the word its page opens on.
// On 22 Dec 2026 the start card called the seat offered first "A calm seat, a good place to
// learn" and the realm's page then opened on a rupture meter reading Tense or Breaking, in
// seven of ten worlds: the card measured hunger, unrest and strain, the meter how near the
// order's sharpest contradiction stands to its limit. Checks, over a few worlds: the seat
// offered first is calm on the card and Calm on the meter; and for other seats of the same
// world the card is never calmer than the meter.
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
    const card = await p.$eval('#card .hard b', x => x.textContent);
    await p.click('#begin'); await p.waitForTimeout(400);
    await p.evaluate(() => { const c = document.querySelector('#card'); if (!c.hidden) c.hidden = true; });
    const meter = await p.evaluate(() => { const m = document.querySelector('.side').innerText.match(/Rupture risk\s*\n\s*(\w+)/); return m && m[1]; });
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
    check('world ' + w + ': another seat is never calmer on the card than on the meter', r[0] >= 0 && r[1] >= 0 && r[0] >= r[1], r);
    await p.close();
  }
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
