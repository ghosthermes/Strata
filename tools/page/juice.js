// Page test: juice (items 690 to 698). Thesis: effects make the game feel alive. Counter: an
// effect that fires on its own, that is the same size whatever happened, that cannot be turned
// off, or that moves the engine, is worse than none. Synthesis, each checked here: a lever throws
// more sparks the further it is turned; an idle page asks for no frames; Off and the system's
// reduced-motion setting throw no sparks; a game played with effects on and the same game with
// them off end in the same world, figure for figure.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/juice.js [shot-prefix]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';
const SHOT = process.argv[2];

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

async function open(b, hash, opts) {
  const p = await (await b.newContext(Object.assign({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: SHOT ? 2 : 1 }, opts || {}))).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE + (hash || ''));
  await p.waitForSelector('#begin', { timeout: 60000 });
  if (!hash) { await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500); }
  await p.click('#begin'); await p.waitForTimeout(800);
  return { p, errs };
}
// press the lever button `j` steps from the one pressed now, on the first lever with room; read the sparks it threw
// (a lever just turned is held for some months, so the second press names the first to leave it be)
const press = (p, steps, not) => p.evaluate(async ([steps, not]) => {
  const S = window.__strata;
  for (const lv of document.querySelectorAll('.lever')) {
    if (!lv.getBoundingClientRect().width || lv.dataset.lever === not) continue;
    const bs = [...lv.querySelectorAll('.steps button')], at = bs.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    const to = [bs[at + steps], bs[at - steps]].find(b => b && !b.disabled); if (at < 0 || !to) continue;
    const name = lv.dataset.lever, before = S.juice().sparks, levers = S.juice().levers;
    to.click();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const j = S.juice();
    return { name, thrown: j.sparks - before, answered: j.levers - levers, last: j.lastLever };
  }
  return null;
}, [steps, not || '']);
const leverPage = async p => { for (const sub of ['overview', 'budget', 'market', 'classes', 'war', 'laws']) { await p.evaluate(s => strataPanel.open('realm', s), sub); await p.waitForTimeout(300); if (await p.locator('.lever .steps button:not([disabled]):visible').count()) return sub; } return ''; };

(async () => {
  const b = await chromium.launch();
  const { p, errs } = await open(b);
  const hash = await p.evaluate(() => location.hash);
  ok(await p.evaluate(() => !!window.__strata.juice && window.__strata.juice().lvl === 2), 'effects are on at Full for a new player');
  ok(await p.evaluate(() => !window.__strata.juice().running && !document.getElementById('juice')), 'a fresh game has thrown nothing: no canvas yet, no frame asked for');

  // 691: a lever, one step and then two
  await leverPage(p);
  const one = await press(p, 1);
  ok(one && one.answered === 1 && one.last.rattled && one.thrown === 0, 'one step of a lever rattles its strip and throws no particles' + (one ? ` (${one.name}: ${one.last.amp} px, ${one.last.shakes} times)` : ': no lever found'));
  if (SHOT) { await p.waitForTimeout(120); await p.screenshot({ path: SHOT + '-lever.png' }); }
  // 698: the lever's ratchet is one of four sizes, and the sizes differ
  ok(await p.evaluate(() => /^ratchet_[1-4]$/.test(window.__strata.juice().lastSound)), 'the lever asked for a ratchet of its size (' + await p.evaluate(() => window.__strata.juice().lastSound) + ')');
  ok(await p.evaluate(() => { const I = StrataSound.INSTR; return ['coin_in_', 'coin_out_', 'ratchet_'].every(k => I[k + 4].steps.length === 4 && I[k + 1].steps.length === 1 && I[k + 1].family === 'ui'); }), 'coins and ratchets come in four sizes, on the interface bus');
  await p.waitForTimeout(2500);
  const two = await press(p, 2, one && one.name);
  // (a world whose other levers have no room for two steps says so; the window's check below covers size as well)
  if (!two) console.log('--   no second lever with room for two steps in this world');
  else ok(one && two.last.amp >= one.last.amp && two.last.shakes > one.last.shakes, `two steps rattle wider and longer than one (${two.last.amp} px ${two.last.shakes} times against ${one.last.amp} px ${one.last.shakes} times)`);
  await p.waitForTimeout(2500);
  ok(await p.evaluate(() => { const j = window.__strata.juice(); return !j.running && j.alive === 0 && j.rolling === 0; }), 'when the sparks are spent the canvas asks for no more frames');

  // 696: the setting
  await p.click('#menubtn'); await p.waitForTimeout(300); await p.click('#m-view'); await p.waitForTimeout(300);
  ok(await p.locator('#vw-juice [data-juice]').count() === 3, 'the View card has Effects: Full, Soft, Off');
  await p.click('#vw-juice [data-juice="1"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => window.__strata.juice().k < 0.5 && localStorage.getItem('strata-juice') === '1'), 'Soft is under half, and kept');
  if (SHOT) await p.screenshot({ path: SHOT + '-setting.png' });
  await p.click('#vw-juice [data-juice="0"]'); await p.waitForTimeout(200);
  await p.click('#vw-back'); await p.waitForTimeout(300);
  await leverPage(p);
  const off = await press(p, 1);
  ok(!!off, 'a lever was there to press');
  ok(!off || (off.thrown === 0 && off.answered === 0), 'Off: a lever does nothing');

  // the engine is untouched: thirty months with effects off here, the same thirty with them on in a second page
  const play = pg => pg.evaluate(() => { const S = window.__strata; for (let m = 0; m < 30; m++) { S.month(); const c = document.getElementById('card'); if (c && !c.hidden) { const g = c.querySelector('#goon2, #goon, [data-opt]'); if (g) g.click(); } } return S.state(); });
  const A = await open(b, hash), B = await open(b, hash);
  await B.p.evaluate(() => window.__strata.juiceSet(0));
  const sa = await play(A.p), sb = await play(B.p);
  const ja = await A.p.evaluate(() => window.__strata.juice());
  ok(sa === sb && sa.length > 1000, `thirty months with effects on and off end in the same world (${sa.length} characters of state)`);
  // 697: with a page of figures open through those months, its figures tinted as they moved
  console.log(`--   figures tinted inside the open page: ${ja.page}`);
  ok(ja.tints + ja.map + ja.sparks > 0, `and the game with effects on did answer (${ja.tints} figures inked, ${ja.rolls} rolled, ${ja.sparks} chips, ${ja.map} cells lit on the map)`);
  ok(await B.p.evaluate(() => { const j = window.__strata.juice(); return j.tints + j.map + j.sparks + j.rolls === 0; }), 'with effects off it threw none');
  if (SHOT) {
    // the windows, for the stills: a war's end as the page shows it, and a year's card
    await A.p.evaluate(() => { const S = window.__strata; for (let q = 0; q < 64 && !(S.frame().wars || []).some(w => w.mine); q++) S.declare(q); });
  }
  // 694: a window's effect follows its size, on a war's end card as the page shows it
  await A.p.evaluate(() => { const S = window.__strata; for (let q = 0; q < 64 && !(S.frame().wars || []).some(w => w.mine); q++) S.declare(q); });
  if (await A.p.evaluate(() => window.__strata.warEnd())) {
    await A.p.waitForTimeout(300);
    const [small, big] = await A.p.evaluate(() => [window.__strata.juiceWindow('lost', 0.2), window.__strata.juiceWindow('won', 1)]);
    ok(small > 0 && big > small * 2, `a window throws by the size of what happened (${small} for a small loss, ${big} for a great win)`);
    ok(await A.p.evaluate(() => { const g = document.querySelector('#card #goon2'); const r = g.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === g; }), 'the sparks lie over the window and its buttons still take the click');
    ok(await A.p.evaluate(() => { const c = document.getElementById('juice'); return c && getComputedStyle(c).pointerEvents === 'none' && c.getAttribute('aria-hidden') === 'true'; }), 'the canvas takes no clicks and is hidden from readers');
    if (SHOT) { await A.p.waitForTimeout(650); await A.p.screenshot({ path: SHOT + '-warend.png' }); }
  } else console.log('--   no realm would take a war from her in this world');

  // reduced motion: nothing moves
  const R = await open(b, hash, { reducedMotion: 'reduce' });
  await leverPage(R.p);
  const still = await press(R.p, 2);
  await R.p.evaluate(() => { for (let m = 0; m < 14; m++) window.__strata.month(); });
  const jr = await R.p.evaluate(() => window.__strata.juice());
  ok(jr.still && jr.sparks === 0 && jr.map === 0 && jr.rolls === 0 && !jr.running && (!still || (still.thrown === 0 && !still.last.rattled)), `reduced motion: no chips, no rolling, no rattle, no cells lit; glow and ink alone (${jr.tints} figures inked)`);

  for (const e of [errs, A.errs, B.errs, R.errs]) ok(e.length === 0, 'no page errors' + (e.length ? ': ' + e[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
