// The native shell supplies Core Text outlines in an isolated WebKit world.
// Browsers use the same motion and SVG, with the user's installed fonts.
function playOpening(assets, lang) {
  const skip = {
    "zh-Hant": "略過 MiceCrew 開場動畫",
    "zh-Hans": "跳过 MiceCrew 开场动画",
    en: "Skip MiceCrew intro",
    es: "Saltar la introducción de MiceCrew",
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches || !document.body || document.getElementById("mc-opening"))
    return;
  const tone = matchMedia("(prefers-color-scheme: light)");
  const cover = document.createElement("button");
  cover.id = "mc-opening";
  cover.type = "button";
  cover.setAttribute("aria-label", skip[lang] ?? skip.en);
  // Individual CSS properties work with the desktop's strict style policy.
  Object.assign(cover.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    zIndex: "2147483647",
    display: "block",
    overflow: "hidden",
    padding: "0",
    border: "none",
    borderRadius: "0",
    background: "transparent",
    cursor: "default",
    boxShadow: "none",
    touchAction: "none",
  });
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    display: "block",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
  });
  cover.append(canvas);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return;
  const draw = createMotion(context, assets);
  const duration = 2800,
    fade = 160;
  let raf = 0;
  const events = new AbortController();
  const { signal } = events;
  function finish() {
    cancelAnimationFrame(raf);
    clearTimeout(deadline);
    events.abort();
    cover.remove();
  }
  const deadline = setTimeout(finish, duration);
  const start = performance.now();
  function frame() {
    try {
      const elapsed = performance.now() - start;
      if (elapsed >= duration) return finish();
      // Stay sharp on Retina without redrawing a full 5K display on every tick.
      const scale = Math.min(
        devicePixelRatio,
        1920 / innerWidth,
        1600 / innerHeight,
      );
      const width = Math.max(1, Math.round(innerWidth * scale));
      const height = Math.max(1, Math.round(innerHeight * scale));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      draw(movieTime(elapsed / 1000), { light: tone.matches, lang });
      if (elapsed > duration - fade) {
        const remaining = (duration - elapsed) / fade;
        cover.style.opacity = String(
          remaining * remaining * (3 - 2 * remaining),
        );
      }
      raf = requestAnimationFrame(frame);
    } catch {
      // A failed frame must never block the workspace.
      finish();
    }
  }
  // Keep focus in the composer and consume only explicit skip commands.
  cover.addEventListener("mousedown", (e) => e.preventDefault(), { signal });
  cover.addEventListener("click", finish, { signal });
  cover.addEventListener("wheel", (e) => e.preventDefault(), {
    signal,
    passive: false,
  });
  window.addEventListener(
    "keydown",
    (event) => {
      if (["Escape", "Enter", " "].includes(event.key) && !event.isComposing) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      finish();
    },
    { capture: true, signal },
  );
  reduce.addEventListener("change", finish, { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) finish();
    },
    { signal },
  );
  document.body.append(cover);
  frame();
}

// Map the 2.8 second cut to the original Solo OFF choreography in seconds.
function movieTime(seconds) {
  const points = [
    [0, 0.18],
    [0.284, 0.785],
    [0.656, 1.61],
    [1.134, 2.61],
    [1.457, 3.197],
    [1.754, 3.724],
    [2.244, 4.7],
    [2.8, 5.6],
  ];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1],
      [c, d] = points[i];
    if (seconds <= c) return b + (Math.max(0, seconds - a) * (d - b)) / (c - a);
  }
  return 5.6;
}
function createMotion(ctx, assets) {
  "use strict";
  const { art, type } = assets;
  const PI = Math.PI,
    tau = PI * 2,
    rad = PI / 180,
    sin = Math.sin,
    cos = Math.cos,
    max = Math.max,
    min = Math.min;
  const clip = (x) => max(0, min(1, x)),
    mix = (a, b, t) => a + (b - a) * t,
    seg = (t, a, b) => clip((t - a) / (b - a));
  const ease = (t) => t * t * (3 - 2 * t),
    step = (t, a, b) => ease(seg(t, a, b));
  const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10),
    deep = (t, a, b) => smoother(seg(t, a, b));
  const dec = (t) => 1 - (1 - t) ** 3,
    out = (t, a, b) => dec(seg(t, a, b));
  const spring = (x, k = 1.4) => 1 + (k + 1) * (x - 1) ** 3 + k * (x - 1) ** 2;
  const pop = (t, a, b, k) => spring(seg(t, a, b), k);
  const wave = (t, a, b) => sin(PI * seg(t, a, b));
  const orbitColors = ["pink", "blue", "mint", "peach"];
  const w = ctx;
  const tile = new Path2D(art.tile),
    letterHole = new Path2D("M-20000-20000H20000V20000H-20000Z" + art.letter);
  const glyphs = {};
  for (const [name, val] of Object.entries(type)) {
    glyphs[name] = val.font
      ? val
      : { ...val, parts: val.parts.map((d) => new Path2D(d)) };
  }
  const round = (x, y, ww, hh, r) => {
    const path = new Path2D();
    r = min(r, ww * 0.5, hh * 0.5);
    const l = x - ww * 0.5,
      top = y - hh * 0.5,
      ri = x + ww * 0.5,
      bot = y + hh * 0.5;
    path.moveTo(l + r, top);
    path.lineTo(ri - r, top);
    path.arcTo(ri, top, ri, top + r, r);
    path.lineTo(ri, bot - r);
    path.arcTo(ri, bot, ri - r, bot, r);
    path.lineTo(l + r, bot);
    path.arcTo(l, bot, l, bot - r, r);
    path.lineTo(l, top + r);
    path.arcTo(l, top, l + r, top, r);
    path.closePath();
    return path;
  };
  function layer(x, y, ang = 0, sx = 1, sy = sx, alpha = 1) {
    w.save();
    w.translate(x, y);
    if (ang) w.rotate(ang);
    w.scale(sx, sy);
    if (alpha !== 1) w.globalAlpha *= clip(alpha);
  }
  const end = () => w.restore();
  const paint = (path, color) => {
    w.fillStyle = color;
    w.fill(path);
  };
  const edge = (path, color, lw) => {
    w.lineWidth = lw;
    w.strokeStyle = color;
    w.stroke(path);
  };
  const grad = (x, y, x2, y2, stops) => {
    const g = w.createLinearGradient(x, y, x2, y2);
    stops.forEach((e, i) =>
      Array.isArray(e)
        ? g.addColorStop(e[0], e[1])
        : g.addColorStop(i / (stops.length - 1), e),
    );
    return g;
  };
  function haze(x, y, r, color, strength, stretch = 1) {
    if (strength < 0.001 || r < 1) return;
    layer(x, y, 0, 1, stretch, strength);
    const h = w.createRadialGradient(0, 0, 0, 0, 0, r);
    h.addColorStop(0, color);
    h.addColorStop(0.4, color + "89");
    h.addColorStop(0.72, color + "24");
    h.addColorStop(1, color + "00");
    w.fillStyle = h;
    w.fillRect(-r, -r, r * 2, r * 2);
    end();
  }
  function disc(x, y, r, fill) {
    if (r <= 0) return;
    w.beginPath();
    w.arc(x, y, r, 0, tau);
    w.fillStyle = fill;
    w.fill();
  }
  function alphaRGB(a, b, t) {
    let n = "#";
    for (let j = 1; j < 7; j += 2)
      n += Math.round(
        mix(
          parseInt(a.slice(j, j + 2), 16),
          parseInt(b.slice(j, j + 2), 16),
          clip(t),
        ),
      )
        .toString(16)
        .padStart(2, "0");
    return n;
  }
  function word(name, x, y, color, scale = 1, lw = 0, fx = null) {
    const line = glyphs[name];
    layer(x - line.cx * scale, y - line.cy * scale, 0, scale);
    w.fillStyle = color;
    w.strokeStyle = color;
    w.lineWidth = lw || 1;
    w.lineJoin = "round";
    if (line.font) w.font = line.font;
    for (let i = 0; i < line.parts.length; i++) {
      const g = line.parts[i];
      if (fx) {
        let [px, py, op] = fx(i);
        if (op <= 0) continue;
        layer(px, py, 0, 1, 1, op);
      }
      if (line.font) {
        w.fillText(g.text, g.x, 0);
        if (lw > 0) w.strokeText(g.text, g.x, 0);
      } else {
        w.fill(g);
        if (lw > 0) w.stroke(g);
      }
      if (fx) end();
    }
    end();
  }
  const partial = new Path2D(
    "M-315-286 Q-327-326-286-315 L-30-237 Q-3-228-29-212 L-156-154 Q-164-151-167-142 L-217-28 Q-231-2-239-30Z",
  );
  const full = new Path2D(art.cursor);
  // Interpolate each arrow into its corresponding curved wing of the real icon.
  function wing(u) {
    if (u >= 0.9999) return full;
    if (u < 0.0001) return partial;
    const a = [
      -315, -286, -327, -326, -286, -315, -30, -237, -3, -228, -29, -212, -156,
      -154, -157, -154, -159, -153, -160, -152, -161, -151, -162, -150, -163,
      -149, -165, -147, -166, -145, -167, -142, -217, -28, -231, -2, -239, -30,
    ];
    const b = [
      -312, -267, -327, -327, -267, -312, -47, -257, -6, -247, -39, -218, -111,
      -157, -60, -198, 60, -198, 111, -157, 10, -214, -10, -55, 0, 0, -55, 13,
      -215, -7, -157, -111, -218, -39, -247, -6, -257, -47,
    ];
    const p = a.map((s, i) => mix(s, b[i], u).toFixed(2));
    return new Path2D(
      "M" +
        p.slice(0, 2).join(" ") +
        "Q" +
        p.slice(2, 6).join(" ") +
        "L" +
        p.slice(6, 8).join(" ") +
        "Q" +
        p.slice(8, 12).join(" ") +
        "L" +
        p.slice(12, 14).join(" ") +
        "C" +
        p.slice(14, 32).join(" ") +
        "L" +
        p.slice(32, 34).join(" ") +
        "Q" +
        p.slice(34).join(" ") +
        "Z",
    );
  }
  function cursor(pos, index, join, light, white = 0) {
    let { x, y, a, s } = pos;
    if (s < 0.001) return;
    layer(x, y, a, s);
    w.translate(171, 171);
    const path = wing(join);
    const palette = art[orbitColors[index]];
    let colors =
      white > 0
        ? palette.map((c) => alphaRGB(c, light ? "#1c2133" : "#ffffff", white))
        : palette;
    const span = mix(292, 425.4, join);
    if (white > 0.01) {
      w.lineJoin = "round";
      edge(path, light ? "#ffffff" : "#22262e", 32 * white);
    }
    paint(
      path,
      grad(-314, -311, -314 + span * 0.88, -314 + span * 0.86, colors),
    );
    end();
  }
  const tags = [
    [-634, -313, -12, 0],
    [472, -333, 10, 0.054],
    [502, 258, -10, 0.13],
    [-702, 232, 9, 0.095],
  ];
  const hub = (t) => {
    const raise = pop(t, 3.72, 4.37, 0.52);
    const snap = pop(t, 3.28, 3.88, 1.12);
    const size =
      (147 + 232 * snap - 72 * raise) * (1 - 0.018 * wave(t, 3.695, 3.91));
    const y = -40 - 14 * snap - 70 * raise;
    return { y, wide: size, sc: (size * 1.022) / 824 };
  };
  function approach(t) {
    const u = seg(t, 0.035, 0.752),
      z = 1 - Math.pow(1 - u, 2.15);
    const x = mix(732, 424, z) + 45 * sin(PI * z);
    const y = mix(343, 15, z) + 113 * sin(PI * z) - 14 * sin(2 * PI * z);
    const press = wave(t, 0.738, 0.932);
    return {
      x: x + 4 * press,
      y: y + 5 * press,
      a: (3 - 11 * sin(PI * z) + 2 * z - 2 * press) * rad,
      s: 0.356 * (1 - 0.18 * press),
    };
  }
  // Fan out from the switch, drift next to a name tag, then spiral into the tile.
  function actor(t, i) {
    const [xx, yy, aa, d] = tags[i],
      tab = t - d;
    const birth = 0.912 + d * 0.32;
    const phase = seg(t, birth, 1.67 + d * 0.63);
    const o = dec(phase);
    const v = wave(phase, 0.56, 1);
    const theta = aa * rad;
    const idle = step(t, 1.26, 1.98);
    const tx = xx + 19 * idle * sin(3.9 * t - i * 1.41);
    const ty = yy + 14 * idle * cos(3.34 * t + i * 1.13);
    const cant = theta + 0.034 * idle * cos(4 * t + i * 1.6);
    const source = approach(birth);
    if (t < birth) return source;
    const fan = sin(PI * o);
    const arcX = [65, 177, 150, -121][i],
      arcY = [-212, 11, 4, 284][i];
    const bx = mix(source.x, tx, o) + fan * arcX + v * 16 * Math.sign(xx);
    const by = mix(source.y, ty, o) + fan * arcY + v * 15 * Math.sign(yy);
    const ba =
      mix(source.a, cant, o) + fan * [-0.59, 0.43, 0.32, -0.75][i] - v * 0.06;
    const bs = mix(source.s, 0.253, o) + 0.028 * v;
    const wait = wave(tab, 2.61, 3.17);
    const u = seg(tab, 2.915, 3.702 - d * 0.72);
    const z = ease(u);
    const coil = sin(z * PI);
    const bend = coil * (0.63 + 0.49 * z);
    const { y: cy, sc } = hub(t);
    const first = Math.atan2(by - cy, bx);
    const last = (-3 * PI) / 4 + (i * PI) / 2;
    const gap = Math.atan2(sin(last - first), cos(last - first));
    const phi = first + gap * z - bend;
    const radius = mix(
      Math.hypot(bx, by - cy) * (1 + wait * 0.053),
      sc * 171 * Math.SQRT2,
      z,
    );
    const lock = [0, 90, 180, -90][i] * rad;
    const a = mix(ba, lock, z) - 0.18 * wait - 1.24 * coil;
    const s = mix(bs, sc, z) * (1 + 0.18 * wait + 0.23 * coil);
    return {
      x: radius * cos(phi),
      y: cy + radius * sin(phi) * (1 - 0.25 * coil),
      a,
      s,
    };
  }
  function label(t, i, p) {
    const delay = tags[i][3],
      u = t - delay;
    const op = step(u, 1.117, 1.296) * (1 - step(u, 2.752, 2.997));
    if (op <= 0.001) return;
    const val = pop(u, 1.11, 1.55, 1.82) * (1 - deep(u, 2.735, 3.04));
    if (val <= 0.005) return;
    const id = orbitColors[i];
    const length = glyphs[id].w + 68,
      height = 85;
    const ang = p.a + 0.05 * wave(u, 1.19, 1.55) - 0.14 * step(u, 2.7, 3.04);
    layer(p.x, p.y, ang, val, val, op);
    const ox = 28,
      oy = 26;
    const l = ox,
      h = oy,
      r = l + length,
      b = h + height,
      R = height / 2;
    const badge = new Path2D();
    badge.moveTo(l + 13, h);
    badge.lineTo(r - R, h);
    badge.arc(r - R, h + R, R, -PI / 2, PI / 2);
    badge.lineTo(l + R, b);
    badge.arcTo(l, b, l, b - R, R);
    badge.lineTo(l, h + 13);
    badge.arcTo(l, h, l + 13, h, 13);
    badge.closePath();
    paint(
      badge,
      grad(l, h, r, b, [alphaRGB(art[id][1], art[id][0], 0.22), art[id][1]]),
    );
    word(id, l + length / 2, h + R - 1, "#151719", 1, 0.35);
    end();
  }

  function switchGroup(t, light, ink) {
    const compress = deep(t, 2.646, 3.254);
    const hShrink = deep(t, 2.824, 3.262);
    const gone = step(t, 3.258, 3.436);
    if (gone > 0.9999) return;
    let down = wave(t, 0.704, 0.897),
      snap = wave(t, 0.898, 1.2);
    const active = step(t, 0.803, 1.065);
    const click = seg(t, 0.8, 1.244),
      glide = spring(ease(click), 0.92);
    const cx = 291 * (1 - compress),
      cy = -40;
    const wid = mix(442, 147, compress),
      hei = mix(228, 147, hShrink);
    const letterGap = out(t, 0, 0.692);
    const s = 1 - 0.055 * down + 0.018 * snap + 0.038 * wave(t, 2.515, 2.818);
    const pill = round(0, 0, wid, hei, hei / 2);
    const term = step(t, 2.627, 2.954);
    const start = step(t, 0, 0.45);
    if (term < 0.999) {
      layer(
        -249 + 122 * term,
        cy + 4 - 10 * (1 - start),
        0,
        1 - 0.55 * term,
        1 - 0.55 * term,
        1 - term * term,
      );
      word("solo", 0, -2, ink, 1, 3.1, (j) => [
        0,
        (7 + j * 3) * (1 - out(t, 0.02 * j, 0.51 + 0.04 * j)) +
          4 * wave(t, 0.873 + 0.022 * j, 1.13 + 0.028 * j),
        1,
      ]);
      end();
    }
    const on = light ? "#ccd0d3" : "#abafb8",
      off = "#c3fa52";
    const ball = mix(89, 71, hShrink);
    const half = (wid - hei) / 2;
    const dist = half * mix(0.98, -0.965, glide);
    const squash = wave(click, 0.04, 0.661) * (1 - step(glide, 0.71, 1));
    const springX = 1 + 0.102 * squash - 0.057 * wave(click, 0.66, 0.97);
    const bloom =
      wave(t, 0.861, 1.573) * 0.145 +
      active * 0.058 * (1 - compress) +
      wave(t, 2.65, 3.43) * 0.083;
    haze(cx, cy, 436, off, bloom, 0.65);
    layer(
      cx,
      cy,
      0,
      s * (0.982 + 0.018 * letterGap),
      s * (1 - 0.037 * down + 0.018 * snap),
      1 - gone,
    );
    const bg = alphaRGB(on, off, active);
    paint(
      pill,
      grad(0, -hei / 2, 0, hei / 2, [
        alphaRGB(bg, "#ffffff", 0.083),
        bg,
        alphaRGB(bg, "#495c13", 0.032),
      ]),
    );
    w.save();
    w.clip(pill);
    const onOp = 1 - step(click, 0.005, 0.46),
      offOp = step(click, 0.33, 0.709) * (1 - step(t, 2.64, 2.91));
    if (onOp > 0)
      word(
        "on",
        -97 + 40 * (1 - onOp),
        1 - 30 * (1 - onOp),
        "#171918",
        1,
        1,
        () => [0, 0, onOp],
      );
    if (offOp > 0)
      word(
        "off",
        93 - 8 * (1 - offOp),
        1 + 24 * (1 - offOp),
        "#172007",
        1,
        1,
        () => [0, 0, offOp],
      );
    w.restore();
    layer(
      dist,
      0,
      0,
      springX,
      (1 - 0.094 * squash) * (1 - 0.11 * down + 0.046 * snap),
    );
    const knobColor = alphaRGB("#171917", "#181c2c", step(t, 2.9, 3.3));
    disc(0, 3, ball + 1, "#17210015");
    disc(
      0,
      0,
      ball,
      grad(0, -ball, 0, ball, [
        alphaRGB(knobColor, "#4d5753", 0.145),
        knobColor,
        "#151715",
      ]),
    );
    end();
    end();
  }
  // Interpolate the outline between the switch disc and the four continuous corners of the Mac icon.
  function silhouette(z) {
    if (z === 1) return tile;
    const q = new Path2D(),
      d = (a, b) => mix(a, b, z);
    q.moveTo(-153 * z, -412);
    for (let i = 0; i < 4; i++) {
      let pair = (x, y) =>
        i === 0 ? [x, y] : i === 1 ? [-y, x] : i === 2 ? [-x, -y] : [y, -x];
      q.lineTo(...pair(153 * z, -412));
      q.bezierCurveTo(
        ...pair(d(72, 245), -412),
        ...pair(d(143, 280), d(-393, -403)),
        ...pair(d(206, 319), d(-356.805, -382)),
      );
      q.bezierCurveTo(
        ...pair(d(269, 346), d(-320, -367)),
        ...pair(d(320, 367), d(-269, -346)),
        ...pair(d(356.805, 382), d(-206, -319)),
      );
      q.bezierCurveTo(
        ...pair(d(393, 403), d(-143, -280)),
        ...pair(412, d(-72, -245)),
        ...pair(412, -153 * z),
      );
    }
    q.closePath();
    return q;
  }
  function tileGroup(t, light) {
    if (t < 3.161) return;
    const { wide, y } = hub(t),
      u = step(t, 3.161, 3.281);
    const f = wide / 824;
    const z = step(t, 3.26, 3.66);
    haze(
      0,
      y + 0.48 * wide,
      0.73 * wide,
      light ? "#303877" : "#010312",
      (light ? 0.16 : 0.42) * z,
      0.334,
    );
    layer(0, y, 0, f, f, u);
    let shell = silhouette(z);
    if (z === 1) w.translate(-512, -512);
    else {
      const q = new Path2D();
      q.addPath(shell, { a: 1, b: 0, c: 0, d: 1, e: 512, f: 512 });
      shell = q;
      w.translate(-512, -512);
    }
    paint(
      shell,
      grad(281, 100, 743, 924, ["#414b7b", [0.46, "#1d2441"], "#0e152b"]),
    );
    const top = w.createRadialGradient(397, 100, 0, 397, 100, 594);
    top.addColorStop(0, "#b3c5ff1c");
    top.addColorStop(1, "#859bf000");
    paint(shell, top);
    layer(3, 3, 0, 0.99414);
    edge(
      shell,
      grad(0, 100, 0, 924, [
        "#e2eaff8c",
        [0.18, "#ffffff19"],
        [0.8, "#ffffff08"],
        "#0205143d",
      ]),
      6,
    );
    end();
    end();
  }
  function title(t, ink) {
    if (t < 3.871) return;
    const s = 0.978 + 0.022 * pop(t, 3.78, 4.44, 0.45);
    layer(0, 156, 0, s);
    w.beginPath();
    w.rect(-374, -90, 748, 165);
    w.clip();
    word("word", 0, 0, ink, 1, 1.45, (j) => {
      const t0 = 3.872 + j * 0.024 + (j > 3 ? 0.04 : 0),
        z = pop(t, t0, t0 + 0.503, 0.75);
      return [0, 104 * (1 - z), step(t, t0, t0 + 0.26)];
    });
    end();
  }
  function copy(t, ink, nm) {
    const latin = nm === "en" || nm === "es";
    const parts = nm === "es" ? 2 : latin ? 10 : 3,
      sh = 0.918;
    const set = step(t, 1.045, 1.56);
    const shift = (glyphs[nm].w - (nm === "es" ? 58 : latin ? 269 : 155)) * 0.5;
    const exit = step(t, 2.686, 2.931);
    const enter = step(t, 4.178, 4.52);
    const y = t < 3.6 ? 161 : 287;
    if (exit === 1 && enter === 0) return;
    layer(0, y);
    word(nm, shift * (1 - set), 0, ink, 1, 0, (i) => {
      const original = i < parts;
      const start = original
        ? 0.06
        : 1.066 + (i - parts) * (latin ? 0.025 : 0.055);
      const level = out(t, start, start + 0.306);
      let re = out(
        t,
        4.178 + i * (latin ? 0.008 : 0.014),
        4.537 + i * (latin ? 0.008 : 0.014),
      );
      return [
        0,
        22 * (1 - level) - 10 * exit + exit * (34 * (1 - re) + 10),
        sh * mix(level, re, exit),
      ];
    });
    end();
  }

  function ribbon(t, i, strength, length, weight) {
    if (strength < 0.005) return;
    const n = 15;
    const a = actor(t - length, i),
      b = actor(t, i);
    if (Math.hypot(a.x - b.x, a.y - b.y) < 12) return;
    const hue = art[orbitColors[i]][1];
    let colors = grad(a.x, a.y, b.x, b.y, [hue + "00", hue + "46", hue + "df"]);
    const left = [],
      right = [];
    for (let j = 0; j <= n; j++) {
      const p = j / n,
        tt = t - length * (1 - p);
      const v = actor(tt, i),
        vn = actor(tt + 0.002, i);
      const dir = Math.atan2(vn.y - v.y, vn.x - v.x);
      const r = weight * p ** 1.32;
      left.push([v.x - r * sin(dir), v.y + r * cos(dir)]);
      right.push([v.x + r * sin(dir), v.y - r * cos(dir)]);
    }
    w.save();
    w.globalAlpha *= clip(strength);
    const s = left.concat(right.reverse());
    w.beginPath();
    w.moveTo(...s[0]);
    for (let j = 1; j < s.length; j++) w.lineTo(...s[j]);
    w.closePath();
    w.fillStyle = colors;
    w.fill();
    w.restore();
  }
  function rings(t, light) {
    const p = seg(t, 0.762, 1.232);
    if (p > 0 && p < 1) {
      const q = dec(p);
      layer(393, -34, 0, 1, 1, (1 - p) ** 1.45);
      w.beginPath();
      w.arc(0, 0, 11 + 127 * q, 0, tau);
      w.strokeStyle = light ? "#567728" : "#f2ffd1";
      w.lineWidth = 6 - 3 * q;
      w.stroke();
      w.lineCap = "round";
      for (let j = 0; j < 3; j++) {
        const a = (-78 + j * 34) * rad;
        const r = 15 + 149 * q;
        w.beginPath();
        w.moveTo(r * cos(a), r * sin(a));
        w.lineTo(
          (r + 33 * sin(PI * p)) * cos(a),
          (r + 33 * sin(PI * p)) * sin(a),
        );
        w.lineWidth = 8;
        w.stroke();
      }
      end();
    }
  }
  function background(t, light, W, H) {
    const center = step(t, 2.85, 3.899),
      live = step(t, 0.79, 1.48) * (1 - step(t, 2.79, 3.68));
    const night = alphaRGB("#17181a", "#111427", center);
    w.fillStyle = light ? alphaRGB("#f2f2ef", "#eef0f9", center) : night;
    w.fillRect(-W / 2 - 2, -H / 2 - 2, W + 4, H + 4);
    haze(
      -225,
      -265,
      1160,
      light ? "#ffffff" : "#70718c",
      light ? 0.506 : 0.076,
      0.89,
    );
    if (live > 0) {
      for (let i = 0; i < 4; i++) {
        const [x, y] = tags[i];
        haze(
          x + 54,
          y + 64,
          554,
          art[orbitColors[i]][1],
          live * (light ? 0.178 : 0.084),
          0.797,
        );
      }
    }
    if (center > 0) {
      const a = wave(t, 3.24, 4.35);
      const f = light ? 0.83 : 1;
      haze(
        0,
        -118,
        911,
        light ? "#ffffff" : "#263264",
        center * (light ? 0.51 : 0.39),
      );
      for (let i = 0; i < 4; i++) {
        const angle = -0.75 * PI + (PI * i) / 2;
        haze(
          235 * cos(angle),
          -107 + 196 * sin(angle),
          468 + 105 * a,
          art[orbitColors[i]][1],
          f * center * (0.082 + 0.149 * a),
        );
      }
    }
  }
  function heads(t, light) {
    if (t < 0.912) {
      cursor(approach(t), 0, 0, light, 1);
      return;
    }
    for (let i = 0; i < 4; i++) {
      const delta = tags[i][3];
      ribbon(
        t,
        i,
        wave(t, 0.912 + delta * 0.32, 1.44 + delta) * 0.74,
        0.139,
        18,
      );
      ribbon(
        t,
        i,
        wave(t, 2.98 + delta, 3.754 + delta * 0.32) * 0.78,
        0.188,
        31,
      );
    }
    const h = hub(t);
    w.save();
    // Open the M as negative space across all four pointers.
    const m = pop(t, 3.648, 4.051, 1.62);
    if (m > 0.004) {
      const scale = m * h.sc;
      w.translate(0, h.y);
      w.scale(scale, scale);
      w.clip(letterHole, "evenodd");
      w.scale(1 / scale, 1 / scale);
      w.translate(0, -h.y);
    }
    for (let i = 0; i < 4; i++) {
      const p = actor(t, i);
      const join = deep(t, 3.425 + i * 0.013, 3.749 + i * 0.009);
      cursor(p, i, join, light, 1 - step(t, 0.912, 0.997));
    }
    w.restore();
    for (let i = 0; i < 4; i++) label(t, i, actor(t, i));
  }

  function glints(t, light) {
    const h = hub(t);
    for (let j = 0; j < 4; j++) {
      const v = seg(t, 3.666 + (j % 2) * 0.019, 3.994 + (j % 2) * 0.019);
      if (v <= 0 || v === 1) continue;
      const a = (PI / 2) * j - (3 * PI) / 4,
        r = 237;
      const k = dec(v);
      const tone = art[orbitColors[j]][light ? 2 : 1];
      const b0 = step(v, 0.24, 1);
      layer(
        cos(a) * r,
        h.y + sin(a) * r,
        a + (j === 2 || j === 3 ? (j === 2 ? -0.39 : 0.39) : 0),
        1,
        1,
        0.84 * (1 - v * v),
      );
      const len = 9 + 48 * sin(k * PI),
        mid = 109 * k;
      paint(round(mid, 0, len, 8 * (1 - b0) + 0.6, 5), tone);
      disc(
        15 + 73 * k,
        (j % 2 === 0 ? 1 : -1) * (5 + k * 34),
        5.2 * (1 - b0),
        tone,
      );
      end();
    }
  }
  function shine(t) {
    const p = seg(t, 3.857, 4.631);
    if (p === 0 || p === 1) return;
    const { y, wide } = hub(t);
    layer(0, y, 0, wide / 824, wide / 824, 0.145 * sin(p * PI));
    w.translate(-512, -512);
    w.clip(tile);
    const u = mix(-260, 1490, p);
    w.fillStyle = grad(u - 270, 408, u + 193, 624, [
      "#f6f9ff00",
      "#ffffff66",
      "#ffffffd6",
      "#ffffff4a",
      "#ffffff00",
    ]);
    w.fillRect(80, 80, 855, 855);
    end();
  }
  function draw(t, opts = {}) {
    const ww = w.canvas.width,
      hh = w.canvas.height;
    const f = min(ww / 1920, hh / 1026);
    const W = ww / f,
      H = hh / f,
      light = opts.light === true;
    const ink = light ? "#151619" : "#f9f9f7";
    w.save();
    w.setTransform(f, 0, 0, f, ww / 2, hh / 2);
    background(t, light, W, H);
    switchGroup(t, light, ink);
    tileGroup(t, light);
    title(t, ink);
    copy(t, ink, opts.lang);
    rings(t, light);
    heads(t, light);
    shine(t);
    glints(t, light);
    w.restore();
  }
  return draw;
}

// Keep the introduction optional: no external fonts, requests or installation.
function browserAssets(svg) {
  const path = (selector) => svg.querySelector(selector).getAttribute("d");
  const art = {
    tile: path("#tile"),
    cursor: path("#cursor"),
    letter: path("#letter path"),
  };
  for (const key of ["pink", "blue", "mint", "peach"]) {
    art[key] = Array.from(svg.querySelectorAll("#" + key + " stop"), (stop) =>
      stop.getAttribute("stop-color"),
    );
  }
  const context = document.createElement("canvas").getContext("2d");
  function line(text, size, gap, weight = 700) {
    const font =
      weight +
      " " +
      size +
      'px "Helvetica Neue", Arial, "Microsoft YaHei", "Microsoft JhengHei", sans-serif';
    context.font = font;
    const metrics = context.measureText(text);
    const parts = [];
    let x = 0;
    for (const letter of text) {
      if (letter !== " ") parts.push({ text: letter, x });
      x += context.measureText(letter).width + gap;
    }
    const w = x - gap;
    return {
      font,
      parts,
      w,
      cx: w / 2,
      cy:
        (metrics.actualBoundingBoxDescent - metrics.actualBoundingBoxAscent) /
        2,
    };
  }
  return {
    art,
    type: {
      solo: line("solo", 289, -9.3),
      word: line("MiceCrew", 141, -2.9),
      on: line("ON", 80, -2.7),
      off: line("OFF", 75, -2.7),
      pink: line("Muse", 47, -1.8),
      blue: line("Grok", 47, -1.8),
      peach: line("Claude", 47, -1.8),
      mint: line("Dot", 47, -1.8),
      "zh-Hant": line("一個人，也能開團。", 50, 2.6, 500),
      "zh-Hans": line("一个人，也能组队。", 50, 2.6, 500),
      en: line("One person. A whole team.", 50, -1, 500),
      es: line("Tú. Todo un equipo.", 50, -1, 500),
    },
  };
}

async function startBrowserOpening() {
  // The URL fragment is present only on a fresh launch. The board clears
  // it on startup. Never redisplay the intro on refresh or language change.
  if (
    !location.hash ||
    window.miceCrewLanguage ||
    document.hidden ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const response = await fetch("/micecrew.svg", {
    signal: AbortSignal.timeout(700),
  });
  if (!response.ok || document.hidden) return;
  const svg = new DOMParser().parseFromString(
    await response.text(),
    "image/svg+xml",
  );
  if (!document.hidden) playOpening(browserAssets(svg), language);
}
// The injected native script has no script element.
if (document.currentScript) startBrowserOpening().catch(() => {});
