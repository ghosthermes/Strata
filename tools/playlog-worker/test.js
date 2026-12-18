#!/usr/bin/env node
// The receiver against a stand-in for D1: node tools/playlog-worker/test.js
(async () => {
  const { default: worker, clean } = await import('./worker.js');
  const rows = new Map();
  const DB = { prepare: sql => ({ bind: (...a) => ({
    run: async () => { if (/^INSERT/.test(sql)) { const old = rows.get(a[0]); rows.set(a[0], { id: a[0], first: old ? old.first : a[1], upd: a[1], v: a[2], seed: a[3], era: a[4], y: a[5], over: a[6], nlines: a[7], doc: a[8] }); } else rows.delete(a[0]); },
    first: async () => rows.get(a[0]) || null,
    all: async () => ({ results: [...rows.values()].filter(r => r.upd > a[0]).slice(0, a[1]).map(({ doc, ...r }) => r) }),
  }) }) };
  const env = { DB, READ_KEY: 'k'.repeat(24), LOGS: 'on' };
  const itch = 'https://html-classic.itch.zone', doc = { id: 'abc123xyz', v: '0.151.0', engine: 12, seed: 7, era: 160, y0: 160, y: 162, over: false, lines: ['Y161 sp3 40s | line 1>2'], errs: [], code: 'S1.x', ip: '1.2.3.4' };
  const call = (path, o = {}) => worker.fetch(new Request('https://w.example' + path, o), env);
  const post = (body, origin = itch) => call('/log', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { origin } });
  let fail = 0; const check = (what, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) { fail = 1; console.log('     ', got); } };
  let r = await post(doc);
  check('a log from an itch page is kept', r.status === 200 && rows.size === 1 && r.headers.get('access-control-allow-origin') === itch, r.status);
  check('only the known fields are kept', !/1\.2\.3\.4/.test(rows.get('abc123xyz').doc), rows.get('abc123xyz').doc);
  r = await post(Object.assign({}, doc, { y: 170 }));
  check('the same run overwrites its row', rows.size === 1 && rows.get('abc123xyz').y === 170, [...rows.values()]);
  check('another site is refused', (await post(doc, 'https://evil.example')).status === 403 && (await post(doc, 'https://itch.io.evil.example')).status === 403, null);
  check('a malformed log is refused', (await post('{')).status === 400 && (await post({ id: 'x', lines: [] })).status === 400 && (await post(Object.assign({}, doc, { lines: [5] }))).status === 400, null);
  check('an oversized log is refused', (await post(Object.assign({}, doc, { code: 'x'.repeat(230000) }))).status === 413, null);
  check('reading needs the key', (await call('/runs')).status === 401 && (await call('/run/abc123xyz', { headers: { authorization: 'Bearer nope' } })).status === 401, null);
  const auth = { authorization: 'Bearer ' + env.READ_KEY };
  const list = await (await call('/runs?since=2026-01-01', { headers: auth })).json();
  check('the key lists runs without their documents', list.runs.length === 1 && list.runs[0].id === 'abc123xyz' && !('doc' in list.runs[0]), list);
  const one = await (await call('/run/abc123xyz', { headers: auth })).json();
  check('the key reads one run whole', one.y === 170 && one.lines.length === 1 && one.code === 'S1.x', one);
  check('no key set means nobody reads', (await worker.fetch(new Request('https://w.example/runs', { headers: { authorization: 'Bearer ' } }), { DB })).status === 401, null);
  env.LOGS = 'off'; check('closed answers 410', (await post(doc)).status === 410, null); env.LOGS = 'on';
  await call('/run/abc123xyz', { method: 'DELETE', headers: auth });
  check('a run can be removed', rows.size === 0, rows.size);
  check('clean drops a bad id', clean({ id: 'A B', lines: [] }) === null, null);
  process.exit(fail);
})();
