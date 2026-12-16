// Builds the 3D map, its colliders and the navigation grid.
import * as THREE from 'three';
import { G, rand } from './ctx.js';
import { MAPS } from './maps.js';
import { T, glowTexture, signTexture, chalkGunTexture } from './textures.js';
import { WEAPONS } from './weapons.js';
import { PERKS, RULES } from './rules.js';
import { quality, QUALITY } from './settings.js';

export const DIRV = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const ROT = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 };
const WALL_H = 5, GAP = 2.4;

function lam(map, extra) { return new THREE.MeshLambertMaterial(Object.assign({ map }, extra)); }
function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  (parent || G.scene).add(m);
  return m;
}
function addCollider(x, z, w, d, h, extra) {
  const c = Object.assign({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h }, extra);
  G.world.colliders.push(c);
  return c;
}

export function buildWorld(mapId) {
  const def = MAPS[mapId], H = def.half, q = QUALITY[quality()];
  const scene = G.scene;
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  scene.clear();
  scene.add(G.camera);
  scene.fog = new THREE.FogExp2(def.fog, 0.022);
  scene.background = new THREE.Color(def.fog);
  const W = (G.world = { def, half: H, colliders: [], windows: [], wallbuys: [], perkMachines: [], lavaMats: [], animated: [] });

  // sky: dark blue above, ember orange at the horizon
  const sc = document.createElement('canvas'); sc.width = 4; sc.height = 128;
  const sg = sc.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#05070f'); gr.addColorStop(0.42, '#0d1424'); gr.addColorStop(0.5, '#7a2c0c'); gr.addColorStop(0.56, '#e0661a'); gr.addColorStop(1, '#30100a');
  sg.fillStyle = gr; sg.fillRect(0, 0, 4, 128);
  const skyT = new THREE.CanvasTexture(sc); skyT.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 16, 12), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(sky); W.sky = sky;

  // lights: readable everywhere, lava does the mood
  scene.add(new THREE.HemisphereLight(0x9fb2e6, 0x6a341a, 1.9));
  const moon = new THREE.DirectionalLight(0xb4c0ff, 1.9);
  moon.position.set(H * 0.5, 38, H * 0.3);
  if (q.shadows) {
    moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
    const c = moon.shadow.camera; c.left = -H - 4; c.right = H + 4; c.top = H + 4; c.bottom = -H - 4; c.near = 1; c.far = 90; moon.shadow.bias = -0.0015;
  }
  scene.add(moon);

  // ground inside, lava field outside
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(H * 2 + 2, H * 2 + 2), lam(T(def.floor, H / 3)));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const lavaOut = new THREE.MeshBasicMaterial({ map: T('lava', 14), color: 0xbb7755 });
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), lavaOut);
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.06; scene.add(outer); W.lavaMats.push(lavaOut);

  // perimeter wall with window gaps
  const wallMat = (len) => lam(T(def.wall, Math.max(1, Math.round(len / 4)), 2));
  const lintelMat = lam(T(def.wall, 1, 1)), sillMat = lam(T('concrete', 1, 1)), plankMat = lam(T('wood', 1, 1));
  for (const side of ['n', 's', 'e', 'w']) {
    const gaps = def.windows.filter((w) => w[0] === side).map((w) => w[1]).sort((a, b) => a - b);
    const horiz = side === 'n' || side === 's';
    const fixed = (side === 'n' || side === 'w' ? -1 : 1) * (H + 0.5);
    const place = (a, b) => {
      const len = b - a, mid = (a + b) / 2;
      if (len <= 0.05) return;
      const x = horiz ? mid : fixed, z = horiz ? fixed : mid, w = horiz ? len : 1, d = horiz ? 1 : len;
      box(w, WALL_H, d, wallMat(len), x, WALL_H / 2, z); addCollider(x, z, w, d, WALL_H);
    };
    let cur = -H - 1;
    for (const gpos of gaps) {
      place(cur, gpos - GAP / 2); cur = gpos + GAP / 2;
      const x = horiz ? gpos : fixed, z = horiz ? fixed : gpos, w = horiz ? GAP : 1, d = horiz ? 1 : GAP;
      box(w, WALL_H - 2.5, d, lintelMat, x, 2.5 + (WALL_H - 2.5) / 2, z);
      box(w, 0.9, d, sillMat, x, 0.45, z);
      addCollider(x, z, w, d, 0.9, { window: true });
      const inward = side === 'n' ? [0, 1] : side === 's' ? [0, -1] : side === 'e' ? [-1, 0] : [1, 0];
      const planks = [];
      for (let i = 0; i < RULES.PLANKS; i++) {
        const p = box(horiz ? GAP + 0.3 : 0.12, 0.24, horiz ? 0.12 : GAP + 0.3, plankMat, x + inward[0] * 0.55, 1.05 + i * 0.31, z + inward[1] * 0.55);
        p.rotation[horiz ? 'z' : 'x'] = rand(-0.07, 0.07);
        planks.push(p);
      }
      W.windows.push({ x, z, inward, planks, count: RULES.PLANKS, inX: x + inward[0] * 2, inZ: z + inward[1] * 2, outX: x - inward[0] * 9, outZ: z - inward[1] * 9, tear: 0, repairs: 0 });
    }
    place(cur, H + 1);
  }

  // buildings and props
  for (const b of def.boxes) {
    const [x, z, w, d, h, tn, kind] = b;
    if (kind === 'silo') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 14), lam(T(tn, 3, 4)));
      m.position.set(x, h / 2, z); m.castShadow = true; scene.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(w / 2 + 0.2, 1.6, 14), lam(T('metal', 2, 1))); cap.position.set(x, h + 0.8, z); scene.add(cap);
    } else if (kind === 'car' || kind === 'bus') {
      box(w, h - 0.35, d, lam(T('bus', 1, 1)), x, 0.35 + (h - 0.35) / 2, z);
      const tyre = new THREE.MeshLambertMaterial({ color: 0x0c0c0c });
      const lx = w > d ? w / 2 - 0.7 : w / 2, lz = w > d ? d / 2 : d / 2 - 0.7;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 10), tyre);
        t.rotation[w > d ? 'x' : 'z'] = Math.PI / 2; t.position.set(x + sx * lx, 0.38, z + sz * lz); scene.add(t);
      }
    } else {
      box(w, h, d, lam(T(tn, Math.max(1, Math.round(Math.max(w, d) / 3)), Math.max(1, Math.round(h / 3)))), x, h / 2, z);
      if (h >= 4 && w > 3) box(w + 0.6, 0.35, d + 0.6, lam(T('metal', 2, 2), { color: 0x555555 }), x, h + 0.17, z);
      if (h >= 4 && w > 3) {
        // lit windows give the blocks a face
        const wm = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.55 });
        const dark = new THREE.MeshBasicMaterial({ color: 0x06080c });
        for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) {
          const horizFace = w >= d;
          const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.3), (k + (x > 0 ? 1 : 0)) % 2 ? wm : dark);
          if (horizFace) { p.position.set(x + k * (w / 3.4), h - 1.5, z + s * (d / 2 + 0.02)); p.rotation.y = s > 0 ? 0 : Math.PI; }
          else { p.position.set(x + s * (w / 2 + 0.02), h - 1.5, z + k * (d / 3.4)); p.rotation.y = s * Math.PI / 2; }
          scene.add(p);
        }
      }
    }
    addCollider(x, z, w, d, h);
  }

  // lava pools: glow, block movement, light the area
  const lavaIn = new THREE.MeshBasicMaterial({ map: T('lava', 1, 1) }); W.lavaMats.push(lavaIn);
  const rim = new THREE.MeshLambertMaterial({ color: 0x18120f });
  def.lava.forEach((l, i) => {
    const [x, z, w, d] = l;
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w + 1, d + 1), rim); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.015, z); scene.add(r);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lavaIn); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.03, z); scene.add(p);
    addCollider(x, z, w, d, 0.25, { lava: true });
    if (i < 3) { const pl = new THREE.PointLight(0xff6a1a, 90, 26, 1.7); pl.position.set(x, 1.6, z); scene.add(pl); W.animated.push({ light: pl, base: 90, ph: i * 2.1 }); }
  });

  // chalk wall buys
  for (const [id, x, z, f] of def.wallbuys) {
    const wp = WEAPONS[id], g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({ map: chalkGunTexture(wp.shape), transparent: true, depthWrite: false }));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: signTexture([wp.name, wp.cost + ' pts'], { chalk: true }), transparent: true, depthWrite: false }));
    s.position.y = -0.62; g.add(m, s);
    g.position.set(x + DIRV[f][0] * 0.03, 1.75, z + DIRV[f][1] * 0.03); g.rotation.y = ROT[f]; scene.add(g);
    W.wallbuys.push({ id, x: x + DIRV[f][0] * 0.9, z: z + DIRV[f][1] * 0.9 });
  }

  // perk machines
  for (const [id, x, z, f] of def.perks) {
    const pk = PERKS[id], g = new THREE.Group(), col = new THREE.Color(pk.color);
    box(1.1, 2.1, 0.8, lam(T('metal', 1, 1), { color: col.clone().lerp(new THREE.Color(0xffffff), 0.3) }), 0, 1.05, 0, g);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: signTexture([pk.name], { bg: '#0b0b0b', color: pk.color, glow: pk.color }) }));
    sign.position.set(0, 1.75, 0.41); g.add(sign);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.9), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7 }));
    glow.position.set(0, 0.95, 0.41); g.add(glow);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,.9)', pk.color), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6 }));
    halo.scale.set(3, 3, 1); halo.position.set(0, 1.3, 0.6); g.add(halo);
    g.position.set(x, 0, z); g.rotation.y = ROT[f]; scene.add(g);
    const horiz = f === 'n' || f === 's';
    addCollider(x, z, horiz ? 1.1 : 0.8, horiz ? 0.8 : 1.1, 2.1);
    W.perkMachines.push({ id, x: x + DIRV[f][0] * 1.1, z: z + DIRV[f][1] * 1.1, glow });
    W.animated.push({ pulse: glow.material, ph: x });
  }

  // upgrade machine ("Forja")
  {
    const [x, z, f] = def.upgrade, g = new THREE.Group();
    const cm = new THREE.MeshLambertMaterial({ map: T('metal', 1, 1), emissiveMap: T('circuit', 2, 2), emissive: 0xffffff, emissiveIntensity: 1.2 });
    box(1.8, 2.2, 1, cm, 0, 1.1, 0, g);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshBasicMaterial({ map: signTexture(['FORJA', 'MEJORA 5000'], { bg: '#06060c', color: '#7fe9ff', glow: '#38e8ff' }) }));
    sign.position.set(0, 2.6, 0.2); g.add(sign);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,.9)', 'rgba(60,200,255,.8)'), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 }));
    halo.scale.set(4.5, 4.5, 1); halo.position.set(0, 1.3, 0.7); g.add(halo);
    g.position.set(x, 0, z); g.rotation.y = ROT[f]; scene.add(g);
    const horiz = f === 'n' || f === 's';
    addCollider(x, z, horiz ? 1.8 : 1, horiz ? 1 : 1.8, 2.2);
    W.upgrade = { x: x + DIRV[f][0] * 1.3, z: z + DIRV[f][1] * 1.3, mat: cm };
    W.animated.push({ scroll: cm.emissiveMap });
  }

  // embers
  const n = q.embers, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = rand(-18, 18); pos[i * 3 + 1] = rand(0, 9); pos[i * 3 + 2] = rand(-18, 18); }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ map: glowTexture('rgba(255,240,180,1)', 'rgba(255,110,20,.9)'), size: 0.16, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffa050 }));
  embers.frustumCulled = false; scene.add(embers); W.embers = embers;

  buildNav();
  return W;
}

// ---- navigation grid (1 m cells) ----
export function buildNav() {
  const W = G.world, H = W.half, N = (W.N = H * 2), blocked = (W.blocked = new Uint8Array(N * N));
  for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) {
    const x = cx - H + 0.5, z = cz - H + 0.5;
    for (const c of W.colliders) {
      if (x > c.minX - 0.42 && x < c.maxX + 0.42 && z > c.minZ - 0.42 && z < c.maxZ + 0.42) { blocked[cx + cz * N] = 1; break; }
    }
  }
}
export function cellOf(x, z) {
  const W = G.world, N = W.N, H = W.half;
  const cx = Math.max(0, Math.min(N - 1, Math.floor(x + H))), cz = Math.max(0, Math.min(N - 1, Math.floor(z + H)));
  return cx + cz * N;
}
const queue = new Int32Array(64 * 64 * 2);
// Distance field from a target; movers walk downhill.
export function bfs(tx, tz, dist) {
  const W = G.world, N = W.N, blocked = W.blocked;
  dist.fill(65535);
  let start = cellOf(tx, tz);
  if (blocked[start]) {
    // nearest free cell
    let best = -1, bd = 1e9; const sx = start % N, sz = (start / N) | 0;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const x = sx + dx, z = sz + dz; if (x < 0 || z < 0 || x >= N || z >= N) continue;
      const i = x + z * N, d = dx * dx + dz * dz; if (!blocked[i] && d < bd) { bd = d; best = i; }
    }
    if (best < 0) return; start = best;
  }
  let head = 0, tail = 0; queue[tail++] = start; dist[start] = 0;
  while (head < tail) {
    const i = queue[head++], d = dist[i] + 1, x = i % N, z = (i / N) | 0;
    if (x > 0 && !blocked[i - 1] && dist[i - 1] > d) { dist[i - 1] = d; queue[tail++] = i - 1; }
    if (x < N - 1 && !blocked[i + 1] && dist[i + 1] > d) { dist[i + 1] = d; queue[tail++] = i + 1; }
    if (z > 0 && !blocked[i - N] && dist[i - N] > d) { dist[i - N] = d; queue[tail++] = i - N; }
    if (z < N - 1 && !blocked[i + N] && dist[i + N] > d) { dist[i + N] = d; queue[tail++] = i + N; }
  }
}
// Unit direction downhill on a distance field, written into out {x,z}. Returns the cell distance.
export function flowDir(dist, x, z, out) {
  const W = G.world, N = W.N, H = W.half, i = cellOf(x, z), cx = i % N, cz = (i / N) | 0;
  let best = dist[i], bx = 0, bz = 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dz) continue;
    const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
    const j = nx + nz * N; if (W.blocked[j]) continue;
    if (dx && dz && (W.blocked[cx + dx + cz * N] || W.blocked[cx + nz * N])) continue; // no corner cutting
    const d = dist[j] + (dx && dz ? 0.4 : 0);
    if (d < best) { best = d; bx = dx; bz = dz; }
  }
  if (!bx && !bz) { out.x = 0; out.z = 0; return dist[i]; }
  const txx = cx + bx - H + 0.5 - x, tzz = cz + bz - H + 0.5 - z, l = Math.hypot(txx, tzz) || 1;
  out.x = txx / l; out.z = tzz / l;
  return dist[i];
}
export function randomFreeSpot(minDistFrom, minDist) {
  const W = G.world, N = W.N, H = W.half;
  for (let k = 0; k < 60; k++) {
    const i = (Math.random() * N * N) | 0; if (W.blocked[i]) continue;
    const x = (i % N) - H + 0.5, z = ((i / N) | 0) - H + 0.5;
    if (minDistFrom && Math.hypot(x - minDistFrom.x, z - minDistFrom.z) < minDist) continue;
    if (G.navPlayer && G.navPlayer[i] === 65535) continue; // unreachable pocket
    return { x, z };
  }
  return { x: W.def.spawn[0], z: W.def.spawn[1] };
}

// ---- collision ----
// Push a circle out of every collider. skipWindows lets entering zombies climb through.
export function collide(p, r, skipWindows) {
  const cs = G.world.colliders;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i]; if (skipWindows && c.window) continue;
    const nx = p.x < c.minX ? c.minX : p.x > c.maxX ? c.maxX : p.x, nz = p.z < c.minZ ? c.minZ : p.z > c.maxZ ? c.maxZ : p.z;
    const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
    else {
      // centre inside the box: leave through the nearest face
      const l = p.x - c.minX, rr = c.maxX - p.x, t = p.z - c.minZ, b = c.maxZ - p.z, m = Math.min(l, rr, t, b);
      if (m === l) p.x = c.minX - r; else if (m === rr) p.x = c.maxX + r; else if (m === t) p.z = c.minZ - r; else p.z = c.maxZ + r;
    }
  }
}
// Distance along a ray to the first wall or the floor, or max.
export function rayWorld(ox, oy, oz, dx, dy, dz, max) {
  let best = max;
  if (dy < -1e-5) { const t = -oy / dy; if (t > 0 && t < best) best = t; }
  const cs = G.world.colliders;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i]; let t0 = 0, t1 = best;
    if (Math.abs(dx) < 1e-8) { if (ox < c.minX || ox > c.maxX) continue; } else { let a = (c.minX - ox) / dx, b = (c.maxX - ox) / dx; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
    if (Math.abs(dz) < 1e-8) { if (oz < c.minZ || oz > c.maxZ) continue; } else { let a = (c.minZ - oz) / dz, b = (c.maxZ - oz) / dz; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
    if (Math.abs(dy) < 1e-8) { if (oy < 0 || oy > c.h) continue; } else { let a = (0 - oy) / dy, b = (c.h - oy) / dy; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
    if (t0 < best) best = t0;
  }
  return best;
}
export function losClear(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
  if (d < 0.01) return true;
  return rayWorld(ax, 1.3, az, dx / d, 0, dz / d, d) >= d - 0.01;
}

export function updateWorld(dt, t) {
  const W = G.world; if (!W) return;
  W.lavaMats.forEach((m, i) => { m.map.offset.x = Math.sin(t * 0.05 + i) * 0.05 + t * 0.004; m.map.offset.y = t * 0.006; });
  for (const a of W.animated) {
    if (a.light) a.light.intensity = a.base * (0.8 + 0.2 * Math.sin(t * 3 + a.ph) + 0.08 * Math.sin(t * 11 + a.ph));
    if (a.pulse) a.pulse.opacity = 0.55 + 0.25 * Math.sin(t * 2.4 + a.ph);
    if (a.scroll) a.scroll.offset.y = t * 0.08;
  }
  const e = W.embers, p = e.geometry.attributes.position, arr = p.array, cx = G.camera.position.x, cz = G.camera.position.z;
  for (let i = 0; i < arr.length; i += 3) {
    arr[i + 1] += dt * (0.5 + (i % 7) * 0.09); arr[i] += Math.sin(t + i) * dt * 0.3;
    if (arr[i + 1] > 9) arr[i + 1] = 0;
    if (arr[i] - cx > 18) arr[i] -= 36; else if (arr[i] - cx < -18) arr[i] += 36;
    if (arr[i + 2] - cz > 18) arr[i + 2] -= 36; else if (arr[i + 2] - cz < -18) arr[i + 2] += 36;
  }
  p.needsUpdate = true;
  W.sky.position.copy(G.camera.position);
}
