// Page test, item 868: the title menu stands on a cut through rock, one bed for each Update.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/rock.js
// Checks: a first visit has no rock; the title menu shows it, with a bed for every Update this
// version stands on and the version played on the top bed's label; a patch keeps its Update's
// bed; a label's tip names the fossil; every drawing's rows are one length; the picture holds
// still until the pointer moves, then the torch changes it, at a small cost; the calm setting
// stops the beds sliding; the menu's rows still take a press; the rock goes when a world is made.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  check('a first visit, with its world, has no rock', !(await p.evaluate(() => document.body.classList.contains('rockon'))), 0);
  // a kept game brings the title menu on the next visit
  await p.evaluate(() => { localStorage.setItem('strata-save', 'STRATA.bm90IGEgc2F2ZQ'); });
  await p.goto('about:blank'); await p.goto(PAGE); await p.waitForSelector('#continue', { timeout: 60000 }); await p.waitForTimeout(300);
  const ver = await p.$eval('#titleabout small', x => (x.textContent.match(/version ([0-9.]+)/) || [])[1]);
  const all = await p.evaluate(() => strataRock.all());
  check('every drawing has rows of one length', all.every(u => new Set(u.rows).size === 1 && u.rows.length > 4), all);
  check('the Updates are listed oldest first, each from a later version', all.every((u, i) => !i || u.v.split('.').map(Number)[1] > all[i - 1].v.split('.').map(Number)[1]), all.map(u => u.v));
  const num = v => v.split('.').map(Number), ge = (a, c) => { const x = num(a), y = num(c); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return true; };
  const want = all.filter(u => ge(ver, u.v)).map(u => u.name);
  let st = await p.evaluate(() => ({ on: document.body.classList.contains('rockon'), shown: getComputedStyle(document.getElementById('rock')).display, cv: document.querySelector('#rock canvas').width, ups: strataRock.updates(), s: strataRock.state(), tags: [...document.querySelectorAll('#rocktags .bed')].map(x => ({ t: x.textContent, cur: x.classList.contains('cur'), tip: x.getAttribute('title') || x.dataset.tip || '' })) }));
  check('the title menu stands on the rock', st.on && st.shown === 'block' && st.cv > 100, st);
  check('one bed for each Update this version stands on', st.ups.join() === want.join() && want.length >= 1, { ups: st.ups, want });
  const top = st.s.beds[0];
  check('the newest Update is the top bed, with fossils in it', top.name === want[want.length - 1] && top.cur && top.found >= 2, top);
  check('basement lies under the Updates', st.s.beds.slice(want.length).length === 3 && st.s.beds.every((x, i) => !i || x.y0 === st.s.beds[i - 1].y1), st.s.beds);
  check('the top bed\'s label says the version played', st.tags[0].cur && st.tags[0].t === top.name + ' ' + ver, st.tags);
  // the menu as later and earlier versions show it
  const as = async v => { await p.evaluate(v => strataRock.as(v), v); return p.evaluate(() => ({ ups: strataRock.updates(), tags: [...document.querySelectorAll('#rocktags .bed')].map(x => x.textContent), tip: (q => q.getAttribute('title') || '')(document.querySelector('#rocktags .bed.cur')) })); };
  let a = await as('0.200.0');
  check('0.200.0 lays Wuliuan over Fortunian', a.ups.join() === 'Fortunian,Wuliuan' && a.tags.join('|') === 'Wuliuan 0.200.0|Fortunian 0.147.0', a);
  check('a label\'s tip names the fossil and the version', /Oryctocephalus indicus, a trilobite\./.test(a.tip) && /The Wuliuan Update, Strata 0\.200\.0: banks/.test(a.tip), a.tip);
  a = await as('0.200.7');
  check('a patch keeps its Update\'s bed and shows its own number', a.ups.length === 2 && a.tags[0] === 'Wuliuan 0.200.7', a);
  a = await as('0.199.9');
  check('a version under 0.200 is Fortunian', a.ups.join() === 'Fortunian' && a.tags.join() === 'Fortunian 0.199.9', a);
  a = await as('0.300.0');
  check('a version past the last entry keeps the last bed on top', a.tags[0] === 'Wuliuan 0.300.0', a);
  await as('0.200.0');
  // (item 888) the label's tip opens in the game's own tip window, over the menu's ground, and a press locks it
  await p.hover('#rocktags .bed.cur'); await p.waitForTimeout(900);
  let tip = await p.evaluate(() => { const t = document.querySelector('.tip:not([hidden])'); if (!t) return null; const r = t.getBoundingClientRect(); return { text: t.textContent, z: +getComputedStyle(t).zIndex, over: +getComputedStyle(document.getElementById('card')).zIndex, w: r.width }; });
  check('hovering an Update\'s label opens its tip, over the menu\'s ground', !!tip && tip.z > tip.over && tip.w > 100 && /Oryctocephalus indicus/.test(tip.text) && /0\.200\.0: banks/.test(tip.text), tip);
  await p.waitForTimeout(2200);
  check('held still, the tip locks', await p.evaluate(() => !!document.querySelector('.tip.locked:not([hidden])')), 0);
  await p.keyboard.press('Escape'); await p.mouse.move(640, 700); await p.waitForTimeout(500); await p.mouse.click(640, 705); await p.waitForTimeout(300);
  // an open page holds still: nothing is painted until the pointer moves
  const n0 = (await p.evaluate(() => strataRock.state())).n; await p.waitForTimeout(700);
  const n1 = (await p.evaluate(() => strataRock.state())).n;
  check('the rock is not repainted while nothing moves', n1 === n0, { n0, n1 });
  const px = () => p.evaluate(() => { const c = document.querySelector('#rock canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lum = 0, h = 0; for (let i = 0; i < d.length; i += 4) { lum += d[i] + d[i + 1] + d[i + 2]; h = (h * 31 + d[i] + d[i + 1] * 3) | 0; } return { lum, h, at: (x, y) => 0 }; });
  const at = (x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('#rock canvas'), P = strataRock.state().P, d = c.getContext('2d').getImageData(Math.floor(x / P) - 4, Math.floor(y / P) - 4, 9, 9).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s; }, [x, y]);
  await p.mouse.move(1100, 600); await p.waitForTimeout(150);
  const far = await at(200, 100), f0 = await px();
  await p.mouse.move(200, 100); await p.waitForTimeout(150);
  const near = await at(200, 100), f1 = await px(), s1 = await p.evaluate(() => strataRock.state());
  check('the torch lights the rock under the pointer', near > far * 1.5, { far, near });
  check('and the pointer\'s move repaints it', s1.n > n1 && f1.h !== f0.h, { n: s1.n, n1 });
  check('a painting costs under 30 ms', s1.ms < 30, s1.ms);
  // the beds slide with the pointer; the calm setting stops them
  const edge = () => p.evaluate(() => { const c = document.querySelector('#rock canvas'), s = strataRock.state(), y = s.beds[0].y1, d = c.getContext('2d').getImageData(0, y - 6, c.width, 12).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) | 0; return h; });
  await p.mouse.move(60, 700); await p.waitForTimeout(150); const e0 = await edge();
  await p.mouse.move(1220, 700); await p.waitForTimeout(150); const e1 = await edge();
  check('the beds slide a little as the pointer crosses', e0 !== e1, 0);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.mouse.move(60, 700); await p.waitForTimeout(150); const c0 = await edge();
  await p.mouse.move(1220, 700); await p.waitForTimeout(150); const c1 = await edge();
  check('with reduced motion they keep their place', c0 === c1, 0);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  // the labels stay off the menu and the menu still takes a press
  const lay = await p.evaluate(() => { const m = document.querySelector('#card > div').getBoundingClientRect(); return [...document.querySelectorAll('#rocktags .bed')].every(x => x.getBoundingClientRect().right < m.left); });
  check('the labels stand clear of the menu', lay, 0);
  await p.click('#titleset'); await p.waitForSelector('#set-theme'); await p.click('#set-theme'); await p.waitForSelector('[data-pack]');
  const th = await p.evaluate(() => document.body.classList.contains('rockon'));
  check('the rock stays behind the cards the menu opens', th, th);
  const h0 = (await px()).h; await p.click('[data-pack][aria-pressed="false"]'); await p.waitForTimeout(400);
  check('a theme picked repaints the rock in its inks', (await px()).h !== h0, 0);
  await p.click('#th-back'); await p.waitForSelector('#set-back'); await p.click('#set-back'); await p.waitForSelector('#newgame');
  await p.click('#newgame'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(200);
  check('the rock goes when a world is made', !(await p.evaluate(() => document.body.classList.contains('rockon'))) && (await p.evaluate(() => getComputedStyle(document.getElementById('rock')).display)) === 'none', 0);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(failed ? 'rock.js: ' + failed + ' FAILED' : 'rock.js: all pass');
  process.exit(failed ? 1 : 0);
})();
