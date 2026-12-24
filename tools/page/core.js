// Page test, item 458: the core strip. Ghosthermes, 23 Dec 2026: "yes to thin side stripes".
// Run after `cargo run --release --bin strata -- game`:
//   node tools/page/core.js
// Checks: the page receives the engine's five tensions for every region; the strip stands at the
// open window's left edge with five bands, ground at the bottom; a band's step is its layer's
// tension; the two layers that cannot break an order never take the hottest step or the triangle;
// the triangle is the engine's pick and agrees with strataCore.pick(); Legends and a shut panel
// carry no strip; a full page keeps it; the strip holds still while the figures do not change;
// a press opens the Realm page.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=7&era=160&seat=22';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
    await p.click('#begin'); await p.waitForTimeout(400);
    await p.evaluate(() => { for (let i = 0; i < 14; i++) window.__strata.month(); });
    // (Esc with nothing open brings up the menu, item 882: pressed only while a card is)
    for (let i = 0; i < 4 && await p.evaluate(() => !document.getElementById('card').hidden); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(120); }
    const wire = await p.evaluate(() => { const f = window.__strata.frame(); return { n: f.r.length, tri: f.tri }; });
    check('the page receives five tensions, a principal, five leads, five outlooks and a breaking pick for every region', wire.tri && wire.tri.length === wire.n && wire.tri.every(x => x[0].length === 5 && x[2].length === 5 && x[3].length === 5 && x[1] >= 0 && x[1] < 5 && x[4] >= 1 && x[4] <= 3 && x[0].every(v => v >= 0 && v <= 1.5)), wire.tri && wire.tri[0]);
    const strip = () => p.evaluate(() => { const c = document.getElementById('core'), s = document.getElementById('side').getBoundingClientRect(), r = c.getBoundingClientRect(); return { shown: !c.hidden && r.width > 0, cored: document.body.classList.contains('cored'), x: r.left - s.left, w: r.width, h: r.height, sh: s.height, bands: [...c.children].map(x => ({ k: +x.dataset.core, cls: x.className, y: x.getBoundingClientRect().top, name: x.dataset.tiphead || x.getAttribute('aria-label') })), html: c.innerHTML }; });
    await p.evaluate(() => strataPanel.open('realm', 'overview')); await p.waitForTimeout(300);
    const s1 = await strip();
    check('on the Realm page the strip stands at the window\'s left edge, its full height, a few pixels wide', s1.shown && s1.cored && Math.abs(s1.x) < 2 && s1.w >= 5 && s1.w <= 14 && s1.h > s1.sh * 0.95, s1);
    check('five bands, consciousness at the top and metabolism at the bottom', s1.bands.length === 5 && s1.bands.map(x => x.k).join() === '4,3,2,1,0' && s1.bands.every((x, i) => !i || x.y > s1.bands[i - 1].y) && s1.bands[0].name === 'Consciousness' && s1.bands[4].name === 'Metabolism', s1.bands);
    const read = await p.evaluate(() => { const f = window.__strata.frame(), mine = f.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0); return { c: strataCore.read(mine), pick: strataCore.pick(), mine }; });
    const step = (k, v) => Math.min(k >= 1 && k <= 3 ? 3 : 2, v >= 1 ? 3 : v >= 0.8 ? 2 : v >= 0.5 ? 1 : 0);
    check('each band\'s step is its layer\'s worst tension in the realm', s1.bands.every(x => new RegExp('\\bt' + step(x.k, read.c.t[x.k]) + '\\b').test(x.cls)), [s1.bands, read.c.t]);
    check('the two layers that cannot break an order never take the hottest step or the triangle', s1.bands.filter(x => x.k === 0 || x.k === 4).every(x => !/\bt3\b|\bpr\b/.test(x.cls)), s1.bands);
    const pr = s1.bands.filter(x => /\bpr\b/.test(x.cls));
    check('the triangle sits beside the pick the helper gives, or nowhere below the mark', read.pick ? pr.length === 1 && pr[0].k === read.pick.layer && read.pick.tension >= 0.8 : pr.length === 0, [pr, read.pick]);
    // still: the same figures, drawn again, leave the strip's nodes alone
    await p.evaluate(() => { document.querySelector('#core button').dataset.kept = '1'; strataPanel.open('realm', 'build'); }); await p.waitForTimeout(250);
    check('another page of the realm leaves the strip as it stood (rule 388)', await p.evaluate(() => document.querySelector('#core button').dataset.kept === '1'), null);
    await p.evaluate(() => strataPanel.open('realm', 'laws')); await p.waitForTimeout(300);
    const s2 = await strip();
    check('a page over the whole map keeps the strip at its left edge', s2.shown && await p.evaluate(() => document.body.classList.contains('panelfull')) && Math.abs(s2.x) < 2, s2);
    await p.evaluate(() => strataPanel.open('region')); await p.waitForTimeout(300);
    const s3 = await strip(), one = await p.evaluate(() => { const f = window.__strata.frame(); return f.seat ? f.tri[f.seat.region] : null; });
    check('the Region page shows that region\'s own five', s3.shown && s3.bands.length === 5 && (!one || s3.bands.every(x => new RegExp('\\bt' + step(x.k, one[0][x.k]) + '\\b').test(x.cls))), [s3.bands, one]);
    await p.evaluate(() => strataPanel.open('legends')); await p.waitForTimeout(250);
    const s4 = await strip();
    check('Legends carries no strip and loses no width to it', !s4.shown && !s4.cored, s4);
    await p.evaluate(() => strataPanel.open('realm', 'war')); await p.waitForTimeout(250);
    await p.click('#core button[data-core="2"]'); await p.waitForTimeout(250);
    check('a press on a band opens the Realm page', await p.evaluate(() => strataPanel.at()) === 'realm:overview', await p.evaluate(() => strataPanel.at()));
    await p.hover('#core button[data-core="3"]'); await p.waitForTimeout(700);
    const tip = await p.evaluate(() => { const t = document.querySelector('.tip:not([hidden])'); return t ? t.textContent : ''; });
    check('hover names the layer and gives its figure', /Class power/.test(tip) && /% of the way to its limit/.test(tip), tip.slice(0, 200));
    await p.evaluate(() => strataPanel.close()); await p.waitForTimeout(200);
    check('a shut panel shows no strip', !(await strip()).shown, null);
    check('no script errors', errs.length === 0, errs);
  } catch (e) { check('the run reached its end', false, String(e && e.message || e).split('\n')[0]); }
  await b.close().catch(() => {});
  console.log(failed ? failed + ' failed' : 'core: all pass');
  process.exit(failed ? 1 : 0);
})();
