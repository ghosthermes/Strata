// Page test: carts, people, pickets, the houses of debate and the banners stand in the
// buildings' own back-to-front order (item 733, after 732; Raven, 22 Dec, of the buildings:
// "clump together and z fight"). Thesis: whatever stands behind a building is drawn behind it.
// Counter: they are drawn on layers over the map, at the people's pace and not the map's, so
// the order is had by drawing the buildings in front again, and a building drawn again can hide
// what stands in front of it, or the seat's mark and a strike's over the town. Synthesis: read
// every picture kept and everything drawn, and ask of each pair that overlaps that the nearer
// foot came later; the same in several worlds, on the flat map and on the globe.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/behind.js
// BEHIND_OUT=dir keeps a picture of each view.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const OUT = process.env.BEHIND_OUT;

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };
const over = (a, b) => a[1] < b[3] && a[3] > b[1] && a[2] < b[4] && a[4] > b[2];

(async () => {
  const b = await chromium.launch(), errs = [], covered = {}, seen = {};
  let wrong = 0, first = '', views = 0;
  const lane = async (world, proj) => {
    const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE + `?bench#world=${world}&era=160`); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin', { timeout: 120000 }); await p.waitForTimeout(800);
    await p.evaluate(n => { document.querySelectorAll('#card').forEach(c => { c.hidden = true; }); if (n) STRATA_BENCH.projSet(n); }, proj);
    await p.waitForTimeout(500);
    // the places worth a look: the seat, the picket lines, the bills on the table, the banners
    const at = await p.evaluate(() => { const S = STRATA_BENCH; return [S.seatTile(), ...S.pickets().at.filter(i => i >= 0).slice(0, 3), ...S.debates().at.slice(0, 2), ...S.living().armies.slice(0, 2).map(a => a[0])]; });
    for (const z of [6, 11, 16]) for (const i of at) {
      await p.evaluate(([i, z]) => STRATA_BENCH.look(i, z), [i, z]); await p.waitForTimeout(proj ? 700 : 300);
      const S = await p.evaluate(() => STRATA_BENCH.stood()); views++;
      if (OUT) await p.screenshot({ path: path.join(OUT, `behind-${world}-${proj || 'flat'}-${z}-${i}.png`) });
      // (one copy of the world is asked: the last drawn, which is the upright one unless the view lies past a pole)
      const pics = S.pics[0].length ? S.pics[0] : S.pics[1];
      for (const layer of Object.keys(S.drawn)) {
        const list = S.drawn[layer].map(q => [q[1], ...q.slice(2), q[0]]), place = new Map(); list.forEach((q, n) => { if (!q[5]) place.set(q.slice(0, 5).join(), n); });
        const fine = list.every((q, n) => !n || list[n - 1][0] <= q[0]);
        if (!fine) { wrong++; first = first || `out of order at ${i}, zoom ${z}`; }
        list.forEach((q, n) => {
          if (q[5]) seen[q[5]] = (seen[q[5]] || 0) + 1;
          let hid = false;
          for (const c of pics) if (c[0] > q[0] && over(q, c)) {
            const m = place.get(c.slice(0, 5).join());
            // (a banner is drawn before the marks and the other banners are kept, so those are not asked of its layer)
            if (layer === 'banner' && (m === undefined)) { const news = c[0] > 1e8, flag = S.drawn.banner.some(t => t[0] && t[1] === c[0] && Math.abs(t[2] - c[1]) < 2); if (news || flag) continue; }
            if (m === undefined || m < n) { wrong++; first = first || `${q[5] || 'a picture'} over what stands in front of it at ${i}, zoom ${z}, world ${world} ${proj}: ${JSON.stringify([q, c])}`; } else hid = true;
          }
          if (hid && q[5]) covered[q[5]] = (covered[q[5]] || 0) + 1;
        });
      }
    }
    await p.context().close();
  };
  await lane(7, ''); await lane(3, ''); await lane(11, 'globe');
  const told = o => Object.keys(o).sort().map(k => o[k] + ' ' + k + (o[k] === 1 ? '' : 's')).join(', ');
  ok(['cart', 'walker', 'picket', 'house', 'banner'].every(k => seen[k] > 0), `carts, people, pickets, houses of debate and banners were all seen (${told(seen)}, in ${views} views)`);
  ok(wrong === 0, `each is drawn after what stands behind it and before what stands in front (${wrong} out of order)` + (first ? ' first: ' + first : ''));
  ok(covered.cart > 0 && covered.walker > 0 && covered.banner > 0, `and some of them do pass behind a building (${told(covered)})`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
