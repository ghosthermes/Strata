// Page test, item 896: the map's sharpness, full, half or by itself.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/sharp.js
const path = require('path'); const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
(async () => {
  const b = await chromium.launch(), errs = []; let failed = 0;
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  const ctx = await b.newContext({ viewport: { width: 1000, height: 600 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  const B = (f, a) => p.evaluate(f, a);
  const open = async () => { await p.goto('about:blank'); await p.goto(PAGE + '?bench#world=1015&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin'); await p.waitForTimeout(600); };
  // the pictures the map is made of, once two of them a little apart are the same
  const still = async () => {
    await B(() => { window.STRATA_BENCH.redraw(); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
    let last = null; for (let k = 0; k < 60; k++) {
      const s = await B(() => { const S = window.STRATA_BENCH; if (!S.idle()) return null; const on = S.proj().on, out = []; for (const id of on ? ['proj'] : ['shade', 'glground', 'map']) { const c = document.getElementById(id), t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, t.width, t.height).data; let n = 2166136261; for (let i = 0; i < d.length; i++) n = Math.imul(n ^ d[i], 16777619); out.push(id + ':' + c.width + 'x' + c.height + ':' + (n >>> 0)); } return out; });
      if (s && last && s.join() === last.join()) return s; last = s; await p.waitForTimeout(150);
    }
    return null;
  };
  await open(); await B(() => { const S = window.STRATA_BENCH; S.skyStill(true); S.corona(0); S.projWait(0); S.nightTo(0.05); S.seasonTo(6); S.look(S.seatTile(), 4); });
  check((await B(() => window.STRATA_BENCH.sharp())).k === 1, 'a new page draws full');
  const size = s => s.map(x => x.split(':')[1].split('x').map(Number));
  for (const [name, proj, id] of [['flat map', '', 1], ['globe', 'globe', 0]]) {
    await B(pr => window.STRATA_BENCH.projSet(pr), proj); await p.waitForTimeout(400);
    const full = await still(); await B(() => window.STRATA_BENCH.sharp(2)); const half = await still(); await B(() => window.STRATA_BENCH.sharp(1)); const again = await still();
    check(!!full && !!half && !!again, name + ': each picture comes to rest'); if (!full || !half || !again) continue;
    const [fw, fh] = size(full)[id], [hw, hh] = size(half)[id];
    check(Math.abs(hw - fw / 2) <= 1 && Math.abs(hh - fh / 2) <= 1, `${name}: at half its shaders paint a quarter of the dots (${fw}x${fh}, then ${hw}x${hh})`);
    check(again.join() === full.join(), name + ': back at full it is the same picture to the bit');
    if (!proj) {
      check(half[0] === full[0] && half[2] === full[2], 'flat map: the ground, borders, towns and names are not touched by half');
      await B(() => window.STRATA_BENCH.sharp(2)); await still();
      const d = await B(() => { const g = document.getElementById('glground'), r = g.getBoundingClientRect(); return [r.width / g.width, r.height / g.height, r.width - document.getElementById('shade').getBoundingClientRect().width, devicePixelRatio, getComputedStyle(g.parentElement).overflow]; });
      check(Math.abs(d[0] - 4) < 0.01 && Math.abs(d[1] - 4) < 0.01 && d[2] >= -0.01 && d[2] < 4, `flat map: at half a dot is four pixels square and the light lies on its land (${d[0].toFixed(3)} by ${d[1].toFixed(3)}, ${d[2].toFixed(1)} over, ${d[4]})`);
      await B(() => window.STRATA_BENCH.sharp(1));
    }
  }
  // a tap at half lands on the tile it points at
  await B(() => window.STRATA_BENCH.sharp(2)); await still();
  check(await B(() => { const S = window.STRATA_BENCH, i = S.seatTile(), a = S.projAt(i); return !!a && S.projCell(a[0], a[1]) === i; }), 'globe: at half a place on the screen is still its own tile');
  // by itself: only play that stays slow lowers it, and once
  const told = await B(() => { const S = window.STRATA_BENCH; S.sharp(0); return [S.sharpTold(60, 5), S.sharpTold(10, 3), S.sharpTold(40, 1), S.sharpTold(10, 3), S.sharpTold(10, 1), S.sharpTold(60, 9), S.sharp(1).k, S.sharp(0).k]; });
  check(told.join() === '1,1,1,1,2,2,1,2', 'by itself: eight slow seconds in a row lower it, a good span starts the count again, it does not flicker back, and a choice outranks it (' + told.join(' ') + ')');
  // the choice is on the View card and is kept
  await B(() => { document.getElementById('card').hidden = true; }); await p.click('#brand'); await p.waitForTimeout(300); await p.click('#m-view'); await p.waitForTimeout(300);
  await p.click('[data-vw=sharp][data-v="2"]'); await p.waitForTimeout(300);
  check(await p.$eval('[data-vw=sharp][data-v="2"]', e => e.getAttribute('aria-pressed') === 'true') && (await B(() => window.STRATA_BENCH.sharp())).k === 2, 'the View card sets it');
  // the globe's old drawing, on the same card
  await p.click('[data-vw=old][data-v="1"]'); await p.waitForTimeout(1500);
  check(!(await B(() => window.STRATA_BENCH.squares())).on && !(await B(() => window.STRATA_BENCH.stamps())).on, 'the View card turns the old drawing on');
  await open(); check((await B(() => window.STRATA_BENCH.sharp())).k === 2, 'and it is kept for the next visit');
  await B(() => window.STRATA_BENCH.projSet('globe')); await p.waitForTimeout(1500);
  check(!(await B(() => window.STRATA_BENCH.stamps())).on, 'so is the old drawing');
  await B(() => { document.getElementById('card').hidden = true; }); await p.click('#brand'); await p.waitForTimeout(300); await p.click('#m-view'); await p.waitForTimeout(300); await p.click('[data-vw=old][data-v="0"]'); await p.waitForTimeout(1500);
  check((await B(() => window.STRATA_BENCH.stamps())).on && (await B(() => window.STRATA_BENCH.squares())).on, 'and the new one comes back');
  check(errs.length === 0, 'no script error' + (errs.length ? ' ' + JSON.stringify(errs) : ''));
  await b.close(); console.log(failed ? `sharp: ${failed} FAILED` : 'sharp: all pass'); process.exit(failed ? 1 : 0);
})();
