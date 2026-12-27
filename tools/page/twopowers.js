// Page test, item 930, slice 4: the question put when the ruled hold a local body, and what each
// answer leaves on the Provinces box. Thesis: a charter lasts and a dissolved body stays shut for
// ten years, so both have to be readable long after the card has closed. Counter: the badge could
// stand where the engine holds nothing. Synthesis: answer the card, turn a month, and read the
// engine's own figures beside the badge. A game from before the question never meets it.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/twopowers.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench&noahead#world=7&era=160&seat=';
const TITLE = 'The ruled hold the local body', MONTHS = 40;
let failed = 0;
const ok = (good, what, got) => { console.log((good ? 'ok   ' : 'FAIL ') + what + (good ? '' : ': ' + JSON.stringify(got))); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const open = async (seat, more = '') => {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE + seat + more); await p.waitForSelector('#begin', { timeout: 120000 });
    await p.click('#begin'); await p.waitForTimeout(400);
    return p;
  };
  // Months go by, every other question given its last answer, until this one is asked.
  const until = p => p.evaluate(([title, months]) => {
    const card = document.getElementById('card'), S = window.__strata;
    for (let m = 0; m < months; m++) {
      const q = S.frame().seat.pending;
      if (q && q.answer < 0) {
        if (q.title === title) { if (card.hidden) S.month(); return q.region; }
        if (card.hidden) S.month();
        const o = [...card.querySelectorAll('[data-opt]:not([disabled])')].pop(); if (o) o.click();
      }
      card.hidden = true; S.month();
    }
    return -1;
  }, [TITLE, MONTHS]);
  const badge = async (p, r) => { await p.evaluate(() => { document.getElementById('card').hidden = true; strataPanel.open('realm'); }); await p.waitForTimeout(300); return p.evaluate(r => { const t = document.querySelector(`#pane-realm .tiers[data-tiers="${r}"]`); return t && { charter: !!t.querySelector('[data-charter]'), shut: +((t.querySelector('[data-shut]') || { dataset: {} }).dataset.shut || 0), stands: [...t.querySelectorAll('[data-stand]')].map(x => +x.dataset.stand) }; }, r); };
  const month = p => p.evaluate(() => { document.getElementById('card').hidden = true; window.__strata.month(); document.getElementById('card').hidden = true; });

  // (which realm is asked moves with every change of balance: the first one whose ruled hold the body when it comes)
  let seat = -1;
  for (let n = 0; n < 36 && seat < 0; n += 3) {
    const got = await Promise.all([n, n + 1, n + 2].map(async k => { const p = await open(k).catch(() => null); if (!p) return -1; const r = await until(p), was = r >= 0 && await badge(p, r); await p.close(); return was && was.stands[was.stands.length - 1] === 2 && !was.charter && !was.shut ? k : -1; }));
    seat = got.find(k => k >= 0) ?? -1;
  }
  for (const [n, name] of [[0, 'Recognise it'], [1, 'Dissolve it']]) {
    const p = await open(seat), r = await until(p);
    ok(r >= 0, `${name}: the question is asked within ${MONTHS} months`, r);
    if (r < 0) { await p.close(); continue; }
    const was = await badge(p, r);
    ok(!!was && was.stands[was.stands.length - 1] === 2 && !was.charter && !was.shut, 'the box says the ruled hold that local body, with no charter', was);
    await p.evaluate(() => { const c = document.getElementById('card'); if (c.hidden) window.__strata.month(); });
    const labels = await p.$$eval('#card [data-opt] > span:first-child', xs => xs.map(x => x.textContent));
    ok(labels.length === 3 && labels[n].startsWith(name), 'the card offers three answers', labels);
    await p.$eval(`#card [data-opt="${n}"]`, x => x.click());
    await month(p);
    const now = await badge(p, r);
    if (n === 0) ok(!!now && now.charter && !now.shut, 'a charter stands on its row', now);
    else ok(!!now && !now.charter && now.shut > 8 && now.shut <= 10, 'its row says how long it is shut to the ruled', now);
    await p.close();
  }
  const old = await open(seat, '&balance=tier_charter:0');
  ok(await until(old) === -1, 'a game from before the question is never asked it');
  ok(errs.length === 0, 'no script errors', errs.slice(0, 2));
  await b.close();
  if (failed) { console.log(failed + ' failed'); process.exit(1); }
  console.log('twopowers: all pass');
})();
