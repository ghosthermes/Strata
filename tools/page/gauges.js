// Page test: living gauges (items 735 to 739). Thesis: bars that behave like what they measure
// make the page worth watching. Counter: a gauge that moves while the game is paused breaks the
// rule that an open page holds still; one that cannot be taken away, that takes clicks, or that
// touches the engine is worse than the bar it covers. Synthesis, each checked here: every
// placement appears where its bar is and nowhere else; each can be switched off alone; a paused
// game paints the same picture twice; Effects Off and the system's reduced-motion setting give
// the page's own bars back; a game with gauges and the same game without end in the same world.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/gauges.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

async function open(b, hash, opts) {
  const p = await (await b.newContext(Object.assign({ viewport: { width: 1600, height: 900 } }, opts || {}))).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE + (hash || ''));
  await p.waitForSelector('#begin', { timeout: 60000 });
  if (!hash) { await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500); }
  await p.click('#begin'); await p.waitForTimeout(800);
  return { p, errs };
}
const keys = p => p.evaluate(() => window.__strata.gauges().live.map(l => l.key));
const pics = p => p.evaluate(() => window.__strata.gauges().live.map(l => l.key).concat([...document.querySelectorAll('canvas.jug')].map(c => c.toDataURL())));

(async () => {
  const b = await chromium.launch();
  const { p, errs } = await open(b);
  const hash = await p.evaluate(() => location.hash);
  await p.evaluate(() => { for (let m = 0; m < 3; m++) window.__strata.month(); const c = document.getElementById('card'); if (c && !c.hidden) { const g = c.querySelector('#goon2, #goon, [data-opt]'); if (g) g.click(); } });
  await p.waitForTimeout(400);
  let k = await keys(p);
  ok(k.includes('want') && k.includes('unrest'), 'the top bar carries two gauges, want and unrest (' + k.join(', ') + ')');
  ok(await p.evaluate(() => [...document.querySelectorAll('canvas.jug')].every(c => getComputedStyle(c).pointerEvents === 'none' && c.getAttribute('aria-hidden') === 'true')), 'no gauge takes a click and each is hidden from readers');
  ok(await p.evaluate(() => { const bar = document.querySelector('#ticker .res[data-fig="unrest"] > .bar'), c = bar.querySelector('canvas.jug'); return c && c.getBoundingClientRect().height <= bar.getBoundingClientRect().height + 0.5; }), "unrest's fire stays inside its bar's own height");
  ok(await p.evaluate(() => !document.querySelector('#ticker .res:not([data-fig="hunger"]):not([data-fig="unrest"]) canvas.jug')), 'the plain cells of the top bar carry none');

  await p.evaluate(() => strataPanel.open('realm', 'market')); await p.waitForTimeout(400);
  k = await keys(p);
  const goods = await p.evaluate(() => document.querySelectorAll('#pane-realm table.goods td > .gbar').length);
  ok(goods > 0 && k.filter(x => x.startsWith('mk')).length === goods, `the market: one liquid for each good's supply bar (${goods})`);
  await p.evaluate(() => window.__strata.gaugesSet('market', false)); await p.waitForTimeout(200);
  k = await keys(p);
  ok(!k.some(x => x.startsWith('mk')) && k.includes('want') && await p.evaluate(() => !document.querySelector('#pane-realm table.goods .jug-hide, #pane-realm table.goods canvas.jug')), 'one placement switched off is gone alone, and its bars are the page\'s own again');
  await p.evaluate(() => window.__strata.gaugesSet('market', true));

  await p.evaluate(() => strataPanel.open('realm', 'overview')); await p.waitForTimeout(400);
  k = await keys(p);
  ok(k.includes('tri') && await p.evaluate(() => { const c = document.querySelector('#pane-realm .risk > .riskhead > canvas.jug-mark'); return c && c.width === 46 && c.height === 40; }), 'the risk of rupture carries the triangle, and only there');

  // a paused game is a still page: after things have come to rest, two pictures a half second apart are the same
  ok(await p.evaluate(() => document.getElementById('clock').dataset.run === '0'), 'the clock is stopped');
  // (it is given up to eight seconds to settle: the triangle eases its turning to a stop, and a slow machine draws few frames a second)
  const shots = () => p.evaluate(() => [...document.querySelectorAll('canvas.jug')].map(c => [(c.closest('.meter, .res, .risk, td') || c.parentNode).className.split(' ')[0] + ':' + ((c.closest('.meter, .res') || document).querySelector('.tt, .k') || {}).textContent, c.toDataURL()]));
  let a1 = await shots(), a2 = a1, movedNames = ['never looked'];
  for (let n = 0; n < 12 && movedNames.length; n++) { await p.waitForTimeout(650); a2 = await shots(); movedNames = a1.length === a2.length ? a1.filter((x, i) => x[1] !== a2[i][1]).map(x => x[0]) : ['the set of gauges changed']; a1 = a2; }
  ok(a1.length > 2 && movedNames.length === 0, 'with the clock stopped every gauge in view has come to rest' + (movedNames.length ? ` (still moving: ${movedNames.join(', ')})` : ''));
  const f1 = await p.evaluate(() => window.__strata.gauges().frames);

  // a lever on its way
  let turned = false;
  for (const sub of ['classes', 'budget', 'build', 'causes']) { await p.evaluate(s => strataPanel.open('realm', s), sub); await p.waitForTimeout(300);
    const bs = p.locator('.lever .steps button:not([disabled]):not([aria-pressed="true"]):visible'); if (await bs.count()) { await bs.last().click(); await p.waitForTimeout(500); turned = true; break; } }
  k = await keys(p);
  if (!turned) console.log('--   no lever with room to turn in this world');
  else ok(k.some(x => x.startsWith('lv:')), 'a lever on its way carries the liquid on the stretch it has still to travel (' + k.filter(x => x.startsWith('lv:')).join(', ') + ')');

  // the wipe: once, and not twice on top of itself
  await p.evaluate(() => strataPanel.open('realm', 'build')); await p.waitForTimeout(400);
  const w = await p.evaluate(() => { const S = window.__strata, n = S.gauges().wipes, a = S.gaugeWipe('.ytile', 0.5), b = S.gaugeWipe('.ytile', 0.5); return { a, b, n: S.gauges().wipes - n }; });
  ok(w.a === true && w.b === false && w.n === 1, 'a wipe crosses a Build tile once, and a second asked for while it runs is refused');
  await p.waitForTimeout(1300);
  ok(await p.evaluate(() => !document.querySelector('.jug-shine, .jug-wipe')), 'and when it has crossed it leaves nothing behind');

  // the treasury's glass, in the slot the layout thread keeps on Books (a stand-in here if the page has none yet)
  await p.evaluate(() => { strataPanel.open('realm', 'budget'); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const add = () => { const pane = document.querySelector('#pane-realm'); if (!pane || pane.querySelector('.jglass')) return; const h = [...pane.querySelectorAll('h3')].find(x => x.offsetParent); if (!h) return;
    const d = document.createElement('div'); d.className = 'jglass'; d.dataset.glass = 'treasury'; d.dataset.v = String(Math.round(window.__strata.frame().seat.treasury)); d.dataset.cap = '300'; h.after(d); }; add(); window.__glassT = setInterval(add, 50); });
  await p.waitForTimeout(500);
  const gl = await p.evaluate(() => { const s = document.querySelector('#pane-realm .jglass'), c = s && s.querySelector('canvas.jug'), r = c && c.getBoundingClientRect(); return c ? { h: Math.round(r.height), w: Math.round(r.width), pw: Math.round(s.getBoundingClientRect().width), ch: c.height } : null; });
  ok(gl && gl.h === 92 && gl.ch === 46 && gl.w <= gl.pw && gl.w > gl.pw - 3, 'the treasury glass fills its slot on Books: 46 cells of 2 px, no wider than the column' + (gl ? ` (${gl.w} by ${gl.h})` : ''));
  await p.evaluate(() => window.__strata.gaugesSet('glass', false)); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const s = document.querySelector('#pane-realm .jglass'); return s && !s.firstChild && !s.classList.contains('jug-on'); }), 'taken out alone, it leaves the slot empty');
  await p.evaluate(() => { window.__strata.gaugesSet('glass', true); clearInterval(window.__glassT); });
  ok(!(await keys(p)).some(k => k.startsWith('fire')), 'no fire burns in a works that is not standing');
  // the fire, in the plate of the works picked on Build
  await p.evaluate(() => strataPanel.open('realm', 'build')); await p.waitForTimeout(300);
  const forge = await p.evaluate(() => { const t = [...document.querySelectorAll('.ytile[data-yard]')].find(x => x.querySelector('b') && x.querySelector('b').textContent === 'Forge'); if (t) t.click(); return !!t; });
  if (forge) { await p.waitForTimeout(500);
    const fr = await p.evaluate(() => { const s = document.querySelector('.secplate svg.pl[data-fire]'), c = s && s.parentNode.querySelector('canvas.jug'); if (!c) return null; const a = s.getBoundingClientRect(), b = c.getBoundingClientRect(); return b.left >= a.left - 0.5 && b.right <= a.right + 0.5 && b.top >= a.top - 0.5 && b.bottom <= a.bottom + 0.5 && b.width > 4; });
    ok(fr === true, "a standing Forge picked on Build burns inside its picture's firebox"); }

  // the box of contradictions on Realm (item 883)
  await p.evaluate(() => { strataPanel.open('realm', 'overview'); window.__strata.gaugesForce({ hunger: 0.6, unrest: 0.7, strain: 0.45, near: 1.4 }); }); await p.waitForTimeout(500);
  const fd = await p.evaluate(() => [...document.querySelectorAll('#pane-realm .feeding .meter')].map(m => { const bar = m.querySelector('.bar'), c = bar.querySelector('canvas.jug'), old = m.querySelector('canvas.pfx'), go = m.querySelector('.go'), sp = m.querySelector(':scope > span'), b = sp.querySelector('b'), ml = sp.querySelector('.ml'), R = e => e.getBoundingClientRect();
    return { term: (m.querySelector('.tt[data-t]') || {}).dataset.t, pct: parseFloat(bar.firstElementChild.style.width) || 0, jug: !!c, cells: c ? [c.width, c.height, Math.round(R(c).width), Math.round(R(c).height), bar.clientWidth, bar.clientHeight] : null, oldShown: !!old && getComputedStyle(old).display !== 'none',
      apart: !go || R(go).top >= R(bar).bottom - 0.5, row: (R(b).left >= R(ml).right - 0.5 || R(b).top >= R(ml).bottom - 0.5) && R(b).bottom <= R(bar).top + 0.5, inBox: R(b).right <= R(m).right + 1 && R(ml).right <= R(m).right + 1 }; }));
  const by = t => fd.find(x => x.term === t);
  ok(by('hunger').jug && by('unrest').jug && by('strain').jug, 'the box of contradictions: want, unrest and strain each carry a gauge on their bar');
  ok(fd.every(x => x.jug === (x.term === 'hunger' || x.term === 'unrest' || x.term === 'strain' || x.pct >= 2)), 'a quiet figure (under 2%) carries nothing; every other bar carries one');
  ok(fd.filter(x => x.jug).every(x => !x.oldShown && x.cells[2] === x.cells[4] && x.cells[3] === x.cells[5] && x.cells[0] === x.cells[4] && x.cells[1] === x.cells[5] && x.cells[5] >= 12), 'each gauge fills its own bar, one cell to a pixel on a bar at least 12 px tall, and the old grains under it are put away');
  ok(fd.every(x => x.apart && x.row && x.inBox), 'in each: the figure sits beside its name (or under it where the column is narrow), the bar under both, the link under the bar, all inside the box');
  const ids = await p.evaluate(() => window.__strata.gauges().live.filter(l => l.key.startsWith('fd:')).map(l => l.id));
  ok(['feed-want', 'feed-unrest', 'feed-strain'].every(i => ids.includes(i)), 'want is the liquid, unrest the fire, strain the plasma (' + [...new Set(ids)].join(', ') + ')');
  ok(['feed-clarity', 'feed-organisation'].every(i => ids.includes(i)), "the exploited's clarity and organisation each have a material of their own");
  const twoPics = lv => p.evaluate(async lv => { window.__strata.gaugesForce({ hunger: 0.6, unrest: 0.7, strain: 0.45, near: 1.4, clarity: lv, organisation: lv }); await new Promise(r => setTimeout(r, 1200)); const pic = t => [...document.querySelectorAll('#pane-realm .feeding .meter')].find(m => m.querySelector('.tt[data-t="' + t + '"]')).querySelector('canvas.jug'); const read = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = Math.round(c.width * lv) - 2; let rows = []; for (let y = 0; y < c.height; y++) { let s = 0; for (let x = 2; x < n; x++) s += d[(y * c.width + x) * 4] + d[(y * c.width + x) * 4 + 1] + d[(y * c.width + x) * 4 + 2]; rows.push(s / Math.max(1, n - 2) / 3); } return rows; }; return { c: read(pic('clarity')), o: read(pic('organisation')), same: pic('clarity').toDataURL() === pic('organisation').toDataURL() }; }, lv);
  const lo = await twoPics(0.3), hi = await twoPics(0.9), peak = r => Math.max(...r.slice(1).map((v, i) => Math.abs(v - r[i])));   // (the hardest step from one row to the next: the edge of the light)
  ok(!lo.same && !hi.same, 'at the same level the two do not draw the same picture');
  ok(peak(hi.c) > peak(lo.c) * 1.3, `clarity's light is harder at 0.9 than at 0.3 (its hardest edge is ${peak(lo.c).toFixed(0)} then ${peak(hi.c).toFixed(0)})`);
  await p.evaluate(() => window.__strata.gaugesForce({ hunger: 0.6, unrest: 0.7, strain: 0.45, near: 1.4 }));
  const arcPic = () => p.evaluate(() => { const m = [...document.querySelectorAll('#pane-realm .feeding .meter')].find(m => m.querySelector('.tt[data-t="strain"]')); return m.querySelector('canvas.jug').toDataURL(); });
  await p.keyboard.press('Space'); await p.waitForTimeout(600); const hot1 = await arcPic(); await p.waitForTimeout(500); const hot2 = await arcPic();
  ok(hot1 !== hot2, 'with the clock running, strain past the line where a crisis can break carries moving plasma');
  await p.evaluate(() => window.__strata.gaugesForce({ hunger: 0.6, unrest: 0.7, strain: 0.45, near: 0.6 })); await p.waitForTimeout(5000);
  const calm1 = await arcPic(); await p.waitForTimeout(400); const calm2 = await arcPic();
  ok(calm1 === calm2, 'under that line the same bar stands still, clock running');
  await p.keyboard.press('Space'); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__strata.gaugesSet('feed-strain', false); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const m = [...document.querySelectorAll('#pane-realm .feeding .meter')].find(m => m.querySelector('.tt[data-t="strain"]')); return !m.querySelector('canvas.jug') && document.querySelectorAll('#pane-realm .feeding canvas.jug').length >= 2; }), 'one of the box\'s placements switched off is gone alone');
  await p.evaluate(() => { window.__strata.gaugesSet('feed-strain', true); window.__strata.gaugesForce(null); });

  // Effects Off gives the page's own bars back
  await p.evaluate(() => { window.__strata.juiceSet(0); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.querySelector('canvas.jug, .jug-hide, .jug-on, .jug-quiet') && !window.__strata.gauges().running), 'Effects Off: every gauge is gone, no class is left behind and no frame is asked for');
  await p.evaluate(() => { window.__strata.juiceSet(2); window.__strata.gaugesSet('want', true); }); await p.waitForTimeout(300);
  ok((await keys(p)).includes('want'), 'and back on, they return');

  // the engine is untouched: thirty months with gauges, the same thirty with effects off
  const play = pg => pg.evaluate(() => { const S = window.__strata; for (let m = 0; m < 30; m++) { S.month(); const c = document.getElementById('card'); if (c && !c.hidden) { const g = c.querySelector('#goon2, #goon, [data-opt]'); if (g) g.click(); } } return S.state(); });
  const A = await open(b, hash), B = await open(b, hash);
  await B.p.evaluate(() => window.__strata.juiceSet(0));
  await A.p.evaluate(() => strataPanel.open('realm', 'market'));
  const sa = await play(A.p), sb = await play(B.p);
  ok(sa === sb && sa.length > 1000, `thirty months with gauges and without end in the same world (${sa.length} characters of state)`);
  ok((await A.p.evaluate(() => window.__strata.gauges().frames)) > 0 && (await B.p.evaluate(() => window.__strata.gauges().live.length)) === 0, 'and the one drew gauges while the other drew none');

  // reduced motion: the page's own bars
  const R = await open(b, hash, { reducedMotion: 'reduce' });
  await R.p.evaluate(() => { for (let m = 0; m < 3; m++) window.__strata.month(); strataPanel.open('realm', 'market'); }); await R.p.waitForTimeout(400);
  ok(await R.p.evaluate(() => !document.querySelector('canvas.jug, .jug-hide') && window.__strata.gaugeWipe('#rail', 1) === false), 'reduced motion: no gauge and no wipe, the bars as the page draws them');

  for (const e of [errs, A.errs, B.errs, R.errs]) ok(e.length === 0, 'no page errors' + (e.length ? ': ' + e[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
