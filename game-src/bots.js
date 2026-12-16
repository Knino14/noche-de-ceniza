// "Pena" mode: three allied bots and a rival squad of four that fights the same horde,
// steals drops, blocks lanes and stuns the player with knives.
import * as THREE from 'three';
import { G, rand } from './ctx.js';
import { bfs, flowDir, collide, losClear, randomFreeSpot } from './world.js';
import { makeHumanoid, damageZombie } from './zombies.js';
import { tracer } from './effects.js';
import { sfxPlay } from './audio.js';
import { hud } from './hud.js';
import { gameOver, applyPowerup } from './game.js';
import { stunPlayer } from './player.js';

const dir = { x: 0, z: 0 };
const NAMES = [['Vega', 'Ruiz', 'Moreno'], ['Cuervo', 'Lobo', 'Hiena', 'Buitre']];

export function initBots() {
  G.bots = []; const p = G.player, N = G.world.N;
  p.flow = new Uint16Array(N * N); bfs(p.x, p.z, p.flow); G.navPlayer = p.flow;
  if (G.game.mode === 'grief') {
    for (let team = 0; team < 2; team++) for (let i = 0; i < (team ? 4 : 3); i++) {
      const skin = new THREE.MeshLambertMaterial({ color: 0xb98a68 }), cloth = new THREE.MeshLambertMaterial({ color: team ? 0x8a2620 : 0x2a5a8a });
      const rig = makeHumanoid(skin, cloth, false);
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.6), new THREE.MeshLambertMaterial({ color: 0x18191c })); gun.position.set(0.2, 1.25, 0.4); rig.group.add(gun);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34), new THREE.MeshBasicMaterial({ color: team ? 0xff4030 : 0x40a0ff })); band.position.set(0, 1.74, 0.02); rig.group.add(band);
      rig.arms.forEach((a) => (a.rotation.x = -0.1));
      const spot = team ? randomFreeSpot(p, 12) : randomFreeSpot({ x: p.x + 100, z: p.z }, 0);
      const pos = team ? spot : { x: p.x + (i - 1) * 1.6, z: p.z + 1.8 };
      const b = { team, name: NAMES[team][i], x: pos.x, z: pos.z, yaw: 0, hp: 150, down: false, downT: 0, stun: 0, shootCd: rand(0, 1), knifeCd: rand(8, 20), think: 0, ph: rand(0, 6), rig, flow: new Uint16Array(N * N), nav: new Uint16Array(N * N), hasDest: false, hurtT: 9 };
      collide(b, 0.38); G.scene.add(rig.group); G.bots.push(b);
    }
  }
  G.humans = [p, ...G.bots];
}
export const alliesAlive = () => G.bots.some((b) => b.team === 0 && !b.down);
const rivalsAlive = () => G.bots.some((b) => b.team === 1 && !b.down);
export function teamCounts() { return [1 - (G.player.down ? 1 : 0) + G.bots.filter((b) => b.team === 0 && !b.down).length, G.bots.filter((b) => b.team === 1 && !b.down).length]; }

export function damageBot(b, dmg) {
  if (b.down) return;
  b.hp -= dmg; b.hurtT = 0;
  if (b.hp > 0) return;
  b.down = true; b.downT = 8 + G.game.round * 2; b.rig.group.rotation.x = -1.45;
  hud.toast((b.team ? 'Rival ' : 'Aliado ') + b.name + ' ha caído');
  if (b.team === 1 && !rivalsAlive()) gameOver(true);
}
export function reviveBots() { for (const b of G.bots) if (b.down) revive(b); }
function revive(b) { b.down = false; b.hp = 150; b.rig.group.rotation.x = 0; b.hasDest = false; b.think = 0; }
export function stunBotsNear(x, z, r, t) { for (const b of G.bots) if (b.team === 1 && !b.down && Math.hypot(b.x - x, b.z - z) < r) b.stun = Math.max(b.stun, t); }
export function knifeBot(px, pz, fx, fz) {
  for (const b of G.bots) {
    if (b.team !== 1 || b.down) continue;
    const dx = b.x - px, dz = b.z - pz, d = Math.hypot(dx, dz);
    if (d < 2.3 && (dx * fx + dz * fz) / (d || 1) > 0.5) { b.stun = 3.5; hud.toast('Rival ' + b.name + ' aturdido'); sfxPlay('zombie_hit'); hud.hitmarker(false, false); return; }
  }
}
function setDest(b, x, z) { bfs(x, z, b.nav); b.hasDest = true; b.dx = x; b.dz = z; }

export function updateBots(dt) {
  const p = G.player, round = G.game.round;
  for (const b of G.bots) {
    const g = b.rig.group;
    if (b.down) {
      b.downT -= dt;
      const mates = b.team ? rivalsAlive() : alliesAlive() || !p.down;
      if (b.downT <= 0 && mates) revive(b);
      g.position.set(b.x, 0.2, b.z); continue;
    }
    b.hurtT += dt; if (b.hurtT > 5 && b.hp < 150) b.hp = Math.min(150, b.hp + 30 * dt);
    let moving = false;
    if (b.stun > 0) { b.stun -= dt; g.rotation.z = Math.sin(G.time * 20) * 0.08; }
    else {
      g.rotation.z = 0;
      // nearest zombie: flee when close, shoot when visible
      let nz = null, nd = 1e9;
      for (const z of G.zombies) { if (!z.active || z.state !== 'chase') continue; const d = Math.hypot(z.x - b.x, z.z - b.z); if (d < nd) { nd = d; nz = z; } }
      b.think -= dt;
      const pu = G.powerups[0];
      if (b.think <= 0 || !b.hasDest || Math.hypot(b.dx - b.x, b.dz - b.z) < 1) {
        b.think = rand(2, 4);
        if (nz && nd < 4.5) { const s = randomFreeSpot(nz, 11); setDest(b, s.x, s.z); }
        else if (pu && (b.team === 1 || Math.random() < 0.4)) setDest(b, pu.x, pu.z);
        else if (b.team === 1 && b.knifeCd <= 0 && !p.down && Math.hypot(p.x - b.x, p.z - b.z) < 16) { setDest(b, p.x, p.z); b.think = 0.8; }
        else if (b.team === 0 && Math.hypot(p.x - b.x, p.z - b.z) > 14) setDest(b, p.x + rand(-3, 3), p.z + rand(-3, 3));
        else { const s = randomFreeSpot(); setDest(b, s.x, s.z); }
      }
      const cd = flowDir(b.nav, b.x, b.z, dir);
      if (cd !== 65535 && (dir.x || dir.z)) {
        const sp = nz && nd < 5 ? 5.2 : 3.6; b.x += dir.x * sp * dt; b.z += dir.z * sp * dt; moving = true;
        let dy = Math.atan2(dir.x, dir.z) - b.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; b.yaw += dy * Math.min(1, dt * 8);
      }
      collide(b, 0.38);
      // rivals harass the player
      b.knifeCd -= dt;
      if (b.team === 1 && b.knifeCd <= 0 && !p.down && Math.hypot(p.x - b.x, p.z - b.z) < 1.6) { b.knifeCd = rand(16, 26); stunPlayer(2.5); }
      // drops
      for (const u of G.powerups) if (Math.hypot(u.x - b.x, u.z - b.z) < 1.3) { u.life = 0; applyPowerup(u.id, b.team === 1); }
      // shooting
      b.shootCd -= dt;
      if (b.shootCd <= 0 && nz && nd < 20 && losClear(b.x, b.z, nz.x, nz.z)) {
        b.shootCd = rand(0.25, 0.4); b.yaw = Math.atan2(nz.x - b.x, nz.z - b.z);
        tracer(b.x, 1.3, b.z, nz.x, 1.2, nz.z, b.team ? 0xff9070 : 0x90c8ff);
        const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < 24) sfxPlay('gun_smg', 0.35 * (1 - d / 24));
        if (Math.random() < 0.7) damageZombie(nz, 26 + round * 9, 'body', false, false);
      } else if (b.shootCd <= 0) b.shootCd = 0.3;
    }
    b.ph += dt * (moving ? 9 : 0);
    const sw = moving ? Math.sin(b.ph) * 0.7 : 0; b.rig.legs[0].rotation.x = sw; b.rig.legs[1].rotation.x = -sw;
    g.position.set(b.x, 0, b.z); g.rotation.y = b.yaw;
  }
}
