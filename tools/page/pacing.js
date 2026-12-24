// Page test, item 220: pacing on the built page. Thesis: the storyteller (page/06-story.js)
// rests five years after each stop, so the clock should stop a few times a decade. Counter: that
// promise lives in the page, and nothing played the built page to check it, so a new kind of
// card could stop the clock every year (Raven's 30 Nov note: "repetitive crisis pop-ups") or
// none could, leaving nothing to do (her 29 Nov note: "nothing to be done as a player").
// Synthesis: play each era's start for PACE_YEARS at speed 5 (as Raven plays), answer each card with its first
// choice, count the stops a decade and hold them inside the band in pacing-budget.json.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/pacing.js
// PACE_YEARS=n plays longer; PACE_OUT=file writes the counts as JSON.
// Each run is a fixed world (pacing-budget.json `runs`, item 760), so a pull request cannot fail
// by the luck of the draw; PACE_RANDOM=1 plays a random world in each era instead.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';
const BUDGET = JSON.parse(fs.readFileSync(path.join(__dirname, 'pacing-budget.json'), 'utf8'));
const YEARS = +(process.env.PACE_YEARS || BUDGET.years);

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };
const yearOf = s => +(String(s).match(/\d+/) || [NaN])[0];
const hidden = p => p.$eval('#card', c => c.hidden);

async function play(b, era, seed) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE + (seed ? '#world=' + seed + '&era=' + era : ''));
  await p.waitForSelector('#begin', { timeout: 60000 });
  const e = seed ? null : await p.$(`[data-era="${era}"]`); if (e) { await e.click(); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1200); }
  await p.click('#begin'); await p.waitForTimeout(500);
  await p.click('#speed [data-s="5"]');  // Raven plays at speed 5: a month in 60 ms
  const start = yearOf(await p.$eval('#year', x => x.textContent));
  const stops = []; let year = start, date = '', idle = false, gone = false, last = Date.now();
  const deadline = Date.now() + BUDGET.wall_ms;
  await p.click('#play');
  while (year < start + YEARS && Date.now() < deadline) {
    await p.waitForTimeout(150);
    const d = await p.$eval('#year', x => x.textContent);
    if (d !== date) { date = d; year = yearOf(d); last = Date.now(); }
    if (!(await hidden(p))) {
      const kind = await p.$eval('#card h2', h => h.textContent.trim()).catch(() => '?');
      // the year is read again now the clock is stopped: read before the card came, a stop at the
      // turn of the year was put down to the year before (PR 213's page check, world 127)
      date = await p.$eval('#year', x => x.textContent); year = yearOf(date);
      stops.push([year, kind]); last = Date.now();
      if (await p.$('#card #restart') && /gone/i.test(kind)) { gone = true; break; }
      // the first answer that can be given, else the card's own way out
      // (a dilemma's close and "Decide later" leave it blocking the clock, so they come last)
      const btns = [...await p.$$('#card [data-opt]:not([disabled])'), ...await p.$$('#card #goon'),
        ...await p.$$('#card .row button:not(#restart):not(#later):not([disabled])'), ...await p.$$('#card .xclose')];
      let closed = false;
      for (const bt of btns) { await bt.click().catch(() => {}); await p.waitForTimeout(120); if (await hidden(p)) { closed = true; break; } }
      for (let i = 0; i < 3 && !closed; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(120); closed = await hidden(p); }
    }
    const running = await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true');
    if (!running && await hidden(p)) await p.click('#play').catch(() => {});
    if (Date.now() - last > 20000) { idle = true; break; }
  }
  await p.close();
  return { era, seed, start, end: year, years: year - start, stops, idle, gone, errs };
}

(async () => {
  const b = await chromium.launch();
  const runs = [];
  const RUNS = process.env.PACE_RANDOM || !BUDGET.runs ? BUDGET.eras.map(e => [e, 0]) : BUDGET.runs;
  for (const [eraN, seed] of RUNS) {
    const era = seed ? eraN + ' world ' + seed : eraN;
    const r = await play(b, eraN, seed); runs.push(r);
    r.per_decade = r.years ? +(r.stops.length / (r.years / 10)).toFixed(2) : 0;
    const kinds = {}; for (const [, k] of r.stops) kinds[k] = (kinds[k] || 0) + 1;
    console.log(`era ${era}: years ${r.start} to ${r.end}, ${r.stops.length} stops, ${r.per_decade} a decade ${JSON.stringify(kinds)}`);
    ok(r.years >= YEARS * 0.8 || r.gone, `era ${era}: the clock ran ${r.years} of ${YEARS} years${r.gone ? ' (the realm fell)' : ''}`);
    ok(!r.idle, `era ${era}: the clock never sat still for 20 s with no card up`);
    ok(r.errs.length === 0, `era ${era}: no script errors ${r.errs.length ? JSON.stringify(r.errs.slice(0, 3)) : ''}`);
    // an ending (a reign's end, the realm gone) cannot be put off, so it is not one of a year's two stops (item 760)
    const per = {}; for (const [y, k] of r.stops) if (!/reign has ended|realm is gone/i.test(k)) per[y] = (per[y] || 0) + 1;
    const crowded = Object.keys(per).filter(y => per[y] > 2);
    ok(crowded.length === 0, `era ${era}: no year stops the clock more than twice ${crowded.length ? JSON.stringify(r.stops.filter(([y]) => crowded.includes(String(y)))) : ''}`);
  }
  const all = runs.reduce((a, r) => a + r.stops.length, 0), yrs = runs.reduce((a, r) => a + r.years, 0);
  const mean = yrs ? all / (yrs / 10) : 0;
  ok(mean <= BUDGET.max_per_decade, `stops a decade over every run ${mean.toFixed(2)} <= ${BUDGET.max_per_decade}`);
  ok(mean >= BUDGET.min_per_decade, `stops a decade over every run ${mean.toFixed(2)} >= ${BUDGET.min_per_decade}`);
  if (process.env.PACE_OUT) fs.writeFileSync(process.env.PACE_OUT, JSON.stringify(runs, null, 1));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
