// Builds the 3D map, its colliders and the navigation grid.
import * as THREE from 'three';
import { G, rand, pick } from './ctx.js';
import { MAPS } from './maps.js';
import { T, glowTexture, signTexture, chalkGunTexture, skyTexture } from './textures.js';
import { Kit, kitMats, kitMeshes } from './kit.js';
import { PAL, building, car, bus, silo, crates, hay, barrier, dumpster, lampPost, pillar, rubble, sandbags, perkCabinet, forgeFrame, fireBarrel, flameBoxes, plank } from './decor.js';
import { WEAPONS } from './weapons.js';
import { PERKS, RULES } from './rules.js';
import { quality, QUALITY } from './settings.js';

export const DIRV = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const ROT = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 };
const WALL_H = 5, GAP = 2.4;

let Q = null;
// Textured surface; on high quality the same texture doubles as a relief map.
function lam(map, extra) { return new THREE.MeshLambertMaterial(Object.assign({ map }, Q && Q.bump ? { bumpMap: map, bumpScale: 1.4 } : null, extra)); }
function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  (parent || G.scene).add(m);
  return m;
}
// Textured box whose base is darkened through vertex colours, so walls sit in the ground.
function aoBox(w, h, d, map, x, y, z) {
  const m = box(w, h, d, lam(map, { vertexColors: true }), x, y, z), pos = m.geometry.attributes.position, c = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const v = pos.getY(i) < 0 ? 0.42 : 1.05; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; }
  m.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return m;
}
function addCollider(x, z, w, d, h, extra) {
  const c = Object.assign({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h }, extra);
  G.world.colliders.push(c);
  return c;
}
const INWARD = { n: [0, 1], s: [0, -1], e: [-1, 0], w: [1, 0] }, INROT = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 };
const SIGNS = [['NO HAY SALIDA'], ['ZONA SEGURA', 'AQUÍ NO'], ['SOCORRO'], ['DÍA 47', 'SEGUIMOS VIVOS']];

export function buildWorld(mapId) {
  const def = MAPS[mapId], H = def.half, q = (Q = QUALITY[quality()]);
  const scene = G.scene;
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  scene.clear();
  scene.add(G.camera);
  scene.fog = new THREE.FogExp2(def.fog, 0.024);
  scene.background = new THREE.Color(def.fog);
  const W = (G.world = { def, half: H, colliders: [], windows: [], wallbuys: [], perkMachines: [], lavaMats: [], animated: [] });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(sky); W.sky = sky;

  // cool moonlight everywhere; fire, lanterns and lava supply the warm side
  scene.add(new THREE.HemisphereLight(0x8fa6e8, 0x4a2c1c, 1.35));
  const moon = new THREE.DirectionalLight(0xa8baff, 2);
  moon.position.set(H * 0.5, 38, H * 0.3);
  if (q.shadows) {
    moon.castShadow = true; moon.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    const c = moon.shadow.camera; c.left = -H - 4; c.right = H + 4; c.top = H + 4; c.bottom = -H - 4; c.near = 1; c.far = 90; moon.shadow.bias = -0.0015; moon.shadow.normalBias = 0.03;
  }
  scene.add(moon);

  // all static detail goes into one kit; warm lights are rationed by quality
  const K = new Kit(0.5), halos = [], reserved = [];
  for (const [, x, z] of def.wallbuys) reserved.push([x, z]);
  for (const [, x, z] of def.perks) reserved.push([x, z]);
  reserved.push([def.upgrade[0], def.upgrade[1]]);
  for (const [x, z] of def.boxSpots) reserved.push([x, z]);
  let lightsLeft = q.lights;
  const ctx = {
    free: (x, z, r) => reserved.every((p) => Math.hypot(p[0] - x, p[1] - z) > r),
    halo: (x, y, z) => halos.push(x, y, z),
    light(x, y, z, color, power, dist) {
      if (lightsLeft <= 0) return; lightsLeft--;
      const pl = new THREE.PointLight(color, power, dist, 1.6); pl.position.set(x, y, z); scene.add(pl); W.animated.push({ light: pl, base: power, ph: x * 1.3 + z, soft: 0.45 });
    },
  };

  // ground inside, lava field outside
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(H * 2 + 2, H * 2 + 2), lam(T(def.floor, H / 3)));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const lavaOut = new THREE.MeshBasicMaterial({ map: T('lava', 14), color: 0xbb7755 });
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), lavaOut);
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.06; scene.add(outer); W.lavaMats.push(lavaOut);

  // burning drums first: they get the first share of the light budget
  for (const [x, z] of def.fires || []) {
    fireBarrel(K, x, z); addCollider(x, z, 0.7, 0.7, 0.95); reserved.push([x, z]);
    const F = new Kit(1); flameBoxes(F);
    const fm = new THREE.Mesh(F.build().glow, kitMats().glow); fm.position.set(x, 0.8, z); scene.add(fm);
    W.animated.push({ flame: fm, ph: x + z }); ctx.halo(x, 1.3, z); ctx.light(x, 1.7, z, 0xff8a30, 55, 15);
  }

  // perimeter wall with window gaps
  const wallMat = (len) => lam(T(def.wall, Math.max(1, Math.round(len / 4)), 2), { vertexColors: true });
  const lintelMat = lam(T(def.wall, 1, 1)), sillMat = lam(T('concrete', 1, 1));
  const capCol = def.wall === 'brick' ? PAL.stone : def.wall === 'wood' ? PAL.woodD : PAL.stoneD, rubbleCols = def.wall === 'brick' ? [0x6d3a2c, 0x5e3226, PAL.stone, PAL.stoneD] : def.wall === 'wood' ? [PAL.wood, PAL.woodD, PAL.stoneD] : [PAL.conc, PAL.stone, PAL.stoneD];
  const plankGeos = [0, 1, 2].map(() => { const pk = new Kit(1.5); plank(pk, GAP + 0.3); return pk.build().solid; });
  let signN = 0;
  for (const side of ['n', 's', 'e', 'w']) {
    const gaps = def.windows.filter((w) => w[0] === side).map((w) => w[1]).sort((a, b) => a - b);
    const horiz = side === 'n' || side === 's', inward = INWARD[side], ry = INROT[side];
    const fixed = (side === 'n' || side === 'w' ? -1 : 1) * (H + 0.5);
    const at = (t) => (horiz ? [t, fixed] : [fixed, t]);
    const place = (a, b) => {
      const len = b - a, mid = (a + b) / 2;
      if (len <= 0.05) return;
      const [x, z] = at(mid), w = horiz ? len : 1, d = horiz ? 1 : len;
      const m = aoBox(w, WALL_H, d, null, x, WALL_H / 2, z); m.material = wallMat(len); addCollider(x, z, w, d, WALL_H);
      // coping, plinth, buttresses, wire along the top
      K.origin(x, 0, z, ry);
      K.b(len, 0.26, 1.3, 0, WALL_H + 0.13, 0, capCol).b(len, 0.42, 1.24, 0, 0.21, 0, PAL.stoneD).b(len, 0.03, 0.03, 0, WALL_H + 0.62, 0, PAL.dark, { j: 0 }).b(len, 0.03, 0.03, 0, WALL_H + 0.9, 0, PAL.dark, { j: 0 });
      for (let t = -len / 2 + 1.5; t < len / 2 - 1; t += 3) K.b(0.09, 0.8, 0.09, t, WALL_H + 0.6, 0, PAL.steel).b(0.3, 0.05, 0.05, t, WALL_H + 0.98, 0.1, PAL.steel, { ry: 0.6 });
      for (let t = -len / 2 + 3; t < len / 2 - 2; t += 6) K.b(0.7, WALL_H + 0.1, 1.34, t, WALL_H / 2, 0, capCol).b(0.9, 0.5, 1.5, t, 0.25, 0, PAL.stoneD);
      // debris at the foot of the wall, a painted message on the longest stretches
      for (let t = -len / 2 + 2; t < len / 2 - 2; t += 5) if (Math.random() < 0.6) { const [rx, rz] = at(mid + t * (horiz ? 1 : 1)); const px = rx + inward[0] * 1.3, pz = rz + inward[1] * 1.3; if (ctx.free(px, pz, 2.2)) rubble(K, px, pz, rubbleCols); }
      if (len > 9 && signN < SIGNS.length) {
        const sp = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshBasicMaterial({ map: signTexture(SIGNS[signN++], { chalk: true, color: signN % 2 ? '#d8d2c0' : '#b83a2a' }), transparent: true, depthWrite: false, opacity: 0.8 }));
        const [sx, sz] = at(mid + 1.5); sp.position.set(sx + inward[0] * 0.52, 2.4, sz + inward[1] * 0.52); sp.rotation.y = ry; sp.rotation.z = rand(-0.06, 0.06); scene.add(sp);
      }
    };
    let cur = -H - 1;
    for (const gpos of gaps) {
      place(cur, gpos - GAP / 2); cur = gpos + GAP / 2;
      const [x, z] = at(gpos), w = horiz ? GAP : 1, d = horiz ? 1 : GAP;
      box(w, WALL_H - 2.5, d, lintelMat, x, 2.5 + (WALL_H - 2.5) / 2, z);
      box(w, 0.9, d, sillMat, x, 0.45, z);
      addCollider(x, z, w, d, 0.9, { window: true });
      // frame: jambs, a heavy lintel beam, a worn sill, sandbags and a lantern on the inside
      K.origin(x, 0, z, ry);
      for (const s of [-1, 1]) K.b(0.22, 1.62, 1.16, s * (GAP / 2 - 0.1), 1.71, 0, PAL.woodD).b(0.3, 0.2, 1.24, s * (GAP / 2 - 0.1), 2.36, 0, PAL.wood).b(0.08, 0.08, 0.06, s * (GAP / 2 - 0.1), 2.0, 0.6, 0x9a9ea4);
      K.b(GAP + 0.8, 0.34, 1.26, 0, 2.67, 0, PAL.wood).b(GAP + 0.4, 0.1, 1.32, 0, 0.95, 0, PAL.stone).b(GAP + 0.9, 0.08, 0.2, 0, 2.88, 0.56, PAL.woodD);
      K.b(0.06, 0.06, 0.36, 0, 3.4, 0.68, PAL.dark).b(0.22, 0.05, 0.22, 0, 3.36, 0.84, PAL.dark).b(0.22, 0.05, 0.22, 0, 3.04, 0.84, PAL.dark).b(0.14, 0.27, 0.14, 0, 3.2, 0.84, PAL.lamp, { glow: 2 });
      ctx.halo(x + inward[0] * 0.95, 3.2, z + inward[1] * 0.95);
      for (const s of [-1, 1]) { const a = gpos + s * (GAP / 2 + 1.1), [sx, sz] = at(a); sandbags(K, sx + inward[0] * 0.75, sz + inward[1] * 0.75, ry); }
      const planks = [];
      for (let i = 0; i < RULES.PLANKS; i++) {
        const p = new THREE.Mesh(plankGeos[i % 3], kitMats().solid); p.castShadow = true;
        const j = rand(-0.07, 0.07);
        p.position.set(x + inward[0] * 0.55 + (horiz ? j : 0), 1.05 + i * 0.31, z + inward[1] * 0.55 + (horiz ? 0 : j));
        p.rotation.set(0, horiz ? 0 : Math.PI / 2, rand(-0.08, 0.08)); scene.add(p);
        planks.push(p);
      }
      W.windows.push({ x, z, inward, planks, count: RULES.PLANKS, inX: x + inward[0] * 2, inZ: z + inward[1] * 2, outX: x - inward[0] * 9, outZ: z - inward[1] * 9, tear: 0, repairs: 0 });
    }
    place(cur, H + 1);
  }

  // buildings and props
  const pillars = [];
  for (const b of def.boxes) {
    const [x, z, w, d, h, tn, kind] = b;
    if (kind === 'silo') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 14), lam(T(tn, 3, 4)));
      m.position.set(x, h / 2, z); m.castShadow = true; scene.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(w / 2 + 0.2, 1.6, 14), lam(T('metal', 2, 1))); cap.position.set(x, h + 0.8, z); scene.add(cap);
      silo(K, x, z, w, h);
    } else if (kind === 'car') car(K, ctx, x, z, w, d);
    else if (kind === 'bus') bus(K, ctx, x, z, w, d, h);
    else if (h >= 4 && w > 3) {
      aoBox(w, h, d, T(tn, Math.max(1, Math.round(Math.max(w, d) / 3)), Math.max(1, Math.round(h / 3))), x, h / 2, z);
      building(K, ctx, x, z, w, d, h, tn);
    } else if (h >= 4 && tn === 'metal') lampPost(K, ctx, x, z, w, h);
    else if (h >= 4 && tn === 'concrete') { pillar(K, x, z, w, h); pillars.push([x, z, h]); }
    else if (tn === 'wood') (mapId === 'granja' && Math.max(w, d) >= 4 ? hay : crates)(K, x, z, w, d, h);
    else if (tn === 'concrete') barrier(K, x, z, w, d, h);
    else if (tn === 'metal') dumpster(K, x, z, w, d, h);
    else box(w, h, d, lam(T(tn, 1, 1)), x, h / 2, z);
    addCollider(x, z, w, d, h);
  }
  // beams and hanging lamps between pillars that line up
  K.origin();
  for (let i = 0; i < pillars.length; i++) for (let j = i + 1; j < pillars.length; j++) {
    const a = pillars[i], c = pillars[j], dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
    if (len > 9 || (Math.abs(dx) > 0.1 && Math.abs(dz) > 0.1)) continue;
    const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, ax = Math.abs(dx) > 0.1;
    K.b(ax ? len + 1.4 : 0.5, 0.45, ax ? 0.5 : len + 1.4, mx, a[2] + 0.22, mz, PAL.steel).b(ax ? len + 1.6 : 2.6, 0.12, ax ? 2.6 : len + 1.6, mx, a[2] + 0.5, mz, PAL.rust);
    K.b(0.04, 0.9, 0.04, mx, a[2] - 0.45, mz, PAL.dark).b(0.5, 0.12, 0.5, mx, a[2] - 0.9, mz, PAL.dark).b(0.3, 0.14, 0.3, mx, a[2] - 1.02, mz, PAL.lamp, { glow: 2 });
    ctx.halo(mx, a[2] - 1.05, mz); ctx.light(mx, a[2] - 1.3, mz, 0xffb868, 40, 14);
  }
  // ground markings tell what the place was
  if (def.floor === 'asphalt') {
    for (let x = -H + 2; x < H - 2; x += 3.2) if (Math.abs(x) > 5) K.b(1.6, 0.02, 0.18, x, 0.012, 1.6, 0x9a958a, { j: 0.3 });
    for (const cx of [-11, 11]) for (let i = 0; i < 6; i++) K.b(0.5, 0.02, 3.2, cx + i * 0.95, 0.012, 1.6, 0x8a867c, { j: 0.3 });
  } else if (def.floor === 'dirt') {
    for (let r = 0; r < 6; r++) { const z = 16.6 + r * 1.25; K.b(13, 0.09, 0.4, -5.5, 0.03, z, 0x33281b, { j: 0.2 }); for (let i = 0; i < 9; i++) K.b(0.05, rand(0.15, 0.4), 0.05, rand(-11.5, 0.5), 0.2, z, PAL.hayD, { rz: rand(-0.5, 0.5), rx: rand(-0.4, 0.4) }); }
  } else {
    for (const z of [-3.7, -0.4, 2.2]) for (let x = -9; x < 4; x += 2.2) if (Math.random() < 0.8) K.b(1.9, 0.02, 0.16, x, 0.012, z, PAL.yellow, { j: 0.3 });
  }

  // lava pools: glow, block movement, light the area
  const lavaIn = new THREE.MeshBasicMaterial({ map: T('lava', 1, 1) }); W.lavaMats.push(lavaIn);
  const rim = new THREE.MeshLambertMaterial({ color: 0x18120f });
  def.lava.forEach((l, i) => {
    const [x, z, w, d] = l;
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w + 1, d + 1), rim); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.015, z); scene.add(r);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lavaIn); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.03, z); scene.add(p);
    addCollider(x, z, w, d, 0.25, { lava: true });
    // a broken crust of scorched slabs around the edge
    K.origin();
    for (let k = 0; k < (w + d) * 1.6; k++) { const along = Math.random() < w / (w + d), s = Math.random() < 0.5 ? -1 : 1, px = along ? x + rand(-w / 2, w / 2) : x + s * (w / 2 + rand(0, 0.4)), pz = along ? z + s * (d / 2 + rand(0, 0.4)) : z + rand(-d / 2, d / 2), sz = rand(0.25, 0.7); K.b(sz, rand(0.08, 0.22), sz * rand(0.6, 1.2), px, 0.06, pz, pick([0x1c1512, 0x2a1e18, 0x120d0b]), { ry: rand(0, 3), rz: rand(-0.2, 0.2), j: 0.3 }); }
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
    perkCabinet(K, x, z, ROT[f], col.clone().lerp(new THREE.Color(0x30343a), 0.45).getHex());
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.42), new THREE.MeshBasicMaterial({ map: signTexture([pk.name], { bg: '#0b0b0b', color: pk.color, glow: pk.color }) }));
    sign.position.set(0, 2.05, 0.44); g.add(sign);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.9), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7 }));
    glow.position.set(0, 0.95, 0.395); g.add(glow);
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
    box(1.8, 2, 0.9, cm, 0, 1.2, 0, g);
    forgeFrame(K, x, z, ROT[f]);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.46), new THREE.MeshBasicMaterial({ map: signTexture(['FORJA', 'MEJORA 5000'], { bg: '#06060c', color: '#7fe9ff', glow: '#38e8ff' }) }));
    sign.position.set(0, 2.6, 0.06); g.add(sign);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,.9)', 'rgba(60,200,255,.8)'), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 }));
    halo.scale.set(4.5, 4.5, 1); halo.position.set(0, 1.3, 0.7); g.add(halo);
    g.position.set(x, 0, z); g.rotation.y = ROT[f]; scene.add(g);
    const horiz = f === 'n' || f === 's';
    addCollider(x, z, horiz ? 1.8 : 1, horiz ? 1 : 1.8, 2.2);
    W.upgrade = { x: x + DIRV[f][0] * 1.3, z: z + DIRV[f][1] * 1.3, mat: cm };
    W.animated.push({ scroll: cm.emissiveMap });
  }

  // the merged static detail: one lit mesh, one glowing mesh
  kitMeshes(K, scene, { aoY: 0.7, ao: 0.5, receive: true });

  // soft dark ring on the ground around everything solid
  {
    const pos = [], col = [], idx = [], R = 0.8;
    for (const c of W.colliders) {
      if (c.lava || c.window) continue;
      const n0 = pos.length / 3, a = Math.min(0.62, 0.3 + c.h * 0.08), x0 = c.minX, x1 = c.maxX, z0 = c.minZ, z1 = c.maxZ;
      for (const [x, z, al] of [[x0, z0, a], [x1, z0, a], [x1, z1, a], [x0, z1, a], [x0 - R, z0 - R, 0], [x1 + R, z0 - R, 0], [x1 + R, z1 + R, 0], [x0 - R, z1 + R, 0]]) { pos.push(x, 0.02, z); col.push(0, 0, 0, al); }
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(n0 + i, n0 + 4 + i, n0 + 4 + j, n0 + i, n0 + 4 + j, n0 + j); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
    m.renderOrder = 1; scene.add(m);
  }
  // one point cloud for every lantern and fire halo
  if (halos.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(halos, 3));
    const hm = new THREE.PointsMaterial({ map: glowTexture('rgba(255,235,190,.9)', 'rgba(255,150,50,.5)'), size: 2.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75 });
    scene.add(new THREE.Points(g, hm)); W.animated.push({ pulse2: hm });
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
    if (a.flame) { const f = 0.85 + 0.2 * Math.sin(t * 9 + a.ph) + 0.12 * Math.sin(t * 23 + a.ph * 2); a.flame.scale.set(1.05 - f * 0.1, f, 1.05 - f * 0.1); a.flame.rotation.y = Math.sin(t * 4 + a.ph) * 0.5; }
    if (a.pulse2) a.pulse2.opacity = 0.68 + 0.1 * Math.sin(t * 5) + 0.05 * Math.sin(t * 13);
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
