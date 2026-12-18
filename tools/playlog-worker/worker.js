// The receiver for Strata's play logs from itch.io (item 533). One Cloudflare Worker and one D1
// table; nothing else runs anywhere. The game's page (crates/cli/assets/page/08-playlog.js)
// POSTs a run's log here as JSON, at most once a minute, and the same run id overwrites its row.
//   POST /log         from the game. No key. Only from an itch.io page, only a well-formed log.
//   GET  /runs        list runs, newest first. ?since=<ISO time>&limit=<n>. Needs the read key.
//   GET  /run/<id>    one run's whole document. Needs the read key.
//   DELETE /run/<id>  remove one run (a player asked). Needs the read key.
// What is kept: the document the game sent, and the time it arrived. The caller's network
// address, user agent and referrer are not read and not stored.
const MAX_BODY = 220000, MAX_LINES = 300, MAX_LINE = 2000, MAX_CODE = 120000;
const ORIGIN_OK = /^https:\/\/([a-z0-9-]+\.)*itch\.(zone|io)$/;
const str = (x, n) => typeof x === "string" && x.length <= n;
const num = x => typeof x === "number" && Number.isFinite(x);

// Keeps only the fields the game is known to send, each within its bounds, or returns null.
export function clean(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  if (!str(d.id, 24) || !/^[a-z0-9]{6,24}$/.test(d.id)) return null;
  if (!Array.isArray(d.lines) || d.lines.length > MAX_LINES || !d.lines.every(l => str(l, MAX_LINE))) return null;
  const errs = Array.isArray(d.errs) ? d.errs.filter(e => str(e, 400)).slice(0, 30) : [];
  const s = (x, n) => (str(x, n) ? x : ""), n = x => (num(x) || str(x, 40) ? x : 0);   // (a number, or a short name)
  return { id: d.id, at: s(d.at, 40), upd: s(d.upd, 40), how: s(d.how, 20), v: s(d.v, 20), engine: n(d.engine), gen: n(d.gen), seed: n(d.seed), era: n(d.era), seat: n(d.seat),
    realm: s(d.realm, 80), order: s(d.order, 40), y0: n(d.y0), y: n(d.y), over: d.over === true, lines: d.lines, errs, code: s(d.code, MAX_CODE) };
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
      await env.DB.prepare("INSERT INTO runs (id, first, upd, v, seed, era, y, over, nlines, doc) VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) " +
        "ON CONFLICT(id) DO UPDATE SET upd = ?2, v = ?3, y = ?6, over = ?7, nlines = ?8, doc = ?9")
        .bind(d.id, now, d.v, d.seed, d.era, d.y, d.over ? 1 : 0, d.lines.length, JSON.stringify(d)).run();
      return json({ ok: true }, 200, cors);
    }
    if (url.pathname === "/runs" || url.pathname.startsWith("/run/")) {
      if (!keyed(req, env)) return json({ error: "key" }, 401);
      if (url.pathname === "/runs" && req.method === "GET") {
        const since = url.searchParams.get("since") || "", limit = Math.min(500, Math.max(1, +url.searchParams.get("limit") || 50));
        const r = await env.DB.prepare("SELECT id, first, upd, v, seed, era, y, over, nlines FROM runs WHERE upd > ?1 ORDER BY upd DESC LIMIT ?2").bind(since, limit).all();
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
