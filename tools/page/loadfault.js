// Page test, item 902: a load that stops partway says why and leaves the save kept.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/loadfault.js
// Raven, 23 Dec: "trying to continue my save from just now bounced me back to the main menu on
// load". Hers was the page being refreshed mid-load, but the code had a silent way to the same
// place: a fault thrown partway through a load lifted the plate on a title menu that said
// nothing. Checks: Continue opens a game just kept; with a fault forced mid-load, the title
// menu comes back with the reason on it, the kept save is not touched, nothing half-opened is
// autosaved, and Continue works again once the fault is gone.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const plateDown = () => p.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 240000 }).then(() => p.waitForTimeout(400));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 180000 });
  await p.click('#begin'); await p.waitForTimeout(300);
  await p.click('#play'); await p.waitForFunction(() => !!localStorage.getItem('strata-save'), null, { timeout: 120000 }); await p.click('#play'); await p.waitForTimeout(300);
  const was = await p.evaluate(() => __strata.frame().y);
  const again = async () => { await p.goto('about:blank'); await p.goto(PAGE); await p.waitForSelector('#continue', { timeout: 180000 }); };
  // (read on the title menu: the days lived since the month closed are kept as the page goes, item 990)
  await again(); const kept = await p.evaluate(() => localStorage.getItem('strata-save'));
  await p.click('#continue'); await plateDown();
  check('Continue opens the game just kept', await p.evaluate(y => document.getElementById('card').hidden && __strata.frame().y === y, was), 0);
  // a fault partway through: the map-mode box the load sets is gone
  await again(); await p.evaluate(() => document.getElementById('overlay').remove());
  await p.click('#continue'); await plateDown();
  const st = await p.evaluate(() => { const c = document.getElementById('card'), m = document.getElementById('titlemsg'); return { title: !c.hidden && c.classList.contains('title'), go: !!document.getElementById('continue'), msg: m ? m.textContent : '' }; });
  check('a load that stops partway comes back to the title menu with Continue on it', st.title && st.go, st);
  check('and says why, and that the save is kept', /stopped while it was loading/.test(st.msg) && /still kept/.test(st.msg), st.msg);
  check('the kept save is not touched', (await p.evaluate(() => localStorage.getItem('strata-save'))) === kept, 0);
  await p.waitForTimeout(1500);
  check('nothing half-opened is autosaved after it', (await p.evaluate(() => localStorage.getItem('strata-save'))) === kept, 0);
  await again(); await p.click('#continue'); await plateDown();
  check('with the fault gone, Continue opens it again', await p.evaluate(y => document.getElementById('card').hidden && __strata.frame().y === y, was), 0);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(failed ? failed + ' FAILED' : 'loadfault: all pass');
  process.exit(failed ? 1 : 0);
})();
