// Page test: the councils' tendency, their woodcuts, and a commune seen from next door (items
// 780 to 782). Thesis: a council realm shows which of four tendencies its own practice adds up
// to, its questions open on cuts of its own figures, and a neighbour's row says what the engine
// does between a commune and an owning realm. Counter: a name with nothing counted behind it is
// decoration, and a line that says more than the engine does is a lie. Synthesis: check each
// tendency against the parts shown under it, that a law passed moves it, that the cuts follow
// their figures, and that a neighbour's row sets the frame's two living figures side by side.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/councils.js [window.png [neighbour.png]]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';
let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };
// take the first seat of an order on the start card
async function seat(b, order, era, name, world) {
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  if (era) { await p.click('[data-era="' + era + '"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500); }
  // (a page makes a world of its own: to sit elsewhere in the same one, type its number)
  if (world) { await p.evaluate(w => { document.getElementById('seed').value = w; document.getElementById('reseed').click(); }, world); await p.waitForTimeout(2500); await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(1500); }
  const made = await p.evaluate(() => +document.getElementById('seed').value);
  let found = false;
  for (let i = 0; i < 90 && !found; i++) { found = await p.evaluate(([o, n]) => n ? document.querySelector('#card .who b').textContent.trim() === n : document.querySelector('#card .who .chip').textContent.trim() === o, [order, name || '']); if (!found) { await p.click('#nextpol'); await p.waitForTimeout(40); } }
  if (found) { await p.click('#begin'); await p.waitForTimeout(600); await p.evaluate(() => { for (let m = 0; m < 13; m++) window.__strata.month(); }); }
  return { p, errs, found, world: made };
}
(async () => {
  const b = await chromium.launch();
  // ---- a council seat ----
  const { p, errs, found } = await seat(b, 'communists');
  ok(found, 'the start card offers a council seat');
  const T = await p.evaluate(() => STRATA_BENCH.tendency());
  ok(T && T.rows.length === 4, 'four tendencies are read');
  ok(T.rows.every(t => t.parts.length >= 3 && Math.abs(t.v - t.parts.reduce((a, x) => a + x[1], 0) / t.parts.length) < 1e-9), 'each is the mean of the parts shown under it');
  const laws = ['Charter for the planners', 'Binding plan', 'Shock brigades', 'Rotation of delegates', 'Open books', 'Free movement', 'Closed borders'];
  const have = T.rows.flatMap(t => t.parts.map(x => x[0]));
  ok(laws.every(l => have.includes(l)), 'every law it counts is a law the councils have' + (laws.every(l => have.includes(l)) ? '' : ': missing ' + laws.filter(l => !have.includes(l)).join(', ')));
  const top = T.rows.slice().sort((a, c) => c.v - a.v);
  ok(T.lead === (top[0].v >= 0.4 && top[0].v - top[1].v >= 0.05 ? top[0].k : ''), 'one leads at 40 in 100 and 5 clear, or none does (' + (T.lead || 'none') + ')');
  // the window shows it, with every part
  await p.evaluate(() => document.getElementById('who').click()); await p.waitForTimeout(400);
  const W = await p.evaluate(() => ({ head: (document.querySelector('#card .councilwin .tendency [data-tend]') || {}).dataset, bars: document.querySelectorAll('#card .councilwin .tendency .tend .meter').length, parts: document.querySelectorAll('#card .councilwin .tendency .tpart').length }));
  ok(W.head && W.head.tend === (T.lead || 'none') && W.bars === 4, 'the councils\' window names the tendency over four bars');
  ok(W.parts === T.rows.reduce((a, t) => a + t.parts.length, 0), 'and shows every part counted (' + W.parts + ')');
  if (process.argv[2]) await p.locator('#card').screenshot({ path: process.argv[2] });
  // a lever moved moves the reading: another step of plan investment moves Vanguard Doctrine
  const moved = await p.evaluate(() => { const F0 = window.__strata.frame(), k = F0.seat.levers.findIndex(l => l[0] === 'Plan investment'), b = [...document.querySelectorAll('#card .councilwin [data-k="' + k + '"][data-j]')].find(b => !b.disabled && b.getAttribute('aria-pressed') !== 'true'); if (!b) return null; const was = STRATA_BENCH.tendency().rows[0].v; b.click(); return [was, STRATA_BENCH.tendency().rows[0].v, !!document.querySelector('#card .councilwin .tendency')]; });
  if (moved) ok(moved[1] !== moved[0] && moved[2], 'plan investment moved a step moves Vanguard Doctrine (' + moved[0].toFixed(2) + ' to ' + moved[1].toFixed(2) + '), and the window reads it back');
  else console.log('--   no other step of the lever is open on this seat');
  // the year's end says when it has turned, and only then
  const turn = await p.evaluate(() => { const a = STRATA_BENCH.tendencyTurn(), c = STRATA_BENCH.tendencyTurn(); return [a, c]; });
  ok(turn[1] === '', 'a tendency that has not changed says nothing at the year\'s end');
  // the cuts follow their figures
  const Q = await p.evaluate(() => {
    const f = (n, d) => STRATA_BENCH.woodcut(n, d, 'q').match(/src="([^"]+)"/)[1], diff = (n, a, c) => f(n, a) !== f(n, c) && f(n, a) === f(n, Object.assign({}, a));
    const F = window.__strata.frame(), reg = F.seat.region;
    return { hall: diff('hall', { bench: 14, table: 6, up: true }, { bench: 9, table: 11, up: true }), hands: diff('hall', { bench: 14, table: 6, up: true }, { bench: 14, table: 6, up: false }), ring: diff('ring', { camps: 2, set: 3 }, { camps: 2, set: 8 }), camps: diff('ring', { camps: 2, set: 3 }, { camps: 5, set: 3 }),
      asked: STRATA_BENCH.wcAsk('The assembly against the cadre', reg), ringed: STRATA_BENCH.wcAsk('Ringed by enemies', reg), ring17: F.r[reg][17], none: STRATA_BENCH.wcAsk('The assembly against the cadre', 99999) };
  });
  ok(Q.hall && Q.hands, 'the hall follows the two weights and whether the assemblies would carry it');
  ok(Q.ring && Q.camps, 'the ring follows the ring and the owning realms on the border');
  ok(/class="woodcut"/.test(Q.asked) && /Of twenty heads/.test(Q.asked), 'the cadre question opens on the hall, captioned with the two weights');
  ok(Q.ring17 > 0 ? /lengths of stakes/.test(Q.ringed) : Q.ringed === '', Q.ring17 > 0 ? 'the siege question opens on the ring' : 'no ring here, so no cut of one');
  ok(Q.none === '', 'a region with no figures is not cut');
  // sister communes
  const S = await p.evaluate(() => { const F = window.__strata.frame(); return F.near.map(n => [n[1], STRATA_BENCH.besideCommune(n[0])]); });
  ok(S.every(([m, h]) => m === 2 ? /data-beside="sister"/.test(h) : h === ''), 'a council neighbour is a sister commune (' + S.filter(x => x[0] === 2).length + ' here); an owning one gets no such line');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await p.context().close();
  // ---- an owning seat beside a commune: sit in an owning realm on a commune's border ----
  let done = false;
  for (const era of [null, '160', '240']) {
    const c = await seat(b, 'communists', era);
    const who = c.found ? await c.p.evaluate(() => { const F = window.__strata.frame(), n = F.near.find(n => n[1] === 0 || n[1] === 1 || n[1] === 3); return n ? F.pn[n[0]] : ''; }) : '';
    await c.p.context().close();
    if (!who) continue;
    const o = await seat(b, '', era, who, c.world);
    const N = o.found ? await o.p.evaluate(() => { const F = window.__strata.frame(); return { t: STRATA_BENCH.tendency(), living: F.living, near: F.near.filter(n => n[1] === 2).map(n => [n[0], n[6], STRATA_BENCH.besideCommune(n[0])]), others: F.near.filter(n => n[1] !== 2).map(n => STRATA_BENCH.besideCommune(n[0])) }; }) : null;
    if (N && N.near.length) {
      ok(N.t === null, 'an owning realm has no tendency');
      for (const [q, theirs, h] of N.near) ok(h.includes('data-beside="example"') && h.includes('>' + theirs.toFixed(2) + '<') && h.includes('>' + N.living.toFixed(2) + '<') && (theirs > N.living) === /never alarmed/.test(h), 'beside commune ' + q + ': the row sets its living (' + theirs.toFixed(2) + ') against yours (' + N.living.toFixed(2) + ')' + (theirs > N.living ? ', and says a realm you rule is never alarmed' : ''));
      ok(N.others.every(h => h === ''), 'an owning neighbour gets no such row');
      await o.p.evaluate(q => window.__strata.event('war:' + q), N.near[0][0]); await o.p.waitForTimeout(300);
      ok(await o.p.locator('#card .evwin .beside').count() === 1, 'the window on that neighbour carries the same line');
      if (process.argv[3]) await o.p.locator('#card').screenshot({ path: process.argv[3] });
      ok(o.errs.length === 0, 'no page errors' + (o.errs.length ? ': ' + o.errs.join(' | ') : ''));
      done = true;
    }
    await o.p.context().close();
    if (done) break;
  }
  if (!done) console.log('--   no owning realm borders a commune in these worlds');
  await b.close();
  console.log(failed ? failed + ' failed' : 'all pass');
  process.exit(failed ? 1 : 0);
})();
