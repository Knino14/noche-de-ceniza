// Architecture and props drawn into one shared kit: trims, roofs, window frames, vehicles, crates, rubble.
// Everything here is static, so a whole map's detail merges into two draw calls (lit and glowing).
import { rand, pick } from './ctx.js';

const P = { stone: 0x8a8478, stoneD: 0x5a564e, conc: 0x6b6862, wood: 0x5a3f28, woodD: 0x2e2118, woodL: 0x7a5a3a, white: 0xb4ac96, steel: 0x3a4046, dark: 0x17181a, rust: 0x6b3d1f, glass: 0x0a0f16, tyre: 0x0c0c0c, lit: 0xffa040, lamp: 0xffc070, hay: 0xb8983e, hayD: 0x8a6e2a, sand: 0x8a7c5a, yellow: 0xc8a018 };
const TRIM = {
  brick: { trim: P.stone, frame: 0x3a2c22, roof: 'flat', roofA: 0x2a2826, roofB: 0x5e3226 },
  siding: { trim: P.white, frame: 0x9a927e, roof: 'gable', roofA: 0x3a3230, roofB: 0x2a2422 },
  barn: { trim: 0xc8c0aa, frame: 0xc8c0aa, roof: 'gable', roofA: 0x4a4a48, roofB: 0x383836 },
  wood: { trim: P.woodD, frame: P.woodD, roof: 'gable', roofA: 0x3a2a1e, roofB: 0x2a1e15 },
};
// f: n s e w. Local frame on a wall face: x along the wall, z pointing out of it.
function faces(x, z, w, d) {
  return [['s', x, z + d / 2, 0, w], ['n', x, z - d / 2, Math.PI, w], ['e', x + w / 2, z, Math.PI / 2, d], ['w', x - w / 2, z, -Math.PI / 2, d]];
}
const faceWorld = (ox, oz, ry, lx) => [ox + lx * Math.cos(ry), oz - lx * Math.sin(ry)];

function windowAt(K, lx, y, t, state) {
  K.b(1.34, 0.12, 0.14, lx, y + 0.7, 0.06, t.frame).b(1.46, 0.1, 0.24, lx, y - 0.7, 0.11, t.frame).b(0.12, 1.3, 0.14, lx - 0.61, y, 0.06, t.frame).b(0.12, 1.3, 0.14, lx + 0.61, y, 0.06, t.frame);
  if (state === 'lit') K.b(1.1, 1.3, 0.04, lx, y, 0.02, P.lit, { glow: rand(0.7, 1.1) }).b(0.4, 1.3, 0.05, lx - 0.36, y, 0.03, 0x7a3a1a, { glow: 0.5 });
  else K.b(1.1, 1.3, 0.04, lx, y, 0.02, P.glass, { j: 0 });
  K.b(0.05, 1.3, 0.06, lx, y, 0.05, t.frame).b(1.1, 0.05, 0.06, lx, y + 0.1, 0.05, t.frame);
  if (state === 'boards') K.b(1.6, 0.18, 0.05, lx, y + 0.25, 0.15, P.wood, { rz: 0.2 }).b(1.6, 0.18, 0.05, lx, y - 0.2, 0.17, P.woodL, { rz: -0.14 }).b(1.5, 0.16, 0.05, lx, y - 0.5, 0.15, P.wood, { rz: 0.05 });
  else if (state === 'shutter') K.b(0.5, 1.3, 0.05, lx - 0.95, y - 0.06, 0.06, t.frame, { rz: 0.12 }).b(0.5, 1.3, 0.05, lx + 0.9, y, 0.06, t.frame);
}

// Trims, roof, windows, a door and a lantern for one block building. ctx: { free(x,z,r), halo(x,y,z), light(...) }
export function building(K, ctx, x, z, w, d, h, tn) {
  const t = TRIM[tn] || TRIM.brick;
  K.origin();
  K.b(w + 0.3, 0.4, d + 0.3, x, 0.2, z, P.stoneD);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.b(0.36, h, 0.36, x + sx * (w / 2 + 0.03), h / 2, z + sz * (d / 2 + 0.03), t.trim);
  if (h >= 6) K.b(w + 0.16, 0.18, d + 0.16, x, 3.1, z, t.trim);
  if (t.roof === 'flat') {
    K.b(w + 0.6, 0.3, d + 0.6, x, h + 0.15, z, t.trim).b(w + 0.2, 0.5, d + 0.2, x, h + 0.55, z, t.roofB).b(w + 0.3, 0.1, d + 0.3, x, h + 0.85, z, P.stoneD);
    // rooftop clutter breaks the skyline: water tank, vents, an aerial
    const tx = x + w * 0.22, tz = z - d * 0.15;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.b(0.12, 1.3, 0.12, tx + sx * 0.6, h + 1.4, tz + sz * 0.6, P.steel);
    K.b(1.6, 1.4, 1.6, tx, h + 2.6, tz, P.woodD).b(1.66, 0.1, 1.66, tx, h + 2.2, tz, P.steel).b(1.66, 0.1, 1.66, tx, h + 3, tz, P.steel).b(1.8, 0.12, 1.8, tx, h + 3.36, tz, P.rust);
    K.b(0.9, 0.6, 0.7, x - w * 0.25, h + 1.1, z + d * 0.2, P.steel).b(0.06, 2.6, 0.06, x - w * 0.36, h + 2.1, z - d * 0.3, P.dark).b(0.7, 0.05, 0.05, x - w * 0.36, h + 3.1, z - d * 0.3, P.dark);
  } else {
    const alongX = w >= d, span = alongX ? d : w, len = (alongX ? w : d) + 0.9, n = Math.max(4, Math.round(span / 1.5)), st = 0.4;
    K.b(w + 0.5, 0.2, d + 0.5, x, h + 0.02, z, t.trim);
    for (let i = 0; i < n; i++) { const s = span * (1 - i / n) + 0.7, c = i % 2 ? t.roofA : t.roofB; K.b(alongX ? len : s, st, alongX ? s : len, x, h + 0.12 + st * (i + 0.5), z, c); }
    K.b(alongX ? len + 0.1 : 0.3, 0.16, alongX ? 0.3 : len + 0.1, x, h + 0.12 + st * n + 0.06, z, t.trim);
    // a few shingles slipped out of line
    for (let i = 0; i < 5; i++) { const a = rand(-0.4, 0.4) * len, s = rand(-0.3, 0.3) * span; K.b(0.7, 0.06, 0.5, x + (alongX ? a : s), h + 0.4 + st * n * (1 - Math.abs(s) / (span / 2)), z + (alongX ? s : a), P.dark, { ry: rand(0, 3) }); }
    if (tn === 'siding') { const cx = x + (alongX ? w * 0.28 : 0), cz = z + (alongX ? 0 : d * 0.28); K.b(0.8, st * n + 1, 0.8, cx, h + (st * n + 1) / 2, cz, 0x5e3226).b(0.96, 0.16, 0.96, cx, h + st * n + 1.05, cz, P.stoneD); }
  }
  const lit = [];
  for (const [f, ox, oz, ry, len] of faces(x, z, w, d)) {
    K.origin(ox, 0, oz, ry);
    const n = Math.max(1, Math.floor(len / 3.2)), rows = h >= 6 ? [1.75, h - 1.5] : [1.75];
    // the door goes on the long face that looks at the middle of the map
    const facing = (f === 's' && z < 0) || (f === 'n' && z > 0) || (f === 'e' && x < 0) || (f === 'w' && x > 0);
    let doorAt = null;
    if (facing && len >= Math.min(w, d) && !ctx.doorDone) {
      for (const lx of [0, len * 0.25, -len * 0.25]) { const p = faceWorld(ox, oz, ry, lx); if (ctx.free(p[0], p[1], 1.9)) { doorAt = lx; break; } }
    }
    if (doorAt != null) {
      const lx = doorAt; ctx.doorDone = true;
      K.b(0.14, 2.2, 0.16, lx - 0.6, 1.1, 0.07, t.frame).b(0.14, 2.2, 0.16, lx + 0.6, 1.1, 0.07, t.frame).b(1.36, 0.14, 0.18, lx, 2.27, 0.08, t.frame).b(1.06, 2.2, 0.06, lx, 1.1, 0.03, P.woodD);
      K.b(1.3, 0.18, 0.05, lx, 0.9, 0.11, P.wood, { rz: 0.1 }).b(1.3, 0.18, 0.05, lx, 1.5, 0.12, P.woodL, { rz: -0.08 }).b(0.06, 0.06, 0.06, lx + 0.4, 1.1, 0.08, P.yellow).b(1.7, 0.16, 0.5, lx, 0.08, 0.25, P.conc);
      if (tn === 'brick') for (let i = 0; i < 5; i++) K.b(0.5, 0.05, 1, lx - 1 + i * 0.5, 2.78, 0.48, i % 2 ? 0x7a2a22 : 0xa8a090, { rx: 0.32 });
      if (tn === 'barn') { K.b(2.6, 0.2, 0.12, lx, 2.9, 0.06, t.frame).b(0.2, 2.9, 0.1, lx - 1.3, 1.45, 0.05, t.frame).b(0.2, 2.9, 0.1, lx + 1.3, 1.45, 0.05, t.frame).b(3.4, 0.16, 0.08, lx, 1.45, 0.06, t.frame, { rz: 0.84 }).b(3.4, 0.16, 0.08, lx, 1.45, 0.07, t.frame, { rz: -0.84 }); }
      // wall lantern
      K.b(0.06, 0.06, 0.3, lx + 1.05, 2.5, 0.15, P.dark).b(0.2, 0.05, 0.2, lx + 1.05, 2.45, 0.28, P.dark).b(0.2, 0.05, 0.2, lx + 1.05, 2.14, 0.28, P.dark).b(0.13, 0.26, 0.13, lx + 1.05, 2.3, 0.28, P.lamp, { glow: 2 });
      const p = faceWorld(ox, oz, ry, lx + 1.05), nx = Math.sin(ry), nz = Math.cos(ry);
      lit.push([p[0] + nx * 0.6, 2.3, p[1] + nz * 0.6]);
    }
    for (let i = 0; i < n; i++) {
      const lx = (i - (n - 1) / 2) * (len / n), p = faceWorld(ox, oz, ry, lx);
      rows.forEach((y, ri) => {
        if (ri === 0 && ((doorAt != null && Math.abs(lx - doorAt) < 2) || !ctx.free(p[0], p[1], 1.7))) return;
        windowAt(K, lx, y, t, ri === 0 ? pick(['boards', 'boards', 'dark', 'shutter']) : pick(['lit', 'dark', 'dark', 'shutter']));
      });
    }
    // drain pipe at one end of each face
    K.b(0.1, h - 0.3, 0.1, len / 2 - 0.35, h / 2, 0.08, P.steel).b(0.14, 0.08, 0.14, len / 2 - 0.35, h * 0.5, 0.08, P.rust);
  }
  ctx.doorDone = false;
  K.origin();
  for (const l of lit) { ctx.halo(l[0], l[1], l[2]); ctx.light(l[0], l[1], l[2], 0xffa850, 22, 11, 1); }
}

// Wrecked car: body, cabin, glass, wheels, bumpers, one headlight still on.
export function car(K, ctx, x, z, w, d) {
  const L = Math.max(w, d), W = Math.min(w, d), c = pick([0x6e2a22, 0x2f5a5e, 0xa39a80, 0x39566e]), ry = w >= d ? 0 : Math.PI / 2;
  K.origin(x, 0, z, ry);
  K.b(L - 0.1, 0.5, W - 0.3, 0, 0.62, 0, c).b(L * 0.52, 0.5, W - 0.44, -L * 0.04, 1.1, 0, c).b(L * 0.54, 0.06, W - 0.38, -L * 0.04, 1.37, 0, P.dark);
  K.b(L * 0.5, 0.34, W - 0.42, -L * 0.04, 1.08, 0, P.glass, { j: 0 }).b(L * 0.53, 0.36, W - 0.6, -L * 0.04, 1.08, 0, c);
  for (const px of [-0.3, -0.04, 0.22]) K.b(0.08, 0.4, W - 0.4, L * px, 1.1, 0, c);
  K.b(0.16, 0.2, W - 0.1, L / 2 - 0.04, 0.48, 0, P.steel).b(0.16, 0.2, W - 0.1, -L / 2 + 0.04, 0.48, 0, P.steel).b(L * 0.2, 0.04, W - 0.5, L * 0.36, 0.89, 0, P.rust, { rz: -0.12 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const flat = sx === 1 && sz === 1;
    K.b(0.62, flat ? 0.5 : 0.62, 0.26, sx * (L / 2 - 0.75), flat ? 0.25 : 0.31, sz * (W / 2 - 0.16), P.tyre).b(0.3, 0.3, 0.28, sx * (L / 2 - 0.75), flat ? 0.25 : 0.31, sz * (W / 2 - 0.16), P.steel);
    K.b(0.9, 0.12, 0.12, sx * (L / 2 - 0.75), 0.7, sz * (W / 2 - 0.12), P.dark);
  }
  K.b(0.06, 0.14, 0.3, L / 2 + 0.03, 0.66, W / 2 - 0.42, 0xfff0c0, { glow: 1.6 }).b(0.06, 0.14, 0.3, L / 2 + 0.03, 0.66, -W / 2 + 0.42, P.dark).b(0.06, 0.12, 0.26, -L / 2 - 0.03, 0.66, W / 2 - 0.4, 0x8a1a12).b(0.06, 0.12, 0.26, -L / 2 - 0.03, 0.66, -W / 2 + 0.4, 0x8a1a12);
  for (let i = 0; i < 5; i++) K.b(rand(0.2, 0.5), rand(0.1, 0.3), 0.02, rand(-L / 2 + 0.4, L / 2 - 0.4), rand(0.5, 0.8), (i % 2 ? 1 : -1) * (W / 2 - 0.14), P.rust);
  // what was left behind: a cone, a suitcase, a loose tyre
  K.b(0.34, 0.04, 0.34, L / 2 + 0.7, 0.02, W / 2 + 0.3, 0xd8601a).b(0.2, 0.2, 0.2, L / 2 + 0.7, 0.14, W / 2 + 0.3, 0xd8601a).b(0.13, 0.08, 0.13, L / 2 + 0.7, 0.28, W / 2 + 0.3, 0xe8e0d0).b(0.08, 0.16, 0.08, L / 2 + 0.7, 0.4, W / 2 + 0.3, 0xd8601a);
  K.b(0.6, 0.2, 0.4, -L * 0.2, 0.1, W / 2 + 0.45, 0x5a3a2a, { ry: 0.4 }).b(0.2, 0.03, 0.06, -L * 0.2, 0.22, W / 2 + 0.45, P.dark, { ry: 0.4 }).b(0.6, 0.22, 0.6, -L / 2 - 0.5, 0.11, -W / 2 - 0.2, P.tyre, { ry: 0.6 }).b(0.26, 0.23, 0.26, -L / 2 - 0.5, 0.11, -W / 2 - 0.2, P.steel, { ry: 0.6 });
  K.origin();
  const p = faceWorld(x, z, ry, L / 2 + 0.3); ctx.halo(p[0], 0.7, p[1]);
}
export function bus(K, ctx, x, z, w, d, h) {
  const L = Math.max(w, d), W = Math.min(w, d), ry = w >= d ? 0 : Math.PI / 2, top = h - 0.1;
  K.origin(x, 0, z, ry);
  K.b(L, 0.9, W, 0, 0.9, 0, 0x8a96a0).b(L, 0.26, W + 0.02, 0, 1.28, 0, 0x39566e).b(L - 0.04, top - 1.4, W - 0.06, 0, (top + 1.4) / 2, 0, P.glass, { j: 0 }).b(L + 0.04, 0.34, W + 0.04, 0, top - 0.02, 0, 0x8a96a0).b(L - 0.6, 0.1, W - 0.4, 0, top + 0.2, 0, 0x6e7a84);
  const n = Math.round(L / 1.5);
  for (let i = 0; i <= n; i++) K.b(0.16, top - 1.3, W + 0.02, -L / 2 + (i * L) / n, (top + 1.3) / 2, 0, 0x8a96a0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.b(0.9, 0.9, 0.3, sx * (L / 2 - 1.6), 0.45, sz * (W / 2 - 0.14), P.tyre).b(0.4, 0.4, 0.32, sx * (L / 2 - 1.6), 0.45, sz * (W / 2 - 0.14), P.steel).b(1.2, 0.2, 0.1, sx * (L / 2 - 1.6), 0.98, sz * (W / 2 + 0.02), P.dark);
  K.b(0.2, 0.3, W + 0.1, L / 2, 0.6, 0, P.steel).b(0.2, 0.3, W + 0.1, -L / 2, 0.6, 0, P.steel).b(0.06, 0.3, 1.4, L / 2 + 0.03, top - 0.2, 0, 0xff9a30, { glow: 1.2 });
  K.b(0.06, 0.16, 0.34, L / 2 + 0.03, 0.9, W / 2 - 0.4, 0xfff0c0, { glow: 1.4 }).b(0.06, 0.16, 0.34, L / 2 + 0.03, 0.9, -W / 2 + 0.4, P.dark);
  K.b(1, 1.9, 0.06, L / 2 - 1.2, 1.4, W / 2 + 0.2, 0x6e7a84, { ry: 0.9 }).b(0.7, 0.34, 0.3, L / 2 - 1, 0.5, W / 2 + 0.1, P.steel);
  for (let i = 0; i < 8; i++) K.b(rand(0.3, 0.9), rand(0.15, 0.5), 0.02, rand(-L / 2 + 0.5, L / 2 - 0.5), rand(0.55, 1.2), (i % 2 ? 1 : -1) * (W / 2 + 0.012), P.rust);
  K.origin();
}
// Bands, ladder and a concrete pad for the round silo.
export function silo(K, x, z, w, h) {
  const r = w / 2, n = 14, seg = (2 * Math.PI * r) / n + 0.06;
  K.origin();
  K.b(w + 0.8, 0.3, w + 0.8, x, 0.15, z, P.conc);
  for (const y of [0.9, h * 0.33, h * 0.66, h - 0.3]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; K.b(seg, 0.2, 0.1, x + Math.sin(a) * (r + 0.02), y, z + Math.cos(a) * (r + 0.02), i % 5 ? P.steel : P.rust, { ry: a }); }
  for (let y = 0.5; y < h; y += 0.45) K.b(0.5, 0.05, 0.05, x - r - 0.14, y, z, P.dark);
  K.b(0.05, h, 0.05, x - r - 0.14, h / 2, z - 0.25, P.dark).b(0.05, h, 0.05, x - r - 0.14, h / 2, z + 0.25, P.dark).b(0.9, 0.7, 0.5, x, 0.65, z + r + 0.2, P.steel).b(0.3, 0.3, 0.9, x, 1.2, z + r + 0.3, P.rust, { rx: 0.5 });
}
// A crate with a slat frame and cross-braces.
function crate(K, x, y, z, s, h, ry) {
  K.origin(x, y, z, ry);
  K.b(s - 0.08, h - 0.06, s - 0.08, 0, h / 2, 0, P.wood);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.b(0.1, h, 0.1, sx * (s / 2 - 0.05), h / 2, sz * (s / 2 - 0.05), P.woodL);
  for (const yy of [0.05, h - 0.05]) K.b(s, 0.1, 0.1, 0, yy, s / 2 - 0.05, P.woodL).b(s, 0.1, 0.1, 0, yy, -s / 2 + 0.05, P.woodL).b(0.1, 0.1, s, s / 2 - 0.05, yy, 0, P.woodL).b(0.1, 0.1, s, -s / 2 + 0.05, yy, 0, P.woodL);
  const dl = Math.hypot(s, h) - 0.25, a = Math.atan2(h, s);
  K.b(dl, 0.09, 0.04, 0, h / 2, s / 2 - 0.03, P.woodD, { rz: a }).b(dl, 0.09, 0.04, 0, h / 2, -s / 2 + 0.03, P.woodD, { rz: -a }).b(0.04, 0.09, dl, s / 2 - 0.03, h / 2, 0, P.woodD, { rx: a }).b(0.04, 0.09, dl, -s / 2 + 0.03, h / 2, 0, P.woodD, { rx: -a });
  K.origin();
}
export function crates(K, x, z, w, d, h) {
  const nx = Math.max(1, Math.round(w / 1.3)), nz = Math.max(1, Math.round(d / 1.3)), cw = w / nx, cd = d / nz, s = Math.min(cw, cd);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const cx = x - w / 2 + cw * (i + 0.5), cz = z - d / 2 + cd * (j + 0.5), tall = (i + j) % 2 === 0;
    crate(K, cx, 0, cz, s, tall ? h : h * 0.72, rand(-0.06, 0.06));
    if (tall && Math.random() < 0.6) crate(K, cx + rand(-0.1, 0.1), h, cz + rand(-0.1, 0.1), s * 0.6, s * 0.55, rand(-0.5, 0.5));
    else if (!tall) K.b(s * 0.9, 0.06, s * 0.9, cx, h * 0.72 + 0.03, cz, 0x3d4a3a, { ry: rand(-0.2, 0.2) }).b(s * 0.3, 0.25, s * 0.3, cx, h * 0.72 + 0.16, cz, P.steel, { ry: 0.5 });
  }
}
export function hay(K, x, z, w, d, h) {
  const alongX = w >= d, L = alongX ? w : d, n = Math.max(1, Math.round(L / 1.25)), bl = L / n, rows = Math.max(1, Math.round(h / 0.6));
  K.origin(x, 0, z, alongX ? 0 : Math.PI / 2);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n - (r % 2); i++) {
    const cx = -L / 2 + bl * (i + 0.5 + (r % 2) * 0.5), bh = h / rows, T = Math.min(w, d);
    K.b(bl - 0.05, bh - 0.03, T - 0.06 * r, cx, bh * (r + 0.5), 0, r % 2 ? P.hayD : P.hay, { ry: rand(-0.04, 0.04), j: 0.16 });
    for (const o of [-0.25, 0.25]) K.b(0.04, bh - 0.01, T - 0.06 * r + 0.02, cx + o * bl, bh * (r + 0.5), 0, 0x4a3a1a);
  }
  for (let i = 0; i < 14; i++) K.b(0.3, 0.02, 0.03, rand(-L / 2, L / 2), 0.02, rand(-1, 1) * (Math.min(w, d) / 2 + 0.5), P.hay, { ry: rand(0, 3) });
  K.b(0.05, 1.5, 0.05, L / 2 - 0.3, 0.75, Math.min(w, d) / 2 + 0.1, P.woodL, { rx: -0.25 }).b(0.3, 0.05, 0.05, L / 2 - 0.3, 1.45, Math.min(w, d) / 2 - 0.08, P.steel, { rx: -0.25 });
  K.origin();
}
export function barrier(K, x, z, w, d, h) {
  const alongX = w >= d, L = alongX ? w : d, T = Math.min(w, d), n = Math.max(1, Math.round(L / 2));
  K.origin(x, 0, z, alongX ? 0 : Math.PI / 2);
  for (let i = 0; i < n; i++) {
    const cx = -L / 2 + (L / n) * (i + 0.5), sl = L / n - 0.06, ry = rand(-0.03, 0.03);
    K.b(sl, h * 0.3, T, cx, h * 0.15, 0, P.conc, { ry }).b(sl, h * 0.45, T * 0.62, cx, h * 0.5, 0, P.conc, { ry }).b(sl, h * 0.26, T * 0.42, cx, h * 0.86, 0, P.stone, { ry });
    for (let s = 0; s < 4; s++) K.b(sl / 8, h * 0.2, T * 0.64, cx - sl / 2 + (sl / 4) * (s + 0.5), h * 0.52, 0, s % 2 ? P.dark : P.yellow, { ry });
    K.b(0.04, 0.3, 0.04, cx + sl * 0.3, h + 0.1, 0, P.rust, { rz: 0.3 });
  }
  K.origin();
}
export function dumpster(K, x, z, w, d, h) {
  const alongX = w >= d, L = alongX ? w : d, T = Math.min(w, d), n = Math.max(1, Math.round(L / 2.4));
  K.origin(x, 0, z, alongX ? 0 : Math.PI / 2);
  for (let i = 0; i < n; i++) {
    const cx = -L / 2 + (L / n) * (i + 0.5), sl = L / n - 0.12, c = i % 2 ? 0x2f4a3a : 0x3a4e5e;
    K.b(sl, h - 0.25, T - 0.1, cx, (h - 0.25) / 2 + 0.15, 0, c).b(sl + 0.06, 0.1, T, cx, h - 0.1, 0, P.dark).b(sl + 0.04, 0.06, T * 0.5, cx, h + 0.1, -T * 0.3, c, { rx: 0.5 });
    for (const o of [-0.3, 0, 0.3]) K.b(0.08, h - 0.4, T - 0.06, cx + o * sl, h / 2 + 0.05, 0, P.dark);
    for (let r = 0; r < 4; r++) K.b(rand(0.2, 0.5), rand(0.2, 0.5), 0.02, cx + rand(-0.4, 0.4) * sl, rand(0.3, h - 0.3), (r % 2 ? 1 : -1) * (T / 2 - 0.04), P.rust);
    K.b(0.5, 0.4, 0.5, cx + sl * 0.2, h, T * 0.1, 0x14161a, { ry: 0.4 }).b(0.4, 0.34, 0.4, cx - sl * 0.25, 0.17, T / 2 + 0.3, 0x14161a, { ry: 0.8 });
  }
  K.origin();
}
export function lampPost(K, ctx, x, z, w, h) {
  K.origin();
  K.b(w, 0.5, w, x, 0.25, z, P.conc).b(w + 0.06, 0.12, w + 0.06, x, 0.56, z, P.yellow).b(w * 0.6, 0.3, w * 0.6, x, 0.75, z, P.stoneD);
  K.b(0.22, h - 0.9, 0.22, x, (h + 0.9) / 2, z, P.steel).b(0.3, 0.14, 0.3, x, h * 0.55, z, P.dark).b(1.5, 0.12, 0.12, x, h - 0.1, z + 0.0, P.steel).b(0.1, 0.5, 0.1, x, h + 0.15, z, P.steel);
  for (const s of [-1, 1]) K.b(0.44, 0.1, 0.44, x + s * 0.7, h - 0.22, z, P.dark).b(0.3, 0.26, 0.3, x + s * 0.7, h - 0.4, z, s > 0 ? P.lamp : 0x3a3020, s > 0 ? { glow: 2.2 } : null);
  K.b(0.5, 0.7, 0.03, x, 2, z + 0.13, 0xb8ae92, { rz: 0.06 }).b(0.4, 0.1, 0.035, x, 2.15, z + 0.135, 0x6a1a16, { rz: 0.06 });
  ctx.halo(x + 0.7, h - 0.4, z); ctx.light(x + 0.7, h - 0.7, z, 0xffb060, 60, 17, 2);
}
export function pillar(K, x, z, w, h) {
  K.origin();
  K.b(w + 0.3, 0.35, w + 0.3, x, 0.17, z, P.stoneD).b(w - 0.06, h - 0.7, w - 0.06, x, h / 2, z, P.conc).b(w + 0.3, 0.35, w + 0.3, x, h - 0.17, z, P.stoneD).b(w + 0.04, 0.5, w + 0.04, x, 1.1, z, P.yellow);
  for (let i = 0; i < 3; i++) K.b(w + 0.05, 0.1, w + 0.05, x, 0.92 + i * 0.18, z, P.dark, { j: 0 });
  K.b(0.5, 0.65, 0.03, x, 2.1, z + w / 2, 0xb8ae92, { rz: -0.07 }).b(0.04, 0.5, 0.04, x + w / 2 - 0.1, h + 0.2, z, P.rust, { rz: 0.2 });
}
// Low debris hugging a wall: broken masonry, a plank, bent rebar.
export function rubble(K, x, z, colors) {
  K.origin(x, 0, z, rand(0, 6.28));
  const n = 6 + ((Math.random() * 6) | 0);
  for (let i = 0; i < n; i++) { const s = rand(0.12, 0.42), r = Math.pow(Math.random(), 0.7) * 1.1, a = rand(0, 6.28); K.b(s, s * rand(0.4, 0.8), s * rand(0.6, 1.3), Math.cos(a) * r, s * 0.25, Math.sin(a) * r, pick(colors), { ry: rand(0, 3), rx: rand(-0.4, 0.4), rz: rand(-0.4, 0.4), j: 0.25 }); }
  K.b(1.2, 0.06, 0.16, 0.2, 0.1, 0.1, P.wood, { ry: rand(0, 3), rz: 0.12 }).b(0.03, 0.5, 0.03, -0.2, 0.25, 0.2, P.rust, { rz: 0.5, rx: 0.3 });
  K.origin();
}
export function sandbags(K, x, z, ry) {
  K.origin(x, 0, z, ry);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) K.b(0.5, 0.2, 0.3, (i - (2 - r) / 2) * 0.52, 0.1 + r * 0.19, rand(-0.02, 0.02), r % 2 ? 0x7a6e50 : P.sand, { ry: rand(-0.08, 0.08), j: 0.16 });
  K.origin();
}
// Vending machine shell for a perk: cabinet, marquee, bottle window, coin slot, feet.
export function perkCabinet(K, x, z, ry, color) {
  K.origin(x, 0, z, ry);
  K.b(1.1, 1.9, 0.78, 0, 1.05, 0, color).b(1.16, 0.12, 0.84, 0, 0.1, 0, P.dark).b(1.2, 0.5, 0.86, 0, 2.05, 0, P.dark).b(1.24, 0.08, 0.9, 0, 2.33, 0, P.steel).b(0.08, 1.9, 0.8, -0.56, 1.05, 0.01, P.steel).b(0.08, 1.9, 0.8, 0.56, 1.05, 0.01, P.steel);
  K.b(0.9, 0.08, 0.06, 0, 1.44, 0.4, P.steel).b(0.9, 0.08, 0.06, 0, 0.46, 0.4, P.steel).b(0.5, 0.2, 0.08, 0, 0.3, 0.4, P.dark).b(0.1, 0.16, 0.05, 0.38, 1.2, 0.41, P.steel).b(0.03, 0.08, 0.06, 0.38, 1.2, 0.42, P.dark);
  for (let i = 0; i < 3; i++) K.b(0.1, 0.3, 0.06, -0.24 + i * 0.2, 0.75, 0.41, P.dark).b(0.05, 0.1, 0.06, -0.24 + i * 0.2, 0.95, 0.41, P.dark);
  K.b(0.5, 0.3, 0.3, 0.2, 2.5, 0, P.steel, { ry: 0.3 }).b(0.06, 0.5, 0.06, -0.4, 2.6, -0.2, P.rust);
  for (let i = 0; i < 4; i++) K.b(rand(0.2, 0.4), rand(0.2, 0.5), 0.02, rand(-0.3, 0.3), rand(0.3, 1.8), -0.395, P.rust);
  K.origin();
}
// Frame, pipes and vents around the glowing core of the upgrade forge.
export function forgeFrame(K, x, z, ry) {
  K.origin(x, 0, z, ry);
  K.b(2.1, 0.2, 1.2, 0, 0.1, 0, P.dark).b(0.2, 2.4, 1.1, -1, 1.2, 0, P.steel).b(0.2, 2.4, 1.1, 1, 1.2, 0, P.steel).b(2.2, 0.2, 1.14, 0, 2.3, 0, P.steel).b(1.4, 0.5, 0.5, 0, 2.6, -0.2, P.dark);
  for (const s of [-1, 1]) { K.b(0.16, 1.8, 0.16, s * 1.2, 1.3, -0.3, P.rust).b(0.3, 0.16, 0.16, s * 1.1, 2.2, -0.3, P.rust).b(0.24, 0.1, 0.24, s * 1.2, 0.5, -0.3, P.steel); for (let i = 0; i < 4; i++) K.b(0.04, 0.12, 0.7, s * 1.11, 0.6 + i * 0.22, 0.05, P.dark); }
  K.b(1.3, 0.12, 0.5, 0, 0.92, 0.62, P.steel).b(0.16, 0.8, 0.16, -0.5, 0.5, 0.7, P.dark).b(0.16, 0.8, 0.16, 0.5, 0.5, 0.7, P.dark).b(1.5, 0.04, 0.04, 0, 0.99, 0.84, 0x38e8ff, { glow: 1.8 });
  for (const s of [-1, 1]) K.b(0.08, 0.08, 0.08, s * 0.85, 2.44, 0.5, 0x38e8ff, { glow: 2 });
  K.origin();
}
// Oil drum with fire inside. Returns the flame boxes in their own kit so they can flicker.
export function fireBarrel(K, x, z) {
  K.origin(x, 0, z);
  K.b(0.62, 0.9, 0.62, 0, 0.45, 0, 0x4a3a30).b(0.5, 0.9, 0.5, 0, 0.451, 0, 0x4a3a30, { ry: 0.785 }).b(0.66, 0.06, 0.66, 0, 0.3, 0, P.rust).b(0.66, 0.06, 0.66, 0, 0.62, 0, P.rust).b(0.5, 0.04, 0.5, 0, 0.88, 0, 0x120a06, { j: 0 });
  for (let i = 0; i < 6; i++) K.b(0.08, 0.1, 0.02, rand(-0.2, 0.2), rand(0.5, 0.8), 0.312, 0xff7a20, { glow: 1.5 });
  K.b(0.8, 0.06, 0.1, 0.1, 0.92, 0, P.woodD, { ry: 0.5, rz: 0.2 }).b(0.3, 0.1, 0.2, 0.7, 0.05, 0.3, P.woodD, { ry: 1 });
  K.origin();
}
export function flameBoxes(F) {
  F.b(0.36, 0.3, 0.36, 0, 0.15, 0, 0xff5a10, { glow: 1.6 }).b(0.26, 0.34, 0.26, 0.03, 0.42, 0.02, 0xff8a1a, { glow: 1.9, ry: 0.5 }).b(0.16, 0.3, 0.16, -0.03, 0.68, -0.02, 0xffc040, { glow: 2.2, ry: 0.2 }).b(0.08, 0.22, 0.08, 0.02, 0.92, 0, 0xffe890, { glow: 2.4, ry: 0.7 });
}
// One barricade plank: board, split ends and nail heads.
export function plank(K, len) {
  K.b(len, 0.2, 0.07, 0, 0, 0, pick([0x6a4a30, 0x5a3f28, 0x76553a]), { j: 0.2 }).b(0.14, 0.21, 0.075, -len / 2 + 0.1, 0, 0, 0x4a3320).b(0.14, 0.21, 0.075, len / 2 - 0.1, 0, 0, 0x4a3320).b(len * 0.5, 0.02, 0.074, rand(-0.3, 0.3), rand(-0.05, 0.05), 0, 0x33231a);
  for (const s of [-1, 1]) for (const y of [-0.05, 0.05]) K.b(0.035, 0.035, 0.09, s * (len / 2 - 0.12), y, 0, 0x9a9ea4, { j: 0 });
  K.b(0.2, 0.06, 0.072, len / 2 - 0.05, 0.09, 0, 0x33231a, { rz: 0.5 });
}
export const PAL = P;
