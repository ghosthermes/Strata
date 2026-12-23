// Page test, item 559: a returning player continues their game without a world being made first.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/continue.js
// Checks: a first visit opens on the start card as before; with a game kept, the page opens on
// the title menu, Continue first, and the engine has made no world; Continue loads the game that
// was played, to the same day; New game makes a world and shows the start card; Load game and
// About come back to the menu; an autosave from before this build still offers Continue; a link
// to some other world opens that world; the in-game Main menu makes no world either.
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
  const shown = () => p.evaluate(() => ({ title: document.getElementById('card').classList.contains('title'), ids: [...document.querySelectorAll('#card .decs button')].map(x => x.id), world: !!(window.__strata && window.__strata.frame()) }));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  let s = await shown();
  check('a first visit opens on the start card, with its world', !s.title && s.world, s);
  await p.click('#begin'); await p.waitForTimeout(300);
  // play past a month's end, so the game is kept on the device
  await p.click('#play');
  await p.waitForFunction(() => !!localStorage.getItem('strata-save'), null, { timeout: 60000 });
  await p.waitForTimeout(600); await p.click('#play'); await p.waitForTimeout(300);
  await p.click('#menubtn'); await p.waitForTimeout(200);
  await p.click('#m-main'); await p.waitForTimeout(400);
  s = await shown();
  check('Main menu opens the title menu, Continue first', s.title && s.ids.join() === 'continue,newgame,loadgame,titlesound,titleabout', s);
  const kept = await p.evaluate(() => ({ meta: JSON.parse(localStorage.getItem('strata-save-meta')), f: (({ y, mo, d }) => ({ y, mo, d }))(__strata.frame()) }));
  check('the kept game carries its realm and date', kept.meta && kept.meta.realm && kept.meta.y === kept.f.y + 1 && kept.meta.mo === kept.f.mo, kept);
  // come back: a new page on the same device
  await p.goto('about:blank'); await p.goto(PAGE); await p.waitForSelector('#continue', { timeout: 60000 });
  s = await shown();
  check('a returning player opens on the title menu', s.title && s.ids[0] === 'continue', s);
  check('and no world was made to show it', !s.world, s);
  const badges = await p.$$eval('#continue .badge', xs => xs.map(x => x.textContent));
  check('Continue names the realm and the date', badges[0] === kept.meta.realm && /^Y \d+ · \d{2} [A-Z][a-z]{2}$/.test(badges[1]), badges);
  await p.click('#loadgame'); await p.waitForTimeout(200); await p.click('#goon'); await p.waitForTimeout(200);
  s = await shown(); check('Load game goes back to the title menu', s.title && s.ids[0] === 'continue' && !s.world, s);
  await p.click('#titleabout'); await p.waitForTimeout(200); await p.click('#goon'); await p.waitForTimeout(200);
  s = await shown(); check('About goes back to the title menu', s.title && s.ids[0] === 'continue' && !s.world, s);
  await p.click('#continue'); await p.waitForFunction(() => document.getElementById('card').hidden && document.getElementById('loading').hidden, null, { timeout: 120000 });
  const back = await p.evaluate(() => ({ f: (({ y, mo, d }) => ({ y, mo, d }))(__strata.frame()), title: document.getElementById('card').classList.contains('title'), map: document.getElementById('map').width }));
  check('Continue opens the game on the day it was kept', back.f.y === kept.f.y && back.f.mo === kept.f.mo && back.f.d === kept.f.d && !back.title && back.map > 0, { back, kept: kept.f });
  await p.click('#play'); await p.waitForTimeout(500); await p.click('#play');
  check('and it plays on', (await p.evaluate(() => __strata.frame().d + 30 * __strata.frame().mo + 360 * __strata.frame().y)) > kept.f.d + 30 * kept.f.mo + 360 * kept.f.y, 0);
  // an autosave from before this build has no line beside it: Continue is still there, its year counted
  await p.evaluate(() => { localStorage.removeItem('strata-save-meta'); });
  await p.goto('about:blank'); await p.goto(PAGE); await p.waitForSelector('#continue', { timeout: 60000 });
  const old = await p.$$eval('#continue .badge', xs => xs.map(x => x.textContent));
  check('an older autosave still offers Continue, with its year counted', old.length === 1 && /^about Y \d+$/.test(old[0]), old);
  await p.click('#newgame'); await p.waitForSelector('#begin', { timeout: 120000 });
  s = await shown();
  check('New game makes a world and shows the start card', !s.title && s.world && !!(await p.$('#resume')), s);
  await p.click('#begin'); await p.waitForTimeout(300);
  check('a new game begins from there', await p.evaluate(() => document.getElementById('card').hidden), 0);
  // a link to some other world is a friend's link: it opens that world
  await p.goto('about:blank'); await p.goto(PAGE + '#world=4242&era=80'); await p.waitForSelector('#begin', { timeout: 120000 });
  s = await shown(); check('a link to another world opens that world', !s.title && s.world && (await p.$eval('#seed', x => +x.value)) === 4242, s);
  // a broken save says so on the menu and leaves it standing
  await p.evaluate(() => { localStorage.setItem('strata-save', 'STRATA.bm90IGEgc2F2ZQ'); });
  await p.goto('about:blank'); await p.goto(PAGE); await p.waitForSelector('#continue', { timeout: 60000 });
  await p.click('#continue'); await p.waitForFunction(() => (document.getElementById('titlemsg') || {}).textContent, null, { timeout: 30000 });
  const msg = await p.$eval('#titlemsg', x => x.textContent);
  s = await shown(); check('a save that cannot be read says so on the menu', /not a Strata save code/.test(msg) && s.title && s.ids.includes('newgame'), { msg, s });
  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(failed ? failed + ' FAILED' : 'continue: all pass');
  process.exit(failed ? 1 : 0);
})();
