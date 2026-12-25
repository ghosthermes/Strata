// Page test, items 655 to 657: the opening, played on 22 Dec 2026 as a stranger would play it,
// with the tutorial and the title menu in. Of about thirty sittings sent from itch.io, twelve
// never ran the clock and three ran it and left before a year closed. What was left to find:
// at the starting speed a first year took three minutes with nothing in it; the tutorial's
// second box stayed up all year over the ones that should have followed; and a tip opened and
// locked by itself under a pointer left where the last card's button had been.
// Checks: a game starts at a year in about 72 seconds; a card that shuts opens no tip under a
// still pointer, and the tip opens once the pointer moves; a tutorial box with nothing waiting
// stays, and one that has had its reading time gives way to the next.
//   node tools/page/opening.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '#world=11&era=80';
// (world 11: the seat offered first has no alert at the start. An alert brings a box of its own, which would be the one waiting)
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const tips = () => p.$$eval('.tip', xs => xs.filter(x => x.getClientRects().length).length);
  const tut = () => p.evaluate(() => window.__strata.tutor.state());
  const days = () => p.evaluate(() => { const m = document.querySelector('#year').innerText.match(/(\d+)\s+(\w+)$/); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(m[2]) * 30 + +m[1] - 1; });
  await p.goto(PAGE); await p.waitForSelector('#begin'); await p.waitForTimeout(300);

  // ---- a card shuts over a still pointer (656)
  // the pointer rests where a figure of the top row will stand, and Begin is pressed from the keyboard
  await p.mouse.move(268, 30); await p.waitForTimeout(100);
  await p.focus('#begin'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.evaluate(() => { const c = document.querySelector('#card'); if (!c.hidden) c.hidden = true; });
  const under = await p.evaluate(() => { const at = document.elementFromPoint(268, 30); return !!(at && at.closest('#ticker .res[data-fig]')); });
  check('the pointer is over a figure of the top row', under, under);
  await p.waitForTimeout(1500);
  check('no tip opens under a pointer that has not moved since the card shut', await tips() === 0, await tips());
  await p.mouse.move(274, 32, { steps: 3 }); await p.waitForTimeout(700);
  check('the tip opens once the pointer moves', await tips() === 1, await tips());
  await p.mouse.move(1100, 500, { steps: 4 }); await p.waitForTimeout(600);
  check('and shuts when the pointer leaves', await tips() === 0, await tips());

  // a card shut in the quarter second its button's tip was waiting (971): the tip opened at the corner, on nothing
  await p.click('#menubtn'); await p.waitForTimeout(400);
  const x = await p.$eval('#card .xclose', b => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
  await p.mouse.move(x[0], x[1], { steps: 2 }); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(700);
  check('a card shut before its button\'s tip came leaves no tip behind', await p.evaluate(() => document.querySelector('#card').hidden) && await tips() === 0, await tips());
  await p.mouse.move(1100, 500, { steps: 4 }); await p.waitForTimeout(500);

  // ---- the starting speed (655)
  const sp = await p.$eval('#speed [aria-current]', x => x.dataset.s);
  check('a game starts at speed 3', sp === '3', sp);
  await p.evaluate(() => window.__strata.tutor.on());
  await p.keyboard.press('Space'); await p.waitForTimeout(5000); await p.keyboard.press('Space'); await p.waitForTimeout(200);
  const d = await days();
  check('five seconds at the starting speed live about 25 days (a year in 72 seconds)', d >= 18 && d <= 30, d);

  // ---- a box gives way (657)
  let s = await tut();
  check('the running clock brings the box on the figures', s.cur === 'ticker', s);
  await p.waitForTimeout(13500);
  s = await tut();
  check('with nothing waiting a box stays past its reading time', s.cur === 'ticker', s);
  await p.click('#rail [data-rail="realm:build"]'); await p.waitForTimeout(600);
  s = await tut();
  check('a box that has had its reading time gives way when another has something to point at', s.cur !== 'ticker', s);
  await p.waitForTimeout(1600);
  s = await tut();
  check('and the next box comes up', s.cur === 'pages', s);
  await p.click('#modebtn'); await p.waitForTimeout(3000);
  check('the map views open with no tip over their list', await tips() === 0 && await p.evaluate(() => !document.querySelector('#modemenu').hidden), await tips());
  s = await tut();
  check('a box still inside its reading time is not pushed out', s.cur === 'pages' && s.queue.includes('mapmode'), s);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
