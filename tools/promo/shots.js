// Store screenshots (item 497): the same seeded world shot at fixed moments, so a new build can be
// shot again by one command. Run after `cargo run --release --bin strata -- game`:
//   node tools/promo/shots.js [seed] [era] [years]      # defaults: 7 160 30
// Writes out/promo/shots/NN-name.png at 1600x900, device scale 2. Cards met on the way are
// answered with their first choice, as tools/page/pacing.js does; the first dilemma is shot
// before it is answered.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [seed = '7', era = '160', years = '30'] = process.argv.slice(2);
const ROOT = path.resolve(__dirname, '../..');
const PAGE = 'file://' + path.join(ROOT, 'out/game/strata.html') + `#world=${seed}&era=${era}`;
const OUT = path.join(ROOT, 'out/promo/shots');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = async name => { await p.mouse.move(800, 897); await p.addStyleTag({ content: '.tip{display:none!important}' }); await p.waitForTimeout(700); await p.screenshot({ path: path.join(OUT, name + '.png') }); console.log('shot ' + name); };
  const cardOpen = () => p.$eval('#card', c => !c.hidden);
  const answer = async () => {
    for (let i = 0; i < 6 && await cardOpen(); i++) {
      const bt = (await p.$('#card [data-opt]:not([disabled])')) || (await p.$('#card #goon')) || (await p.$('#card .xclose'));
      if (bt) await bt.click().catch(() => {}); else await p.keyboard.press('Escape');
      await p.waitForTimeout(250);
    }
  };
  const yearNow = () => p.$eval('#year', x => parseInt((x.textContent.match(/\d+/) || [0])[0]) || 0);
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(1500);
  await shot('01-start');
  await p.click('#begin'); await p.waitForTimeout(800); await answer();
  await p.click('#speed [data-s="5"]');
  const y0 = await yearNow(); let dilemma = false;
  await p.click('#play');
  while ((await yearNow()) - y0 < +years) {
    await p.waitForTimeout(200);
    if (await cardOpen()) {
      if (!dilemma && await p.$('#card [data-opt]')) { await p.waitForTimeout(1200); await shot('02-dilemma'); dilemma = true; }
      await answer();
    }
    const running = await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true');
    if (!running && !(await cardOpen())) await p.click('#play').catch(() => {});
  }
  if (await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true')) await p.click('#play');
  await answer();
  await shot('03-map');
  await p.evaluate(() => strataPanel.open('realm')).catch(() => {}); await shot('04-realm');
  await p.click('#ticker .res[data-fig="treasury"] .v').catch(() => {}); await p.waitForTimeout(600); await shot('05-ledger');
  await p.keyboard.press('Escape'); await p.click('#figclose').catch(() => {});
  await p.click('#brand'); await p.waitForTimeout(300); await p.click('#m-view'); await p.waitForTimeout(500);
  await p.click('[data-proj=globe]'); await p.waitForTimeout(300); await p.click('#vw-back'); await p.waitForTimeout(1500);
  await shot('06-globe');
  console.log('year ' + (await yearNow()) + (errs.length ? '; page errors: ' + errs.join(' | ') : '; no page errors'));
  await b.close();
})();
