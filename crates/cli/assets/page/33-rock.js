  // ---------- the rock behind the title menu (item 868) ----------
  // Raven, 23 Dec, on a fossil for each named Update: "Its the main menu background", "layers",
  // "dark like the current background, hued to the ui theme selected too, but parallaxed lightly,
  // with the mouse torch glow against it", "maybe a simple bump map or specularity to the fossils
  // or sediment so the torch reacts to".
  // The title menu stands on a cut through rock: one bed for each Update that has shipped, the
  // newest on top, each holding the fossil whose first appearance begins its stage. The top bed's
  // label says the version being played. Under the Updates lies plain basement.
  //
  // To lay the next bed, add ONE entry to the end of UPDATES: the stage's name, the first version
  // that carries it, the fossil, a few words on what it is, a few on what the Update brought, and its drawing. In a drawing "." is
  // bare rock and 1, 2, 3 are relief, low to high; every row is the same length. The bed's hue and
  // grain follow from its place in the list. A patch keeps its Update's bed: the bed on top is the
  // last entry whose version is not above VERSION.
  const UPDATES = [
    { name: "Fortunian", v: "0.147.0", fossil: "Treptichnus pedum", kind: "a feeding burrow: a gallery with a run of probes pushed up from it", brought: "the first public build", sprite: [
      "..................333..333...33...",
      ".............33..233..233...333...",
      "........33..33..222..222...222...3",
      ".......33..222.222...22...222...22",
      "......22..222..22...22...222...222",
      ".....22..222..22...22....22....22.",
      "....222..22222222222222222....22..",
      "...2222222111111111111111222222...",
      ".22221111................11111222.",
      ".111..........................111."] },
    { name: "Wuliuan", v: "0.200.0", fossil: "Oryctocephalus indicus", kind: "a trilobite", brought: "banks, credit, the rate of profit and the trusts", sprite: [
      "......22222......",
      "....222222222....",
      "...22223332222...",
      "..2222133312222..",
      "..2222123212222..",
      ".222221333122222.",
      ".222221232122222.",
      "22222213331222222",
      "22.11112221111.22",
      "2.2222233322222.2",
      "2.1111122211111.2",
      "2.2222233322222.2",
      "2.1111122211111.2",
      "1.2222233322222.1",
      "..1111122211111..",
      ".122222333222221.",
      "...11112221111...",
      ".122222333222221.",
      "...11112221111...",
      "..1222233322221..",
      "....111222111....",
      "..1222233322221..",
      "....111222111....",
      "...12223332221...",
      ".....1122211.....",
      "...12223332221...",
      ".....1122211.....",
      "....122333221....",
      "...1.2223222.1...",
      "....1.22222.1....",
      ".....1.111.1....."] },
  ];
  // a bed's hue is one of the theme's own inks, turn about; its grain one of four
  const ROCK_TONES = ["yellow", "blue", "red", "growth", "purple"], ROCK_BASE = ["gray", "line2", "dim"];
  const ROCK = { el: null, cv: null, ctx: null, img: null, P: 3, W: 0, H: 0, M: 10, beds: [], sig: "", tx: -1, ty: -1, px: 0.5, raf: 0, as: "", ms: 0 };
  const verNum = v => String(v).split(".").map(Number), verGE = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return true; };
  // the Updates this build stands on, oldest first; the last is the one being played
  function rockUpdates() { const v = ROCK.as || VERSION; return UPDATES.filter(u => verGE(v, u.v)); }
  const rockHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const rockRand = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const rockCell = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ s; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const rockNoise = (x, y, s) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, a = rockCell(x0, y0, s), b = rockCell(x0 + 1, y0, s), c = rockCell(x0, y0 + 1, s), d = rockCell(x0 + 1, y0 + 1, s); return a + (b - a) * fx + (c - a + (a - b + d - c) * fx) * fy; };
  const rockRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  // One bed: its lower edge, and for every pixel a height, which of six paints it takes, and how
  // much it glints. Made once for a screen size and a theme; the torch only reads it.
  function rockBed(b, SW, amp, v) {
    const seed = rockHash(b.name), R = rockRand(seed), bh = b.y1 - b.y0 + 2 * amp, n = SW * bh;
    const hgt = new Float32Array(n), alb = new Uint8Array(n), sp = new Uint8Array(n), bot = new Int16Array(SW);
    const f1 = 0.018 + R() * 0.02, f2 = 0.05 + R() * 0.04, p1 = R() * 6.3, p2 = R() * 6.3;
    let jog = 0;
    for (let x = 0; x < SW; x++) { if (R() < 0.07) jog = R() < 0.5 ? -1 : R() < 0.5 ? 0 : 1; bot[x] = b.last ? 32000 : b.y1 + Math.round(amp * (0.6 * Math.sin(x * f1 + p1) + 0.4 * Math.sin(x * f2 + p2))) + jog; }
    for (let y = 0; y < bh; y++) for (let x = 0; x < SW; x++) {
      const i = y * SW + x, g = rockCell(x, y, seed); let h = 0, a = 0;
      if (b.tex === 0) { const l = Math.sin((y + 2.5 * Math.sin(x * f1 + p1)) * 0.85 + rockNoise(x * 0.04, y * 0.2, seed) * 3.5); h = l * 0.55 + g * 0.5; a = l > 0.35 ? 1 : 0; }
      else if (b.tex === 1) { h = rockNoise(x * 0.5, y * 0.5, seed) * 1.3 + g * 0.5; a = rockNoise(x * 0.07, y * 0.3, seed + 7) > 0.56 ? 1 : 0; }
      else if (b.tex === 2) { const d = rockCell(x >> 2, y, seed + 3) < 0.26; h = (d ? 0.9 : 0) + g * 0.35; a = rockNoise(x * 0.03, y * 0.45, seed + 5) > 0.5 ? 1 : 0; }
      else if (b.tex === 3) { const q = Math.floor(rockNoise(x * 0.22, y * 0.22, seed) * 4); h = q * 0.8 + g * 0.3; a = q & 1; }
      else { const l = Math.sin((y + 7 * Math.sin(x * 0.05 + p2)) * 0.6); h = l * 0.8 + g * 0.4; a = l > 0 ? 1 : 0; }
      // flecks that catch the light
      if (rockCell(x, y, seed + 11) < (b.tex >= 3 ? 0.009 : 0.004)) { sp[i] = 255; h += 0.8; }
      hgt[i] = h; alb[i] = a;
    }
    b.found = [];
    if (b.sprite) {
      const rows = b.sprite, sw = rows[0].length, sh = rows.length, room = bh - 4 * amp - 4, want = Math.max(2, Math.round(SW * (b.y1 - b.y0) / 5200)), boxes = [];
      for (let t = 0; t < want * 14 && boxes.length < want; t++) {
        const s = !boxes.length && room > 2 * Math.max(sw, sh) + 6 ? 2 : 1, rot = (R() * 4) | 0, flip = R() < 0.5, w = (rot & 1 ? sh : sw) * s, h = (rot & 1 ? sw : sh) * s;
        if (h > room) continue;
        const x0 = 2 + ((R() * (SW - w - 4)) | 0), y0 = 2 * amp + 2 + ((R() * (room - h + 1)) | 0);
        if (boxes.some(q => x0 < q[0] + q[2] + 4 && q[0] < x0 + w + 4 && y0 < q[1] + q[3] + 3 && q[1] < y0 + h + 3)) continue;
        boxes.push([x0, y0, w, h]);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          let u = (x / s) | 0, q = (y / s) | 0;
          if (rot === 1) [u, q] = [q, sh - 1 - u]; else if (rot === 2) [u, q] = [sw - 1 - u, sh - 1 - q]; else if (rot === 3) [u, q] = [sw - 1 - q, u];
          if (flip) u = sw - 1 - u;
          const L = +rows[q][u] || 0; if (!L) continue;
          const i = (y0 + y) * SW + x0 + x; hgt[i] = 1.2 + L * 1.1 * (s === 2 ? 1.3 : 1) + rockCell(x, y, seed) * 0.25; alb[i] = 1 + L; sp[i] = 70 + L * 55;
        }
      }
      b.found = boxes;
    }
    // the parting at the bed's foot
    if (!b.last) for (let x = 0; x < SW; x++) for (let y = bot[x] - 1; y <= bot[x]; y++) { const sy = y - b.y0 + amp; if (sy >= 0 && sy < bh) { alb[sy * SW + x] = 5; hgt[sy * SW + x] -= 1.6; sp[sy * SW + x] = 0; } }
    const nx = new Int8Array(n), ny = new Int8Array(n), nz = new Int8Array(n);
    for (let y = 0; y < bh; y++) for (let x = 0; x < SW; x++) {
      const i = y * SW + x, dx = hgt[x > 0 ? i - 1 : i] - hgt[x < SW - 1 ? i + 1 : i], dy = hgt[y > 0 ? i - SW : i] - hgt[y < bh - 1 ? i + SW : i], k = 127 / Math.hypot(dx, dy, 1.5);
      nx[i] = dx * k; ny[i] = dy * k; nz[i] = 1.5 * k;
    }
    // six paints, each as it stands in the dark and as the torch finds it: the rock's two tones,
    // the fossil's three reliefs, the parting. (Raven, 23 Dec, on the first stills: "id just reauest
    // that the total be darker and subtler. there's a lot of mystique in the main menu just being the
    // bass of the theme song and the plain centered ui on a dark bg. we can keep both ideas".) So the
    // dark paints sit a few parts in a hundred off the ground, and the torch's are held well back.
    const tone = v[b.tone] || v.dim, bone = mixh(tone, v.fg, 0.55), cur = b.cur ? 1.25 : 1;
    // (Raven again, on the hatched stills: "just a bit darker please? we still wanna see the hue but its
    // role is mainly a shadow".) The dark paints are mixed from a ground a quarter of the way to black.
    const sh = mixh(v.bg, "#000000", 0.26);
    const dark = [mixh(sh, tone, 0.03 * cur), mixh(sh, tone, (b.u ? 0.014 : 0.02) * cur), mixh(sh, bone, 0.024 * cur), mixh(sh, bone, 0.036 * cur), mixh(sh, bone, 0.05 * cur), mixh(sh, "#000000", 0.2)];
    const lit = [mixh(v.bg, tone, 0.22), mixh(v.bg, tone, 0.14), mixh(v.bg, bone, 0.34), mixh(v.bg, bone, 0.5), mixh(v.bg, bone, 0.66), mixh(v.bg, "#000000", 0.5)];
    // (Raven, 23 Dec: at rest "it's almost a solid or cross hatched shade", "i love how pixel cross
    // hatching can look often times".) Each bed is hatched its own way, one set of lines or two
    // crossing, in an ink a little off the ground; a fossil is left bare of it.
    // the hatching's ink stands the same small step above the shadow in every pack, pale inks or deep
    const lum = h => { const c = rockRGB(h); return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; }, ink = mixh(tone, v.fg, 0.2);
    const hs = [[7, 0], [9, 9], [0, 6], [6, 12], [11, 5]][b.hk % 5];
    Object.assign(b, { bh, bot, alb, sp, nx, ny, nz, h1: hs[0], h2: hs[1], hat: rockRGB(mixh(sh, ink, Math.min(0.16, 9 * cur / Math.max(1, lum(ink) - lum(sh))))), dark: dark.map(rockRGB).flat(), lit: lit.map(rockRGB).flat() });
  }
  // lay the beds for this screen: the Updates from the top down, basement under them
  function rockLay() {
    const el = ROCK.el, cw = el.clientWidth, ch = el.clientHeight; if (!cw || !ch) return false;
    const v = PACKS[theme][1], P = Math.max(3, Math.ceil(Math.sqrt(cw * ch / 190000))), W = Math.ceil(cw / P), H = Math.ceil(ch / P), M = ROCK.M, amp = 4;
    const ups = rockUpdates().reverse(), n = ups.length, hU = n ? Math.max(40, Math.min(Math.round(H * 0.27), Math.floor(H * 0.82 / n))) : 0, beds = [];
    let y = 0;
    ups.forEach((u, i) => { if (y < H) beds.push({ name: u.name, u, sprite: u.sprite, tone: ROCK_TONES[(n - 1 - i) % ROCK_TONES.length], tex: (n - 1 - i) % 3, y0: y, y1: y + hU, cur: i === 0 }); y += hU; });
    if (H - y > 10) { const rest = H - y; [0.3, 0.42, 0.28].forEach((f, j) => { const h = j === 2 ? H - y : Math.round(rest * f); beds.push({ name: "basement " + j, tone: ROCK_BASE[j], tex: 3 + (j & 1), y0: y, y1: y + h }); y += h; }); }
    beds[beds.length - 1].last = true;
    beds.forEach((b, i) => { b.hk = beds.length - 1 - i; b.shift = M * (1 - 0.7 * i / Math.max(1, beds.length - 1)); rockBed(b, W + 2 * M, amp, v); });
    Object.assign(ROCK, { P, W, H, beds, amp, spec: rockRGB(mixh(v.fg, "#ffffff", 0.45)) });
    ROCK.cv.width = W; ROCK.cv.height = H; ROCK.cv.style.width = W * P + "px"; ROCK.cv.style.height = H * P + "px";
    ROCK.img = ROCK.ctx.createImageData(W, H);
    // the labels down the left edge: every bed's stage, and on the top one the version played.
    // On a narrow screen they go under the menu, so they never take a press meant for it.
    const fs = parseFloat(getComputedStyle(el).fontSize) || 14, now = ROCK.as || VERSION;
    ROCK.tags.classList.toggle("under", cw < 46 * fs);
    ROCK.tags.innerHTML = beds.filter(b => b.u && (b.y0 + b.y1) / 2 < H).map(b => '<span class="bed' + (b.cur ? " cur" : "") + '" data-bed="' + esc(b.name) + '" tabindex="0" style="top:' + Math.round((b.y0 + b.y1) / 2 * P) + 'px" title="' +
      esc(b.u.fossil + ", " + b.u.kind + ". The " + b.name + " stage of the rock record begins where it first appears. " + "The " + b.name + " Update, from Strata " + b.u.v + (b.u.brought ? ", brought " + b.u.brought : "") + ".") + '"><span class="ins">' + esc(b.name) + '</span> <span class="fig">' + esc(b.cur ? now : b.u.v) + "</span></span>").join("");
    return true;
  }
  // where the torch's light gives out it gives out in hatching: one set of lines goes dark first,
  // then the set across it, then the lines between, then the ground
  const ROCK_HATCH = new Float32Array(64);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) ROCK_HATCH[y * 8 + x] = (x + y) % 8 === 0 ? 0.08 : (x - y + 8) % 8 === 0 ? 0.26 : (x + y) % 8 === 4 ? 0.46 : (x - y + 8) % 8 === 4 ? 0.62 : 0.86;
  // Paint the cut: each bed slid sideways by its own share of the pointer's place (the top bed
  // most; Raven, 23 Dec, on the moving menu: "could you invert the mouse parallax in the menu?", so
  // the rock now goes against the pointer, the way a near thing does when the eye moves), unlit rock in its dark paint and hatching, and inside the torch's reach every pixel lit by how its
  // slope faces the torch, in five hatched steps, with a glint where relief or a fleck throws the
  // light back. Runs only when the pointer moves or the menu opens.
  function rockDraw() {
    ROCK.raf = 0;
    const el = ROCK.el; if (!el || el.offsetParent === null) return;
    const sig = theme + "|" + (ROCK.as || VERSION) + "|" + el.clientWidth + "x" + el.clientHeight;
    if (sig !== ROCK.sig) { if (!rockLay()) return; ROCK.sig = sig; }
    const t0 = performance.now(), { W, H, M, beds, amp, spec } = ROCK, d = ROCK.img.data, SW = W + 2 * M, nb = beds.length;
    const still = VIEW.calm || matchMedia("(prefers-reduced-motion: reduce)").matches, free = ROCK.tx >= 0 && VIEW.lamp && !VIEW.calm;
    // with no pointer on the page, or the lamp put out, there is no torch: the menu on its dark ground
    const tx = free ? ROCK.tx / ROCK.P : -1e5, ty = free ? ROCK.ty / ROCK.P : -1e5;
    const Rr = Math.max(50, Math.min(W, H) * 0.36), R2 = Rr * Rr, hz = Rr * 0.22, hz2 = hz * hz;
    const off = beds.map(b => still || !free ? 0 : Math.round((ROCK.px - 0.5) * 2 * b.shift)), kcol = new Uint8Array(W);
    for (let y = 0, o = 0; y < H; y++) {
      const dy = ty - y, row = (y & 7) * 8;
      for (let x = 0; x < W; x++, o += 4) {
        let k = kcol[x]; while (k < nb - 1 && y >= beds[k].bot[x + M + off[k]]) k++; kcol[x] = k;
        const b = beds[k]; let sy = y - b.y0 + amp; if (sy < 0) sy = 0; else if (sy >= b.bh) sy = b.bh - 1;
        const i = sy * SW + x + M + off[k], a = b.alb[i] * 3, dk = b.dark, dx = tx - x, d2 = dx * dx + dy * dy;
        let r = dk[a], g = dk[a + 1], bl = dk[a + 2];
        if (a < 6) { const sx = x + M + off[k]; if ((b.h1 && (sx + sy) % b.h1 === 0) || (b.h2 && (sx - sy + 4096) % b.h2 === 0)) { r = b.hat[0]; g = b.hat[1]; bl = b.hat[2]; } }
        if (d2 < R2) {
          let fall = 1 - d2 / R2; fall *= fall;
          const inv = 1 / Math.sqrt(d2 + hz2), nxx = b.nx[i] / 127, nyy = b.ny[i] / 127, nzz = b.nz[i] / 127, nl = (nxx * dx + nyy * dy + nzz * hz) * inv;
          const L = fall * (0.18 + 1.05 * (nl > 0 ? nl : 0)), th = ROCK_HATCH[row + (x & 7)];
          let q = Math.floor(L * 5 + th) / 5; if (q > 1) q = 1;
          const lt = b.lit; r += (lt[a] - r) * q; g += (lt[a + 1] - g) * q; bl += (lt[a + 2] - bl) * q;
          const s = b.sp[i];
          if (s) {
            const hx = dx * inv, hy = dy * inv, hzz = hz * inv + 1, nh = (nxx * hx + nyy * hy + nzz * hzz) / Math.sqrt(hx * hx + hy * hy + hzz * hzz);
            let e = nh * nh; e *= e; e *= e; e *= e; e = e * (s / 255) * fall;
            const c = e > 0.42 + th * 0.2 ? 0.6 : e > 0.16 + th * 0.16 ? 0.28 : 0;
            if (c) { r += (spec[0] - r) * c; g += (spec[1] - g) * c; bl += (spec[2] - bl) * c; }
          }
        }
        d[o] = r; d[o + 1] = g; d[o + 2] = bl; d[o + 3] = 255;
      }
    }
    ROCK.ctx.putImageData(ROCK.img, 0, 0);
    ROCK.ms = performance.now() - t0; ROCK.n = (ROCK.n || 0) + 1;
  }
  function rockAsk() { if (!ROCK.raf) ROCK.raf = requestAnimationFrame(rockDraw); }
  // called by the title menu each time it opens; makes the cut the first time
  function titleRock() {
    if (!ROCK.el) {
      const el = ROCK.el = document.createElement("div"), fr = $("frame"); el.id = "rock"; el.setAttribute("aria-hidden", "true");
      ROCK.cv = el.appendChild(document.createElement("canvas")); ROCK.ctx = ROCK.cv.getContext("2d");
      ROCK.tags = document.createElement("div"); ROCK.tags.id = "rocktags";
      fr.insertBefore(el, $("card")); fr.appendChild(ROCK.tags);
      // the cut stands for as long as no world does: behind the menu, and dimmed behind the cards it opens
      new MutationObserver(rockSync).observe($("card"), { attributes: true, attributeFilter: ["class", "hidden"] });
      fr.addEventListener("pointermove", e => { if (el.offsetParent === null) return; const q = el.getBoundingClientRect(); ROCK.tx = e.clientX - q.left; ROCK.ty = e.clientY - q.top; ROCK.px = q.width ? ROCK.tx / q.width : 0.5; rockAsk(); });
      fr.addEventListener("pointerleave", () => { ROCK.tx = -1; rockAsk(); });
      // a theme picked, or a setting changed, from the menu's own cards
      fr.addEventListener("click", () => setTimeout(rockAsk, 0));
      if (typeof ResizeObserver !== "undefined") new ResizeObserver(rockAsk).observe(el);
    }
    rockSync();
  }
  function rockSync() {
    const c = $("card"), on = blank && !c.hidden && !c.classList.contains("float");
    document.body.classList.toggle("rockon", on); ROCK.tags.hidden = !on || !c.classList.contains("title");
    if (on) rockAsk();
  }
  // for the page tests and the promo shots: the beds laid, what the last painting cost, and the
  // menu as some other version would show it
  window.strataRock = { updates: () => rockUpdates().map(u => u.name), all: () => UPDATES.map(u => ({ name: u.name, v: u.v, fossil: u.fossil, rows: u.sprite.map(r => r.length) })),
    state: () => ({ P: ROCK.P, W: ROCK.W, H: ROCK.H, ms: ROCK.ms, n: ROCK.n || 0, beds: ROCK.beds.map(b => ({ name: b.name, y0: b.y0, y1: b.y1, cur: !!b.cur, found: (b.found || []).length })) }),
    as: v => { ROCK.as = v || ""; rockDraw(); }, draw: rockDraw };
