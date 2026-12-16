// Zombie pool: spawning through barricades, flow-field chasing, hit detection and damage.
import * as THREE from 'three';
import { G, rand, pick } from './ctx.js';
import { T } from './textures.js';
import { RULES, zombieHealth, zombieRunChance, killPoints } from './rules.js';
import { bfs, flowDir, collide, losClear } from './world.js';
import { sfxPlay } from './audio.js';
import { blood, decal } from './effects.js';
import { addPoints, onZombieKilled, damageHuman } from './game.js';

const dir = { x: 0, z: 0 };
let geo = null;

// Shared boxy humanoid used by zombies and squad bots. Faces +z.
export function makeHumanoid(skinMat, clothMat, zombie) {
  if (!geo) geo = { torso: new THREE.BoxGeometry(0.5, 0.62, 0.28), head: new THREE.BoxGeometry(0.3, 0.32, 0.3), arm: new THREE.BoxGeometry(0.13, 0.13, 0.58), leg: new THREE.BoxGeometry(0.18, 0.78, 0.18), eye: new THREE.BoxGeometry(0.2, 0.045, 0.02) };
  const g = new THREE.Group(), mk = (ge, m, x, y, z, parent) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.castShadow = true; (parent || g).add(o); return o; };
  const torso = mk(geo.torso, clothMat, 0, 1.1, 0), head = mk(geo.head, skinMat, 0, 1.6, 0.02);
  const arms = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.32, 1.32, 0); g.add(p); mk(geo.arm, zombie ? skinMat : clothMat, 0, 0, 0.26, p); return p; });
  const legs = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.13, 0.78, 0); g.add(p); mk(geo.leg, clothMat, 0, -0.39, 0, p); return p; });
  if (zombie) { const e = mk(geo.eye, new THREE.MeshBasicMaterial({ color: 0xffb030 }), 0, 1.64, 0.172); e.castShadow = false; torso.rotation.x = 0.18; head.position.z = 0.1; }
  return { group: g, torso, head, arms, legs };
}

export function initZombies() {
  G.zombies = [];
  for (let i = 0; i < RULES.MAX_ALIVE; i++) {
    const skin = new THREE.MeshLambertMaterial({ map: T('zskin', 1, 1) }), cloth = new THREE.MeshLambertMaterial({ map: T('zcloth', 1, 1) });
    cloth.color.setHSL(rand(0, 1), 0.15, rand(0.5, 0.9));
    const rig = makeHumanoid(skin, cloth, true); rig.group.visible = false; G.scene.add(rig.group);
    G.zombies.push({ active: false, rig, skin, cloth, x: 0, z: 0, yaw: 0, hp: 0, state: 'out', ph: rand(0, 6) });
  }
  G.flowClock = 0; G.flowIdx = 0;
  for (const h of G.humans) { h.flow = new Uint16Array(G.world.N * G.world.N); bfs(h.x, h.z, h.flow); }
  G.navPlayer = G.player.flow;
}
export const aliveZombies = () => { let n = 0; for (const z of G.zombies) if (z.active) n++; return n; };

export function spawnZombie() {
  const z = G.zombies.find((q) => !q.active); if (!z) return false;
  const p = G.player, wins = G.world.windows.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  const w = pick(wins.slice(0, G.game.mode === 'grief' ? wins.length : 5)), r = G.game.round;
  z.active = true; z.window = w; z.state = 'out'; z.hp = z.maxHp = zombieHealth(r);
  const lat = rand(-3, 3); z.x = w.outX + w.inward[1] * lat; z.z = w.outZ + w.inward[0] * lat;
  z.runner = Math.random() < zombieRunChance(r); z.speed = z.runner ? rand(3.9, 4.9) : rand(1.5, 2.3);
  z.attackCd = 0; z.stun = 0; z.flash = 0; z.dieT = 0; z.tearT = 0; z.target = G.player; z.retarget = 0; z.groan = rand(2, 9);
  z.rig.group.visible = true; z.rig.group.rotation.set(0, 0, 0); z.rig.group.position.set(z.x, 0, z.z); z.skin.emissive.setRGB(0, 0, 0); z.cloth.emissive.setRGB(0, 0, 0);
  return true;
}

function moveToward(z, tx, tz, dt, speed) {
  const dx = tx - z.x, dz = tz - z.z, d = Math.hypot(dx, dz);
  if (d < 0.05) return d;
  z.x += (dx / d) * speed * dt; z.z += (dz / d) * speed * dt; z.yaw = Math.atan2(dx, dz);
  return d;
}

export function updateZombies(dt) {
  const zs = G.zombies, t = G.time;
  // refresh one distance field per tick
  G.flowClock -= dt;
  if (G.flowClock <= 0) {
    const hs = G.humans; G.flowIdx = (G.flowIdx + 1) % hs.length; const h = hs[G.flowIdx];
    if (!h.down) bfs(h.x, h.z, h.flow);
    G.flowClock = 0.3 / hs.length;
  }
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i]; if (!z.active) continue;
    const g = z.rig.group;
    if (z.flash > 0) { z.flash = Math.max(0, z.flash - dt * 5); z.skin.emissive.setRGB(z.flash * 0.8, 0, 0); z.cloth.emissive.setRGB(z.flash * 0.6, 0, 0); }
    if (z.state === 'dying') {
      z.dieT += dt; const k = Math.min(1, z.dieT / 0.45);
      g.rotation.x = -k * k * 1.5; g.position.y = z.dieT > 1.6 ? -(z.dieT - 1.6) * 0.6 : 0;
      if (z.dieT > 2.6) { z.active = false; g.visible = false; }
      continue;
    }
    let moving = true;
    if (z.stun > 0) { z.stun -= dt; moving = false; }
    else if (z.state === 'out') {
      const w = z.window; if (moveToward(z, w.x - w.inward[0] * 0.9, w.z - w.inward[1] * 0.9, dt, z.speed) < 0.3) z.state = w.count > 0 ? 'tear' : 'in';
    } else if (z.state === 'tear') {
      const w = z.window; moving = false; z.yaw = Math.atan2(w.inward[0], w.inward[1]);
      if (w.count <= 0) z.state = 'in';
      else { z.tearT += dt; if (z.tearT > 1.3) { z.tearT = 0; w.count--; w.planks[w.count].visible = false; sfxPlay('plank_break', 0.7); } }
    } else if (z.state === 'in') {
      const w = z.window;
      if (w.count > 0 && Math.hypot(z.x - w.x, z.z - w.z) > 1.4 && (z.x - w.x) * w.inward[0] + (z.z - w.z) * w.inward[1] < 0) z.state = 'tear';
      else if (moveToward(z, w.inX, w.inZ, dt, Math.min(z.speed, 2.2)) < 0.35) z.state = 'chase';
    } else {
      // chase
      z.retarget -= dt;
      if (z.retarget <= 0 || z.target.down) {
        z.retarget = 1 + Math.random(); let best = null, bd = 1e9;
        for (const h of G.humans) { if (h.down) continue; const d = Math.hypot(h.x - z.x, h.z - z.z) * (h.isPlayer ? 0.8 : 1); if (d < bd) { bd = d; best = h; } }
        z.target = best || G.player;
      }
      const h = z.target, dx = h.x - z.x, dz = h.z - z.z, d = Math.hypot(dx, dz);
      z.attackCd -= dt;
      if (d < 1.25) {
        moving = false; z.yaw = Math.atan2(dx, dz);
        if (z.attackCd <= 0 && !h.down) { z.attackCd = 1.1; z.lunge = 0.3; damageHuman(h, 50, z); }
      } else if (d < 3.2 && losClear(z.x, z.z, h.x, h.z)) moveToward(z, h.x, h.z, dt, z.speed);
      else {
        const cd = flowDir(h.flow, z.x, z.z, dir);
        if (cd === 65535 || (!dir.x && !dir.z)) moveToward(z, h.x, h.z, dt, z.speed);
        else { z.x += dir.x * z.speed * dt; z.z += dir.z * z.speed * dt; let dy = Math.atan2(dir.x, dir.z) - z.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; z.yaw += dy * Math.min(1, dt * 9); }
      }
      // keep apart
      for (let j = i + 1; j < zs.length; j++) {
        const o = zs[j]; if (!o.active || o.state !== 'chase') continue;
        const ox = o.x - z.x, oz = o.z - z.z, od = ox * ox + oz * oz;
        if (od < 0.49 && od > 1e-6) { const l = Math.sqrt(od), p = (0.7 - l) / l * 0.5; z.x -= ox * p; z.z -= oz * p; o.x += ox * p; o.z += oz * p; }
      }
      collide(z, 0.35);
    }
    // animate
    z.ph += dt * (moving ? z.speed * 2.4 : 1.2);
    const sw = moving ? Math.sin(z.ph) * (z.runner ? 0.9 : 0.55) : 0;
    z.rig.legs[0].rotation.x = sw; z.rig.legs[1].rotation.x = -sw;
    z.lunge = Math.max(0, (z.lunge || 0) - dt);
    z.rig.arms[0].rotation.x = -0.25 + Math.sin(z.ph * 0.7) * 0.15 - z.lunge * 3; z.rig.arms[1].rotation.x = -0.1 - Math.sin(z.ph * 0.7) * 0.15 - z.lunge * 3;
    z.rig.head.rotation.z = Math.sin(z.ph * 0.5) * 0.12;
    g.position.set(z.x, Math.abs(Math.sin(z.ph)) * (moving ? 0.04 : 0), z.z); g.rotation.y = z.yaw;
    z.groan -= dt;
    if (z.groan <= 0) { z.groan = rand(5, 12); const d = Math.hypot(z.x - G.player.x, z.z - G.player.z); if (d < 22) sfxPlay('zombie_groan', Math.max(0.15, 1 - d / 22)); }
  }
}

// First zombie on a ray. Returns null or { z, t, head }.
const hit = { z: null, t: 0, head: false };
export function rayZombies(ox, oy, oz, dx, dy, dz, max) {
  let best = max, found = null, head = false;
  for (const z of G.zombies) {
    if (!z.active || z.state === 'dying') continue;
    // head sphere
    const cx = z.x - ox, cy = 1.62 - oy, cz = z.z - oz, tca = cx * dx + cy * dy + cz * dz;
    if (tca > 0) { const d2 = cx * cx + cy * cy + cz * cz - tca * tca; if (d2 < 0.0729) { const t = tca - Math.sqrt(0.0729 - d2); if (t > 0 && t < best) { best = t; found = z; head = true; } } }
    // body box
    let t0 = 0, t1 = best, ok = true;
    const ax = [[ox, dx, z.x - 0.33, z.x + 0.33], [oy, dy, 0, 1.46], [oz, dz, z.z - 0.33, z.z + 0.33]];
    for (const [o, d, mn, mx] of ax) {
      if (Math.abs(d) < 1e-8) { if (o < mn || o > mx) { ok = false; break; } }
      else { let a = (mn - o) / d, b = (mx - o) / d; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) { ok = false; break; } }
    }
    if (ok && t0 < best) { best = t0; found = z; head = false; }
  }
  if (!found) return null;
  hit.z = found; hit.t = best; hit.head = head; return hit;
}

// kind: body | head | knife | explosion. award = give the +10 hit points for this hit.
export function damageZombie(z, dmg, kind, byPlayer, award) {
  if (!z.active || z.state === 'dying') return false;
  if (byPlayer && G.game.insta > 0) dmg = z.hp + 1;
  z.hp -= dmg; z.flash = 1;
  if (z.hp > 0) {
    // a hit that does not kill pays +10; the killing hit pays the kill award instead
    if (byPlayer && award) addPoints(RULES.HIT);
    if (kind !== 'explosion') z.stun = Math.max(z.stun, 0.12);
    return false;
  }
  z.state = 'dying'; z.dieT = 0;
  blood(z.x, 1.2, z.z, 16); decal(z.x, z.z); sfxPlay('zombie_death', 0.6);
  if (byPlayer) addPoints(killPoints(kind), kind);
  onZombieKilled(z, kind, byPlayer);
  return true;
}
export function explodeZombies(x, z, radius, dmg, byPlayer) {
  let n = 0;
  for (const q of G.zombies) {
    if (!q.active || q.state === 'dying') continue;
    const d = Math.hypot(q.x - x, q.z - z); if (d > radius + 0.4) continue;
    if (damageZombie(q, dmg * (1 - 0.55 * Math.min(1, d / radius)), 'explosion', byPlayer, true)) n++;
  }
  return n;
}
export function stunZombies(x, z, radius, time) {
  for (const q of G.zombies) if (q.active && q.state !== 'dying' && Math.hypot(q.x - x, q.z - z) < radius) q.stun = Math.max(q.stun, time);
}
