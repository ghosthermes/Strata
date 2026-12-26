// Page test, item 268: the ledger of reigns, kept on the device across games.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/reigns.js
// Checks: a first visit has no ledger and the title menu no Your reigns; a game played writes its
// reign to the ledger when the game is kept, one row a reign however many months pass; the title
// menu then offers Your reigns with its count and best legacy; the list shows the reign's realm,
// years and legacy and makes no world; Play this world again opens that world's start card with
// the same seat; a second game in another world adds a row and leaves the first; a broken ledger
// is read as empty; Clear asks twice and then empties it.
const path = require('path');
const { chromium } = require('playwright');
const FILE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const PAGE = FILE + '?turbo';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const ledger = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('strata-reigns') || '[]'); } catch (e) { return null; } });
  const ids = () => p.$$eval('#card .decs button', xs => xs.map(x => x.id));
  // play a new game until its reign is in the ledger, then go to the title menu
  const playAndLeave = async () => {
    const n = (await ledger()).length;
    await p.click('#begin'); await p.waitForTimeout(300);
    // a reign's figures are first counted when its first year turns: play at the top speed, and
    // answer whatever stops the clock with the first answer that can be given
    await p.click('#speed [data-s="5"]'); await p.click('#play');
    const hidden = () => p.$eval('#card', x => x.hidden);
    const closeCard = async () => {
      const btns = [...await p.$$('#card [data-opt]:not([disabled])'), ...await p.$$('#card #goon'), ...await p.$$('#card .row button:not(#restart):not(#later):not([disabled])'), ...await p.$$('#card .xclose')];
      for (const bt of btns) { await bt.click().catch(() => {}); await p.waitForTimeout(120); if (await hidden()) return; }
      for (let i = 0; i < 3 && !(await hidden()); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(120); }
    };
    const deadline = Date.now() + 180000;
    while ((await ledger()).length <= n && Date.now() < deadline) {
      await p.waitForTimeout(150);
      if (!(await hidden())) await closeCard();
      if (!(await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true'))) await p.click('#play').catch(() => {});
    }
    await p.waitForTimeout(400);
    if (await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true')) await p.click('#play');
    await p.waitForTimeout(300);
    if (!(await hidden())) await closeCard();
    await p.click('#menubtn'); await p.waitForTimeout(200);
    await p.click('#m-main'); await p.waitForSelector('#continue', { timeout: 30000 });
  };
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  check('a first visit has no ledger', (await ledger()).length === 0, await ledger());
  const first = await p.evaluate(() => ({ seed: +document.getElementById('seed').value }));
  await playAndLeave();
  let L = await ledger();
  check('a game played leaves one reign in the ledger', L.length === 1 && L[0].seed === first.seed && L[0].seat >= 0 && typeof L[0].legacy === 'number' && !!L[0].as && !!L[0].realm, L);
  check('months passing wrote over the same row', L.length === 1 && L[0].to >= L[0].from, L);
  check('the title menu offers Your reigns', (await ids()).join() === 'continue,newgame,loadgame,reigns,titlecodex,titleset,titlesound,titleabout', await ids());
  const badges = await p.$$eval('#reigns .badge', xs => xs.map(x => x.textContent));
  check('with its count and best legacy', badges[0] === '1 reign' && /^best legacy [+−]?[\d,]+$/.test(badges[1]), badges);
  await p.click('#reigns'); await p.waitForSelector('[data-reign]');
  const row = await p.$eval('[data-reign]', x => x.textContent);
  check('the list names the realm, the years and the legacy', row.includes(L[0].realm) && row.includes('year ' + L[0].from) && /legacy [+−]?[\d,]+/.test(row) && row.includes('world ' + first.seed), row);
  check('the figures lead the card', /1 reign · 1 world · \d+ years ruled/.test(await p.$eval('#card .ledger', x => x.textContent)), 0);
  await p.click('#goon'); await p.waitForSelector('#continue');
  check('Back returns to the title menu', (await ids()).includes('reigns'), await ids());
  // the world again, same seat
  await p.click('#reigns'); await p.waitForSelector('[data-reigngo]'); await p.click('[data-reigngo]');
  await p.waitForSelector('#begin', { timeout: 120000 });
  const again = await p.evaluate(() => ({ seed: +document.getElementById('seed').value, seat: __strata.frame().seat.region }));
  check('Play this world again opens that world with the same seat', again.seed === L[0].seed && again.seat === L[0].seat, { again, want: L[0] });
  // a second game, in another world
  await p.goto('about:blank'); await p.goto(PAGE + '#world=4242&era=80'); await p.waitForSelector('#begin', { timeout: 120000 });
  await playAndLeave();
  const L2 = await ledger();
  check('a second world adds a row and keeps the first', L2.length === 2 && L2[0].seed === 4242 && L2[1].seed === first.seed && L2[1].k === L[0].k, L2);
  check('the menu counts both', (await p.$$eval('#reigns .badge', xs => xs[0].textContent)) === '2 reigns', 0);
  // clear asks twice
  await p.click('#reigns'); await p.waitForSelector('#ledgerclear');
  check('one row is marked best', (await p.$$eval('[data-reign] .badge', xs => xs.filter(x => x.textContent === 'best').length)) >= 1, 0);
  await p.click('#ledgerclear');
  check('Clear asks before it clears', (await ledger()).length === 2 && /for good/.test(await p.$eval('#ledgerclear', x => x.textContent)), 0);
  await p.click('#ledgerclear'); await p.waitForSelector('#continue');
  check('and then the ledger is empty and the menu has no Your reigns', (await ledger()).length === 0 && !(await ids()).includes('reigns'), await ids());
  // a ledger that cannot be read is an empty one
  await p.evaluate(() => localStorage.setItem('strata-reigns', '{not a list'));
  await p.goto('about:blank'); await p.goto(PAGE); await p.waitForSelector('#continue', { timeout: 60000 });
  check('a broken ledger is read as empty', !(await ids()).includes('reigns'), await ids());
  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(failed ? failed + ' FAILED' : 'reigns: all pass');
  process.exit(failed ? 1 : 0);
})();
