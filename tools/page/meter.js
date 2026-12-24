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
  await p.click('#meter [data-mt="off"]');
  check(await p.evaluate(() => !document.querySelector('#meter') && !window.__strata.meter().on && JSON.parse(localStorage.getItem('strata-view')).meter === 0), 'Turn off puts it away and is kept');
  check(errs.length === 0, 'no script error' + (errs.length ? ' ' + JSON.stringify(errs) : ''));
  await b.close(); console.log(failed ? `meter: ${failed} FAILED` : 'meter: all pass'); process.exit(failed ? 1 : 0);
})();
