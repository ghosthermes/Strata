// Page test: the figure rule (item 419; Raven, 6 Dec: "a consistent distinction between flavor
// text and its embedded modular deterministic stats or influenced phrases"). Thesis: inside every
// sentence the engine's figures and the world's names stand apart from the prose. Counter: a rule
// applied by hand at each place misses some. Synthesis: it lives in rich(), which every sentence
// passes through; read the legends (the longest run of built sentences) and check that every
// figure is marked as one, and every region and realm named there is marked as a name.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/figures.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench&turbo';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(400);
  await p.click('#play'); await p.waitForTimeout(3000); await p.click('#play'); await p.waitForTimeout(300);
  for (let i = 0; i < 4 && !(await p.$eval('#card', c => c.hidden)); i++) { const go = await p.$('#card #goon'); if (go) await go.click().catch(() => {}); else await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
  await p.evaluate(() => strataPanel.open('legends')); await p.waitForTimeout(300);
  const everywhere = await p.$('#lf button[data-f="all"]');
  if (everywhere) { await everywhere.click(); await p.waitForTimeout(300); }
  const R = await p.$$eval('#events li > span:last-child', (lis, names) => {
    let lines = 0, digits = 0, loose = 0, named = 0, plain = 0, bad = [];
    for (const li of lis) {
      lines++;
      // every digit sits in a figure
      const walk = n => { for (const c of n.childNodes) { if (c.nodeType === 3) { const d = (c.textContent.match(/\d/g) || []).length; if (d && !(c.parentElement.closest('.fig'))) { loose += d; if (bad.length < 3) bad.push(c.textContent); } else digits += d; } else walk(c); } };
      walk(li);
      // every region or realm named in the line is marked as a name
      const marked = [...li.querySelectorAll('.ins')].map(x => x.textContent), text = li.textContent;
      for (const n of names) if (text.includes(n)) { if (marked.some(m => m.includes(n))) named++; else { plain++; if (bad.length < 6) bad.push(n + ' @ ' + text.slice(0, 90)); } }
    }
    return { lines, digits, loose, named, plain, bad };
  }, await p.evaluate(() => STRATA_BENCH.names()));
  ok(R.lines > 5 && R.digits > 0 && R.loose === 0, `every figure in the legends stands as a figure (${R.digits} digits in ${R.lines} lines${R.bad.length ? '; loose: ' + R.bad.join(' | ') : ''})`);
  ok(R.named > 0 && R.plain === 0, `every region and realm named in the legends stands as a name (${R.named} names, ${R.plain} unmarked${R.plain ? ": " + R.bad.join(" / ") : ""})`);
  // the two inks differ from the prose's
  const ink = await p.$eval('#events', ev => { const li = ev.querySelector('li > span:last-child'), f = ev.querySelector('.fig'), n = ev.querySelector('.ins'), c = e => e ? getComputedStyle(e).color : null; return [c(li), c(f), c(n), f ? getComputedStyle(f).fontFamily : '']; });
  ok(ink[1] !== ink[0] && (!ink[2] || (ink[2] !== ink[0] && ink[2] !== ink[1])) && /Atkinson/.test(ink[3]), `figures and names each have their own ink, figures in the ledger face`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
