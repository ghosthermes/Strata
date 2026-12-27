// Page test, items 980 and 981: the flat map's long holds on a slow machine.
// 980: the ships' ways are searched for in short turns, and must be the ways the same search finds
// in one go. 981: the light is painted less often where the frames after a painting run long, and
// only there: a machine whose frames come on time, or a screen of thirty frames a second, keeps
// the pace it had. The pace is asked with made-up frame times, so the test does not hang on the
// machine it runs on.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/turns.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
(async () => {
  const b = await chromium.launch(); let failed = 0;
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  const world = async (w, seat) => {
    const errs = []; let p = null;
    // (whether a seat's view shows ships moves with the balance: the seat asked for, else the next that does)
    for (const at of [seat, 0, 1, 2, 4, 5]) {
      if (p) await p.context().close();
      p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
      p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
      await p.goto(PAGE + '?bench#world=' + w + '&era=80&seat=' + at); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin');
      if (await p.waitForFunction(() => window.STRATA_BENCH.seaWays().left >= 0, null, { timeout: 8000, polling: 300 }).then(() => true, () => false)) break;
    }
    await p.waitForFunction(() => window.STRATA_BENCH.seaWays().left === 0, null, { timeout: 90000, polling: 300 });
    const s = await p.evaluate(() => window.STRATA_BENCH.seaWays(true));
    check(s.sailed > 0 && s.off === 0, `world ${w}: ${s.found} sea ways, ${s.sailed} to sail, all as the search made in one go finds them (${s.off} differ)`);
    check(s.turns > s.found, `world ${w}: found in ${s.turns} turns, more than one a way`);
    check(errs.length === 0, `world ${w}: no script error ` + errs.slice(0, 2).join('; '));
    return p;
  };
  const [p, q] = await Promise.all([world(1015, 3), world(77, 8)]);
  const pace = (two, beat) => p.evaluate(([two, beat]) => window.STRATA_BENCH.seaRest(two, beat, 80).wait, [two, beat]);
  check(await pace(33.4, 16.7) === 30, 'sixty frames a second, on time: the light keeps its pace');
  check(await pace(14, 7) === 30, 'a fast screen: the light keeps its pace');
  check(await pace(66.8, 33.4) === 30, 'a screen of thirty frames a second: the light keeps its pace');
  const slow = await pace(60, 16.7);
  check(slow > 100 && slow <= 120, `frames run long after each painting: the light waits longer (${slow.toFixed(0)} ms)`);
  check(await pace(30, 16.7) === 30, 'frames on time again: the light takes its pace up again');
  await q.close(); await b.close(); console.log(failed ? `turns: ${failed} FAILED` : 'turns: all pass'); process.exit(failed ? 1 : 0);
})();
