// Page test, item 869: the helper engines inside another site's page frame, as on itch.io.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/framed.js
// itch.io shows a game in a frame served from a second site. Thesis: the helpers are made from a
// piece of the page itself, so a frame changes nothing. Counter: a frame may carry a sandbox or a
// content policy, and a policy refuses a worker without an exception the page can catch at once.
// Synthesis: the built page is served from one site inside a page of another, four ways: plain, as
// itch.io does; sandboxed with no origin of its own (so no storage either); with a policy that
// refuses every worker; and with one that refuses those made from a blob. In each the world is
// made, a page of levers fills with the same strips, and nothing breaks.
const path = require('path'), http = require('http'), fs = require('fs');
const { chromium } = require('playwright');
const GAME = fs.readFileSync(path.resolve(__dirname, '../../out/game/strata.html'));
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got).slice(0, 500))); if (!ok) failed++; };
const WAYS = [
  ['a frame from another site, as itch.io shows it', '', '', true],
  ['a sandboxed frame with no origin of its own', 'sandbox="allow-scripts"', '', null],
  ['a policy that refuses every worker', '', "worker-src 'none'", false],
  ['a policy that refuses a worker made from a blob', '', "worker-src 'self'", false],
];
const answer = () => { const c = document.querySelector('#card'); if (c && !c.hidden) { const b = [...c.querySelectorAll('button')].filter(e => !e.disabled && e.offsetParent && !/Leave|Abdicate|New|Load|Main menu/i.test(e.textContent))[0]; if (b) b.click(); } };
(async () => {
  const serve = f => new Promise(r => { const s = http.createServer(f); s.listen(0, '127.0.0.1', () => r(s)); });
  const game = await serve((q, a) => { const w = WAYS[+q.url.split('/')[1]]; const h = { 'content-type': 'text/html; charset=utf-8' }; if (w && w[2]) h['content-security-policy'] = w[2]; a.writeHead(200, h); a.end(GAME); });
  const site = await serve((q, a) => { const i = +q.url.slice(1) || 0; a.writeHead(200, { 'content-type': 'text/html' });
    a.end(`<body style="margin:0"><iframe ${WAYS[i][1]} allow="autoplay; fullscreen *; gamepad; clipboard-write" allowfullscreen style="border:0;width:1600px;height:900px" src="http://127.0.0.1:${game.address().port}/${i}/?turbo&bench&noahead#world=1015&era=80"></iframe>`); });
  const b = await chromium.launch(), out = [];
  const run = async i => {
    const errs = [], p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
    await p.addInitScript("Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 });");
    await p.goto(`http://localhost:${site.address().port}/${i}`);
    const f = await (await p.waitForSelector('iframe')).contentFrame();
    await f.waitForSelector('#begin', { timeout: 180000 }); await f.click('#begin'); await p.waitForTimeout(400);
    for (let m = 0; m < 3; m++) { await f.evaluate(() => window.__strata.month()); await f.evaluate(answer); }
    await f.evaluate(() => window.strataPanel.open('realm', 'budget'));
    await f.waitForFunction(() => { const e = [...document.querySelectorAll('#pane-realm .lever .fore')]; return e.length && !e.some(x => /…/.test(x.textContent)) && !window.__strata.foreStat().job; }, null, { timeout: 180000, polling: 200 });
    out[i] = Object.assign(await f.evaluate(() => ({ strips: [...document.querySelectorAll('#pane-realm .lever .fore')].map(e => e.textContent).join('|'), sum: window.STRATA_BENCH.sum(), n: window.STRATA_BENCH.help.count, made: window.STRATA_BENCH.made.count.made, framed: window.top !== window, iso: !!window.crossOriginIsolated })), { errs });
    await p.context().close();
  };
  await Promise.all([run(0), run(2)]); await Promise.all([run(1), run(3)]);
  WAYS.forEach(([name, , , helped], i) => { const o = out[i];
    check(name + (o.n.rolls ? ': the helpers work' : ': the page does the work itself'), o.framed && !o.errs.length && (helped === null || (helped ? o.n.rolls > 0 && o.made > 0 && !o.n.refused : o.n.rolls === 0 && o.made === 0)), o);
    check('  the same world and the same strips', o.sum === out[0].sum && o.strips === out[0].strips && o.strips.length > 0, [o.sum, out[0].sum]); });
  await b.close(); game.close(); site.close(); console.log(failed ? `framed: ${failed} FAILED` : 'framed: all pass'); process.exit(failed ? 1 : 0);
})();
