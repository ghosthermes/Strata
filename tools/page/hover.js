// Page test: controls answer the pointer (item 810). Ghosthermes: "if it already makes a mouseover
// sound, it should visually react." Thesis: one stylesheet rule covers every button. Counter: a
// later, more particular rule can take the answer away from one kind of button and nobody would
// notice. Synthesis: this test walks the title menu, the settings and the game's pages, rests the
// pointer on every control that ticks (window.strataHover, the sound's own list) and fails on any
// whose look does not change, on any that moves or changes size, and on keyboard focus without
// the same answer.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/hover.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };
const LOOK = ['filter', 'boxShadow', 'borderTopColor', 'backgroundColor', 'backgroundImage', 'color', 'outlineColor', 'outlineWidth', 'transform', 'opacity'];

// every control in view that ticks: where it is, and how it looks at rest
const list = p => p.evaluate(LOOK => { let n = 0; const out = [];
  for (const o of document.querySelectorAll('[data-hv]')) delete o.dataset.hv;
  for (const b of document.querySelectorAll(window.strataHover)) { const r = b.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
    const top = document.elementFromPoint(x, y); if (!top || !(b === top || b.contains(top))) continue;
    b.dataset.hv = String(n++); out.push({ i: b.dataset.hv, x, y, name: (b.id ? '#' + b.id : '') + (b.className && typeof b.className === 'string' ? '.' + b.className.split(' ')[0] : '') + ' "' + b.textContent.trim().slice(0, 24) + '"' }); }
  return out; }, LOOK);
const look = (p, i) => p.evaluate(([i, LOOK]) => { const b = document.querySelector('[data-hv="' + i + '"]'); if (!b) return null; const c = getComputedStyle(b), r = b.getBoundingClientRect(); return { s: LOOK.map(k => c[k]).join('|'), f: c.filter, box: [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight].join(',')   /* its place in the layout: a lift drawn with a transform is not a move */, hov: b.matches(':hover') }; }, [i, LOOK]);

async function sweep(p, where, cap) {
  await p.addStyleTag({ content: 'button, select, summary { transition: none !important; }' });
  await p.mouse.move(1, 1); await p.waitForTimeout(60);
  const all = await list(p), dull = [], moved = []; let seen = 0;
  for (const b of all.slice(0, cap || 60)) {
    await p.mouse.move(1, 1); const rest = await look(p, b.i); if (!rest) continue;
    await p.mouse.move(b.x, b.y); const on = await look(p, b.i); if (!on || !on.hov) continue;   // (the page redrew under the pointer: not this test's question)
    seen++; if (on.s === rest.s || on.f === 'none') dull.push(b.name); if (on.box !== rest.box) moved.push(b.name + ' ' + rest.box + ' to ' + on.box);
  }
  await p.mouse.move(1, 1);
  ok(seen > 0 && !dull.length, `${where}: all ${seen} controls that tick answer the pointer` + (dull.length ? ', but not ' + dull.slice(0, 6).join(', ') : ''));
  ok(!moved.length, `${where}: none shifts the layout or changes size` + (moved.length ? ': ' + moved.slice(0, 6).join(', ') : ''));
  return seen;
}

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  ok(await p.evaluate(() => typeof window.strataHover === 'string' && document.querySelectorAll(window.strataHover).length > 0), 'the sound names what ticks under the pointer in one list');
  let total = 0;
  total += await sweep(p, 'the start card');
  // the title menu and its settings
  await p.evaluate(() => window.__strata.title()).catch(() => {});
  if (await p.$('#titleset')) { total += await sweep(p, 'the title menu');
    await p.click('#titleset'); await p.waitForTimeout(200); total += await sweep(p, 'settings');
    for (const [id, name] of [['set-sound', 'the Sound card'], ['set-view', 'the View card'], ['set-theme', 'the Theme card']]) { if (!(await p.$('#' + id))) continue; await p.click('#' + id); await p.waitForTimeout(300); total += await sweep(p, name);
      const back = await p.$('#card button[id*="back"], #card button[id*="done"], #card button[id*="close"]'); if (back) await back.click(); else await p.evaluate(() => window.__strata.title()); await p.waitForTimeout(200); if (!(await p.$('#set-sound'))) { await p.evaluate(() => window.__strata.title()); await p.click('#titleset'); await p.waitForTimeout(200); } }
    await p.evaluate(() => window.__strata.title()); await p.click('#newgame').catch(() => {}); await p.waitForTimeout(600); }
  await p.waitForSelector('#begin'); await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500); await p.click('#begin'); await p.waitForTimeout(900);
  await p.evaluate(() => { for (let m = 0; m < 4; m++) window.__strata.month(); });
  // the keyboard: the same answer on focus
  await p.evaluate(() => strataPanel.open('realm', 'budget')); await p.waitForTimeout(300);
  await p.addStyleTag({ content: 'button, select, summary { transition: none !important; }' }); await p.keyboard.press('Tab');
  const fr = await p.evaluate(() => { let foc = 0, dull = 0; for (const b of [...document.querySelectorAll(window.strataHover)].filter(x => x.getBoundingClientRect().width > 2).slice(0, 40)) { b.focus(); if (document.activeElement !== b || !b.matches(':focus-visible')) continue; foc++; if (getComputedStyle(b).filter === 'none') dull++; } return { foc, dull }; }), foc = fr.foc, focDull = fr.dull;
  ok(foc > 3 && !focDull, `the keyboard: ${foc} controls given focus from the keys answer as they do under the pointer`);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  total += await sweep(p, 'the frame (top bar, rail, clock, map tools)', 80);
  for (const sub of ['overview', 'build', 'budget', 'market', 'causes', 'classes', 'laws', 'hegemony', 'war']) { await p.evaluate(s => strataPanel.open('realm', s), sub); await p.waitForTimeout(300); total += await sweep(p, 'Realm, ' + sub, 50); }
  await p.evaluate(() => strataPanel.close()); await p.evaluate(() => strataPanel.open('region', 'overview')); await p.waitForTimeout(300); total += await sweep(p, 'Region', 40);
  await p.evaluate(() => strataPanel.close());
  if (await p.$('#menubtn')) { await p.click('#menubtn'); await p.waitForTimeout(300); total += await sweep(p, 'the game menu'); }
  ok(total > 150, `${total} controls tried in all`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
