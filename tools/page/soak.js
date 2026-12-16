// Page test: a random-press soak (item 494). Thesis: the page tests press what their authors
// thought of. Counter: a player presses everything, in any order, while the clock runs. Synthesis:
// seeded dice press whatever stands on the screen (buttons, links, the top row, the map, the
// wheel, Escape) between runs of months, in two worlds, and no press may raise a script error.
// The same seed presses the same things, so a failure can be run again. On 16 Dec 2026 it found
// a question pressed after it had lapsed and a tooltip closed over a gap in its stack.
//
// Run after `cargo run --release --bin strata -- game`:
//   node tools/page/soak.js                 two short worlds (the gate)
//   node tools/page/soak.js 240 31 2000     one world: era, dice, presses
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');

async function world(b, era, seed, steps) {
  let rs = seed * 2654435761 >>> 0; const rnd = () => { rs ^= rs << 13; rs >>>= 0; rs ^= rs >> 17; rs ^= rs << 5; rs >>>= 0; return rs / 4294967296; };
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = [], acts = [];
  p.on('pageerror', e => errs.push({ error: e.message.slice(0, 300), at: (e.stack || '').split('\n').slice(1, 3).join(' | ').slice(0, 300), after: acts.slice(-6) }));
  await p.goto(PAGE + '?bench#world=' + (1000 + seed) + '&era=' + era); await p.waitForSelector('#begin', { timeout: 90000 }); await p.waitForTimeout(800);
  await p.click('#begin'); await p.waitForTimeout(600);
  for (let k = 0; k < steps && errs.length < 5; k++) {
    const r = rnd();
    try {
      if (r < 0.25) { const n = 1 + Math.floor(rnd() * 8); acts.push('months ' + n); await p.evaluate(n => { const S = window.__strata; for (let m = 0; m < n; m++) S.month(); }, n); }
      else if (r < 0.3) { acts.push('Escape'); await p.keyboard.press('Escape'); }
      else if (r < 0.36) { const x = 30 + rnd() * 820, y = 190 + rnd() * 600; acts.push('map ' + Math.round(x) + ',' + Math.round(y)); await p.mouse.click(x, y); }
      else if (r < 0.4) { acts.push('wheel'); await p.mouse.move(400, 450); await p.mouse.wheel(0, (rnd() - 0.5) * 900); }
      else {
        const what = await p.evaluate(u => {
          const vis = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && !e.disabled && getComputedStyle(e).visibility !== 'hidden'; };
          const card = document.querySelector('#card'), root = card && !card.hidden ? card : document;
          // (nothing that leaves the game, loads another, or reaches the clipboard or a file)
          const els = [...root.querySelectorAll('button, .linkish, [role=button], #ticker .res, summary, [data-ev], select')].filter(vis)
            .filter(e => !/savecode|saveload|Copy|New world|new game|Leave|Abdicate|Start over|reseed|m-new|Delete|Load|Paste|file/i.test((e.id || '') + ' ' + (e.textContent || '').slice(0, 40)));
          if (!els.length) return null; const e = els[Math.floor(u * els.length)];
          const d = (e.id ? '#' + e.id : '') + ' ' + [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + a.value).join(' ') + ' "' + (e.textContent || '').trim().slice(0, 30) + '"';
          e.click(); return d;
        }, rnd());
        acts.push('press ' + what);
      }
      await p.waitForTimeout(25);
    } catch (e) { errs.push({ error: String(e).slice(0, 200), after: acts.slice(-4) }); }
  }
  const year = await p.evaluate(() => window.__strata.frame().y).catch(() => -1);
  await p.close();
  return { year, presses: acts.length, errs };
}

(async () => {
  const b = await chromium.launch();
  const a = process.argv.slice(2).map(Number);
  const runs = a.length ? [[a[0] || 160, a[1] || 1, a[2] || 900]] : [[160, 15, 350], [80, 1, 350]];
  let failed = 0;
  for (const [era, seed, steps] of runs) {
    const r = await world(b, era, seed, steps);
    const good = r.errs.length === 0 && r.year >= era;
    console.log((good ? 'ok   ' : 'FAIL ') + `era ${era}, dice ${seed}: ${r.presses} presses to year ${r.year}, ${r.errs.length} script errors`);
    if (!good) { failed++; console.log(JSON.stringify(r.errs, null, 1)); }
  }
  await b.close();
  process.exit(failed ? 1 : 0);
})();
