// Page test: a town's buildings stand in rows with lanes between them, each on ground of its
// own, and everything built is drawn in one pass from the back to the front (item 732; Raven,
// 22 Dec: "you see how the buildings kinda clump together and z fight? make them play nicer
// isometrically"). Thesis: a building that shares no ground with its neighbour cannot be drawn
// through it, and one order for every town and every works on the land leaves nothing drawn
// over what stands in front of it. Counter: ground of its own could be had by a layout that
// reshuffles whenever the town grows or the view moves, which would trade the flicker for a
// jump. Synthesis: read where every picture stands (the page's own plan), check no two share
// ground and the lanes are kept, then drag the view, change the zoom and grow a town, and check
// that every building is where it stood.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/blocks.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=7&era=160';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 90000 }); await p.click('#begin'); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelectorAll('#card').forEach(c => c.hidden = true));
  const seat = await p.evaluate(() => STRATA_BENCH.seatTile());
  const planAt = async (tile, z) => { await p.evaluate(([i, z]) => STRATA_BENCH.look(i, z), [tile, z]); await p.waitForTimeout(250); return p.evaluate(() => ({ plan: STRATA_BENCH.townPlan(), step: STRATA_BENCH.townStep() })); };
  const byTown = plan => { const m = new Map(); for (const q of plan) { if (!m.has(q[0])) m.set(q[0], []); m.get(q[0]).push(q); } return m; };

  // 1. near: no two pictures of a town share ground, and the lanes are kept
  const near = await planAt(seat, 16), [lane, row, u] = near.step, towns = byTown(near.plan);
  let pairs = 0, shared = 0, tight = 0, deep = 0, big = 0;
  for (const list of towns.values()) {
    big = Math.max(big, list.length);
    for (const q of list) if (q[5] > row * u - 2) deep++;                       // a picture deeper than its row
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const A = list[i], B = list[j]; if (A[2] !== B[2]) continue; pairs++;
      const gap = Math.max(A[3], B[3]) - Math.min(A[3] + A[4], B[3] + B[4]);
      if (gap < 0) shared++; else if (gap < Math.round(lane * u) - 1) tight++;
    }
  }
  ok(towns.size > 3 && big >= 4 && pairs > 5, `near the seat the towns are drawn building by building (${towns.size} towns, the largest ${big} pictures, ${pairs} neighbours in a row)`);
  ok(shared === 0, `no two buildings of a town share ground (${shared} of ${pairs} pairs do)`);
  ok(tight === 0 && deep === 0, `a lane lies between neighbours and between rows (${tight} pairs closer than the lane, ${deep} pictures deeper than a row)`);

  // 2. one pass, back to front, for the towns and the works on the land alike
  const pass = await p.evaluate(() => STRATA_BENCH.builtPass());
  const kinds = new Set(pass.map(x => x[1])), rising = pass.every((x, i) => !i || pass[i - 1][0] <= x[0]);
  ok(rising && kinds.has('town') && kinds.has('land'), `every town's pictures and the works on the land are drawn in one pass from the back to the front (${pass.length} pictures)`);

  // 3. dragged or zoomed, every building keeps its place in its town
  const key = (pl, uu) => pl.plan.map(q => q[0] + ':' + q[1] + ':' + q[2] + ':' + (q[3] / uu).toFixed(1)).sort().join('|');
  const moved = await planAt(seat + 3, 16);
  const same = [...byTown(moved.plan).keys()].filter(t => towns.has(t));
  const sub = (pl, keep) => ({ plan: pl.plan.filter(q => keep.includes(q[0])) });
  ok(same.length > 2 && key(sub(near, same), u) === key(sub(moved, same), u), `the view dragged three tiles, every building stands where it stood (${same.length} towns in both views)`);
  const closer = await planAt(seat, 22), both = [...byTown(closer.plan).keys()].filter(t => towns.has(t));
  const rows = pl => pl.plan.map(q => q[0] + ':' + q[1] + ':' + q[2]).join('|');
  ok(both.length > 0 && rows(sub(near, both)) === rows(sub(closer, both)), `zoomed closer, every building is in the same row in the same order (${both.length} towns in both views)`);

  // 4. a town that grows keeps every building where it stood
  const grown = await p.evaluate(() => {
    const sizes = []; let kept = true;
    for (let n = 0; n < 18; n++) {
      const before = STRATA_BENCH.townRows(sizes, 7); sizes.push(n % 3 ? [14, 9] : [28, 10]);
      const after = STRATA_BENCH.townRows(sizes, 7);
      if (JSON.stringify(after.slice(0, before.length)) !== JSON.stringify(before)) kept = false;
    }
    return kept;
  });
  ok(grown, 'a town that gains a building keeps every other where it stood, up to eighteen');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
