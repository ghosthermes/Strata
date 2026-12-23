// The receiver for Strata's play logs from itch.io (item 533). One Cloudflare Worker and one D1
// table; nothing else runs anywhere. The game's page (crates/cli/assets/page/08-playlog.js)
// POSTs a run's log here as JSON, at most once a minute, and the same run id overwrites its row.
//   POST /log         from the game. No key. Only from an itch.io page, only a well-formed log.
//   GET  /runs        list runs, newest first. ?since=<ISO time>&limit=<n>. Needs the read key.
//   GET  /run/<id>    one run's whole document. Needs the read key.
//   DELETE /run/<id>  remove one run (a player asked). Needs the read key.
//   GET  /players     for each browser number: games, days played, first and last. Needs the read key.
//   DELETE /player/<pid>  remove every run under one browser number. Needs the read key.
//   GET  /sets        for each set of instruments: seconds heard, summed over every run. No key (item 808).
// A log may carry `pid`, a random number the game keeps in the player's browser (item 595). Logs
// from builds before it carry none and are kept as before.
// A log may carry `kits`: for each set of instruments, the seconds it was heard in that run and how
// many of them the player had chosen the set by hand (item 808). /sets gives out only the sums, and
// nothing at all until MIN_RUNS runs carry any, so no one game can be read out of it.
// What is kept: the document the game sent, and the time it arrived. The caller's network
// address, user agent and referrer are not read and not stored.
const MAX_BODY = 220000, MAX_LINES = 300, MAX_LINE = 2000, MAX_CODE = 120000;
const MIN_RUNS = 10, RUN_CAP = 14400, SETS_AGE = 600;   // (one run counts four hours at most; the sums are worked out once in ten minutes)
const ORIGIN_OK = /^https:\/\/([a-z0-9-]+\.)*itch\.(zone|io)$/;
const str = (x, n) => typeof x === "string" && x.length <= n;
const num = x => typeof x === "number" && Number.isFinite(x);

// The seconds by set, or "": at most 32 short lower-case names, each [heard, chosen] in whole seconds.
export function kits(k) {
  if (!k || typeof k !== "object" || Array.isArray(k)) return "";
  const out = {}; let n = 0;
  for (const [name, v] of Object.entries(k)) {
    if (n >= 32) break;
    if (!/^[a-z]{2,12}$/.test(name) || !Array.isArray(v) || !num(v[0]) || v[0] < 1) continue;
    const a = Math.min(864000, Math.round(v[0])), c = num(v[1]) ? Math.max(0, Math.min(a, Math.round(v[1]))) : 0;
    out[name] = [a, c]; n++;
  }
  return n ? out : "";
}
// The sums /sets gives out, from the `kits` column of the rows.
export function tally(rows) {
  const sets = {}; let runs = 0;
  for (const r of rows) {
    let k = null; try { k = kits(JSON.parse(r.kits)); } catch (e) {}
    if (!k) continue;
    runs++;
    const all = Object.values(k).reduce((t, v) => t + v[0], 0), f = all > RUN_CAP ? RUN_CAP / all : 1;
    for (const [name, v] of Object.entries(k)) { const s = sets[name] || (sets[name] = { secs: 0, chosen: 0, runs: 0 }); s.secs += Math.round(v[0] * f); s.chosen += Math.round(v[1] * f); s.runs++; }
  }
  return runs < MIN_RUNS ? { runs, need: MIN_RUNS, sets: {} } : { runs, sets };
}

// Keeps only the fields the game is known to send, each within its bounds, or returns null.
export function clean(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  if (!str(d.id, 24) || !/^[a-z0-9]{6,24}$/.test(d.id)) return null;
  if (!Array.isArray(d.lines) || d.lines.length > MAX_LINES || !d.lines.every(l => str(l, MAX_LINE))) return null;
  const errs = Array.isArray(d.errs) ? d.errs.filter(e => str(e, 400)).slice(0, 30) : [];
  const s = (x, n) => (str(x, n) ? x : ""), n = x => (num(x) || str(x, 40) ? x : 0);   // (a number, or a short name)
  return { id: d.id, at: s(d.at, 40), upd: s(d.upd, 40), how: s(d.how, 20), v: s(d.v, 20), engine: n(d.engine), gen: n(d.gen), seed: n(d.seed), era: n(d.era), seat: n(d.seat),
    pid: str(d.pid, 16) && /^[a-f0-9]{16}$/.test(d.pid) ? d.pid : "", realm: s(d.realm, 80), order: s(d.order, 40), y0: n(d.y0), y: n(d.y), over: d.over === true, lines: d.lines, errs, code: s(d.code, MAX_CODE), kits: kits(d.kits) };
}

const json = (body, status, extra) => new Response(JSON.stringify(body), { status, headers: Object.assign({ "content-type": "application/json", "cache-control": "no-store" }, extra) });
const same = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
const keyed = (req, env) => { const k = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""); return !!env.READ_KEY && env.READ_KEY.length >= 16 && same(k, env.READ_KEY); };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("origin") || "";
    const cors = ORIGIN_OK.test(origin) ? { "access-control-allow-origin": origin, vary: "origin" } : {};
    if (url.pathname === "/log") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: Object.assign({ "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" }, cors) });
      if (req.method !== "POST") return json({ error: "method" }, 405, cors);
      if (!ORIGIN_OK.test(origin)) return json({ error: "origin" }, 403);
      // (LOGS = "off" in wrangler.toml answers 410, and the game stops sending for that visit)
      if (env.LOGS === "off") return json({ error: "closed" }, 410, cors);
      const text = await req.text();
      if (text.length > MAX_BODY) return json({ error: "size" }, 413, cors);
      let d = null; try { d = clean(JSON.parse(text)); } catch (e) {}
      if (!d) return json({ error: "shape" }, 400, cors);
      const now = new Date().toISOString();
      await env.DB.prepare("INSERT INTO runs (id, first, upd, v, seed, era, y, over, nlines, doc, pid, kits) VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11) " +
        "ON CONFLICT(id) DO UPDATE SET upd = ?2, v = ?3, y = ?6, over = ?7, nlines = ?8, doc = ?9, pid = ?10, kits = ?11")
        .bind(d.id, now, d.v, d.seed, d.era, d.y, d.over ? 1 : 0, d.lines.length, JSON.stringify(d), d.pid, d.kits ? JSON.stringify(d.kits) : "").run();
      return json({ ok: true }, 200, cors);
    }
    // (the sums are public: any page may read them, and they say nothing of any one game)
    if (url.pathname === "/sets") {
      if (req.method !== "GET") return json({ error: "method" }, 405);
      const open = { "access-control-allow-origin": "*", "cache-control": "public, max-age=" + SETS_AGE };
      const store = typeof caches !== "undefined" && caches.default, key = new Request(url.origin + "/sets");
      const hit = store && await store.match(key);
      if (hit) return hit;
      const r = await env.DB.prepare("SELECT kits FROM runs WHERE kits <> '' ORDER BY upd DESC LIMIT ?1").bind(5000).all();
      const res = json(Object.assign(tally(r.results), { at: new Date().toISOString() }), 200, open);
      if (store) await store.put(key, res.clone());
      return res;
    }
    if (url.pathname === "/players" || url.pathname.startsWith("/player/")) {
      if (!keyed(req, env)) return json({ error: "key" }, 401);
      if (url.pathname === "/players" && req.method === "GET") {
        const r = await env.DB.prepare("SELECT pid, COUNT(*) AS runs, COUNT(DISTINCT substr(first, 1, 10)) AS days, MIN(first) AS first, MAX(upd) AS last, MAX(y) AS y FROM runs WHERE pid <> '' GROUP BY pid ORDER BY last DESC LIMIT 2000").all();
        const none = await env.DB.prepare("SELECT COUNT(*) AS n FROM runs WHERE pid = '' OR pid IS NULL").first();
        return json({ players: r.results, unnumbered_runs: none ? none.n : 0 }, 200);
      }
      const pid = url.pathname.slice(8);
      if (!/^[a-f0-9]{16}$/.test(pid)) return json({ error: "pid" }, 400);
      if (req.method === "DELETE") { await env.DB.prepare("DELETE FROM runs WHERE pid = ?1").bind(pid).run(); return json({ ok: true }, 200); }
      return json({ error: "method" }, 405);
    }
    if (url.pathname === "/runs" || url.pathname.startsWith("/run/")) {
      if (!keyed(req, env)) return json({ error: "key" }, 401);
      if (url.pathname === "/runs" && req.method === "GET") {
        const since = url.searchParams.get("since") || "", limit = Math.min(500, Math.max(1, +url.searchParams.get("limit") || 50));
        const pid = url.searchParams.get("pid") || "";
        const r = await env.DB.prepare("SELECT id, pid, first, upd, v, seed, era, y, over, nlines FROM runs WHERE upd > ?1 AND (?3 = '' OR pid = ?3) ORDER BY upd DESC LIMIT ?2").bind(since, limit, pid).all();
        return json({ runs: r.results }, 200);
      }
      const id = url.pathname.slice(5);
      if (!/^[a-z0-9]{6,24}$/.test(id)) return json({ error: "id" }, 400);
      if (req.method === "GET") {
        const row = await env.DB.prepare("SELECT first, upd, doc FROM runs WHERE id = ?1").bind(id).first();
        if (!row) return json({ error: "none" }, 404);
        return json(Object.assign(JSON.parse(row.doc), { first: row.first, received: row.upd }), 200);
      }
      if (req.method === "DELETE") { await env.DB.prepare("DELETE FROM runs WHERE id = ?1").bind(id).run(); return json({ ok: true }, 200); }
      return json({ error: "method" }, 405);
    }
    return json({ error: "not found" }, 404);
  },
};
