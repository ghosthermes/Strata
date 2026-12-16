// Promo recorder, item 447: one continuous stretch of history, recorded headless from a seeded
// world, for the store page and launch posts. Thesis: a trailer cut by hand shows the best
// moments. Counter: nobody here can cut video, and a cut trailer of a simulation invites the
// question "is it really like that?". Synthesis: one take, no cuts, the clock at speed 5, every
// card answered with its first choice (as tools/page/pacing.js does), so what the viewer sees is
// what the game does on its own; the world is chosen by seed so a good take can be made again.
//
// Run after `cargo run --release --bin strata -- game`:
//   node tools/promo/record.js [seed] [era] [seconds]      # defaults: 7 160 75
// Writes out/promo/strata-<seed>-<era>.webm and, when ffmpeg is installed, an .mp4 beside it
// (H.264, 1600x900, 30 fps: what itch, Reddit and Bluesky take).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const [seed = '7', era = '160', secs = '75'] = process.argv.slice(2);
const ROOT = path.resolve(__dirname, '../..');
const PAGE = 'file://' + path.join(ROOT, 'out/game/strata.html');
const OUT = path.join(ROOT, 'out/promo');
const W = 1600, H = 900;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  // set up the world off camera, then record from the moment the seat is taken
  const ctx = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: OUT, size: { width: W, height: H } } });
  const p = await ctx.newPage();
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.evaluate(() => { const d = document.querySelector('details.setup'); if (d) d.open = true; }); await p.fill('#seed', String(seed)); await p.click('#reseed'); await p.waitForTimeout(1500);
  const e = await p.$(`[data-era="${era}"]`); if (e) { await e.click(); await p.waitForTimeout(1500); }
  await p.click('#begin'); await p.waitForTimeout(600);
  await p.click('#speed [data-s="5"]');
  await p.click('#play');
  const t0 = Date.now(), end = t0 + secs * 1000;
  while (Date.now() < end) {
    await p.waitForTimeout(200);
    if (!(await p.$eval('#card', c => c.hidden))) {
      await p.waitForTimeout(1800);  // let the viewer read the card's title
      const btns = [...await p.$$('#card [data-opt]:not([disabled])'), ...await p.$$('#card #goon'), ...await p.$$('#card .xclose')];
      for (const bt of btns) { await bt.click().catch(() => {}); await p.waitForTimeout(150); if (await p.$eval('#card', c => c.hidden)) break; }
    }
    const running = await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true');
    if (!running && await p.$eval('#card', c => c.hidden)) await p.click('#play').catch(() => {});
  }
  const year = await p.$eval('#year', x => x.textContent);
  const video = p.video(); await ctx.close();
  const webm = path.join(OUT, `strata-${seed}-${era}.webm`);
  fs.renameSync(await video.path(), webm);
  console.log(`recorded ${secs} s, ending ${year}: ${path.relative(ROOT, webm)}`);
  try {
    const mp4 = webm.replace(/\.webm$/, '.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', mp4]);
    console.log('and ' + path.relative(ROOT, mp4));
  } catch (err) { console.log('no mp4 (ffmpeg missing or failed): the .webm stands'); }
  await b.close();
})();
