// Page test, item 930, slice 3: the law on who runs the localities, read in its own window.
// Thesis: each order is offered two answers beside its custom, and the window says what an answer
// does to the treasury before a bill is brought. Counter: the engine clears these laws where the
// balance sheet leaves tiers out (an older game), and a card that offered them there would offer
// nothing. Synthesis: read the group on a new game and with the figure at its old value.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/localities.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench&noahead';
const GROUP = 'Who runs the localities';
let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const open = async hash => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(PAGE + hash);
    await p.waitForSelector('#begin', { timeout: 120000 });
    await p.click('#begin'); await p.waitForTimeout(400);
    return p;
  };
  const laws = p => p.evaluate(g => __strata.frame().seat.laws.filter(l => l[10] === g).map(l => [l[0], l[1], l[14], l[7]]), GROUP);

  let read = 0;
  for (const hash of ['#world=7&era=160&seat=2', '#world=7&era=0&seat=2', '#world=11&era=160&seat=3']) {
    const p = await open(hash);
    const offered = await laws(p);
    ok(offered.length === 2, `the order is offered two answers (${offered.map(l => l[1]).join(', ')})`);
    ok(offered.every(l => Array.isArray(l[2]) && l[2].length === 3), 'each says what it does to the treasury');
    ok(offered.some(l => l[2][1] > 0) && offered.some(l => l[2][1] === 0), 'one sends officers of its own, the other sends none');
    await p.evaluate(() => strataPanel.open('realm', 'laws')); await p.waitForTimeout(300);
    for (const [i, name, [gain, posts, keep], stands] of offered) {
      await p.evaluate(() => { document.getElementById('card').hidden = true; });
      const at = await p.$(`#pane-realm [data-lawopen="${i}"]`);
      ok(!!at, `${name} is on the Laws page`);
      if (!at) continue;
      await at.evaluate(e => e.click()); await p.waitForTimeout(200);
      const seen = await p.evaluate(() => { const e = document.querySelector('#card .lawpay'); return e && [+e.dataset.net, e.innerText]; });
      // (a law that stands is already in the treasury's figures, so its window makes no forecast)
      if (stands) { ok(!seen, `${name} stands already, and its window makes no forecast`); continue; }
      ok(!!seen, `${name}: its window leads with the treasury`);
      if (!seen) continue;
      ok(Math.abs(seen[0] - (gain - keep)) < 0.006, `${name}: the figure is what comes in less what the posts cost (${seen[0]})`);
      read++;
      ok(/to send/.test(seen[1]) === (posts > 0), `${name}: posts are named where it has any (${posts})`);
    }
    ok(p.errs.length === 0, 'no script errors ' + JSON.stringify(p.errs.slice(0, 2)));
    await p.close();
  }
  ok(read >= 4, `${read} forecasts read over three seats`);

  const old = await open('#world=7&era=160&seat=2&balance=tier_law:0');
  ok((await laws(old)).length === 0, 'a game from before the law is not offered it');
  await b.close();
  if (failed) { console.log(failed + ' failed'); process.exit(1); }
  console.log('localities: all pass');
})();
