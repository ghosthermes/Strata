  // ---------- the map's layer sent only when it changes (item 894, first part) ----------
  // Thesis (the speed design): borders and washes come from a sheet of who holds what, towns and
  // marks join the stamped list, and the map's own canvas goes. Counter: counted on this build,
  // with the light, the movers and the ground on the card, all that is still sent in steady play
  // is this layer, five times a second, and nearly every one of those sendings is of the picture
  // the card already has: the night, the weather and the beats each ask for the map, and what
  // moved was the light. Synthesis: before the layer's drawings are taken apart one by one, the
  // layer learns to stand still. The drawings run against a stand-in that writes their calls down
  // and sums them; where the sum is the last one's, nothing was drawn differently, so the canvas is
  // left as it is and nothing is sent. Otherwise the calls are played onto the canvas, in order.
  // A picture drawn again in place must say so (`ver` on its canvas), and a face that arrives late
  // has the layer drawn afresh.
  const MREC = { key: "", h1: 0, h2: 0, ops: [], st: null, kept: [], same: 0, played: 0, off: false, bare: false };   // (bare: ?bench, the map without its towns and marks, so what lies under them can be compared by itself)
  const MREC_F = new Float64Array(1), MREC_I = new Int32Array(MREC_F.buffer), MREC_S = new Map();
  const MREC_PROPS = ["fillStyle", "strokeStyle", "globalAlpha", "lineWidth", "lineCap", "lineJoin", "font", "textAlign", "textBaseline", "letterSpacing", "imageSmoothingEnabled", "lineDashOffset", "globalCompositeOperation"];
  function mrecInt(v) { MREC.h1 = Math.imul(MREC.h1 ^ v, 16777619); MREC.h2 = Math.imul(MREC.h2 + v | 0, 1540483477) ^ MREC.h1 >>> 15; }
  // a path that knows what it was laid from, so two paths laid alike are the same path (the fronts lay theirs anew each time)
  class SumPath extends Path2D {
    constructor() { super(); this.sum1 = 2166136261; this.sum2 = 7; }
    note(k, a) { let h = this.sum1 ^ k, g = this.sum2; for (let i = 0; i < a.length; i++) { MREC_F[0] = a[i]; h = Math.imul(h ^ MREC_I[0], 16777619); g = Math.imul(g + MREC_I[1] | 0, 1540483477) ^ h >>> 15; h = Math.imul(h ^ MREC_I[1], 16777619); } this.sum1 = h; this.sum2 = g; }
    moveTo(x, y) { this.note(1, arguments); super.moveTo(x, y); }
    lineTo(x, y) { this.note(2, arguments); super.lineTo(x, y); }
    rect(x, y, w, h) { this.note(3, arguments); super.rect(x, y, w, h); }
    closePath() { this.note(4, arguments); super.closePath(); }
  }
  function mrecSum(v) {
    if (typeof v === "number") { MREC_F[0] = v; mrecInt(MREC_I[0]); mrecInt(MREC_I[1]); }
    else if (typeof v === "string") { let h = MREC_S.get(v); if (h === undefined) { h = 2166136261; for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619); if (MREC_S.size > 4000) MREC_S.clear(); MREC_S.set(v, h); } mrecInt(h); mrecInt(v.length); }
    else if (Array.isArray(v)) { mrecInt(v.length); v.forEach(mrecSum); }
    else if (v && v.sum1 !== undefined) { mrecInt(v.sum1); mrecInt(v.sum2); }
    else if (v && typeof v === "object") { mrecInt(gsId(v)); mrecInt(v.ver || 0); }
    else mrecInt(v === true ? 7 : v === false ? 11 : 13);
  }
  const mrecCtx = (() => {
    const o = {}, call = (n, k) => { o[n] = function () { mrecInt(k); for (let i = 0; i < arguments.length; i++) mrecSum(arguments[i]); MREC.ops.push(n, arguments); }; };
    ["clearRect", "fillRect", "strokeRect", "drawImage", "fillText", "strokeText", "beginPath", "closePath", "moveTo", "lineTo", "arc", "arcTo", "ellipse", "rect", "quadraticCurveTo", "bezierCurveTo", "fill", "stroke", "clip", "translate", "scale", "rotate", "transform", "setTransform", "setLineDash"].forEach((n, k) => call(n, 101 + k));
    o.save = () => { mrecInt(91); MREC.kept.push(Object.assign({}, MREC.st)); MREC.ops.push("save", []); };
    o.restore = () => { mrecInt(92); const k = MREC.kept.pop(); if (k) MREC.st = k; MREC.ops.push("restore", []); };
    MREC_PROPS.forEach((n, k) => Object.defineProperty(o, n, { get: () => MREC.st[n], set: v => { if (MREC.st[n] === v) return; MREC.st[n] = v; mrecInt(71 + k); mrecSum(v); MREC.ops.push(n, v); } }));
    // (what the drawings ask of a canvas and not only tell it is asked of the canvas itself)
    o.measureText = t => { if (mctx.font !== MREC.st.font) mctx.font = MREC.st.font; if (mctx.letterSpacing !== undefined) mctx.letterSpacing = MREC.st.letterSpacing || "0px"; return mctx.measureText(t); };
    o.createPattern = (c, r) => mctx.createPattern(c, r);
    return o;
  })();
  const mrecOn = () => pjOn() && started && !!GR && !OLDMAP.all && !MREC.off;
  // the stand-in, ready for a drawing: it starts from the state a canvas starts from
  function mrecBegin() {
    MREC.h1 = 2166136261; MREC.h2 = 7; MREC.ops.length = 0; MREC.kept.length = 0;
    MREC.st = { fillStyle: "#000000", strokeStyle: "#000000", globalAlpha: 1, lineWidth: 1, lineCap: "butt", lineJoin: "miter", font: "10px sans-serif", textAlign: "start", textBaseline: "alphabetic", letterSpacing: "0px", imageSmoothingEnabled: true, lineDashOffset: 0, globalCompositeOperation: "source-over" };
    return mrecCtx;
  }
  // the drawing is told: true when the canvas was drawn afresh, false when it stands
  function mrecEnd() {
    const key = MREC.h1 + "." + MREC.h2 + "." + MREC.ops.length + "." + map.width + "x" + map.height, ops = MREC.ops;
    if (key === MREC.key) { MREC.same++; ops.length = 0; return false; }
    MREC.key = key; MREC.played++;
    mctx.save(); Object.assign(mctx, { fillStyle: "#000000", strokeStyle: "#000000", globalAlpha: 1, lineWidth: 1, lineCap: "butt", lineJoin: "miter", font: "10px sans-serif", textAlign: "start", textBaseline: "alphabetic", letterSpacing: "0px", imageSmoothingEnabled: true });
    for (let i = 0; i < ops.length; i += 2) { const n = ops[i], a = ops[i + 1]; if (typeof mctx[n] === "function") mctx[n].apply(mctx, a); else mctx[n] = a; }
    mctx.restore(); ops.length = 0; return true;
  }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => { MREC.key = ""; });
  if (BENCH) { BENCH.mapLayer = () => ({ same: MREC.same, played: MREC.played, off: MREC.off }); BENCH.bareMap = v => { MREC.bare = !!v; }; BENCH.mapLayerOff = v => { MREC.off = !!v; MREC.key = ""; }; }
