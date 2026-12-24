// Page test, item 891: the map drawn the new way against the map drawn the old way.
// The speed design's second phase moves the map's layers onto the graphics card one at a time.
// Thesis: a layer that is moved looks as it did, since the same sums are done. Counter: every such
// move has a hundred ways to be a pixel or a shade out, and nobody sees which. Synthesis: the old
// drawing stays behind a switch (`?oldmap`, STRATA_BENCH.oldMap) and this test draws pinned views
// of one stopped world both ways, in the same page, and counts the pixels that differ.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/compare.js
// COMPARE_OUT=dir keeps both pictures of any view that differs. COMPARE_ONLY=text runs the views
// whose name holds the text.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const OUT = process.env.COMPARE_OUT, ONLY = process.env.COMPARE_ONLY || '';
// name, projection, zoom, and what is set first. `allow` is the pixels that may differ, 0 unless a step says why.
// What counts as differing: a pixel is the same if the other picture has its colour, to within SHADE of 255, there or in
// one of the eight pixels round it. (Item 893: the card lays the ground with exact sums where a canvas rounds after each
// layer, a shade or two apart; and a pixel whose middle lies just on the line between two dots takes either of them.
// Before 893 every view was the same to the last bit. The count of pixels not equal to the bit is told beside it.)
// (item 892: near, the movers are stamped upright in whole pixels, where the old way bent each one with the plane and
// straightened it again. Their edges differ, and nothing else may: MOVERS is about a quarter of a hundredth of the picture)
// (The window is one whose map is an even number of pixels each way, 600 by 506. The plane is centred in the map: at an odd
// width every pixel's middle falls just on the line between two dots, as at LINES above, and both drawings round it by chance.)
const ROOM = { width: 1030, height: 600 };
const SHADE = 4;
const MOVERS = 700;
// (item 893: at these sizes of tile many a pixel's middle lies just on the line between two dots of the ground, and the
// canvas falls to either side of it by the rounding of its own sums. A river or a dither there stands one pixel over.)
const LINES = 2900;
// (item 894: the towns, the works, the seats and the arms are stamped upright too, and there are thousands of their edges.
// So each projected view is compared bare, by the rules above, and then with them on by squares of BLOCK pixels: a mark that
// is gone, misplaced or of another colour changes the mean of its square by more than TONE, a sharper edge does not.)
const BLOCK = 8, TONE = 16, BLOCKS = 5;
// (closest, one town of a view may stand on a fold of the plane, where the old way set a mark by a reckoning some pixels out:
// 28 squares in this window, all of them that one town, looked at 24 Dec 2026)
const VIEWS = [
  ['globe, whole', 'globe', 0.5, { allow: LINES }], ['globe, near', 'globe', 3, { allow: LINES }], ['globe, close', 'globe', 9, { allow: MOVERS }], ['globe, closest', 'globe', 16, { allow: MOVERS, marks: 32 }],
  ['globe, by night', 'globe', 3, { night: true, allow: LINES }], ['globe, in winter', 'globe', 3, { month: 0, allow: LINES }], ['globe, with the lantern', 'globe', 5, { lamp: true, allow: MOVERS }],
  ['mercator', 'mercator', 4, {}], ['plain', 'plain', 4, {}], ['flat', '', 4, {}],
];
(async () => {
  const b = await chromium.launch(), errs = []; let failed = 0;
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  const views = VIEWS.filter(v => v[0].includes(ONLY));
  const lane = async mine => {
    const p = await (await b.newContext({ viewport: ROOM })).newPage(); p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
    await p.goto(PAGE + '?bench#world=1015&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin'); await p.waitForTimeout(600);
    const B = (f, a) => p.evaluate(f, a);
    await B(() => {
      const S = window.STRATA_BENCH; S.skyStill(true); S.corona(0); S.projWait(0); window.__keep = {};
      window.__grab = () => {
        const f = document.querySelector('.mapbox') || document.getElementById('map').parentElement, w = f.clientWidth, h = f.clientHeight, t = document.createElement('canvas'); t.width = w; t.height = h;
        const x = t.getContext('2d', { willReadFrequently: true }), pj = document.getElementById('proj');
        for (const id of S.proj().on ? ['proj', 'projsign'] : ['shade', 'glground', 'map', 'sparks']) { const c = document.getElementById(id); if (c && getComputedStyle(c).display !== 'none') x.drawImage(c, 0, 0, w, h); }
        return { cv: t, px: x.getImageData(0, 0, w, h).data };
      };
      window.__sum = () => { const d = window.__grab().px; let n = 2166136261; for (let i = 0; i < d.length; i++) { n ^= d[i]; n = Math.imul(n, 16777619); } return n >>> 0; };
    });
    // (a new box takes many frames to draw where there is no graphics card: wait until all that was asked for is drawn, then
    // until two pictures a little apart are the same)
    const settle = async () => {
      await B(() => { window.STRATA_BENCH.redraw(); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
      let last = -1; for (let k = 0; k < 80; k++) { const s = await B(() => window.STRATA_BENCH.idle() ? window.__sum() : -1); if (s >= 0 && s === last) return true; last = s; await p.waitForTimeout(200); }
      return false;
    };
    let told = false;
    for (const [name, proj, zoom, o] of mine) {
      for (const bare of proj ? [true, false] : [false]) {
      await B(([pr, z, o, bare]) => { const S = window.STRATA_BENCH; S.oldMap(false); S.bareMap(bare); if (S.proj().on !== !!pr || window.__pr !== pr) S.projSet(pr); window.__pr = pr; S.seasonTo(o.month === undefined ? 6 : o.month); S.lanternSet(!!o.lamp); S.nightTo(o.night ? 0.5 : 0.05); S.look(S.seatTile(), z); }, [proj, zoom, o, bare]);
      if (o.lamp) await p.mouse.move(520, 330); else await p.mouse.move(2, 598);
      const s1 = await settle(), lit0 = (await B(() => window.STRATA_BENCH.proj().lit)) || 0;
      await B(() => { window.__keep.a = window.__grab(); window.STRATA_BENCH.oldMap(true); }); const s2 = await settle();
      const d = await B(([SHADE, BLOCK, TONE]) => {
        const a = window.__keep.a.px, g = window.__grab(), c = g.px, w = g.cv.width, h = g.cv.height; let n = 0, worst = 0, lit = 0, bits = 0;
        const far = (p, i, q, j) => Math.max(Math.abs(p[i] - q[j]), Math.abs(p[i + 1] - q[j + 1]), Math.abs(p[i + 2] - q[j + 2]));
        const near = (p, q, i) => { const x = i / 4 % w, y = Math.floor(i / 4 / w); let m = 255; for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) m = Math.min(m, far(p, i, q, (v * w + u) * 4)); return m; }; window.__keep.b = g;
        for (let i = 0; i < a.length; i += 4) { let e = far(a, i, c, i); if (e) bits++; if (e > SHADE) e = Math.max(near(a, c, i), near(c, a, i)); if (e > SHADE) n++; if (e > worst) worst = e; if (c[i] + c[i + 1] + c[i + 2] > 90) lit++; }
        // the squares whose mean colour differs
        let far2 = 0; for (let y = 0; y + BLOCK <= h; y += BLOCK) for (let x = 0; x + BLOCK <= w; x += BLOCK) { const m = [0, 0, 0]; for (let v = 0; v < BLOCK; v++) for (let u = 0; u < BLOCK; u++) { const i = ((y + v) * w + x + u) * 4; for (let k = 0; k < 3; k++) m[k] += a[i + k] - c[i + k]; } if (Math.max(...m.map(Math.abs)) / BLOCK / BLOCK > TONE) far2++; }
        return { far2, n, bits, worst, lit, all: a.length / 4, moved: window.STRATA_BENCH.proj().lit || 0 };
      }, [SHADE, BLOCK, TONE]);
      if (OUT && d.n) for (const k of ['a', 'b']) fs.writeFileSync(path.join(OUT, name.replace(/\W+/g, '-') + (bare ? '-bare' : '') + (k === 'a' ? '-new' : '-old') + '.png'), Buffer.from((await B(k => window.__keep[k].cv.toDataURL(), k)).split(',')[1], 'base64'));
      const still = s1 && s2 && d.lit > d.all / 20, tail = s1 && s2 ? '' : ' (never stood still)';
      if (proj && !bare) check(still && d.far2 <= (o.marks || BLOCKS), `${name}, with its marks: ${d.far2} squares of another tone (${d.n} pixels differ)` + tail);
      else check(still && d.n <= (o.allow || 0), `${name}: ${d.n} of ${d.all} pixels differ` + (d.bits ? `, by ${d.worst} at most (${d.bits} not equal to the bit)` : '') + tail);
      if (proj) check(lit0 > 0 && d.moved === lit0, `${name}: the new way was used for one picture and not for the other`);
      await B(() => { window.STRATA_BENCH.oldMap(false); window.STRATA_BENCH.bareMap(false); });
      }
      // (the ruler of the marks: a map without them must be seen as one)
      if (!told && proj) { await B(() => window.STRATA_BENCH.bareMap(true)); await settle(); const n = await B(([BLOCK, TONE]) => { const a = window.__keep.b.px, g = window.__grab(), c = g.px, w = g.cv.width, h = g.cv.height; let n = 0; for (let y = 0; y + BLOCK <= h; y += BLOCK) for (let x = 0; x + BLOCK <= w; x += BLOCK) { const m = [0, 0, 0]; for (let v = 0; v < BLOCK; v++) for (let u = 0; u < BLOCK; u++) { const i = ((y + v) * w + x + u) * 4; for (let k = 0; k < 3; k++) m[k] += a[i + k] - c[i + k]; } if (Math.max(...m.map(Math.abs)) / BLOCK / BLOCK > TONE) n++; } return n; }, [BLOCK, TONE]); check(n > 6 * BLOCKS, `${name}: a map without its marks is told apart (${n} squares)`); await B(() => window.STRATA_BENCH.bareMap(false)); }
      // (the ruler itself: a real change of the picture must be seen as one)
      if (!told) { told = true; await B(() => { window.STRATA_BENCH.seasonTo(0); window.STRATA_BENCH.nightTo(0.3); }); await settle(); const n = await B(() => { const a = window.__keep.b.px, c = window.__grab().px; let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== c[i] || a[i + 1] !== c[i + 1] || a[i + 2] !== c[i + 2]) n++; return n; }); check(n > 1000, `${name}: another season and hour are told apart (${n} pixels)`); }
    }
    await p.close();
  };
  const LANES = Math.min(3, views.length); await Promise.all(Array.from({ length: LANES }, (_, k) => lane(views.filter((_, i) => i % LANES === k))));
  check(errs.length === 0, 'no script error' + (errs.length ? ' ' + JSON.stringify(errs) : ''));
  await b.close(); console.log(failed ? `compare: ${failed} FAILED` : 'compare: all pass'); process.exit(failed ? 1 : 0);
})();
