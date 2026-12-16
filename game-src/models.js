// Voxel characters: zombie archetypes and squad soldiers, built once from the kit and shared.
import * as THREE from 'three';
import { Kit, kitMats } from './kit.js';
import { rand } from './ctx.js';

const Z = { skin: 0x7f8b68, skinD: 0x56613f, blood: 0x5c0d09, bone: 0xcfc7ad, dark: 0x100d0b };
// Each archetype is a silhouette (hat, shoulders, tatters) plus a palette.
export const ARCHETYPES = {
  civil: { cloth: 0x4a5866, cloth2: 0x2b3038, pants: 0x35302b, shoe: 0x191715, hair: 0x241a12, tie: 0x6a1a16 },
  obrero: { cloth: 0x6b5a3a, cloth2: 0x3f3524, vest: 0xd8721c, band: 0xc4c4b4, pants: 0x2f3a4a, shoe: 0x3a2a1a, hat: 'hard' },
  granjero: { cloth: 0x7a2f28, cloth2: 0x4a1c18, bib: 0x2f4468, pants: 0x2f4468, shoe: 0x2a1c10, hat: 'straw' },
  guardia: { cloth: 0x1f2a3a, cloth2: 0x121821, vest: 0x15181d, pants: 0x1a2028, shoe: 0x0c0c0c, hat: 'cap', badge: 0xd8b040 },
  paciente: { cloth: 0x8fa89a, cloth2: 0x66796e, pants: Z.skin, shoe: Z.skinD, bald: true, bare: true },
  quemado: { cloth: 0x2e2420, cloth2: 0x1a1412, pants: 0x241d19, shoe: 0x120f0d, skin: 0x4a382e, skinD: 0x2c211b, bald: true, ember: 0xff5a14 },
};
const cache = {};

function zombieParts(a) {
  const skin = a.skin || Z.skin, skinD = a.skinD || Z.skinD, c = a.cloth, c2 = a.cloth2, out = {};
  // torso: chest, belly, shoulders, collar, belt, hanging tatters, an open wound
  let k = new Kit(3);
  k.b(0.46, 0.36, 0.26, 0, 0.12, 0, c).b(0.4, 0.28, 0.23, 0, -0.18, 0.005, a.bare ? c : c2);
  k.b(0.2, 0.13, 0.27, -0.29, 0.27, 0, c).b(0.19, 0.12, 0.25, 0.29, 0.265, 0, a.vest ? c : skin);
  k.b(0.15, 0.1, 0.15, 0, 0.35, 0.01, skin).b(0.3, 0.05, 0.2, 0, 0.315, -0.02, c2);
  if (!a.bare) k.b(0.43, 0.05, 0.25, 0, -0.3, 0, 0x1c1612).b(0.06, 0.06, 0.02, 0, -0.3, 0.13, 0x8a8478);
  for (let i = 0; i < 6; i++) { const l = rand(0.07, a.bare ? 0.34 : 0.2); k.b(0.068, l, 0.02, -0.18 + i * 0.072, -0.33 - l / 2, i % 2 ? 0.11 : -0.11, i % 3 ? c2 : c, { rz: rand(-0.2, 0.2) }); }
  k.b(0.14, 0.11, 0.02, 0.09, 0.08, 0.131, Z.blood).b(0.04, 0.2, 0.02, 0.1, -0.07, 0.127, Z.blood);
  k.b(0.1, 0.014, 0.02, 0.09, 0.105, 0.14, Z.bone).b(0.1, 0.014, 0.02, 0.09, 0.07, 0.14, Z.bone);
  k.b(0.12, 0.16, 0.02, -0.1, 0.1, -0.131, Z.blood);
  if (a.vest) {
    k.b(0.17, 0.5, 0.275, -0.14, 0.03, 0, a.vest).b(0.17, 0.5, 0.275, 0.14, 0.03, 0, a.vest).b(0.46, 0.5, 0.05, 0, 0.03, -0.12, a.vest);
    if (a.band) k.b(0.47, 0.035, 0.285, 0, -0.08, 0, a.band).b(0.04, 0.4, 0.285, -0.14, 0.06, 0, a.band).b(0.04, 0.4, 0.285, 0.14, 0.06, 0, a.band);
    if (a.badge) k.b(0.05, 0.06, 0.02, -0.13, 0.18, 0.14, a.badge).b(0.1, 0.07, 0.05, 0.14, -0.1, 0.15, 0x0c0e11).b(0.1, 0.07, 0.05, -0.02, -0.1, 0.15, 0x0c0e11);
  }
  if (a.bib) k.b(0.3, 0.3, 0.02, 0, 0.0, 0.135, a.bib).b(0.05, 0.36, 0.28, -0.12, 0.14, 0, a.bib).b(0.05, 0.36, 0.28, 0.12, 0.14, 0, a.bib).b(0.03, 0.03, 0.02, -0.12, 0.13, 0.15, 0xb8a060).b(0.03, 0.03, 0.02, 0.12, 0.13, 0.15, 0xb8a060);
  if (a.tie) k.b(0.05, 0.26, 0.02, -0.02, 0.14, 0.135, a.tie, { rz: 0.15 }).b(0.1, 0.05, 0.03, 0, 0.29, 0.12, 0xb8b4a8);
  if (a.ember) for (let i = 0; i < 7; i++) k.b(rand(0.03, 0.1), 0.018, 0.02, rand(-0.18, 0.18), rand(-0.25, 0.25), 0.134, a.ember, { rz: rand(-0.8, 0.8), j: 0 });
  out.torso = k.build().solid;

  // head: skull, crooked jaw, brow, sockets, teeth, ears, then hair or a hat
  k = new Kit(3);
  k.b(0.3, 0.28, 0.3, 0, 0.02, 0, skin).b(0.24, 0.09, 0.24, 0.012, -0.15, 0.02, skinD, { rz: 0.09 });
  k.b(0.16, 0.05, 0.02, 0.012, -0.113, 0.151, Z.dark);
  for (let i = 0; i < 4; i++) k.b(0.025, 0.026, 0.02, -0.045 + i * 0.038, -0.1 + (i % 2) * 0.006, 0.156, Z.bone, { j: 0.2 });
  k.b(0.3, 0.045, 0.05, 0, 0.088, 0.14, skinD).b(0.085, 0.06, 0.02, -0.075, 0.035, 0.151, Z.dark).b(0.085, 0.06, 0.02, 0.075, 0.035, 0.151, Z.dark);
  k.b(0.04, 0.06, 0.04, 0, -0.025, 0.16, skinD).b(0.03, 0.08, 0.06, -0.16, 0.02, 0, skinD).b(0.03, 0.08, 0.06, 0.16, 0.02, 0, skinD);
  k.b(0.11, 0.03, 0.13, 0.08, 0.163, 0.03, Z.blood).b(0.03, 0.12, 0.02, 0.13, 0.08, 0.152, Z.blood);
  if (a.hat === 'hard') k.b(0.34, 0.1, 0.34, 0, 0.2, 0, 0xd8b020).b(0.26, 0.06, 0.26, 0, 0.275, 0, 0xd8b020).b(0.3, 0.03, 0.13, 0, 0.16, 0.2, 0xb89010).b(0.06, 0.07, 0.3, 0, 0.29, 0, 0xb89010);
  else if (a.hat === 'straw') k.b(0.58, 0.03, 0.58, 0, 0.165, 0, 0xb89a50, { rz: 0.08 }).b(0.3, 0.12, 0.3, 0, 0.235, 0, 0xc4a65a).b(0.31, 0.04, 0.31, 0, 0.195, 0, 0x4a2a1a).b(0.12, 0.031, 0.1, 0.2, 0.166, 0.2, Z.dark);
  else if (a.hat === 'cap') k.b(0.32, 0.09, 0.32, 0, 0.2, 0, 0x141c2a).b(0.27, 0.025, 0.13, 0, 0.165, 0.2, 0x08090c).b(0.07, 0.05, 0.02, 0, 0.21, 0.162, a.badge);
  else if (!a.bald) { k.b(0.31, 0.07, 0.31, 0, 0.19, -0.01, a.hair).b(0.31, 0.2, 0.06, 0, 0.08, -0.14, a.hair); for (let i = 0; i < 4; i++) k.b(0.06, rand(0.05, 0.12), 0.04, -0.12 + i * 0.08, 0.15, 0.14, a.hair, { rz: rand(-0.4, 0.4) }); }
  if (a.ember) for (let i = 0; i < 4; i++) k.b(rand(0.04, 0.1), 0.016, 0.02, rand(-0.1, 0.1), rand(0.1, 0.16), 0.152, a.ember, { rz: rand(-0.8, 0.8), j: 0 });
  k.b(0.05, 0.036, 0.02, -0.075, 0.035, 0.159, 0xffffff, { glow: 2.2 }).b(0.05, 0.036, 0.02, 0.075, 0.035, 0.159, 0xffffff, { glow: 2.2 });
  const h = k.build(); out.head = h.solid; out.eyes = h.glow;

  // arms reach forward from the shoulder; one sleeve is torn away
  for (const s of [0, 1]) {
    k = new Kit(3); const torn = s === 1 && !a.vest;
    k.b(0.15, 0.15, 0.14, 0, 0, 0.02, torn ? skin : c).b(0.13, 0.13, 0.2, 0, 0, 0.16, torn ? skin : c);
    if (!torn) { k.b(0.15, 0.15, 0.03, 0, 0, 0.27, c2); for (let i = 0; i < 3; i++) k.b(0.04, 0.02, rand(0.05, 0.1), -0.05 + i * 0.05, -0.07, 0.31, c2); }
    k.b(0.105, 0.105, 0.24, 0, -0.005, 0.38, skin).b(0.107, 0.05, 0.06, 0, 0.03, 0.36, Z.blood);
    k.b(0.12, 0.06, 0.1, 0, -0.01, 0.54, skinD);
    for (let i = 0; i < 3; i++) k.b(0.028, 0.03, 0.075, -0.04 + i * 0.04, -0.025, 0.61, skinD, { rx: 0.5 });
    if (a.ember) k.b(0.11, 0.02, 0.02, 0, 0.055, 0.4, a.ember, { ry: 0.6, j: 0 });
    out['arm' + s] = k.build().solid;
  }
  // legs: thigh, shin (one trouser leg ripped off), shoe
  for (const s of [0, 1]) {
    k = new Kit(3); const torn = s === 0 || a.bare;
    k.b(0.19, 0.4, 0.2, 0, -0.2, 0, a.bare ? skin : a.pants).b(0.2, 0.05, 0.21, 0, -0.38, 0, a.bare ? skinD : a.cloth2);
    k.b(0.16, 0.32, 0.17, 0, -0.54, 0, torn ? skin : a.pants);
    if (torn && !a.bare) for (let i = 0; i < 3; i++) k.b(0.05, rand(0.05, 0.12), 0.02, -0.06 + i * 0.06, -0.44, 0.1, a.pants);
    if (torn) k.b(0.165, 0.08, 0.06, 0, -0.5, 0.06, Z.blood);
    k.b(0.18, 0.1, 0.27, 0, -0.73, 0.035, a.shoe).b(0.19, 0.03, 0.28, 0, -0.77, 0.035, Z.dark);
    out['leg' + s] = k.build().solid;
  }
  return out;
}

function soldierParts(team) {
  const fat = team === 2 ? 0x4c4636 : team ? 0x4a3d36 : 0x3d4a3a, fat2 = team === 2 ? 0x2e2a20 : team ? 0x2e2521 : 0x283226, acc = team === 2 ? 0x8a5a2a : team ? 0xc03226 : 0x2a78c8, vest = 0x1d2023, skin = 0xb98a68, out = {};
  let k = new Kit(3);
  k.b(0.46, 0.36, 0.26, 0, 0.12, 0, fat).b(0.42, 0.28, 0.24, 0, -0.18, 0, fat2);
  k.b(0.2, 0.13, 0.27, -0.29, 0.27, 0, fat).b(0.2, 0.13, 0.27, 0.29, 0.27, 0, fat).b(0.21, 0.05, 0.28, -0.29, 0.3, 0, acc).b(0.21, 0.05, 0.28, 0.29, 0.3, 0, acc);
  k.b(0.15, 0.1, 0.15, 0, 0.35, 0, skin).b(0.44, 0.44, 0.3, 0, 0.06, 0, vest);
  for (let i = 0; i < 3; i++) k.b(0.11, 0.13, 0.06, -0.14 + i * 0.14, -0.08, 0.17, 0x2a2d30).b(0.11, 0.03, 0.065, -0.14 + i * 0.14, -0.02, 0.17, 0x14161a);
  k.b(0.34, 0.4, 0.14, 0, 0.08, -0.2, fat2).b(0.3, 0.1, 0.16, 0, 0.3, -0.2, 0x2a2d30).b(0.015, 0.3, 0.015, 0.14, 0.42, -0.22, 0x101010);
  k.b(0.45, 0.06, 0.27, 0, -0.31, 0, 0x15130f).b(0.09, 0.12, 0.07, 0.24, -0.34, 0.02, 0x15130f);
  out.torso = k.build().solid;
  k = new Kit(3);
  k.b(0.28, 0.26, 0.28, 0, 0, 0, skin).b(0.34, 0.13, 0.36, 0, 0.14, -0.01, fat2).b(0.36, 0.03, 0.38, 0, 0.085, -0.01, fat);
  k.b(0.29, 0.07, 0.03, 0, 0.04, 0.145, 0x0c0e11).b(0.04, 0.05, 0.04, 0, -0.03, 0.15, 0x9a7254).b(0.12, 0.02, 0.02, 0, -0.085, 0.142, 0x5a3a2a);
  k.b(0.3, 0.1, 0.3, 0, -0.1, -0.02, fat).b(0.345, 0.04, 0.365, 0, 0.125, -0.01, acc, { glow: 1.5 });
  const h = k.build(); out.head = h.solid; out.eyes = h.glow;
  for (const s of [0, 1]) {
    k = new Kit(3);
    k.b(0.15, 0.15, 0.14, 0, 0, 0.02, fat).b(0.13, 0.13, 0.22, 0, 0, 0.17, fat).b(0.14, 0.14, 0.05, 0, 0, 0.29, fat2).b(0.11, 0.11, 0.2, 0, 0, 0.4, fat).b(0.12, 0.09, 0.1, 0, 0, 0.54, 0x18191b);
    out['arm' + s] = k.build().solid;
    k = new Kit(3);
    k.b(0.19, 0.4, 0.2, 0, -0.2, 0, fat).b(0.2, 0.1, 0.22, 0, -0.4, 0.01, 0x1d2023).b(0.17, 0.26, 0.18, 0, -0.52, 0, fat2).b(0.19, 0.16, 0.28, 0, -0.7, 0.03, 0x14110e).b(0.2, 0.03, 0.29, 0, -0.77, 0.03, 0x080808);
    out['leg' + s] = k.build().solid;
  }
  // carbine carried at the hip
  k = new Kit(6);
  k.b(0.05, 0.08, 0.3, 0, 0, 0, 0x1a1c20).b(0.045, 0.05, 0.16, 0, 0.005, -0.22, 0x23262a).b(0.02, 0.02, 0.18, 0, 0.01, 0.24, 0x101113).b(0.03, 0.03, 0.05, 0, 0.01, 0.34, 0x08090a);
  k.b(0.035, 0.13, 0.05, 0, -0.09, 0.04, 0x101113, { rx: 0.25 }).b(0.035, 0.09, 0.04, 0, -0.07, -0.1, 0x1a1c20, { rx: -0.3 }).b(0.02, 0.03, 0.06, 0, 0.055, 0.02, 0x101113).b(0.045, 0.09, 0.03, 0, -0.01, -0.3, 0x101113);
  out.gun = k.build().solid;
  return out;
}

export function humanParts(kind) {
  if (!cache[kind]) cache[kind] = kind === 'team0' ? soldierParts(0) : kind === 'survivor' ? soldierParts(2) : kind === 'team1' ? soldierParts(1) : zombieParts(ARCHETYPES[kind]);
  return cache[kind];
}
export const zombieKinds = Object.keys(ARCHETYPES);

// Rig facing +z. Limbs pivot at shoulder and hip; swap parts with setParts.
export function makeHumanoid(parts, mat, glowMat, zombie) {
  const g = new THREE.Group(), m = kitMats(), mk = (x, y, z, parent, glow) => { const o = new THREE.Mesh(parts.torso, glow ? glowMat || m.glow : mat || m.solid); o.position.set(x, y, z); o.castShadow = !glow; (parent || g).add(o); return o; };
  const torso = mk(0, 1.1, 0), head = mk(0, 1.6, zombie ? 0.1 : 0.02), eyes = mk(0, 0, 0, head, true);
  const arms = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.32, 1.32, 0); g.add(p); p.userData.m = mk(0, 0, 0, p); return p; });
  const legs = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.13, 0.78, 0); g.add(p); p.userData.m = mk(0, 0, 0, p); return p; });
  if (zombie) torso.rotation.x = 0.18;
  const rig = { group: g, torso, head, eyes, arms, legs };
  setParts(rig, parts);
  return rig;
}
export function setParts(rig, parts) {
  rig.torso.geometry = parts.torso; rig.head.geometry = parts.head; rig.eyes.geometry = parts.eyes;
  rig.arms[0].userData.m.geometry = parts.arm0; rig.arms[1].userData.m.geometry = parts.arm1;
  rig.legs[0].userData.m.geometry = parts.leg0; rig.legs[1].userData.m.geometry = parts.leg1;
}
