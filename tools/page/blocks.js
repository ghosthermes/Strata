// Page test: a town's buildings stand in rows with lanes between them, each on ground of its
// own, and everything built is drawn in one pass from the back to the front (item 732; Raven,
// 22 Dec: "you see how the buildings kinda clump together and z fight? make them play nicer
// isometrically"). Thesis: a building that shares no ground with its neighbour cannot be drawn
// through it, and one order for every town and every works on the land leaves nothing drawn
// over what stands in front of it. Counter: ground of its own could be had by a layout that
// reshuffles whenever the town grows or the view moves, which would trade the flicker for a
// jump. Synthesis: read where every picture stands (the page's own plan), check no two share
// ground and the lanes are kept, then drag the view, change the zoom and grow a town, and check
// that every building is where it stood. And since two towns of neighbouring regions, or a mine
// and a town, can stand a tile apart, the same is asked of everything built, in several worlds
// and at every size the map draws buildings at.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/blocks.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=7&era=160';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

// the ground of a picture [.., width, depth, x, y of its near left corner]: along the two ground axes
const ground = q => { const a = q[7] + q[6] / 2, b = q[7] - q[6] / 2; return [a, a + q[4], b - q[5], b]; };
// every pair of pictures whose grounds overlap, by squares so a world's thousands are quick
function sharing(plan) {
  const sq = new Map(), hit = [], G = plan.map(ground);
  G.forEach((R, n) => { for (let x = Math.floor(R[0] / 64); x <= Math.floor(R[1] / 64); x++) for (let y = Math.floor(R[2] / 64); y <= Math.floor(R[3] / 64); y++) { const k = x + ':' + y; if (!sq.has(k)) sq.set(k, []); sq.get(k).push(n); } });
  const seen = new Set();
  for (const l of sq.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const A = G[l[i]], B = G[l[j]], k = l[i] + ':' + l[j]; if (seen.has(k)) continue; seen.add(k);
    if (A[0] < B[1] && B[0] < A[1] && A[2] < B[3] && B[2] < A[3]) hit.push([plan[l[i]], plan[l[j]]]);
  }
  return hit;
}

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const open = async world => { await p.goto('about:blank'); await p.goto(PAGE.replace('world=7', 'world=' + world)); await p.waitForSelector('#begin', { timeout: 90000 }); await p.click('#begin'); await p.waitForTimeout(800); await p.evaluate(() => document.querySelectorAll('#card').forEach(c => c.hidden = true)); return p.evaluate(() => STRATA_BENCH.seatTile()); };
  const seat = await open(7);
  const planAt = async (tile, z) => { await p.evaluate(([i, z]) => STRATA_BENCH.look(i, z), [tile, z]); await p.waitForTimeout(250); return p.evaluate(() => ({ plan: STRATA_BENCH.townPlan(), step: STRATA_BENCH.townStep() })); };
  const byTown = plan => { const m = new Map(); for (const q of plan) if (q[0] >= 0) { if (!m.has(q[0])) m.set(q[0], []); m.get(q[0]).push(q); } return m; };

  // 1. near: a town is rows, a lane between neighbours and between rows
  const near = await planAt(seat, 16), [lane, row, u] = near.step, towns = byTown(near.plan);
  let pairs = 0, tight = 0, deep = 0, big = 0;
  for (const list of towns.values()) {
    big = Math.max(big, list.length);
    for (const q of list) if (q[5] > row * u - 2) deep++;                       // a picture deeper than its row
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const A = list[i], B = list[j]; if (A[2] !== B[2]) continue; pairs++;
      if (Math.max(A[3], B[3]) - Math.min(A[3] + A[4], B[3] + B[4]) < Math.round(lane * u) - 1) tight++;
    }
  }
  ok(towns.size > 3 && big >= 4 && pairs > 5, `near the seat the towns are drawn building by building (${towns.size} towns, the largest ${big} pictures, ${pairs} neighbours in a row)`);
  ok(tight === 0 && deep === 0, `a lane lies between neighbours and between rows (${tight} pairs closer than the lane, ${deep} pictures deeper than a row)`);

  // 2. one pass, back to front, for the towns and the works on the land alike
  const pass = await p.evaluate(() => STRATA_BENCH.builtPass());
  const kinds = new Set(pass.map(x => x[1])), rising = pass.every((x, i) => !i || pass[i - 1][0] <= x[0]);
  ok(rising && kinds.has('town') && kinds.has('land'), `every town's pictures and the works on the land are drawn in one pass from the back to the front (${pass.length} pictures)`);

  // 3. dragged, every building keeps its place: the same row, the same place along it
  const key = pl => pl.plan.filter(q => q[0] >= 0).map(q => q[0] + ':' + q[1] + ':' + q[2] + ':' + q[3]).sort().join('|');
  const moved = await planAt(seat + 3, 16);
  ok(key(near) === key(moved), `the view dragged three tiles, every building stands where it stood (${towns.size} towns)`);

  // 4. a town that grows keeps every building where it stood
  const grown = await p.evaluate(() => {
    const sizes = []; let kept = true;
    for (let n = 0; n < 18; n++) {
      const before = STRATA_BENCH.townRows(sizes); sizes.push(n % 3 ? [14, 9] : [28, 10]);
      const after = STRATA_BENCH.townRows(sizes);
      if (JSON.stringify(after.slice(0, before.length)) !== JSON.stringify(before)) kept = false;
    }
    return kept;
  });
  ok(grown, 'a town that gains a building keeps every other where it stood, up to eighteen');

  // 5. the sweep: in several worlds, at every size buildings are drawn at, no two built pictures
  // share ground: not two of a town, not two towns' that stand close, not a works beside a town
  for (const world of [7, 3, 11, 4469]) {
    const st = world === 7 ? seat : await open(world);
    const lines = []; let bad = 0, first = '';
    for (const z of [3, 5, 8, 11, 13, 22]) {
      const { plan, step } = await planAt(st, z), hit = sharing(plan), left = await p.evaluate(() => STRATA_BENCH.builtLeft());
      const across = hit.filter(([A, B]) => A[0] !== B[0]).length;
      bad += hit.length; if (hit.length && !first) first = ` first: ${JSON.stringify(hit[0])}`;
      lines.push(`unit ${step[2]}: ${plan.length} pictures, ${hit.length} share (${across} across towns or works)` + (left ? `, ${left.passed} places passed over, ${left.moved} works moved along` : ''));
    }
    ok(bad === 0, `world ${world}: no two built pictures share ground at any size [${lines.join('; ')}]` + first);
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
