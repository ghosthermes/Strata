// The itch zip opens a game kept on 0.147 in legacy/0.155.html. Unzip the web zip to a folder, then
// node release/itch/legacy-test.js <folder>. The page is served under an itch-like address.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const root = process.argv[2] || 'out/itch/html', BASE = 'https://html-classic.itch.zone/html/9/';
const save = JSON.parse(fs.readFileSync(path.join(__dirname, '../../tools/page/old-saves/s147-cap80.json')));
let fail = 0; const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const asked = [];
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); asked.push(u.href);
    if (u.href.startsWith(BASE)) { const rel = decodeURIComponent(u.pathname.slice('/html/9/'.length)) || 'index.html'; const f = path.join(root, rel);
      if (fs.existsSync(f)) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(f) }); return r.fulfill({ status: 404, body: '' }); }
    if (u.hostname.endsWith('workers.dev')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': 'https://html-classic.itch.zone' }, body: '{"ok":true}' });
    return r.abort(); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const store = k => p.evaluate(k => localStorage.getItem(k), k);
  // a player who kept a 0.147.0 game on itch
  await p.goto(BASE + 'index.html?turbo'); await p.evaluate(c => { localStorage.clear(); localStorage.setItem('strata-save', c); }, save.code);
  await p.goto(BASE + 'index.html?turbo'); await p.waitForSelector('#continue', { timeout: 180000 });
  await p.click('#continue');
  await p.waitForSelector('#drift-old', { timeout: 240000 }).catch(() => {});
  const old = await p.$('#drift-old'); ok('Wuliuan: the card leads with Open it in version 0.155', !!old && /0\.155/.test(await old.innerText()));
  ok('the 0.147 game is set aside for the older build', (await store('strata-save-old')) === save.code);
  if (old) { await old.click(); await p.waitForURL(/legacy\/0\.155\.html/, { timeout: 30000 }).catch(() => {});
    ok('it opens legacy/0.155.html', /legacy\/0\.155\.html/.test(p.url()));
    await p.waitForSelector('#continue', { timeout: 180000 }).catch(() => {});
    const c = await p.$('#continue'); ok('0.155 offers Continue', !!c);
    if (c) { await c.click(); await p.waitForFunction(() => typeof window.__strata === 'object' || document.querySelector('#year, .year, #clock'), null, { timeout: 240000 }).catch(() => {});
      await p.waitForTimeout(4000);
      const t = await p.evaluate(() => document.body.innerText);
      ok('0.155 opens it without a changed-save card', !(await p.$('#drift-old')) && !/came back changed/i.test(t));
      ok('at the saved year ' + save.y + ' (the clock reads Y ' + (save.y + 1) + ' · 01 Jan)', t.includes('Y ' + (save.y + 1)));
       } }
  ok('no page errors (' + errs.slice(0, 3).join(' | ') + ')', errs.filter(e => !/ResizeObserver/.test(e)).length === 0);
  ok('nothing asked outside itch and the receiver', asked.every(u => u.startsWith(BASE) || /workers\.dev/.test(u) || u.startsWith('data:') || u.startsWith('blob:')));
  await b.close(); process.exit(fail ? 1 : 0);
})();
