// Live backdrop for the main menu and the mode selector: a survivor resting by a campfire in a misty
// forest clearing while zombies shamble between the trees. It shares the game's WebGL context, runs
// its own capped frame loop, and menuStop() cancels that loop and frees everything it created, so a
// match carries none of it.
import * as THREE from 'three';
import { G, rand } from './ctx.js';
import { T, glowTexture } from './textures.js';
import { Kit } from './kit.js';
import { humanParts, makeHumanoid, zombieKinds } from './models.js';
import { flameBoxes } from './decor.js';
import { quality, QUALITY } from './settings.js';

let M = null; // everything the menu owns, or null when it is not running
const FOG = 0x0b1322, look = new THREE.Vector3();

function tree(K, x, z, h, s) {
  K.origin(x, 0, z, rand(0, 6.28), s);
  K.b(0.5, h * 0.5, 0.5, 0, h * 0.25, 0, 0x2a1e16).b(0.8, 0.3, 0.8, 0, 0.15, 0, 0x231912, { ry: 0.6 }).b(0.1, 0.1, 0.9, 0.1, h * 0.3, 0.4, 0x2a1e16, { rx: -0.5 });
  const n = 5;
  for (let i = 0; i < n; i++) { const w = 3.4 * (1 - i / (n + 0.6)); K.b(w, h * 0.13, w, 0, h * (0.38 + i * 0.125), 0, i % 2 ? 0x16301f : 0x1d3b26, { ry: i * 0.6, j: 0.2 }); }
  K.b(0.4, h * 0.12, 0.4, 0, h * 1.02, 0, 0x1d3b26, { ry: 0.4 });
  K.origin();
}

export function menuActive() { return !!M; }
export function menuStats() { return { active: !!M, raf: M ? M.raf : 0 }; }

export function menuStart() {
  if (M || !G.renderer) return;
  const q = QUALITY[quality()], scene = new THREE.Scene(), own = { geos: [], mats: [], texs: [] };
  const geo = (g) => (own.geos.push(g), g), mat = (m) => (own.mats.push(m), m), tex = (t) => (own.texs.push(t), t);
  scene.fog = new THREE.FogExp2(FOG, 0.036); scene.background = new THREE.Color(FOG);
  const cam = new THREE.PerspectiveCamera(48, G.camera.aspect, 0.1, 120);
  // cool moon from behind the trees, warm fire in front: the two never share a colour
  scene.add(new THREE.HemisphereLight(0x5a70aa, 0x14100c, 1.15));
  const moon = new THREE.DirectionalLight(0x8aa6ff, 1.7); moon.position.set(-8, 14, -10); scene.add(moon);
  const fire = new THREE.PointLight(0xff8a30, 150, 26, 1.5); fire.position.set(0, 1.1, 0); scene.add(fire);
  const lit = mat(new THREE.MeshLambertMaterial({ vertexColors: true, map: T('grain', 1, 1) })), glow = mat(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const shade = mat(new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x39424f })), eyes = mat(new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffa030 }));

  const ground = new THREE.Mesh(geo(new THREE.PlaneGeometry(140, 140)), mat(new THREE.MeshLambertMaterial({ map: T('dirt', 28), color: 0x6a7a66 })));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);

  // the clearing: fire ring, logs, the survivor's kit, undergrowth, a ring of pines
  const K = new Kit(0.6);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; K.b(rand(0.28, 0.4), rand(0.16, 0.26), rand(0.24, 0.34), Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72, i % 3 ? 0x5a564e : 0x48443e, { ry: -a, j: 0.25 }); }
  for (let i = 0; i < 4; i++) K.b(1, 0.14, 0.14, 0, 0.12 + i * 0.05, 0, 0x1c120c, { ry: i * 0.8, rz: 0.3 });
  K.b(0.6, 0.04, 0.6, 0, 0.03, 0, 0x0c0806, { ry: 0.4 });
  K.b(2.1, 0.42, 0.46, -1.9, 0.21, 0.5, 0x3a2a1e, { ry: 1.2 }).b(0.44, 0.44, 0.06, -1.52, 0.21, -0.48, 0x6a5238, { ry: 1.2 }).b(0.12, 0.3, 0.12, -2.2, 0.5, 1.1, 0x3a2a1e, { rz: 0.5 });
  K.b(0.5, 0.6, 0.34, -2.5, 0.3, -0.5, 0x3d4a3a, { ry: 0.5 }).b(0.52, 0.16, 0.36, -2.5, 0.66, -0.5, 0x2c3226, { ry: 0.5 }).b(0.7, 0.24, 0.24, -2.45, 0.86, -0.52, 0x5a3f28, { ry: 0.5 });
  K.b(0.16, 0.05, 0.16, -1.0, 0.03, 1.3, 0x17181a).b(0.12, 0.2, 0.12, -1.0, 0.14, 1.3, 0xffc070, { glow: 0.9 }).b(0.16, 0.04, 0.16, -1.0, 0.26, 1.3, 0x17181a).b(0.1, 0.12, 0.1, -0.9, 0.06, 0.9, 0x8a9098);
  K.b(0.9, 0.5, 0.7, 1.9, 0.25, -0.9, 0x5a3f28, { ry: 0.3 }).b(0.94, 0.08, 0.74, 1.9, 0.5, -0.9, 0x7a5a3a, { ry: 0.3 }).b(0.3, 0.2, 0.2, 1.8, 0.64, -0.9, 0x3a4046, { ry: 0.8 });
  for (let i = 0; i < 90; i++) { const a = rand(0, 6.283), r = rand(1.6, 16), s = rand(0.1, 0.5); K.b(s, s * rand(0.3, 1.6), s, Math.cos(a) * r, s * 0.3, Math.sin(a) * r, [0x3a3c38, 0x1c3324, 0x2a2118, 0x24402c][i % 4], { ry: rand(0, 3), rz: rand(-0.3, 0.3), j: 0.3 }); }
  const trees = [];
  for (let i = 0; i < (q.dpr > 1 ? 64 : 44); i++) {
    const a = rand(0, 6.283), r = 6.5 + Math.pow(Math.random(), 0.8) * 30, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 2 && Math.abs(x - 1.7) < z * 0.9 + 1.5) continue; // keep the camera's side of the clearing open
    if (trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 2.6)) continue;
    trees.push([x, z]); tree(K, x, z, rand(6.5, 10.5), rand(0.85, 1.25));
  }
  const kg = K.build({ aoY: 0.8, ao: 0.5 });
  scene.add(new THREE.Mesh(geo(kg.solid), lit), new THREE.Mesh(geo(kg.glow), glow));

  const F = new Kit(1); flameBoxes(F);
  const flame = new THREE.Mesh(geo(F.build().glow), glow); flame.position.y = 0.14; flame.scale.setScalar(1.25); scene.add(flame);
  const gt = tex(glowTexture('rgba(255,235,190,.9)', 'rgba(255,140,40,.45)'));
  const halo = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: gt, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }))); halo.scale.set(5, 5, 1); halo.position.set(0, 0.9, 0); scene.add(halo);
  const moonS = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: tex(glowTexture('rgba(235,240,255,1)', 'rgba(120,150,255,.35)')), fog: false, depthWrite: false, opacity: 0.9 }))); moonS.scale.set(11, 11, 1); moonS.position.set(-16, 21, -46); scene.add(moonS);

  // survivor: seated on the log, forearms on knees, rifle against the log
  const sp = humanParts('survivor'), sv = makeHumanoid(sp, lit, glow, false);
  sv.group.position.set(-1.72, -0.34, 0.42); sv.group.rotation.y = 1.25;
  sv.legs[0].rotation.x = -1.02; sv.legs[1].rotation.x = -0.86; sv.arms[0].rotation.x = 0.75; sv.arms[1].rotation.x = 0.6; sv.torso.rotation.x = 0.28; sv.head.position.z = 0.1; sv.head.rotation.x = 0.22;
  scene.add(sv.group);
  const rifle = new THREE.Mesh(sp.gun, lit); rifle.position.set(-1.2, 0.5, 1.25); rifle.rotation.set(-1.25, 0.4, 0.2); rifle.scale.setScalar(1.3); scene.add(rifle);

  // shamblers: dark shapes with lit eyes pacing between the trees behind the fire
  const zs = [];
  for (let i = 0; i < 6; i++) {
    const rig = makeHumanoid(humanParts(zombieKinds[i % zombieKinds.length]), shade, eyes, true), a = -Math.PI / 2 + (i - 2.5) * 0.42 + rand(-0.1, 0.1);
    const z = { rig, a, r: rand(9, 17), span: rand(0.25, 0.5), sp: rand(0.035, 0.07) * (i % 2 ? 1 : -1), ph: rand(0, 6), t: rand(0, 6) };
    scene.add(rig.group); zs.push(z);
  }
  // mist banks and rising sparks
  const mt = tex(glowTexture('rgba(150,170,210,.5)', 'rgba(110,130,180,.22)')), mists = [];
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: mt, depthWrite: false, opacity: rand(0.12, 0.3) })));
    const a = -Math.PI / 2 + rand(-1.5, 1.5), r = rand(5, 20); s.position.set(Math.cos(a) * r, rand(0.5, 1.6), Math.sin(a) * r); s.scale.set(rand(10, 18), rand(2.5, 4.5), 1); scene.add(s); mists.push({ s, x: s.position.x });
  }
  const n = q.embers > 100 ? 90 : 50, pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { seed[i] = Math.random(); pos[i * 3 + 1] = rand(0, 5); }
  const eg = geo(new THREE.BufferGeometry()); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const embers = new THREE.Points(eg, mat(new THREE.PointsMaterial({ map: gt, size: 0.11, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffa050 })));
  embers.frustumCulled = false; scene.add(embers);

  M = { scene, cam, own, fire, flame, halo, sv, zs, mists, embers, seed, t: 0, last: 0, raf: 0, k: 0 };
  document.body.classList.add('live3d');
  M.raf = requestAnimationFrame(tick);
}

function tick(now) {
  if (!M) return;
  M.raf = requestAnimationFrame(tick);
  if (now - M.last < 30) return; // ~30 fps is plenty for a backdrop and halves the battery cost
  const dt = Math.min(0.1, (now - M.last) / 1000 || 0.033); M.last = now; M.t += dt;
  const t = M.t, r = G.renderer, cam = M.cam;
  // light breathing and sway; the selector eases a little closer
  M.k += ((G.state === 'select' ? 1 : 0) - M.k) * Math.min(1, dt * 1.6);
  cam.position.set(1.7 + Math.sin(t * 0.21) * 0.14 + M.k * 0.35, 1.3 + Math.sin(t * 0.47) * 0.03, 6.1 + Math.cos(t * 0.17) * 0.1 - M.k * 0.5);
  look.set(1.7 + Math.sin(t * 0.13) * 0.07 + M.k * 0.2, 1.5, 0); cam.lookAt(look); cam.rotation.z += Math.sin(t * 0.19) * 0.006;
  if (cam.aspect !== G.camera.aspect) { cam.aspect = G.camera.aspect; cam.updateProjectionMatrix(); }
  const f = 0.82 + 0.16 * Math.sin(t * 9) + 0.1 * Math.sin(t * 23.3) + 0.06 * Math.sin(t * 41);
  M.fire.intensity = 150 * f; M.fire.position.x = Math.sin(t * 7) * 0.06; M.flame.scale.set(1.3 - f * 0.1, 1.25 * f, 1.3 - f * 0.1); M.flame.rotation.y = Math.sin(t * 4) * 0.5; M.halo.material.opacity = 0.4 + f * 0.18;
  M.sv.torso.scale.y = 1 + Math.sin(t * 1.3) * 0.012; M.sv.head.rotation.y = Math.sin(t * 0.23) * 0.3; M.sv.head.rotation.x = 0.22 + Math.sin(t * 0.31) * 0.05;
  for (const z of M.zs) {
    z.t += dt * z.sp; const sw = Math.sin(z.t), a = z.a + sw * z.span, dir = Math.cos(z.t) * Math.sign(z.sp);
    const g = z.rig.group; g.position.set(Math.cos(a) * z.r, 0, Math.sin(a) * z.r); g.rotation.y = -a + (dir > 0 ? Math.PI : 0);
    z.ph += dt * 2.6 * Math.min(1, Math.abs(Math.cos(z.t)) * 2 + 0.15);
    const s = Math.sin(z.ph) * 0.45; z.rig.legs[0].rotation.x = s; z.rig.legs[1].rotation.x = -s; z.rig.arms[0].rotation.x = -0.25 + Math.sin(z.ph * 0.7) * 0.15; z.rig.arms[1].rotation.x = -0.1 - Math.sin(z.ph * 0.7) * 0.15; z.rig.head.rotation.z = Math.sin(z.ph * 0.5) * 0.14;
  }
  for (const m of M.mists) { m.s.position.x = m.x + Math.sin(t * 0.05 + m.x) * 3; }
  const p = M.embers.geometry.attributes.position, arr = p.array;
  for (let i = 0; i < arr.length; i += 3) {
    const sd = M.seed[i / 3]; arr[i + 1] += dt * (0.6 + sd * 0.9);
    if (arr[i + 1] > 5 + sd * 2) arr[i + 1] = 0.3;
    const y = arr[i + 1]; arr[i] = Math.sin(t * (0.6 + sd) + sd * 40) * (0.15 + y * 0.22); arr[i + 2] = Math.cos(t * (0.5 + sd) + sd * 70) * (0.15 + y * 0.18);
  }
  p.needsUpdate = true;
  r.clear(); r.render(M.scene, cam);
}

// Stops the loop and releases every GPU resource the backdrop created.
export function menuStop() {
  if (!M) return;
  cancelAnimationFrame(M.raf);
  const m = M; M = null;
  document.body.classList.remove('live3d');
  // character meshes borrow cached geometry: dispose frees the GPU copy, a match re-uploads on demand
  m.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  for (const g of m.own.geos) g.dispose();
  for (const mt of m.own.mats) mt.dispose();
  for (const tx of m.own.texs) tx.dispose();
  m.scene.clear();
  G.renderer.renderLists.dispose();
}
