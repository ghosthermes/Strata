// Page test: fronts, occupation and battles (war slice W2, item 469), and the will by class
// (W3, item 470). Thesis: every war in the
// frame carries its lines and its last battles, every region says who holds it, and the map
// draws held land and the trenches without error. Counter: wars come when they come; a test
// that waits on one must not hang. Synthesis: play months until some war has lines (at most
// twenty years), then check the shapes and draw the map; a world with no war in twenty years
// says so and passes on shapes alone.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/fronts.js [shot.png]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  const got = await p.evaluate(() => {
    const S = window.__strata;
    for (let m = 0; m < 240; m++) {
      const F = S.frame();
      const w = (F.wars || []).find(w => (w.lines || []).length && (F.held_by || []).some(h => h >= 0));
      if (w) return { months: m, lines: w.lines.length, battles: (w.battles || []).length, held: F.held_by.filter(h => h >= 0).length, n: F.held_by.length, regions: F.r.length };
      S.month();
    }
    const F = S.frame(); return { months: 240, lines: 0, battles: 0, held: 0, n: (F.held_by || []).length, regions: F.r.length };
  });
  // (W3) a war of hers (she declares on the first realm that will take it): each side's will by
  // class, [kind, will, weight, dead], weights summing to one; only her own wars carry the wills
  const her = await p.evaluate(() => {
    const S = window.__strata;
    // (0.140: a declaration opens six months of crisis, and a realm far the weaker backs down
    // without a shot; she then declares on the next)
    let q = 0;
    for (let m = 0; m < 120; m++) {
      for (; q < 64 && !(S.frame().wars || []).some(w => w.mine); q++) S.declare(q);
      if (q >= 64 && !(S.frame().wars || []).some(w => w.mine)) return { none: true };
      const w = (S.frame().wars || []).find(w => w.mine && w.age >= 1);
      if (w) {
        const cl = w.sup.map(s => s[2] || []);
        return { months: m, classes: cl.map(c => c.length), wsum: cl.map(c => c.reduce((t, x) => t + x[2], 0)), dead: cl.map(c => c.reduce((t, x) => t + x[3], 0)), wills: cl.flat().every(x => x[1] >= 0 && x[1] <= 100) };
      }
      S.month();
    }
    return { none: true, late: true };
  });
  ok(got.n === got.regions, `every region says who holds it (${got.n} of ${got.regions})`);
  if (got.lines) {
    ok(got.lines >= 1 && got.held >= 1, `a war has ${got.lines} line(s) and ${got.held} region(s) held, after ${got.months} months`);
    ok(got.battles >= 1, `its last battles are in the frame (${got.battles})`);
  } else console.log('--   no region held in twenty years of this world');
  // (a world where no neighbour will take a war, or every one backs down in its crisis, says so)
  if (her.none) console.log('--   no war of hers came to be fought in this world' + (her.late ? ' within ten years' : ''));
  else if (her) {
    ok(her.classes.length === 2 && her.classes.every(n => n >= 2), `in her war (after ${her.months} more months) each side's will is given by class (${her.classes.join(' and ')} classes)`);
    ok(her.wsum.every(t => Math.abs(t - 1) < 0.02) && her.wills, `the classes' say sums to one a side (${her.wsum.map(t => t.toFixed(3)).join(', ')}), wills 0 to 100`);
    ok(her.dead.some(d => d > 0), `the dead are counted by class (${her.dead.map(d => Math.round(d)).join(' and ')})`);
  }
  await p.waitForTimeout(500);
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
