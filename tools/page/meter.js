// Page test, item 853: the frame meter. Off as made, it shows nothing and keeps nothing. Turned
// on from the View card it times the frames and each kind of work, shows the last second at the
// map's lower left, and writes a report that names the window, the view, the speed and the card.
// Its own Turn off puts it away, and the choice is kept on the device.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/meter.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  let failed = 0; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  await p.goto(PAGE + '?bench#world=1015&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin'); await p.waitForTimeout(500);
  check(await p.evaluate(() => !document.querySelector('#meter') && !window.__strata.meter().on), 'off as made: no box, nothing kept');
  // the View card's row
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^View$/.test(x.textContent.trim())); if (b) b.click(); });
  if (!(await p.$('#vw-meter'))) { await p.click('text=Menu'); await p.waitForTimeout(200); await p.evaluate(() => { const b = [...document.querySelectorAll('#card button, button')].find(x => /^View/.test(x.textContent.trim())); if (b) b.click(); }); await p.waitForTimeout(200); }
  check(!!(await p.$('#vw-meter')), 'the View card has a Frame meter row');
  await p.click('#vw-meter [data-meter="1"]'); await p.click('#vw-back');
  check(!!(await p.$('#meter')), 'On: the box stands over the map');
  await p.keyboard.press('5'); await p.click('#play'); await p.waitForTimeout(3500);
  const m = await p.evaluate(() => window.__strata.meter());
  check(m.on && m.secs >= 2 && m.sum.fps > 0, `it keeps the seconds (${m.secs}) and the frames (${m.sum.fps.toFixed(0)} a second)`);
  check(/frame meter/.test(m.report) && /window 1600x900/.test(m.report) && /speed 5 running/.test(m.report) && /card: /.test(m.report) && /beat/.test(m.report) && /map/.test(m.report), 'the report names the window, the speed, the card and the kinds of work');
  check(/frames over 50 ms: [\d.]+\/s/.test(m.report) && /timed work in them \d+/.test(m.report) && /with layers sent/.test(m.report) && /page held over 50 ms|does not count/.test(m.report), '(855) the long frames are told apart: timed work, layers sent, what the browser says held the page');
  check(/light's parts in \d+ passes, the longest: new size \d+ .* sheets sent \d+ .* drawing \d+/.test(m.report), '(857) the light pass is timed in its parts');
  check(/the card's own time: |does not tell the card's own time/.test(m.report), '(858) the card is asked for its own time, where the browser tells it');
  check(/runs in: .*Chrome\/[\d.]+.* · its own page · \d+ threads/.test(m.report), '(906) the report says where the page runs');
  check(/frames \d+\/s/.test(await p.evaluate(() => document.querySelector('#meter pre').textContent)), 'the box reads the last second');
  await p.click('#meter [data-mt="copy"]'); await p.waitForTimeout(200);
  check(await p.evaluate(() => { const t = document.querySelector('#meter textarea'); return !!t && /frame meter/.test(t.value); }), 'Copy the report sets it in the box, picked out');
  check(await p.evaluate(() => JSON.parse(localStorage.getItem('strata-view')).meter === 1), 'the choice is kept on the device');
  // (931) the trial of the globe's parts: only on a projected map; it tries each part, writes a row for each, and puts everything back
  await p.click('#meter [data-mt="try"]'); await p.waitForTimeout(200);
  check(await p.evaluate(() => !window.__strata.meter().trying && /Open the globe first/.test(document.querySelector('#meter [data-mt="try"]').textContent)), '(931) on the flat map the trial does not start, and says to open the globe');
  await p.evaluate(() => { window.STRATA_BENCH.projSet('globe'); window.STRATA_BENCH.meterTryMs(700, 300); }); await p.waitForTimeout(3000);
  const pb0 = await p.evaluate(() => window.STRATA_BENCH.proj().pb.join('x'));
  await p.click('#meter [data-mt="try"]'); await p.waitForTimeout(600);
  check(await p.evaluate(() => window.__strata.meter().trying && /Trying the globe's parts, \d+ of 11/.test(document.querySelector('#meter pre').textContent)), '(931) on the globe it starts and says which part it is trying');
  for (let k = 0; k < 240 && await p.evaluate(() => window.__strata.meter().trying); k++) await p.waitForTimeout(500);
  const tr = await p.evaluate(() => ({ rep: (document.querySelector('#meter textarea') || {}).value || '', cls: document.body.className, vis: ['shade', 'glground', 'sparks', 'map'].map(id => { const c = document.getElementById(id); return c ? getComputedStyle(c).visibility : 'hidden'; }).join(' ') }));
  const rows = (tr.rep.split("the globe's parts tried")[1] || '').split('\n').filter(l => /frames\/s/.test(l));
  check(rows.length === 11 && /^\s+as it is\s+\d+ frames\/s · 19 in 20 under\s+\d+ · worst\s+\d+ · over 50 ms\s+\d+ ms\/s · beats [\d.]+\/s · sent \d+ \d+ \d+ \d+ · plane \d+x\d+/.test(rows[0]), `(931) the report gains a row for each of the eleven ways (${rows.length})`);
  const sentOf = name => { const r = rows.find(l => l.trim().startsWith(name)); return r ? r.match(/sent (\d+) (\d+) (\d+) (\d+)/).slice(1).map(Number) : null; };
  check(sentOf('nothing sent') && sentOf('nothing sent').every(v => v === 0) && sentOf('movers not sent')[3] === 0 && sentOf('map not sent')[2] === 0 && sentOf('light not sent')[1] === 0, '(931) a part held back is not sent while its turn lasts');
  const half = rows.find(l => /half-size layers/.test(l)), hp = half && half.match(/plane (\d+)x(\d+)/), p0 = pb0.split('x').map(Number);
  check(hp && +hp[1] < p0[0] * 0.7 && +hp[2] < p0[1] * 0.7, `(931) the half-size turn draws a smaller plane (${hp && hp[1] + 'x' + hp[2]} against ${pb0})`);
  await p.waitForTimeout(4000);
  const back = await p.evaluate(() => window.STRATA_BENCH.proj().pb.join('x'));
  check(!/projold|projnomap/.test(tr.cls) && tr.vis === 'hidden hidden hidden visible' && Math.abs(+back.split('x')[0] - p0[0]) < p0[0] * 0.2, `(931) at the end everything is put back (${tr.vis}; plane ${back})`);
  // (890, 891) on the globe the light is painted on the card and never copied; the report says how much is sent to the card, and behind the switch the old copying shows
  // (the clock may stand at a question by now, so the map is drawn again by hand)
  await p.evaluate(() => { window.__draw = setInterval(() => window.STRATA_BENCH.redraw(), 200); });
  const secs = () => p.evaluate(() => { window.__strata.meterSet(0); window.__strata.meterSet(1); }).then(() => p.waitForTimeout(3600)).then(() => p.evaluate(() => { const m = window.__strata.meter(); return { sent: m.sum.sent, lit: m.sum.lit, mb: m.sum.mb, line: /sent to the card: [\d.]+ MB\/s/.test(m.report) }; }));
  const now = await secs(); await p.evaluate(() => window.STRATA_BENCH.oldMap(true)); const old = await secs(); await p.evaluate(() => window.STRATA_BENCH.oldMap(false));
  await p.evaluate(() => clearInterval(window.__draw));
  check(now.line && now.lit > 0 && now.sent[1] === 0, `(890) the globe's light is painted on the card, ${now.lit.toFixed(1)} a second, and copied ${now.sent[1]} times`);
  check(old.lit === 0 && old.sent[1] > 0 && old.mb > 0, `(891) the old way is seen as copying, ${old.sent[1].toFixed(1)} a second (${old.mb.toFixed(0)} MB/s, now ${now.mb.toFixed(0)})`);
  // (932) the globe moved by itself: a row a leg, new boxes told apart by size, and the view comes back
  await p.evaluate(() => window.STRATA_BENCH.meterTourK(0.12)); await p.evaluate(() => { const t = document.querySelector('#meter textarea'); if (t) t.remove(); });
  const home = await p.evaluate(() => { const q = window.STRATA_BENCH.proj(); return [q.lon0, q.lat0, q.S]; });
  await p.click('#meter [data-mt="tour"]'); await p.waitForTimeout(500);
  check(await p.evaluate(() => window.__strata.meter().touring), '(932) "Move the globe by itself" starts on the globe');
  for (let k = 0; k < 240 && await p.evaluate(() => window.__strata.meter().touring); k++) await p.waitForTimeout(500);
  const tour = await p.evaluate(() => ({ rep: (document.querySelector('#meter textarea') || {}).value || '', at: (() => { const q = window.STRATA_BENCH.proj(); return [q.lon0, q.lat0, q.S]; })() }));
  const legs = (tour.rep.split('the globe moved by itself')[1] || '').split("the globe's parts tried")[0].split('\n').filter(l => /frames\/s/.test(l));
  check(legs.length === 13 && /turning east\s+\d+ frames\/s .* new boxes \d+, of a new size \d+ · plane \d+x\d+/.test(legs[1]) && /a zoom keeps its box/.test(tour.rep), `(932) the report gains a row for each of the thirteen legs (${legs.length})`);
  check(/new boxes of a new size: \d+/.test(tour.rep) && /new boxes of the same size: \d+/.test(tour.rep), '(932) new boxes are told apart by whether the plane took a new size');
  check(tour.at.every((v, i) => Math.abs(v - home[i]) < 1e-9), '(932) the view comes back to where it was');
  await p.evaluate(() => window.STRATA_BENCH.projSet(''));
  await p.click('#meter [data-mt="off"]');
  check(await p.evaluate(() => !document.querySelector('#meter') && !window.__strata.meter().on && JSON.parse(localStorage.getItem('strata-view')).meter === 0), 'Turn off puts it away and is kept');
  check(errs.length === 0, 'no script error' + (errs.length ? ' ' + JSON.stringify(errs) : ''));
  await b.close(); console.log(failed ? `meter: ${failed} FAILED` : 'meter: all pass'); process.exit(failed ? 1 : 0);
})();
