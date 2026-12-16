// First-person weapon: procedural gun meshes in their own scene, drawn over the world.
import * as THREE from 'three';
import { G, lerp, clamp } from './ctx.js';
import { T, glowTexture } from './textures.js';

const VM = { guns: [], t: 0 };
const HIP = new THREE.Vector3(0.17, -0.19, -0.42), ADS = new THREE.Vector3(0, -0.108, -0.3);
let M = null;

function mats() {
  if (M) return M;
  M = {
    steel: new THREE.MeshLambertMaterial({ color: 0x2b2e33 }), dark: new THREE.MeshLambertMaterial({ color: 0x141517 }),
    wood: new THREE.MeshLambertMaterial({ map: T('wood', 1, 1), color: 0xb08a66 }), chrome: new THREE.MeshLambertMaterial({ color: 0x9aa0a8 }),
    red: new THREE.MeshLambertMaterial({ color: 0x8a2a20 }), green: new THREE.MeshBasicMaterial({ color: 0x66ff88 }),
    sleeve: new THREE.MeshLambertMaterial({ color: 0x3a4032 }), skin: new THREE.MeshLambertMaterial({ color: 0xb98a68 }),
    camo: new THREE.MeshLambertMaterial({ color: 0x30343c, emissive: 0xffffff, emissiveMap: T('circuit', 2, 2), emissiveIntensity: 1.5 }),
    blade: new THREE.MeshLambertMaterial({ color: 0xc8ccd2 }),
  };
  return M;
}
function part(g, w, h, d, mat, x, y, z, rx) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; g.add(m); return m;
}
function cyl(g, r, len, mat, x, y, z, r2) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2 == null ? r : r2, r, len, 10), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m;
}
// Returns { group, muzzleZ, long } with the grip at the origin and the barrel along -z.
function buildGun(shape, up) {
  const m = mats(), g = new THREE.Group(), body = up ? m.camo : m.steel, dk = up ? m.camo : m.dark;
  let muzzle = -0.3, long = false, sightY = 0.06;
  if (shape === 'pistol') {
    part(g, 0.034, 0.046, 0.21, body, 0, 0.035, -0.06); part(g, 0.03, 0.03, 0.2, m.chrome, 0, 0.006, -0.06);
    part(g, 0.032, 0.11, 0.05, up ? m.camo : m.wood, 0, -0.05, 0.02, 0.25); part(g, 0.008, 0.014, 0.01, m.dark, 0, 0.065, -0.15); part(g, 0.02, 0.014, 0.01, m.dark, 0, 0.065, 0.03);
    muzzle = -0.17; sightY = 0.072;
  } else if (shape === 'revolver') {
    cyl(g, 0.016, 0.2, body, 0, 0.04, -0.14); cyl(g, 0.034, 0.07, m.chrome, 0, 0.03, -0.02); part(g, 0.03, 0.06, 0.1, dk, 0, 0.03, 0.02);
    part(g, 0.034, 0.12, 0.05, m.wood, 0, -0.05, 0.05, 0.35); part(g, 0.008, 0.016, 0.01, m.dark, 0, 0.064, -0.23);
    muzzle = -0.25; sightY = 0.072;
  } else if (shape === 'smg') {
    part(g, 0.05, 0.075, 0.3, body, 0, 0.03, -0.1); cyl(g, 0.014, 0.14, dk, 0, 0.03, -0.31); part(g, 0.032, 0.17, 0.045, dk, 0, -0.08, -0.12, -0.12);
    part(g, 0.04, 0.1, 0.045, dk, 0, -0.05, 0.03, 0.3); part(g, 0.03, 0.05, 0.2, dk, 0, 0.03, 0.15); part(g, 0.008, 0.024, 0.01, m.dark, 0, 0.078, -0.23); part(g, 0.024, 0.02, 0.012, m.dark, 0, 0.076, 0.0);
    muzzle = -0.39; long = true; sightY = 0.086;
  } else if (shape === 'rifle') {
    part(g, 0.05, 0.075, 0.42, body, 0, 0.03, -0.14); cyl(g, 0.013, 0.24, dk, 0, 0.035, -0.46); part(g, 0.036, 0.17, 0.055, dk, 0, -0.085, -0.13, -0.2);
    part(g, 0.04, 0.1, 0.045, dk, 0, -0.05, 0.05, 0.3); part(g, 0.045, 0.08, 0.26, up ? m.camo : m.wood, 0, 0.012, 0.2, -0.1); part(g, 0.055, 0.05, 0.2, up ? m.camo : m.wood, 0, 0.015, -0.3);
    part(g, 0.008, 0.03, 0.01, m.dark, 0, 0.083, -0.34); part(g, 0.026, 0.022, 0.012, m.dark, 0, 0.078, 0.02);
    muzzle = -0.59; long = true; sightY = 0.09;
  } else if (shape === 'shotgun') {
    cyl(g, 0.016, 0.52, body, -0.017, 0.035, -0.26); cyl(g, 0.016, 0.52, body, 0.017, 0.035, -0.26); part(g, 0.06, 0.06, 0.14, dk, 0, 0.025, 0.02);
    part(g, 0.045, 0.07, 0.3, up ? m.camo : m.wood, 0, -0.005, 0.2, -0.18); part(g, 0.058, 0.04, 0.2, up ? m.camo : m.wood, 0, 0.005, -0.22); part(g, 0.008, 0.012, 0.01, m.chrome, 0, 0.056, -0.5);
    muzzle = -0.53; long = true; sightY = 0.062;
  } else if (shape === 'lmg') {
    part(g, 0.06, 0.09, 0.46, body, 0, 0.03, -0.12); cyl(g, 0.016, 0.3, dk, 0, 0.04, -0.5); part(g, 0.1, 0.11, 0.1, dk, 0, -0.07, -0.12);
    part(g, 0.04, 0.1, 0.045, dk, 0, -0.055, 0.06, 0.3); part(g, 0.05, 0.09, 0.26, up ? m.camo : m.wood, 0, 0.01, 0.24, -0.1); part(g, 0.07, 0.03, 0.2, dk, 0, 0.082, -0.1);
    part(g, 0.008, 0.03, 0.01, m.dark, 0, 0.1, -0.4); part(g, 0.026, 0.02, 0.012, m.dark, 0, 0.105, 0.0);
    muzzle = -0.66; long = true; sightY = 0.112;
  } else if (shape === 'raygun') {
    cyl(g, 0.03, 0.2, up ? m.camo : m.red, 0, 0.035, -0.08); cyl(g, 0.045, 0.05, m.chrome, 0, 0.035, 0.03, 0.03); cyl(g, 0.012, 0.16, m.chrome, 0, 0.035, -0.26);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.026 - i * 0.004, 0.005, 6, 14), m.green); r.position.set(0, 0.035, -0.22 - i * 0.045); g.add(r); }
    part(g, 0.032, 0.11, 0.045, m.dark, 0, -0.045, 0.02, 0.3); part(g, 0.006, 0.03, 0.006, m.green, 0, 0.078, -0.02);
    muzzle = -0.35; sightY = 0.09;
  } else if (shape === 'raygun2') {
    part(g, 0.055, 0.07, 0.34, up ? m.camo : m.chrome, 0, 0.03, -0.12); part(g, 0.06, 0.012, 0.3, m.green, 0, 0.03, -0.12); part(g, 0.04, 0.04, 0.1, m.dark, 0, 0.03, -0.34);
    part(g, 0.02, 0.02, 0.06, m.green, 0, 0.03, -0.4); part(g, 0.034, 0.11, 0.045, m.dark, 0, -0.05, 0.03, 0.3); part(g, 0.04, 0.06, 0.18, m.dark, 0, 0.02, 0.15); part(g, 0.01, 0.02, 0.06, m.green, 0, 0.075, -0.02);
    muzzle = -0.44; long = true; sightY = 0.085;
  }
  // hands
  part(g, 0.055, 0.055, 0.3, m.sleeve, 0.02, -0.09, 0.2, -0.25); part(g, 0.05, 0.06, 0.07, m.skin, 0, -0.05, 0.03, 0.3);
  if (long) { part(g, 0.05, 0.05, 0.3, m.sleeve, -0.11, -0.07, -0.05, 0.2).rotation.y = -0.6; part(g, 0.05, 0.045, 0.07, m.skin, -0.01, -0.02, -0.22); }
  return { group: g, muzzleZ: muzzle, long, sightY };
}

export function initViewmodel() {
  VM.scene = new THREE.Scene();
  VM.camera = new THREE.PerspectiveCamera(55, 1, 0.01, 6);
  VM.scene.add(new THREE.HemisphereLight(0xb8c4ff, 0x80401c, 1.7));
  const d = new THREE.DirectionalLight(0xffd0a0, 1.4); d.position.set(1, 2, 1); VM.scene.add(d);
  VM.light = new THREE.PointLight(0xffb060, 0, 3, 1.5); VM.light.position.set(0.15, -0.1, -0.8); VM.scene.add(VM.light);
  VM.root = new THREE.Group(); VM.scene.add(VM.root);
  VM.flashMat = new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(255,170,60,.8)'), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0 });
  // knife
  const k = new THREE.Group(), m = mats();
  part(k, 0.012, 0.045, 0.24, m.blade, 0, 0, -0.16); part(k, 0.03, 0.035, 0.1, m.dark, 0, 0, 0.01); part(k, 0.055, 0.055, 0.3, m.sleeve, 0, -0.02, 0.2);
  k.visible = false; VM.scene.add(k); VM.knife = k;
  // world-space muzzle light
  VM.worldLight = new THREE.PointLight(0xffb060, 0, 14, 1.6);
  VM.state = { kick: 0, kickR: 0, swayX: 0, swayY: 0, drop: 0, flash: 0 };
}
export function attachWorldLight() { G.camera.add(VM.worldLight); VM.worldLight.position.set(0.2, -0.1, -1); }

export function setViewWeapon(w) {
  for (const gun of VM.guns) { VM.root.remove(gun.group); gun.group.traverse((o) => o.geometry && o.geometry.dispose()); }
  VM.guns = [];
  const n = w.stats.dual ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const gun = buildGun(w.stats.shape, w.upgraded);
    gun.side = n === 2 ? (i ? -1 : 1) : 1;
    gun.flash = new THREE.Sprite(VM.flashMat.clone()); gun.flash.position.set(0, 0.035, gun.muzzleZ - 0.04); gun.flash.scale.set(0.22, 0.22, 1); gun.group.add(gun.flash);
    gun.kick = 0; VM.root.add(gun.group); VM.guns.push(gun);
  }
  VM.dual = n === 2; VM.plasma = w.stats.kind === 'plasma' || w.stats.kind === 'burst';
  const col = VM.plasma ? 0x66ff88 : w.upgraded ? 0xc080ff : 0xffb060;
  VM.guns.forEach((g) => g.flash.material.color.set(VM.plasma ? 0x88ffaa : w.upgraded ? 0xd0a0ff : 0xffffff));
  VM.light.color.set(col); VM.worldLight.color.set(col);
}
export function vmKick(amount, side) {
  const gun = VM.guns[VM.dual ? (side > 0 ? 0 : 1) : 0]; if (!gun) return;
  gun.kick = Math.min(1.6, gun.kick + amount * 14); gun.flash.material.opacity = 1; gun.flash.material.rotation = Math.random() * 6.28;
  VM.light.intensity = 6; VM.worldLight.intensity = 70;
}
// World position of the muzzle, for tracers.
const v = new THREE.Vector3();
export function muzzleWorld(side, out) {
  const gun = VM.guns[VM.dual ? (side > 0 ? 0 : 1) : 0];
  v.set(0, 0.035, gun ? gun.muzzleZ : -0.4); if (gun) gun.group.localToWorld(v);
  // viewmodel space equals camera space
  v.z *= 1; out.copy(v).applyMatrix4(G.camera.matrixWorld);
  return out;
}

// p: { ads 0..1, moving 0..1, sprint, reload 0..1 or -1, swap 0..1 (0 = hidden), knife 0..1 or -1, lookDX, lookDY, bob }
export function updateViewmodel(dt, p) {
  const s = VM.state; VM.t += dt;
  s.swayX = lerp(s.swayX, clamp(-p.lookDX * 1.6, -0.06, 0.06), 1 - Math.exp(-10 * dt));
  s.swayY = lerp(s.swayY, clamp(p.lookDY * 1.6, -0.05, 0.05), 1 - Math.exp(-10 * dt));
  const bobAmt = p.moving * (1 - p.ads * 0.85) * (p.sprint ? 1.9 : 1);
  const bx = Math.sin(p.bob) * 0.012 * bobAmt, by = Math.abs(Math.cos(p.bob)) * -0.012 * bobAmt + Math.sin(VM.t * 1.4) * 0.0025;
  let drop = 0, tilt = 0, roll = 0;
  if (p.reload >= 0) { const k = Math.sin(Math.min(1, p.reload) * Math.PI); drop = k * 0.16; tilt = k * 0.7; roll = k * 0.35; }
  if (p.swap < 1) { drop += (1 - p.swap) * 0.3; tilt += (1 - p.swap) * 0.5; }
  const sprintK = p.sprint && p.reload < 0 ? 1 : 0; s.sprint = lerp(s.sprint || 0, sprintK, 1 - Math.exp(-9 * dt));
  const knifing = p.knife >= 0;
  VM.knife.visible = knifing;
  if (knifing) { const k = p.knife; VM.knife.position.set(lerp(0.4, -0.25, k), -0.14 - Math.abs(k - 0.5) * 0.1, -0.42 + Math.sin(k * Math.PI) * -0.12); VM.knife.rotation.set(0.2, lerp(-0.9, 1.1, k), 0.6); drop += 0.12; }
  for (const gun of VM.guns) {
    gun.kick = Math.max(0, gun.kick - dt * (6 + gun.kick * 10));
    const g = gun.group, ads = VM.dual ? p.ads * 0.35 : p.ads, side = VM.dual ? gun.side : 1;
    const hx = VM.dual ? side * 0.2 : HIP.x, ax = VM.dual ? side * 0.13 : ADS.x, ay = VM.dual ? -0.16 : -gun.sightY - 0.02;
    g.position.set(lerp(hx, ax, ads) + bx + s.swayX + s.sprint * -0.08 * side, lerp(HIP.y, ay, ads) + by + s.swayY - drop - s.sprint * 0.05, lerp(HIP.z, ADS.z, ads) + gun.kick * 0.045);
    g.rotation.set(gun.kick * 0.09 - tilt + s.swayY * 1.5, s.swayX * -2 + s.sprint * 0.7 * side + (VM.dual ? side * -0.05 : 0), roll * side + s.swayX * -1.5);
    gun.flash.material.opacity = Math.max(0, gun.flash.material.opacity - dt * 22);
  }
  VM.light.intensity = Math.max(0, VM.light.intensity - dt * 70); VM.worldLight.intensity = Math.max(0, VM.worldLight.intensity - dt * 800);
  if (VM.upMatT == null) VM.upMatT = 0; mats().camo.emissiveMap.offset.y = VM.t * 0.25; mats().camo.emissiveIntensity = 1.3 + Math.sin(VM.t * 5) * 0.4;
}
export function renderViewmodel() {
  const r = G.renderer; VM.camera.aspect = G.camera.aspect; VM.camera.updateProjectionMatrix();
  r.clearDepth(); r.render(VM.scene, VM.camera);
}
