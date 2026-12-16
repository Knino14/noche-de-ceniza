// Voxel model kit: coloured boxes are merged into one geometry with vertex colours,
// baked face shading and optional ground occlusion, so a detailed model costs one draw call.
import * as THREE from 'three';
import { T } from './textures.js';

const unit = new THREE.BoxGeometry(1, 1, 1);
const BP = unit.attributes.position.array, BN = unit.attributes.normal.array, BI = unit.index.array;
const m4 = new THREE.Matrix4(), nm = new THREE.Matrix3(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
const buf = () => ({ p: [], n: [], c: [], u: [], i: [] });

export class Kit {
  // uv: texture tiles per metre for the shared grain map
  constructor(uv) { this.s = buf(); this.g = buf(); this.base = new THREE.Matrix4(); this.uv = uv || 1; }
  // Place the following boxes relative to a point, rotated around y.
  origin(x, y, z, ry, s) {
    if (x == null) this.base.identity();
    else this.base.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry || 0, 0)), sc.setScalar(s || 1));
    return this;
  }
  // o: { rx, ry, rz, glow: brightness (unlit), j: colour jitter }
  b(w, h, d, x, y, z, color, o) {
    const glow = o && o.glow, t = glow ? this.g : this.s, n0 = t.p.length / 3, uv = this.uv;
    m4.compose(v.set(x, y, z), q.setFromEuler(e.set((o && o.rx) || 0, (o && o.ry) || 0, (o && o.rz) || 0)), sc.set(1, 1, 1)).premultiply(this.base);
    nm.getNormalMatrix(m4);
    col.set(color);
    const j = glow ? glow : 1 + (Math.random() - 0.5) * (o && o.j != null ? o.j : 0.1);
    for (let k = 0; k < 24; k++) {
      const lx = BP[k * 3] * w, ly = BP[k * 3 + 1] * h, lz = BP[k * 3 + 2] * d, nx = BN[k * 3], ny = BN[k * 3 + 1], nz = BN[k * 3 + 2];
      v.set(lx, ly, lz).applyMatrix4(m4); t.p.push(v.x, v.y, v.z);
      v.set(nx, ny, nz).applyMatrix3(nm).normalize(); t.n.push(v.x, v.y, v.z);
      const sh = glow ? j : (ny > 0.5 ? 1.1 : ny < -0.5 ? 0.55 : nx ? 0.94 : 0.86) * j;
      t.c.push(col.r * sh, col.g * sh, col.b * sh);
      if (nx) t.u.push(lz * uv, ly * uv); else if (ny) t.u.push(lx * uv, lz * uv); else t.u.push(lx * uv, ly * uv);
    }
    for (let k = 0; k < 36; k++) t.i.push(BI[k] + n0);
    return this;
  }
  // Returns { solid, glow } geometries (null when empty). aoY/ao darken vertices near the ground.
  build(opt) {
    const mk = (t, ao) => {
      if (!t.p.length) return null;
      if (ao && opt && opt.aoY) for (let k = 0; k < t.p.length; k += 3) {
        const y = t.p[k + 1]; if (y >= opt.aoY) continue;
        const f = 1 - (opt.ao || 0.4) * (1 - Math.max(0, y) / opt.aoY); t.c[k] *= f; t.c[k + 1] *= f; t.c[k + 2] *= f;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(t.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t.u, 2));
      g.setIndex(t.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(t.i, 1) : new THREE.Uint16BufferAttribute(t.i, 1));
      g.computeBoundingSphere();
      return g;
    };
    return { solid: mk(this.s, true), glow: mk(this.g, false) };
  }
}

let M = null;
// Shared materials for kit models: lit with micro-grime, and unlit glow.
export function kitMats() {
  if (!M) M = { solid: new THREE.MeshLambertMaterial({ vertexColors: true, map: T('grain', 1, 1) }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }) };
  return M;
}
// Adds the built kit to a parent as one or two meshes. Returns { solid, glow }.
export function kitMeshes(kit, parent, opt) {
  opt = opt || {};
  const geo = kit.build(opt), m = kitMats(), out = {};
  if (geo.solid) { out.solid = new THREE.Mesh(geo.solid, opt.mat || m.solid); out.solid.castShadow = opt.shadow !== false; out.solid.receiveShadow = !!opt.receive; parent.add(out.solid); }
  if (geo.glow) { out.glow = new THREE.Mesh(geo.glow, opt.glowMat || m.glow); parent.add(out.glow); }
  return out;
}
