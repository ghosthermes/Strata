// Page test, items 985 to 987, from the playtest of 24 Dec 2026: a question's answers stand on a
// 1280 by 720 screen without scrolling, and its trail holds only its own lines; a law's row on the
// Hegemony page heads its box with the law's name; the class want is counted among says so.
//   node tools/page/askcard.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=6963&era=80';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin'); await p.waitForTimeout(300);
  await p.click('#begin'); await p.waitForTimeout(300);

  await p.evaluate(() => { document.querySelector('#rail [data-rail="politics"]').click(); });
  const tab = async name => { await p.evaluate(n => { [...document.querySelectorAll('#paneltabs button')].find(b => b.textContent.includes(n)).click(); }, name); await p.waitForTimeout(400); };
  await tab('Classes');
  const want = await p.evaluate(() => ({ top: (document.querySelector('#ticker').innerText.match(/(\d+)%/) || [])[1], row: ([...document.querySelectorAll('.stratum .strow')].map(e => e.innerText.replace(/\s+/g, ' ')).find(t => /^in want/.test(t)) || '') }));
  check('the class that works says how many of it are in want, the figure on the top bar', want.top === '0' ? !want.row : want.row.includes('in want ' + want.top + '%'), want);
  await tab('Hegemony');
  const row = p.locator('.strow[title*="The creed said"], .strow:has(.lineset)').first();
  await row.scrollIntoViewIfNeeded(); await row.hover({ position: { x: 20, y: 8 } }); await p.waitForTimeout(900);
  const head = await p.evaluate(() => { const h = document.querySelector('.tip h4'); return h && h.innerText; });
  check("a law's row heads its box with the law's name alone", !!head && !/[\d½+−]/.test(head), head);
  await p.mouse.move(640, 10); await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  let seen = 0;
  for (let i = 0; i < 400 && seen < 2; i++) {
    await p.evaluate(() => { const c = document.querySelector('#card'); if (c.hidden) { const w = document.querySelector('#waiting'); if (w && w.getClientRects().length) w.click(); else window.__strata.month(); } });
    const q = await p.evaluate(() => {
      const c = document.querySelector('#card'), o = c.querySelector('[data-opt]'); if (c.hidden || !o) { c.hidden = true; return null; }
      return { title: c.querySelector('h2').innerText, bottom: o.getBoundingClientRect().bottom, foot: c.getBoundingClientRect().bottom, trail: [...c.querySelectorAll('.runup > div')].map(d => d.innerText) };
    });
    if (!q) continue;
    seen++;
    check('"' + q.title + '": its first answer is in sight', q.bottom <= Math.min(720, q.foot), q);
    check('"' + q.title + '": no petition of another matter in its trail', !q.trail.some(t => /petition went unanswered|went back to petitions|dissolved/.test(t)), q.trail);
    await p.evaluate(() => { const o = [...document.querySelectorAll('#card [data-opt]')].filter(b => !b.disabled).pop(); o.click(); document.querySelector('#card').hidden = true; });
  }
  check('two questions were asked', seen === 2, seen);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
