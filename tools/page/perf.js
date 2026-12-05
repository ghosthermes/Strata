// Page test, item 401: the map's performance budget. Thesis: the Ground (M8) wants a larger,
// finer, looping map. Counter: a map that stutters is a map nobody plays. Synthesis: measure what
// the map costs in a desktop browser window and fail any release over the budget in
// perf-budget.json. Phones are not a target (Raven, 5 Dec), so no phone figures gate a release;
// PERF_PHONE=1 still measures a slowed phone-sized window, for information only.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/perf.js
// PERF_OUT=file writes the figures as JSON as well.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo&bench';
const BUDGET = JSON.parse(fs.readFileSync(path.join(__dirname, 'perf-budget.json'), 'utf8'));

// frame times (ms between animation frames) for `ms` milliseconds, while `act` runs
async function frames(p, ms, act) {
  await p.evaluate(() => { window.__f = []; let last = performance.now(); const tick = t => { window.__f.push(t - last); last = t; if (window.__on) requestAnimationFrame(tick); }; window.__on = true; requestAnimationFrame(tick); });
  const end = Date.now() + ms;
  if (act) await act(end);
  const left = end - Date.now(); if (left > 0) await p.waitForTimeout(left);
  const f = await p.evaluate(() => { window.__on = false; return window.__f.slice(1); });
  f.sort((a, b) => a - b);
  const q = x => f.length ? +f[Math.min(f.length - 1, Math.floor(f.length * x))].toFixed(1) : null;
  return { n: f.length, p50: q(0.5), p95: q(0.95), worst: f.length ? +f[f.length - 1].toFixed(1) : null };
}

async function measure(b, shape) {
  const ctx = await b.newContext(shape.phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (shape.slow > 1) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: shape.slow }); }
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  const ready = await p.evaluate(() => performance.now());
  const r = { shape: shape.name, ready_ms: Math.round(ready) };
  const B = await p.evaluate(() => ({ boot: window.STRATA_BENCH.boot[0], world: window.STRATA_BENCH.worldBytes, wasm: window.STRATA_BENCH.wasmBytes() }));
  r.era = B.boot.era; r.engine_boot_ms = Math.round(B.boot.engine); r.world_read_ms = Math.round(B.boot.world);
  r.world_kb = Math.round(B.world / 1024);
  await p.click('#begin'); await p.waitForTimeout(500);
  await p.click('#play');
  r.playing = await frames(p, 5000);
  // panned with the clock stopped, so the figure is the map's own cost, not the engine's
  await p.click('#play'); await p.waitForTimeout(300);
  const box = await p.$eval('#map', c => { const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  r.panning = await frames(p, 4000, async end => {
    await p.mouse.move(cx, cy); await p.mouse.down();
    for (let i = 0; Date.now() < end - 100; i++) { await p.mouse.move(cx + Math.sin(i / 6) * box.w / 4, cy + Math.cos(i / 6) * box.h / 6); await p.waitForTimeout(16); }
    await p.mouse.up();
  });
  // and again zoomed in on the seat, where the towns, banners, fields, roads and buildings are drawn (0.101.0, 0.102.0)
  await p.evaluate(() => window.STRATA_BENCH.look && window.STRATA_BENCH.look(window.STRATA_BENCH.seatTile(), 9)); await p.waitForTimeout(300);
  r.panningNear = await frames(p, 4000, async end => {
    await p.mouse.move(cx, cy); await p.mouse.down();
    for (let i = 0; Date.now() < end - 100; i++) { await p.mouse.move(cx + Math.sin(i / 6) * box.w / 4, cy + Math.cos(i / 6) * box.h / 6); await p.waitForTimeout(16); }
    await p.mouse.up();
  });
  r.frame_kb = Math.round(await p.evaluate(() => window.STRATA_BENCH.frameBytes) / 1024);
  r.wasm_mb = +((await p.evaluate(() => window.STRATA_BENCH.wasmBytes())) / 1048576).toFixed(1);
  r.js_heap_mb = +((await p.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0)) / 1048576).toFixed(1);
  r.errors = errs.length;
  await ctx.close();
  return r;
}

(async () => {
  const b = await chromium.launch();
  const rows = [];
  const shapes = [{ name: 'desktop', phone: false, slow: 1 }];
  if (process.env.PERF_PHONE) shapes.push({ name: 'phone', phone: true, slow: 4 });
  for (const shape of shapes) rows.push(await measure(b, shape));
  await b.close();
  let failed = 0;
  for (const r of rows) {
    const lim = BUDGET[r.shape];
    if (!lim) { console.log(`info ${r.shape}: not a target, not gated`); continue; }
    console.log(`${r.shape}: ready ${r.ready_ms} ms (new game at year ${r.era} ${r.engine_boot_ms}, world read ${r.world_read_ms}); world ${r.world_kb} KB, frame ${r.frame_kb} KB; wasm ${r.wasm_mb} MB, js heap ${r.js_heap_mb} MB`);
    console.log(`${r.shape}: playing p50 ${r.playing.p50} / p95 ${r.playing.p95} ms (${r.playing.n} frames); panning, clock stopped, p50 ${r.panning.p50} / p95 ${r.panning.p95} ms (${r.panning.n} frames); zoomed in on the seat, p50 ${r.panningNear.p50} / p95 ${r.panningNear.p95} ms (${r.panningNear.n} frames)`);
    const over = [];
    const cap = (name, v, max) => { if (max !== undefined && v > max) over.push(`${name} ${v} > ${max}`); };
    cap('ready_ms', r.ready_ms, lim.ready_ms); cap('playing p95', r.playing.p95, lim.frame_p95_ms); cap('panning p95', r.panning.p95, lim.frame_p95_ms); cap('panning near p95', r.panningNear.p95, lim.frame_p95_ms);
    cap('wasm_mb', r.wasm_mb, lim.wasm_mb); cap('js_heap_mb', r.js_heap_mb, lim.js_heap_mb); cap('frame_kb', r.frame_kb, lim.frame_kb); cap('errors', r.errors, 0);
    if (over.length) { failed++; console.log(`FAIL ${r.shape} over budget: ${over.join('; ')}`); } else console.log(`ok   ${r.shape} within budget`);
  }
  if (process.env.PERF_OUT) fs.writeFileSync(process.env.PERF_OUT, JSON.stringify(rows, null, 1));
  process.exit(failed ? 1 : 0);
})();
