  // ---------- a pool of helper engines (item 869) ----------
  // Raven, 23 Dec 2026: "multi core?", then of the planned Updates "should we prepare the
  // infrastructure?", and of the design, "Approve as drafted". Thesis: a machine has four, eight,
  // sixteen cores and the game used one; a page of levers asks for over a hundred forecast rolls
  // of 100 to 240 ms each, and all of them came out of the core that draws. Counter: threads
  // inside one engine would add its sums in another order and move the last digit, and they need
  // page headers that itch.io, claude.ai and an opened file do not all give. Synthesis: several
  // whole engines side by side, each the same module on one core, each given a copy of the live
  // engine's memory and a job. A helper only works out what is to be shown. The one thing it hands
  // back to be played is a kept game replayed (Continue), and that is held to the save's checksum
  // like any other replay.
  // Rules it keeps: every job has a plain way on the page's own core, taken when a host refuses
  // workers or a helper does not answer; helpers are started when a job needs one, three at most,
  // and let go HELP_IDLE_MS after the last job, because each holds its own copy of the world.
  // "?nohelp" in the address turns the pool off; "?nomake" turns off every worker.
  const HELP_IDLE_MS = 10000, HELP_WAIT_MS = 20000, HELP_CORES = navigator.hardwareConcurrency || 2;
  const HELP = {
    on: MADE.on && !/[?&]nohelp\b/.test(location.search),
    // forecasts are shared out from four cores up; with fewer the page and one helper would take turns on the same cores
    n: navigator.deviceMemory < 4 || HELP_CORES < 4 ? 0 : HELP_CORES >= 8 ? 3 : 2,
    url: null, list: [], queue: [], now: null, id: 0, idle: null,
    count: { started: 0, copies: 0, copyMs: 0, rolls: 0, replays: 0, faults: 0, refused: 0 },
  };
  // One job at a time in each helper. A world comes with its memory, which is handed back at once
  // so the next helper can take it: one copy is made on the page however many helpers read it.
  const HELPER = `let mod = null, E = null;
    const load = async buf => { E = (await WebAssembly.instantiate(mod, {})).exports; const need = buf.byteLength - E.memory.buffer.byteLength; if (need > 0) E.memory.grow(Math.ceil(need / 65536)); new Uint8Array(E.memory.buffer).set(new Uint8Array(buf)); };
    onmessage = async e => { const d = e.data; if (d.mod) mod = d.mod;
      try {
        if (d.buf) { E = null; try { await load(d.buf); } finally { postMessage({ back: d.buf }, [d.buf]); } }
        if (d.ops) {
          if (d.seat !== -1 && !E.reseat(d.seat)) throw new Error("no unseated world");
          E.frame_json(-1);
          for (const op of d.ops) { if (typeof op === "number") for (let i = 0; i < op; i++) E.step(); else E[d.names[op[0]]](...op.slice(1)); }
          const out = E.memory.buffer.slice(0); E = null; postMessage({ out }, [out]);
        } else { E[d.name](...d.args); postMessage({ out: new TextDecoder().decode(new Uint8Array(E.memory.buffer, E.out_ptr(), E.out_len())) }); }
      } catch (x) { E = null; postMessage({ err: String((x && x.message) || x) }); } };`;
  const helpEnd = h => { clearTimeout(h.wait); try { h.w.terminate(); } catch (_) {} HELP.list = HELP.list.filter(x => x !== h); };
  // the pool is put away: every helper stopped, the world held for them let go
  function helpRest() { clearTimeout(HELP.idle); HELP.idle = null; for (const h of HELP.list.slice()) helpEnd(h); HELP.now = null; }
  // no helper can be had here: every job waiting is given back to be done the plain way
  function helpRefused() {
    HELP.on = false; HELP.count.refused++;
    const left = HELP.queue.concat(HELP.list.map(h => h.job).filter(Boolean)); HELP.queue = []; helpRest();
    for (const j of left) j.no({ refused: true });
  }
  function helpStart() {
    if (!HELP.url) HELP.url = URL.createObjectURL(new Blob([HELPER], { type: "text/javascript" }));
    const h = { w: new Worker(HELP.url), job: null, at: null, told: false, wait: 0 };
    h.w.onmessage = e => {
      const d = e.data, j = h.job;
      if (d.back) { h.at.buf = d.back; helpPump(); return; }
      clearTimeout(h.wait); h.job = null;
      if (d.err !== undefined || j.ops) h.at = null;   // (a fault, or a replay played on in it: the engine there is no longer the world it was given)
      if (d.err !== undefined) { HELP.count.faults++; j.no({ err: d.err }); } else { HELP.count[j.ops ? "replays" : "rolls"]++; j.yes(d.out); }
      helpPump();
    };
    h.w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); helpRefused(); };
    HELP.list.push(h); HELP.count.started++; return h;
  }
  function helpPump() {
    if (!HELP.on) return;
    clearTimeout(HELP.idle); HELP.idle = null;
    try {
      for (const j of HELP.queue.slice()) {
        // a helper that holds this job's world already, or a free one if the world's memory is in hand
        const free = HELP.list.filter(h => !h.job); let h = free.find(h => h.at === j.world);
        if (!h && j.world.buf) h = free.find(h => !h.at) || (HELP.list.length < Math.max(1, HELP.n) ? helpStart() : free[0]);
        if (!h) continue;
        HELP.queue.splice(HELP.queue.indexOf(j), 1); h.job = j;
        const m = j.ops ? { ops: j.ops, seat: j.seat, names: OPS } : { name: j.name, args: j.args }, move = [];
        if (!h.told) { m.mod = wasmModule; h.told = true; }
        if (h.at !== j.world) { m.buf = j.world.buf; move.push(m.buf); j.world.buf = null; h.at = j.world; }
        h.w.postMessage(m, move);
        // (a long game's replay takes as long as it takes; a forecast that never answers is a helper lost)
        if (!j.ops) h.wait = setTimeout(helpRefused, HELP_WAIT_MS);
      }
    } catch (e) { helpRefused(); return; }
    if (!HELP.queue.length && !HELP.list.some(h => h.job)) HELP.idle = setTimeout(helpRest, HELP_IDLE_MS);
  }
  // `job` is { world, owner, name, args } for a forecast or { world, owner, seat, ops } for a
  // replay; first puts it before what waits. The answer is the engine's own text, or for a replay
  // its whole memory. It fails with { refused } (do it the plain way) or { err } (the engine faulted).
  function helpAsk(job, first) {
    const p = new Promise((yes, no) => { job.yes = yes; job.no = no; });
    if (!HELP.on) job.no({ refused: true }); else { if (first) HELP.queue.unshift(job); else HELP.queue.push(job); helpPump(); }
    return p;
  }
  // what an owner asked for and no longer wants; a job already in a helper runs to its end, or
  // with `stop` its helper is ended too
  function helpDrop(owner, stop) {
    HELP.queue = HELP.queue.filter(j => j.owner !== owner);
    if (stop) for (const h of HELP.list.slice()) if (h.job && h.job.owner === owner) helpEnd(h);
  }
  const helps = () => HELP.on && HELP.n > 0;
  // The live world as it stands, copied once (about 20 ms) and kept while nothing in it has changed:
  // the same engine, the same list of choices and days, at the same length and last entry.
  function helpWorld() {
    const w = HELP.now, last = LOG.length ? String(LOG[LOG.length - 1]) : "";
    if (w && w.exp === EXP && w.log === LOG && w.len === LOG.length && w.last === last) return w;
    const t = performance.now(), buf = RAW.memory.buffer.slice(0);
    HELP.count.copies++; HELP.count.copyMs = Math.max(HELP.count.copyMs, performance.now() - t);
    return (HELP.now = { buf, exp: EXP, log: LOG, len: LOG.length, last });
  }

  // ---------- Continue's replay beside the page (item 869) ----------
  // A kept game is its world and every choice made, played again: long for a long game, and the page
  // was dead while it ran. Now the world made beside the page (865) goes on to a helper that takes
  // the seat and plays the list, and `loadCode1` sets the engine that comes back in place where it
  // would have begun to play. From the title menu this is done ahead (866), so Continue finds its
  // game played. The save's checksum is asked of it after, as of any replay.
  const REPLAY = { key: "", p: null, begun: false, ready: null };
  const replayKey = d => [madeKey(d.seed, d.era | 0, d.g, triesFor(sheetOf(d))), seatOf(d), JSON.stringify(d.log)].join("|");
  const replayRest = () => { helpDrop(REPLAY, true); REPLAY.key = ""; REPLAY.p = REPLAY.ready = null; REPLAY.begun = false; };
  function replayWant(d, ahead) {
    if (!HELP.on || !MADE.on || !(d.g >= 1 && d.g <= RAW.gen()) || !d.log.some(op => typeof op === "number" && op > 0)) return null;
    const key = replayKey(d);
    // (one whose world has not come may wait on a world since dropped from the queue: it is asked for afresh)
    if (REPLAY.key === key && REPLAY.begun) return REPLAY.p;
    replayRest(); REPLAY.key = key;
    const p = REPLAY.p = worldWant(d.seed, d.era | 0, d.g, triesFor(sheetOf(d)), ahead).then(buf => {
      if (REPLAY.p !== p) throw new Error("let go");
      REPLAY.begun = true;
      return helpAsk({ world: { buf: buf.slice(0) }, owner: REPLAY, seat: seatOf(d), ops: d.log }, true);
    });
    p.catch(() => { if (REPLAY.p === p) replayRest(); });
    return p;
  }
  // The replayed game set in an engine of its own, ready for `replayTake`. A replay that failed or
  // was refused leaves nothing here, and the load plays the list on the page as it always did.
  async function replayReady(d) {
    REPLAY.ready = null;
    const key = replayKey(d), p = replayWant(d, false); if (!p) return;
    try { const E = await engineFrom(await p); REPLAY.ready = { key, E }; } catch (e) {}
  }
  function replayTake(d) {
    const r = REPLAY.ready; REPLAY.ready = null;
    if (!r || r.key !== replayKey(d)) return false;
    EXP = r.E; replayRest(); return true;
  }
  // for the frame meter's report (item 872): what the helpers did here, and what this host allows
  const helpTell = () => "helpers: " + (HELP.count.refused || !MADE.on ? "refused or turned off here" : !HELP.on ? "turned off" : !HELP.n && !HELP.count.started ? "none for forecasts on this machine" : HELP.count.started ? HELP.list.length + " running, up to " + Math.max(1, HELP.n) : "none needed yet, up to " + HELP.n) +
    " · forecasts " + HELP.count.rolls + ", replays " + HELP.count.replays + ", faults " + HELP.count.faults + (HELP.count.copies ? " · world copied " + HELP.count.copies + " times, longest " + HELP.count.copyMs.toFixed(0) + " ms" : "") +
    " · worlds made beside the page " + MADE.count.made + "\nshared memory: " + (window.crossOriginIsolated ? "allowed by this host" : "not allowed by this host");
  // ?bench, for tools/page/helpers.js: one job asked of the pool as the page asks it, and what the page holds of a game
  if (BENCH) { BENCH.help = HELP; BENCH.helpAsk = (name, args) => helpAsk({ world: helpWorld(), owner: BENCH, name, args }); BENCH.held = () => [events.length, figures.length, seatAt, LOG.length, JSON.stringify(F)]; }
