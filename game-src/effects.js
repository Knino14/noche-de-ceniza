// Pooled visual effects: particles, tracers, blood decals, explosion flashes.
import * as THREE from 'three';
import { G, rand } from './ctx.js';
import { glowTexture, bloodTexture } from './textures.js';

class Particles {
  constructor(n, additive, size) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3).fill(-999); this.col = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.grav = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mesh = new THREE.Points(g, new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, depthWrite: false, map: glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,.5)'), blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.mesh.frustumCulled = false;
  }
  emit(x, y, z, n, color, speed, life, grav) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.i; this.i = (this.i + 1) % this.n;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      const a = rand(0, 6.283), e = rand(-0.6, 1), s = rand(0.3, 1) * speed, ce = Math.sqrt(1 - Math.min(1, e * e));
      this.vel[i * 3] = Math.cos(a) * ce * s; this.vel[i * 3 + 1] = e * s; this.vel[i * 3 + 2] = Math.sin(a) * ce * s;
      const v = rand(0.6, 1); this.col[i * 3] = c.r * v; this.col[i * 3 + 1] = c.g * v; this.col[i * 3 + 2] = c.b * v;
      this.life[i] = life * rand(0.5, 1); this.grav[i] = grav;
    }
  }
  update(dt) {
    const { pos, vel, life } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { pos[i * 3 + 1] = -999; continue; }
      vel[i * 3 + 1] -= this.grav[i] * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (pos[i * 3 + 1] < 0.02 && this.grav[i] > 0) { pos[i * 3 + 1] = 0.02; vel[i * 3] = vel[i * 3 + 2] = 0; }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

const FX = { tracers: [], flashes: [], decals: [], di: 0 };
const UP = new THREE.Vector3(0, 0, 1), tmp = new THREE.Vector3();

export function initEffects() {
  const s = G.scene;
  FX.blood = new Particles(260, false, 0.11); FX.spark = new Particles(320, true, 0.14);
  s.add(FX.blood.mesh, FX.spark.mesh);
  FX.tracers.length = 0; FX.flashes.length = 0; FX.decals.length = 0;
  const tg = new THREE.BoxGeometry(0.025, 0.025, 1);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.visible = false; s.add(m); FX.tracers.push({ m, life: 0 });
  }
  const gt = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,.55)');
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.visible = false; s.add(sp); FX.flashes.push({ sp, life: 0, max: 1, size: 1 });
  }
  const bt = bloodTexture(), dg = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; m.visible = false; s.add(m); FX.decals.push(m);
  }
  FX.light = new THREE.PointLight(0xffa040, 0, 18, 1.6); s.add(FX.light); FX.lightLife = 0;
}
export const blood = (x, y, z, n) => FX.blood.emit(x, y, z, n || 8, 0x8a0f0a, 3.2, 0.7, 9);
export const sparks = (x, y, z, n, color) => FX.spark.emit(x, y, z, n || 6, color || 0xffb060, 4, 0.35, 6);
export function tracer(ax, ay, az, bx, by, bz, color) {
  const t = FX.tracers.find((q) => q.life <= 0) || FX.tracers[0];
  const len = Math.hypot(bx - ax, by - ay, bz - az); if (len < 0.5) return;
  t.m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  tmp.set(bx - ax, by - ay, bz - az).normalize(); t.m.quaternion.setFromUnitVectors(UP, tmp);
  t.m.scale.set(1, 1, len); t.m.material.color.set(color || 0xffd890); t.m.material.opacity = 0.9; t.m.visible = true; t.life = 0.07;
}
export function flash(x, y, z, size, color, life, light) {
  const f = FX.flashes.find((q) => q.life <= 0) || FX.flashes[0];
  f.sp.position.set(x, y, z); f.sp.material.color.set(color); f.life = f.max = life; f.size = size; f.sp.visible = true;
  if (light) { FX.light.position.set(x, y + 0.5, z); FX.light.color.set(color); FX.light.intensity = light; FX.lightLife = life; FX.lightMax = life; FX.lightBase = light; }
}
export function decal(x, z) {
  const m = FX.decals[FX.di]; FX.di = (FX.di + 1) % FX.decals.length;
  m.position.set(x, 0.035 + FX.di * 0.0004, z); m.rotation.z = rand(0, 6.28); const s = rand(1.1, 2); m.scale.set(s, s, 1); m.material.opacity = 0.85; m.visible = true;
}
export function boom(x, y, z, radius, color) {
  flash(x, y, z, radius * 2.6, color, 0.35, 260);
  FX.spark.emit(x, y, z, 40, color, radius * 4, 0.6, 5);
  FX.spark.emit(x, y, z, 14, 0x555555, radius * 1.5, 0.9, -1);
}
export function updateEffects(dt) {
  FX.blood.update(dt); FX.spark.update(dt);
  for (const t of FX.tracers) if (t.life > 0) { t.life -= dt; t.m.material.opacity = Math.max(0, t.life / 0.07); if (t.life <= 0) t.m.visible = false; }
  for (const f of FX.flashes) if (f.life > 0) {
    f.life -= dt; const k = 1 - f.life / f.max, s = f.size * (0.4 + k * 0.8);
    f.sp.scale.set(s, s, 1); f.sp.material.opacity = Math.max(0, 1 - k); if (f.life <= 0) f.sp.visible = false;
  }
  if (FX.lightLife > 0) { FX.lightLife -= dt; FX.light.intensity = Math.max(0, FX.lightBase * (FX.lightLife / FX.lightMax)); }
}
