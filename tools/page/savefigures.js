// Page test, items 720 and 721: a save is replayed on the balance figures it was played on, and
// a replay that is another game says so on a card.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/savefigures.js
// Checks: a new save carries the whole sheet; saves made on 0.147 and 0.151, before the credit
// Update changed the rules, stop on the card with the older version first and stay kept; a game played on
// tried figures saves them and loads back exactly on a page that was given none; a new world
// after it is made on the sheet as written; a save whose replay differs stops on a card with the
// kept game, the replayed game and three ways on, and the kept game is not written over while
// the card stands.
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo';
const old = n => JSON.parse(fs.readFileSync(path.resolve(__dirname, 'old-saves', n + '.json'), 'utf8'));
const dec = c => JSON.parse(Buffer.from(c.replace(/^STRATA\./, ''), 'base64url').toString('utf8'));
const enc = o => 'STRATA.' + Buffer.from(JSON.stringify(o), 'utf8').toString('base64url');
// the sheet as written today, read from the engine's own file
const WRITTEN = Object.fromEntries(fs.readFileSync(path.resolve(__dirname, '../../crates/sim/data/balance.txt'), 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(l => l.includes('=')).map(l => l.split('=').map(x => x.trim())).map(([k, v]) => [k, +v]));
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const open = async (hash, save) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    if (save) { await p.goto(PAGE); await p.waitForSelector('#begin, #continue', { timeout: 120000 }); await p.evaluate(c => localStorage.setItem('strata-save', c), save); await p.goto('about:blank'); }
    await p.goto(PAGE + (hash || '')); await p.waitForSelector(save ? '#continue' : '#begin', { timeout: 120000 });
    return p;
  };
  const loaded = p => p.waitForFunction(() => document.getElementById('loading').hidden && !document.getElementById('card').classList.contains('title'), null, { timeout: 240000 }).then(() => p.waitForTimeout(300));
  const game = p => p.evaluate(() => { const F = __strata.frame(), c = document.getElementById('card'); return { y: F.y, mode: F.seat ? F.seat.mode : null, card: !c.hidden, drift: !c.hidden && !!c.querySelector('.drift') }; });
  const code = async p => { if (await p.$eval('#card', x => x.hidden)) { await p.click('#savebtn'); await p.waitForSelector('#savecode'); } const c = await p.$eval('#savecode', t => t.value); await p.click('#goon'); return c; };
  const play = async (p, ms) => { await p.click('#play'); await p.waitForTimeout(ms); await p.click('#play'); await p.waitForTimeout(300); };

  // Saves made before the first rebalance. Until the credit Update (PR 40, 23 Dec) these came
  // back through Continue as the games that were saved. That Update changed the rules, so the
  // same choices now lead elsewhere, which no sheet of figures can cure: each must stop on the
  // card, offer the version that made it first where that build rides beside this one (723),
  // and stay kept as it was. Played on from there, it still runs on its own figures.
  for (const n of ['s147-cap80', 's151-w42-240']) {
    const j = old(n), p = await open('&older=legacy/0.155.html:0.155', j.code);
    await p.click('#continue'); await loaded(p);
    const g = await game(p), ids = await p.$$eval('#card .drift .decs button', xs => xs.map(x => x.id));
    check(n + ' stops on the card under the new rules, the older version first', g.card && g.drift && ids.join() === 'drift-old,drift-on,drift-new,drift-copy', { g, ids });
    const kept = await p.evaluate(() => [localStorage.getItem('strata-save'), localStorage.getItem('strata-save-old')]);
    check(n + ' stays kept as it was, and is set aside for the older version', kept[0] === j.code && kept[1] === j.code, 0);
    await p.click('#drift-on'); await p.waitForTimeout(300);
    const d = dec(await code(p));
    check(n + ' saves again with the figures it was played on', d.bal && d.bal.custom_years_down === 25 && d.bal.closed_borders_tools === -0.2, d.bal);
    if (n === 's147-cap80') {
      // a new world after an old game is made on the sheet as written
      await p.click('#menubtn'); await p.click('#m-main'); await p.waitForSelector('#newgame'); await p.click('#newgame'); await p.waitForSelector('#begin', { timeout: 120000 });
      await p.click('#begin'); await p.waitForTimeout(300);
      const fresh = dec(await code(p));
      check('a new world after it is on the sheet as written', fresh.bal.custom_years_down === WRITTEN.custom_years_down && fresh.bal.closed_borders_tools === WRITTEN.closed_borders_tools && WRITTEN.custom_years_down !== 25, fresh.bal);
    }
    await p.context().close();
  }

  // a game played on tried figures carries them, and loads back exactly where none were given
  let p = await open('#balance=question_gap:6,custom_years_down:25');
  await p.click('#begin'); await p.waitForTimeout(300); await play(p, 2500);
  const was = await game(p), c1 = await code(p), d1 = dec(c1);
  check('a save carries the whole sheet it was played on', d1.bal && Object.keys(d1.bal).length >= 19 && d1.bal.question_gap === 6 && d1.bal.custom_years_down === 25 && d1.bal.custom_years_up === 25, d1.bal);
  await p.context().close();
  p = await open('', c1);
  await p.click('#continue'); await loaded(p);
  let g = await game(p);
  check('it loads back exactly on a page given no figures', !g.card && g.y === was.y && dec(await code(p)).k === d1.k, { g, was });
  // a current save loaded over it, in the same page, runs on its own figures again
  const plain = Object.assign({}, d1); delete plain.bal;
  await p.click('#savebtn'); await p.waitForSelector('#savecode'); await p.fill('#savecode', enc(plain)); await p.click('#saveload'); await loaded(p);
  g = await game(p);
  check('the same choices on this build\'s own figures are another game, and the card says so', g.drift, g);

  // the card: kept and replayed, three ways on, and the kept game is safe while it stands
  const rows = await p.$$eval('#card .drift .badges', xs => xs.map(x => x.textContent));
  const ids = await p.$$eval('#card .drift .decs button', xs => xs.map(x => x.id));
  check('the card shows what was kept and what replayed', rows.length === 2 && /^kept/.test(rows[0]) && /^replayed/.test(rows[1]) && /Y \d+/.test(rows[1]), rows);
  check('and offers to play on, begin anew, or copy the code', ids.join() === 'drift-on,drift-new,drift-copy', ids);
  const keptBefore = await p.evaluate(() => localStorage.getItem('strata-save'));
  await p.evaluate(() => __strata.autosave && __strata.autosave());
  check('the kept game is not written over while the card stands', (await p.evaluate(() => localStorage.getItem('strata-save'))) === keptBefore, 0);
  await p.click('#drift-on'); await p.waitForTimeout(200);
  check('Play on closes the card on the replayed game', !(await game(p)).card, 0);
  await play(p, 1500);
  check('and the game runs', (await game(p)).y >= g.y, 0);
  await p.context().close();

  // Continue with a kept line beside the save names the realm that was kept
  p = await open('', enc(Object.assign({}, d1, { k: '00000000' })));
  await p.evaluate(() => localStorage.setItem('strata-save-meta', JSON.stringify({ realm: 'Kept Realm', mode: 1, y: 99, mo: 2, d: 3, at: Date.now(), v: '0.1.0' })));
  await p.goto('about:blank'); await p.goto(PAGE); await p.waitForSelector('#continue'); await p.click('#continue'); await loaded(p);
  const kept = await p.$eval('#card .drift .badges', x => x.textContent).catch(() => '');
  check('Continue\'s card names the realm and date that were kept', /Kept Realm/.test(kept) && /Y 99/.test(kept), kept);
  await p.click('#drift-new'); await p.waitForSelector('#begin', { timeout: 120000 });
  check('New game from the card makes a new world', !!(await p.$('#begin')), 0);
  await p.context().close();

  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(failed ? failed + ' FAILED' : 'savefigures: all pass');
  process.exit(failed ? 1 : 0);
})();
