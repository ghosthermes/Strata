// Page test: panning a looping map. Thesis: a drag moves the view by what the hand moved.
// Counter: on a map that loops, the view's centre is kept inside one period of the plane, and a
// slip there moves the view somewhere else entirely; 0.97.0 snapped to the map's middle when a
// pan went west past the seam (Raven's report, 5 Dec). Synthesis: drag across the seam both
// ways and over both poles in small steps, and check after every step that the view moved by
// the drag and nothing more, up to the plane's periods: a world along, or two worlds down and
// half a world along (the copy past a pole is turned round, so two rows down is the same place).
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/pan.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo&bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('#begin'); await p.waitForTimeout(600);
  const view = () => p.evaluate(() => window.STRATA_BENCH.view());
  const v0 = await view();
  const box = await p.$eval('#map', c => { const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const { W, H } = v0;   // the world's own size (generator 4: 660 by 284)
  // how far (in tiles) the view is from where the drag should have put it, after the periods
  const off = (a, c, ex, ey) => {
    let dx = c.vx - a.vx - ex, dy = c.vy - a.vy - ey;
    const k = Math.round(dy / (2 * H)); dy -= k * 2 * H; dx -= k * W / 2;
    dx -= Math.round(dx / W) * W;
    return Math.hypot(dx, dy);
  };
  const drag = async (dx, dy) => {
    await p.mouse.move(cx, cy); await p.mouse.down();
    for (let i = 1; i <= 4; i++) { await p.mouse.move(cx + dx * i / 4, cy + dy * i / 4); await p.waitForTimeout(8); }
    await p.mouse.up(); await p.waitForTimeout(30);
  };
  async function walk(name, dx, dy, steps) {
    let worst = 0, at = '', a = await view();
    for (let s = 0; s < steps; s++) {
      await drag(dx, dy);
      const c = await view(), d = off(a, c, -dx / a.cw, -dy / a.cw);
      if (d > worst) { worst = d; at = `step ${s + 1}: (${a.vx.toFixed(1)}, ${a.vy.toFixed(1)}) to (${c.vx.toFixed(1)}, ${c.vy.toFixed(1)})`; }
      a = c;
    }
    ok(worst < 0.5, `${name}: every step moved the view by the drag (worst slip ${worst.toFixed(2)} tiles${worst >= 0.5 ? ', ' + at : ''})`);
  }
  ok(v0.loops, 'a new game is on a looping map');
  // enough steps of 90 px to go once round the world, and over both poles
  const across = Math.ceil(W * v0.cw / 90) + 2, down = Math.ceil(2 * H * v0.cw / 90) + 2;
  await walk('west across the seam', 90, 0, across);
  await walk('east across the seam', -90, 0, across);
  await walk('north over the pole', 0, 90, down);
  await walk('south over the pole', 0, -90, down);
  await walk('diagonally', 70, 60, across);
  // a tap is not a pan
  const t0 = await view(); await p.mouse.click(cx, cy); await p.waitForTimeout(50); const t1 = await view();
  ok(off(t0, t1, 0, 0) < 1e-9, 'a tap leaves the view where it was');
  // zoomed in, the wheel keeps the spot under the pointer, near the seam as anywhere
  await p.mouse.move(cx, cy); for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(20); }
  await p.waitForTimeout(100);
  const z = await view();
  ok(z.zoom > 3, `the wheel zooms in (zoom ${z.zoom.toFixed(1)})`);
  await walk('zoomed in, west across the seam', 300, 0, Math.ceil(W * z.cw / 300) + 2);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
