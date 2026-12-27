// Page test, items 553 and 556 to 558: Victoria 3's frame, second round. Raven, 22 Dec 2026: "some
// screens actually take over the whole screen interface, like the government panels", "popup
// windows that can be minimized, some ignored, some time out, but some critical ones won't let you
// continue time until you choose", "loading screens have tips too". Run after
// `cargo run --release --bin strata -- game`:
//   node tools/page/windows.js
// Checks, in play on a wide screen: the loading plate carries a tip and another on asking; the four
// pages of politics open over the whole map with the four as tabs, and the square puts a page back
// beside the map (and any other page over it); the outliner pins what is under way and a pin opens
// its page; an event's window stands over the map below the clock with a strip that names its
// kind, and its bar sets it aside and the right edge brings it back.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=6963&era=160';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  // (a throw must not leave the browser open and the run hanging)
  try {
  const errs = [], navs = [];
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', e => errs.push(e.message));
    // (a load in the middle of play would break every read after it: name where the page went)
    let loads = 0; p.on('load', () => { if (++loads > 1) { navs.push(p.url()); console.log('note ' + w + ': the page loaded again, at ' + p.url()); } });
    await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
    const box = id => p.$eval(id, e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; });
    // the loading plate's tip (filled while history ran; shown again here to read it)
    const tip = () => p.evaluate(() => [document.getElementById('loadtiph').textContent, document.getElementById('loadtipb').textContent]);
    const t0 = await tip();
    check(w + ': the loading plate carried a tip', t0[0].length > 2 && t0[1].length >= 60 && !(await p.$eval('#loadtip', e => e.hidden)), t0);
    await p.evaluate(() => { document.getElementById('loadtipnext').click(); });
    const t1 = await tip();
    check(w + ': it gives another on asking', t1[0] !== t0[0] && t1[1].length >= 60, t1);
    check(w + ': the tip is out of sight once the world is made', !(await p.isVisible('#loadtip')), null);
    await p.click('#begin'); await p.waitForTimeout(400);
    const fr = await box('#frame'), map0 = await box('#map');
    // (item 554) the risk block leads with gauges and badges; its prose is folded, and stays as the player left it
    // (260 letters until the plain words of items 958 and 959, which are longer: three causes and a crisis just past now come to 330)
    await p.evaluate(() => strataPanel.open('realm', 'overview')); await p.waitForTimeout(250);
    const risk = await p.evaluate(() => { const r = document.querySelector('#pane-realm .risk'); if (!r) return null; const d = r.querySelector('details.rread'); return { fig: !!r.querySelector('.riskhead > .fig'), badges: r.querySelectorAll('.rbadge').length, open: d && d.open, words: d ? d.querySelector('div').textContent.length : 0, shown: [...r.children].filter(x => x.tagName !== 'DETAILS').map(x => x.textContent).join(' ').length }; });
    check(w + ': the risk block leads with a figure and badges, its prose folded', !!risk && risk.fig && risk.badges >= 1 && risk.open === false && risk.words > 60 && risk.shown < 340, risk);
    if (risk) { await p.click('#pane-realm details.rread > summary'); await p.waitForTimeout(200); await p.evaluate(() => window.__strata.month()); await p.waitForTimeout(300);
      check(w + ': unfolded, it stays unfolded when the month turns', await p.evaluate(() => { const d = document.querySelector('#pane-realm details.rread'); return !!d && d.open; }), null); }

    // politics over the whole map
    for (const s of ['causes', 'classes', 'laws', 'hegemony']) {
      await p.evaluate(s => strataPanel.open('realm', s), s); await p.waitForTimeout(250);
      const side = await box('#side'), got = await p.evaluate(() => ({ full: document.body.classList.contains('panelfull'), title: document.getElementById('paneltitle').textContent, tabs: [...document.querySelectorAll('#paneltabs button')].map(x => [x.dataset.rail, x.getAttribute('aria-pressed'), x.offsetWidth > 0]), at: strataPanel.at() }));
      check(w + ': ' + s + ' opens over the whole map, one of four tabs', got.full && side.r > fr.r - 4 && side.w > fr.w * 0.9 && got.title === 'Politics' && got.tabs.length === 4 && got.tabs.every(t => t[2]) && got.tabs.filter(t => t[1] === 'true').map(t => t[0]).join() === 'realm:' + s, [got, side]);
    }
    const clock = await box('#clock'), wide = await box('#panelwide'), shut = await box('#panelclose');
    check(w + ': the clock stays in sight and clear of the page\'s buttons', await p.evaluate(() => { const c = document.getElementById('clock'), r = c.getBoundingClientRect(); return c.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }) && shut.r < (await box('#timebox')).x && wide.r <= shut.x + 1 && wide.w > 10, [clock, wide, shut]);
    const over = await p.evaluate(() => { const s = document.getElementById('side'); return [...document.querySelectorAll('#pane-realm > :not([hidden])')].filter(x => x.offsetWidth && x.getBoundingClientRect().right > s.getBoundingClientRect().right + 1).length; });
    check(w + ': nothing on the wide page runs off its edge', over === 0 && await p.evaluate(() => { const s = document.getElementById('pane-realm'); return s.scrollWidth <= s.clientWidth + 1; }), over);
    await p.click('#paneltabs [data-rail="realm:laws"]'); await p.waitForTimeout(250);
    check(w + ': a tab opens its page', await p.evaluate(() => strataPanel.at()) === 'realm:laws', null);
    await p.click('#panelwide'); await p.waitForTimeout(250);
    let side = await box('#side');
    check(w + ': the square puts the page back beside the map', !(await p.evaluate(() => document.body.classList.contains('panelfull'))) && side.w < fr.w * 0.5 && await p.$eval('#panelwide', e => e.getAttribute('aria-pressed')) === 'false' && await p.$eval('#paneltitle', e => e.textContent) === 'Politics' && await p.isVisible('#paneltabs [data-rail="realm:laws"]'), side);   // (item 881: the four stay tabs under the head)
    await p.click('#panelwide'); await p.waitForTimeout(200);
    // (item 882: with nothing open Esc brings up the menu and stops the clock, so a card is answered or shut
    //  in one step in the page, and Esc is never sent once the card has gone of itself)
    const answer = () => p.evaluate(() => { const c = document.getElementById('card'); if (c.hidden) return; const o = c.querySelector('[data-opt]:not([disabled])'); if (o) o.click(); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
    await p.evaluate(() => strataPanel.open('realm', 'build')); await p.waitForTimeout(250);
    side = await box('#side');
    check(w + ': Build opens beside the map as before', !(await p.evaluate(() => document.body.classList.contains('panelfull'))) && side.w < fr.w * 0.5 && !(await p.isVisible('#paneltabs')), side);
    await p.click('#panelwide'); await p.waitForTimeout(250);
    check(w + ': and the square puts it over the map too', await p.evaluate(() => document.body.classList.contains('panelfull')) && (await box('#side')).w > fr.w * 0.9, null);
    await p.click('#panelwide'); await p.waitForTimeout(200);
    await p.evaluate(() => strataPanel.open('realm', 'laws')); await p.waitForTimeout(200);
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    check(w + ': Esc shuts a wide page and the map is whole again', !(await p.isVisible('#side')) && !(await p.evaluate(() => document.body.classList.contains('panelfull'))), null);
    // events: run until windows come
    await p.keyboard.press('5'); await p.click('#play');
    const seen = {}; let parked = false, pinsOk = null;
    for (let k = 0; k < 260 && !(seen.hold && seen.news && parked && pinsOk); k++) {
      await p.waitForTimeout(250);
      if (!pinsOk && await p.isVisible('#pins button[data-alert]')) {
        const pin = await p.$eval('#pins button[data-alert]', x => x.dataset.alert), ob = await box('#outliner'), ck = await box('#clock');
        const cardUp = !(await p.evaluate(() => document.getElementById('card').hidden));
        if (!cardUp) {
          // (pressed in the page: at speed 5 the pins are redrawn faster than a pointer settles)
          const press = sel => p.evaluate(sel => { const x = document.querySelector(sel); if (x) x.click(); }, sel);
          await press('#pins button.ph'); await p.waitForTimeout(120);
          const folded = await p.$eval('#pins section', x => x.querySelectorAll('button').length);
          await press('#pins button.ph'); await p.waitForTimeout(120);
          await press('#pins button[data-alert]'); await p.waitForTimeout(250);
          pinsOk = [ob.y >= ck.b - 2 && ob.r > fr.r - 40, folded === 1, await p.evaluate(() => strataPanel.at()) === 'realm:' + pin];
          await p.evaluate(() => strataPanel.close());
        }
      }
      if (await p.evaluate(() => document.getElementById('card').hidden)) { if (await p.evaluate(() => document.getElementById('clock').dataset.run === '0')) await p.click('#play').catch(() => {}); continue; }
      await p.waitForTimeout(150);
      const st = await p.evaluate(() => { const c = document.getElementById('card'), bar = c.querySelector('.evbar'), bx = c.firstElementChild.getBoundingClientRect(), ck = document.getElementById('clock').getBoundingClientRect(); return { float: c.classList.contains('float'), kind: bar ? bar.className.replace('evbar', '').trim() || 'news' : null, text: bar ? bar.querySelector('b').textContent : null, min: !!c.querySelector('.evbar .xmin'), x: !!c.querySelector('.evbar .xclose'), top: bx.top, clockB: ck.bottom, dim: getComputedStyle(c).backgroundColor, h2: (c.querySelector('h2') || {}).textContent }; });
      if (st.float && st.kind && !seen[st.kind]) {
        seen[st.kind] = st;
        check(w + ': an event\'s window (' + st.kind + ', "' + st.text + '") stands over the map below the clock, with its strip', st.min && st.x && st.top >= st.clockB - 2 && /rgba\(0, 0, 0, 0\)|transparent/.test(st.dim) && st.text.length > 2, st);
      }
      if (st.float && st.kind === 'hold' && !seen.held) {
        seen.held = true;
        const y0 = await p.$eval('#year', e => e.textContent);
        await p.click('#play'); await p.waitForTimeout(900);
        check(w + ': the clock will not run under a window that holds it', await p.$eval('#year', e => e.textContent) === y0 && await p.$eval('#clock', c => c.dataset.run) === '0', y0);
      }
      if (st.float && !parked) {
        await p.click('#card .xmin'); await p.waitForTimeout(200);
        const away = await p.evaluate(() => ({ hidden: document.getElementById('card').hidden, parked: !document.getElementById('parked').hidden && document.getElementById('parked').textContent, waiting: !document.getElementById('waiting').hidden && document.getElementById('waiting').textContent }));
        check(w + ': its bar sets it aside, and the right edge holds it', away.hidden && !!(away.parked || away.waiting), away);
        // (the clock runs on at full speed under a question set aside, and by the press another may
        //  have taken its place: what comes back is held to what the button said as it was pressed)
        const back = await p.evaluate(async sel => { const c = document.getElementById('card'), b = document.querySelector(sel), said = b.textContent; b.click(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const h = (c.querySelector('h2') || {}).textContent; return [!c.hidden, c.classList.contains('float'), !!h && said.includes(h), document.getElementById('parked').hidden, said, h]; }, away.parked ? '#parked' : '#waiting');
        check(w + ': a press there brings back what it named', back.slice(0, 4).every(x => x), back);
        parked = true;
      }
      await answer();
      await p.waitForTimeout(150);
    }
    // (which news the years bring is the world's luck; the Realm page can always open one event's window)
    if (!seen.news) {
      for (let k = 0; k < 6 && !(await p.$eval('#card', c => c.hidden)); k++) { await answer(); await p.waitForTimeout(150); }
      await p.evaluate(() => { strataPanel.open('realm', 'overview'); }); await p.waitForTimeout(250);
      await p.evaluate(() => { const b = document.querySelector('#pane-realm [data-ev]'); if (b) b.click(); }); await p.waitForTimeout(300);
      const st = await p.evaluate(() => { const c = document.getElementById('card'), bar = c.querySelector('.evbar'); return { up: !c.hidden, float: c.classList.contains('float'), text: bar ? bar.querySelector('b').textContent : null, min: !!c.querySelector('.evbar .xmin') }; });
      if (st.up && st.float && st.text === 'News' && st.min) seen.news = st;
      check(w + ': an event\'s window opened from the Realm page carries the News strip', !!seen.news, st);
      await answer(); await p.waitForTimeout(150);
    }
    check(w + ': a window that holds the clock and a piece of news were both seen', !!seen.hold && !!seen.news, Object.keys(seen));
    check(w + ': the outliner pins what is under way; a group folds; a pin opens its page', !!pinsOk && pinsOk.every(Boolean), pinsOk);
    const tut = await p.$$eval('[data-tut]', xs => xs.map(x => x.dataset.tut));
    check(w + ': the tutorial\'s new names are there', ['parked', 'pins', 'panel-wide'].every(n => tut.includes(n)), tut);
    await p.close();
  }
  check('no script errors', errs.length === 0, errs);
  check('the page was loaded once a size', navs.length === 0, navs);
  } catch (e) { check('the run reached its end', false, String(e && e.message || e).split('\n')[0]); }
  await b.close().catch(() => {});
  process.exit(failed ? 1 : 0);
})();
