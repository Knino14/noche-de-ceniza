// Player: movement, camera, weapons, knife, grenades and projectiles.
import * as THREE from 'three';
import { G, clamp, lerp, rand } from './ctx.js';
import { I, took } from './input.js';
import { makeWeapon } from './weapons.js';
import { collide, rayWorld } from './world.js';
import { rayZombies, damageZombie, explodeZombies, stunZombies } from './zombies.js';
import { sfxPlay } from './audio.js';
import { blood, sparks, tracer, boom, flash } from './effects.js';
import { setViewWeapon, vmKick, muzzleWorld, updateViewmodel } from './viewmodel.js';
import { hud } from './hud.js';
import { playerDowned } from './game.js';
import { stunBotsNear, knifeBot } from './bots.js';

const EYE = 1.62, RADIUS = 0.4;
const F = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), D = new THREE.Vector3(), MZ = new THREE.Vector3();
let projGeo = null;

export function initPlayer() {
  const s = G.world.def.spawn;
  const p = (G.player = {
    isPlayer: true, x: s[0], z: s[1], yaw: s[2], pitch: 0, hp: 100, maxHp: 100, down: false,
    weapons: [makeWeapon('m1911', false)], cur: 0, perks: new Set(), revives: 0,
    fireCd: 0, reloadT: -1, swapT: 1, knifeT: -1, knifeHit: false, grenades: 2, tacticals: 1,
    hurtT: 99, stunT: 0, ads: 0, bob: 0, vx: 0, vz: 0, burst: 0, side: 1, kick: 0, shake: 0, prevFire: false, sprinting: false, speed: 0, downT: 0,
  });
  G.projectiles = [];
  setViewWeapon(p.weapons[0]);
  return p;
}
export const curWeapon = () => G.player.weapons[G.player.cur];
export function giveWeapon(id, upgraded) {
  const p = G.player, w = makeWeapon(id, upgraded), same = p.weapons.findIndex((q) => q.id === id);
  if (same >= 0) { p.weapons[same] = w; p.cur = same; }
  else if (p.weapons.length < 2) { p.weapons.push(w); p.cur = p.weapons.length - 1; }
  else p.weapons[p.cur] = w;
  p.reloadT = -1; p.swapT = 0; p.burst = 0; setViewWeapon(w);
}
export function refreshView() { setViewWeapon(curWeapon()); G.player.swapT = 0; }

export function damagePlayer(dmg) {
  const p = G.player; if (p.down || G.game.over) return;
  p.hp -= dmg; p.hurtT = 0; p.shake = 0.5; hud.hurt(); sfxPlay('player_hurt');
  if (p.hp <= 0) { p.hp = 0; p.down = true; p.downT = 0; p.reloadT = -1; playerDowned(); }
}
export function revivePlayer() {
  const p = G.player; p.down = false; p.perks.clear(); p.maxHp = 100; p.hp = 100; p.hurtT = 99; hud.perksChanged();
}
export function stunPlayer(t) { const p = G.player; p.stunT = Math.max(p.stunT, t); p.shake = 0.8; hud.flash('#ffffff'); hud.toast('¡Te han aturdido!'); sfxPlay('stun'); }

function startReload(p, w) {
  if (p.reloadT >= 0 || w.mag >= w.stats.mag || w.reserve <= 0 || p.swapT < 1) return;
  p.reloadT = 0; p.reloadDur = w.stats.reload * (p.perks.has('presti') ? 0.5 : 1); p.burst = 0; sfxPlay('reload');
}
function basis(p) {
  const cp = Math.cos(p.pitch + p.kick), sp = Math.sin(p.pitch + p.kick), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  F.set(-sy * cp, sp, -cy * cp); R.set(cy, 0, -sy); U.crossVectors(R, F);
}

function fireShot(p, w) {
  const st = w.stats, cam = G.camera.position;
  basis(p);
  const spread = st.spread * (1 - p.ads * 0.7) * (1 + p.speed * 0.12);
  const side = st.dual ? (p.side = -p.side) : 1;
  const dmgMul = p.perks.has('doble') ? 1.5 : 1;
  w.mag--; p.kick += st.recoil * (1 - p.ads * 0.35); vmKick(st.recoil, side);
  sfxPlay(w.upgraded && st.kind !== 'plasma' && st.kind !== 'burst' ? 'pap_shot' : st.sound, 0.9);
  muzzleWorld(side, MZ);
  if (st.kind === 'plasma' || st.kind === 'explosive') {
    D.copy(F).addScaledVector(R, rand(-spread, spread)).addScaledVector(U, rand(-spread, spread)).normalize();
    spawnProjectile(st.kind, cam.x + D.x * 0.5 + R.x * 0.12 * side, cam.y - 0.08 + D.y * 0.5, cam.z + D.z * 0.5 + R.z * 0.12 * side, D.x, D.y, D.z, st.kind === 'plasma' ? 46 : 60, st.dmg * dmgMul, st.splash);
    return;
  }
  const n = st.pellets || 1, hitSet = new Set(); let anyHit = false, anyHead = false, anyKill = false;
  for (let i = 0; i < n; i++) {
    D.copy(F).addScaledVector(R, (Math.random() + Math.random() - 1) * spread).addScaledVector(U, (Math.random() + Math.random() - 1) * spread).normalize();
    const tw = rayWorld(cam.x, cam.y, cam.z, D.x, D.y, D.z, 140), zh = rayZombies(cam.x, cam.y, cam.z, D.x, D.y, D.z, tw);
    const t = zh ? zh.t : tw, hx = cam.x + D.x * t, hy = cam.y + D.y * t, hz = cam.z + D.z * t;
    if (zh) {
      const first = !hitSet.has(zh.z); hitSet.add(zh.z); anyHit = true; if (zh.head) anyHead = true;
      blood(hx, hy, hz, 6);
      if (damageZombie(zh.z, st.dmg * dmgMul * (zh.head ? 2 : 1), zh.head ? 'head' : 'body', true, first)) anyKill = true; else if (first) sfxPlay('zombie_hit', 0.5);
    } else if (tw < 140) sparks(hx, hy, hz, 5, st.kind === 'burst' ? 0x66ff88 : 0xffc070);
    if (i < 3) tracer(MZ.x, MZ.y, MZ.z, hx, hy, hz, st.kind === 'burst' ? 0x66ff88 : w.upgraded ? 0xc890ff : 0xffd890);
  }
  if (anyHit) hud.hitmarker(anyKill, anyHead);
}

function spawnProjectile(type, x, y, z, dx, dy, dz, speed, dmg, radius) {
  if (!projGeo) projGeo = new THREE.SphereGeometry(1, 8, 6);
  const col = type === 'plasma' ? 0x66ff88 : type === 'explosive' ? 0xffa040 : type === 'stun' ? 0xe8e8ff : 0x3a4a30;
  const m = new THREE.Mesh(projGeo, new THREE.MeshBasicMaterial({ color: col }));
  const s = type === 'plasma' ? 0.11 : type === 'explosive' ? 0.07 : 0.09; m.scale.set(s, s, s); m.position.set(x, y, z); G.scene.add(m);
  G.projectiles.push({ type, m, x, y, z, vx: dx * speed, vy: dy * speed, vz: dz * speed, dmg, radius, life: type === 'frag' || type === 'stun' ? 2 : 3 });
}
function explodeProjectile(pr) {
  const p = G.player, d = Math.hypot(pr.x - p.x, pr.z - p.z);
  if (pr.type === 'stun') { flash(pr.x, Math.max(0.6, pr.y), pr.z, 9, 0xffffff, 0.4, 300); sfxPlay('stun'); stunZombies(pr.x, pr.z, 7.5, 5.5); stunBotsNear(pr.x, pr.z, 7.5, 4); return; }
  boom(pr.x, Math.max(0.4, pr.y), pr.z, pr.radius, pr.type === 'plasma' ? 0x66ff88 : 0xff9030);
  sfxPlay(pr.type === 'plasma' ? 'raygun_shot' : 'explosion', pr.type === 'plasma' ? 0.6 : 1);
  if (pr.type !== 'plasma') sfxPlay('explosion', 0.8);
  explodeZombies(pr.x, pr.z, pr.radius, pr.dmg, true);
  if (d < pr.radius * 0.8) damagePlayer((pr.type === 'frag' ? 60 : pr.type === 'plasma' ? 25 : 35) * (1 - d / pr.radius));
  p.shake = Math.max(p.shake, clamp(1.2 - d / 12, 0, 0.8));
}
export function updateProjectiles(dt) {
  const list = G.projectiles;
  for (let i = list.length - 1; i >= 0; i--) {
    const pr = list[i]; let done = false;
    pr.life -= dt;
    const grenade = pr.type === 'frag' || pr.type === 'stun';
    if (grenade) pr.vy -= 14 * dt;
    const sp = Math.hypot(pr.vx, pr.vy, pr.vz) || 1, step = sp * dt, dx = pr.vx / sp, dy = pr.vy / sp, dz = pr.vz / sp;
    const tw = rayWorld(pr.x, pr.y, pr.z, dx, dy, dz, step + 0.05);
    if (grenade) {
      if (tw < step + 0.05) {
        pr.x += dx * Math.max(0, tw - 0.06); pr.y += dy * Math.max(0, tw - 0.06); pr.z += dz * Math.max(0, tw - 0.06);
        if (pr.y < 0.15 && pr.vy < 0) { pr.vy = -pr.vy * 0.35; pr.vx *= 0.55; pr.vz *= 0.55; pr.y = 0.1; } else { pr.vx *= -0.3; pr.vz *= -0.3; }
      } else { pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt; }
      if (pr.life <= 0) done = true;
    } else {
      const zh = rayZombies(pr.x, pr.y, pr.z, dx, dy, dz, Math.min(tw, step + 0.3)), t = zh ? zh.t : Math.min(tw, step);
      pr.x += dx * t; pr.y += dy * t; pr.z += dz * t;
      if (zh || tw <= step || pr.life <= 0) done = true;
    }
    pr.m.position.set(pr.x, pr.y, pr.z);
    if (done) { explodeProjectile(pr); G.scene.remove(pr.m); pr.m.material.dispose(); list.splice(i, 1); }
  }
}
function throwGrenade(p, type) {
  basis(p); const c = G.camera.position;
  spawnProjectile(type, c.x + F.x * 0.5, c.y - 0.1, c.z + F.z * 0.5, F.x, F.y + 0.25, F.z, 16, type === 'frag' ? Math.max(1400, G.zombies[0].maxHp * 1.2 || 0) : 0, 5.5);
  sfxPlay('knife', 0.7);
}

export function updatePlayer(dt) {
  const p = G.player, cam = G.camera, s = G.settings, w = curWeapon(), st = w.stats;
  let lookDX = 0, lookDY = 0;
  p.shake = Math.max(0, p.shake - dt * 2.2); p.kick = lerp(p.kick, 0, 1 - Math.exp(-9 * dt)); p.stunT = Math.max(0, p.stunT - dt);
  if (p.down) {
    p.downT += dt; I.lookX = I.lookY = 0;
    cam.position.set(p.x, lerp(EYE, 0.45, Math.min(1, p.downT * 3)), p.z); cam.rotation.set(p.pitch * 0.4, p.yaw, lerp(0, 0.5, Math.min(1, p.downT * 3)), 'YXZ');
    updateViewmodel(dt, { ads: 0, moving: 0, sprint: false, reload: -1, swap: 0, knife: -1, lookDX: 0, lookDY: 0, bob: 0 });
    return;
  }
  // look (with a light pull toward zombies on gamepad)
  const adsMul = lerp(1, 0.55, p.ads);
  let assist = 1;
  if (I.source === 'pad' && (I.rateX || I.rateY || I.mx || I.my)) {
    basis(p); let best = 0.13, pull = 0;
    for (const z of G.zombies) {
      if (!z.active || z.state === 'dying') continue;
      const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz); if (d > 28 || d < 0.5) continue;
      let a = Math.atan2(-dx, -dz) - p.yaw; while (a > Math.PI) a -= 6.283; while (a < -Math.PI) a += 6.283;
      if (Math.abs(a) < best) { best = Math.abs(a); pull = a; }
    }
    if (best < 0.13) { assist = 0.6; p.yaw += pull * Math.min(1, dt * 1.6); }
  }
  lookDX = (I.lookX + I.rateX * dt * assist) * adsMul; lookDY = (I.lookY + I.rateY * dt * assist) * adsMul; I.lookX = I.lookY = 0;
  p.yaw -= lookDX; p.pitch = clamp(p.pitch - lookDY, -1.45, 1.45);

  // movement
  const wishX = I.mx, wishY = I.my, wl = Math.hypot(wishX, wishY);
  const wantSprint = I.sprint && wishY > 0.4 && !I.fire && !I.ads && p.knifeT < 0;
  p.sprinting = wantSprint && wl > 0.3;
  let speed = p.sprinting ? 7 : lerp(4.6, 2.6, p.ads); if (p.stunT > 0) speed *= 0.4; if (st.shape === 'lmg') speed *= 0.88;
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  const tx = (-sy * wishY + cy * wishX) * speed, tz = (-cy * wishY - sy * wishX) * speed, k = 1 - Math.exp(-12 * dt);
  p.vx = lerp(p.vx, tx, k); p.vz = lerp(p.vz, tz, k);
  p.x += p.vx * dt; p.z += p.vz * dt; collide(p, RADIUS);
  for (const b of G.bots) { if (b.down) continue; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d < 0.8 && d > 1e-4) { p.x += (dx / d) * (0.8 - d); p.z += (dz / d) * (0.8 - d); } }
  p.speed = Math.hypot(p.vx, p.vz); p.bob += p.speed * dt * 1.9;

  // weapon handling
  p.fireCd -= dt; if (p.swapT < 1) p.swapT = Math.min(1, p.swapT + dt / 0.35);
  if ((took('swap') | took('swap1') | took('swap2')) && p.weapons.length > 1 && p.knifeT < 0) {
    p.cur = (p.cur + 1) % p.weapons.length; p.reloadT = -1; p.burst = 0; p.swapT = 0; setViewWeapon(curWeapon()); sfxPlay('ui', 0.6); return finish();
  }
  if (took('reload')) startReload(p, w);
  if (p.reloadT >= 0) {
    p.reloadT += dt / p.reloadDur;
    if (p.reloadT >= 1) { const need = st.mag - w.mag, got = Math.min(need, w.reserve); w.mag += got; w.reserve -= got; p.reloadT = -1; }
  }
  if (took('knife') && p.knifeT < 0) { p.knifeT = 0; p.knifeHit = false; p.reloadT = -1; sfxPlay('knife'); }
  if (p.knifeT >= 0) {
    p.knifeT += dt / 0.42;
    if (!p.knifeHit && p.knifeT > 0.4) {
      p.knifeHit = true; let best = null, bd = 2.4;
      for (const z of G.zombies) {
        if (!z.active || z.state === 'dying') continue;
        const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz); if (d > bd) continue;
        if ((dx * -sy + dz * -cy) / (d || 1) > 0.55) { bd = d; best = z; }
      }
      if (best) { blood(best.x, 1.3, best.z, 10); const kill = damageZombie(best, 150, 'knife', true, true); hud.hitmarker(kill, false); sfxPlay('zombie_hit'); }
      else knifeBot(p.x, p.z, -sy, -cy);
    }
    if (p.knifeT >= 1) p.knifeT = -1;
  }
  if (took('grenade') && p.grenades > 0 && p.knifeT < 0) { p.grenades--; throwGrenade(p, 'frag'); }
  if (took('tactical') && p.tacticals > 0 && p.knifeT < 0) { p.tacticals--; throwGrenade(p, 'stun'); }

  const ready = p.swapT >= 1 && p.reloadT < 0 && p.knifeT < 0;
  const trigger = I.fire && (st.auto || !p.prevFire);
  if (p.burst > 0 && ready && p.fireCd <= 0) {
    if (w.mag > 0) { fireShot(p, w); p.burst--; p.fireCd = p.burst > 0 ? 0.075 : 60 / st.rpm; } else p.burst = 0;
  } else if (trigger && ready && p.fireCd <= 0) {
    if (w.mag <= 0) { if (w.reserve > 0) startReload(p, w); else if (!p.prevFire) { sfxPlay('empty'); hud.toast('Sin munición'); } }
    else if (st.kind === 'burst') { p.burst = Math.min(st.burst, w.mag); p.fireCd = 0; }
    else { fireShot(p, w); p.fireCd = 60 / (st.rpm * (p.perks.has('doble') ? 1.25 : 1)); }
  }
  if (ready && w.mag <= 0 && w.reserve > 0 && p.burst === 0) startReload(p, w);
  p.prevFire = I.fire;
  const adsWant = I.ads && !p.sprinting && p.reloadT < 0 && p.swapT >= 1 && p.knifeT < 0 ? 1 : 0;
  p.ads = lerp(p.ads, adsWant, 1 - Math.exp(-14 * dt)); if (Math.abs(p.ads - adsWant) < 0.005) p.ads = adsWant;

  // health
  p.hurtT += dt; if (p.hurtT > 4 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 45 * dt);
  finish();

  function finish() {
    const sh = p.shake;
    cam.position.set(p.x + rand(-1, 1) * sh * 0.03, EYE + Math.sin(p.bob) * 0.03 * Math.min(1, p.speed / 4) + rand(-1, 1) * sh * 0.03, p.z);
    cam.rotation.set(p.pitch + p.kick, p.yaw, rand(-1, 1) * sh * 0.02, 'YXZ');
    const fov = s.fov * lerp(1, st.dual ? 0.9 : 0.72, p.ads) + (p.sprinting ? 4 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = lerp(cam.fov, fov, 1 - Math.exp(-16 * dt)); cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    updateViewmodel(dt, { ads: p.ads, moving: Math.min(1, p.speed / 4.6), sprint: p.sprinting, reload: p.reloadT, swap: p.swapT, knife: p.knifeT, lookDX, lookDY, bob: p.bob });
  }
}
