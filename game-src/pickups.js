// Everything the player buys or picks up: barricade repair, wall weapons, perks,
// the upgrade forge, the mystery box and power-up drops.
import * as THREE from 'three';
import { G, pick, rand } from './ctx.js';
import { I, took, press } from './input.js';
import { RULES, PERKS, POWERUPS, perkCost } from './rules.js';
import { WEAPONS, BOX_POOL } from './weapons.js';
import { T, glowTexture, signTexture } from './textures.js';
import { buildNav } from './world.js';
import { sfxPlay } from './audio.js';
import { hud } from './hud.js';
import { spend, addPoints, applyPowerup } from './game.js';
import { giveWeapon, curWeapon } from './player.js';

const keyLabel = () => (I.source === 'pad' ? 'X / □' : I.source === 'touch' ? 'USAR' : 'F');

export function initPickups() {
  const W = G.world, list = (G.interactables = []), p = G.player;
  G.powerups = []; G.upgrading = null;
  // barricades
  for (const w of W.windows) {
    list.push({ x: w.inX - w.inward[0] * 0.6, z: w.inZ - w.inward[1] * 0.6, r: 2.1, hold: true, t: 0,
      prompt: () => (w.count < RULES.PLANKS ? `Mantén ${keyLabel()} para reparar la barricada` : null),
      holdUse(dt) {
        if (w.count >= RULES.PLANKS) return;
        this.t += dt; if (this.t < 0.7) return; this.t = 0;
        w.planks[w.count].visible = true; w.count++; sfxPlay('repair');
        if (w.repairs < 10) { w.repairs++; addPoints(RULES.REPAIR); }
      } });
  }
  // wall weapons
  for (const wb of W.wallbuys) {
    const def = WEAPONS[wb.id], owned = () => p.weapons.find((q) => q.id === wb.id);
    const price = () => { const o = owned(); return o ? (o.upgraded ? 4500 : Math.round(def.cost / 2)) : def.cost; };
    list.push({ x: wb.x, z: wb.z, r: 1.8,
      prompt: () => { const o = owned(); if (o && o.reserve >= o.stats.reserve && o.mag >= o.stats.mag) return `Munición de ${o.name} al máximo`; return o ? `Pulsa ${keyLabel()}: munición de ${o.name} [${price()}]` : `Pulsa ${keyLabel()}: comprar ${def.name} [${price()}]`; },
      use() {
        const o = owned();
        if (o) { if (o.reserve >= o.stats.reserve && o.mag >= o.stats.mag) return; if (spend(price())) { o.reserve = o.stats.reserve; o.mag = o.stats.mag; } }
        else if (spend(price())) giveWeapon(wb.id, false);
      } });
  }
  // perk machines
  for (const pm of W.perkMachines) {
    const def = PERKS[pm.id], cost = perkCost(pm.id, G.game.mode === 'grief');
    list.push({ x: pm.x, z: pm.z, r: 1.7,
      prompt: () => (p.perks.has(pm.id) ? null : `Pulsa ${keyLabel()}: ${def.name} — ${def.desc} [${cost}]`),
      use() {
        if (p.perks.has(pm.id) || !spend(cost)) return;
        p.perks.add(pm.id); sfxPlay('perk_drink'); hud.perksChanged(); hud.banner(def.name.toUpperCase(), def.color);
        if (pm.id === 'titan') { p.maxHp = 250; p.hp = 250; }
      } });
  }
  // upgrade forge
  list.push({ x: W.upgrade.x, z: W.upgrade.z, r: 1.9,
    prompt: () => (G.upgrading ? 'Mejorando arma…' : curWeapon().upgraded ? 'Esta arma ya está mejorada' : `Pulsa ${keyLabel()}: mejorar ${curWeapon().name} [${RULES.UPGRADE}]`),
    use() {
      const w = curWeapon(); if (G.upgrading || w.upgraded || p.reloadT >= 0 || !spend(RULES.UPGRADE)) return;
      G.upgrading = { t: 2.6, id: w.id }; p.swapT = -6.4; p.burst = 0; sfxPlay('upgrade');
    } });
  initBox(list);
  buildNav();
}

// ---- mystery box ----
function initBox(list) {
  const W = G.world, spots = W.def.boxSpots, wood = new THREE.MeshLambertMaterial({ map: T('wood', 1, 1) });
  const B = (G.box = { spot: (Math.random() * spots.length) | 0, state: 'idle', t: 0, uses: 0, weapon: null, crates: [] });
  spots.forEach(([x, z, rot]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.85), wood); body.position.y = 0.28; body.castShadow = true; g.add(body);
    const lid = new THREE.Group(); lid.position.set(0, 0.56, -0.42); const lm = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.12, 0.88), wood); lm.position.set(0, 0.06, 0.42); lid.add(lm); g.add(lid);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshBasicMaterial({ map: signTexture(['? ?'], { color: '#ffd040', glow: '#ffb020' }), transparent: true })); q.position.set(0, 0.3, 0.43); g.add(q);
    G.scene.add(g); G.world.colliders.push({ minX: x - 1, maxX: x + 1, minZ: z - 1, maxZ: z + 1, h: 0.6 });
    B.crates.push({ g, lid, q, x, z });
  });
  B.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 50, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  G.scene.add(B.beam);
  // floating display: weapon name + glow, or the plush bear
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; B.ctx = c.getContext('2d');
  B.tex = new THREE.CanvasTexture(c); B.tex.colorSpace = THREE.SRGBColorSpace;
  B.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: B.tex, transparent: true, depthWrite: false })); B.label.scale.set(2, 0.5, 1);
  B.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(255,200,80,.8)'), blending: THREE.AdditiveBlending, depthWrite: false })); B.glow.scale.set(1.6, 1.6, 1);
  const bear = new THREE.Group(), fur = new THREE.MeshLambertMaterial({ color: 0x8a5a30 }), sph = new THREE.SphereGeometry(1, 10, 8);
  [[0, 0, 0, 0.2], [0, 0.27, 0, 0.15], [-0.11, 0.4, 0, 0.06], [0.11, 0.4, 0, 0.06], [-0.2, 0.05, 0, 0.08], [0.2, 0.05, 0, 0.08], [-0.1, -0.2, 0.05, 0.09], [0.1, -0.2, 0.05, 0.09]].forEach(([x, y, z, s]) => { const m = new THREE.Mesh(sph, fur); m.position.set(x, y, z); m.scale.setScalar(s); bear.add(m); });
  B.bear = bear; G.scene.add(B.label, B.glow, bear);
  placeBox();
  const cur = () => B.crates[B.spot];
  const it = { r: 2.3,
    prompt: () => (B.state === 'idle' ? `Pulsa ${keyLabel()}: Caja Misteriosa [${RULES.BOX}]` : B.state === 'ready' ? `Pulsa ${keyLabel()}: coger ${WEAPONS[B.weapon].name}` : null),
    use() {
      if (B.state === 'idle') {
        if (!spend(RULES.BOX)) return;
        B.state = 'spin'; B.t = 0; B.uses++; B.cycle = 0; sfxPlay('box_jingle');
        B.teddy = B.uses >= 4 && W.def.boxSpots.length > 1 && Math.random() < 0.3;
        const have = G.player.weapons.map((w) => w.id); B.weapon = pick(BOX_POOL.filter((id) => !have.includes(id)));
      } else if (B.state === 'ready') { giveWeapon(B.weapon, false); sfxPlay('buy'); B.state = 'closing'; B.t = 0; }
    } };
  Object.defineProperty(it, 'x', { get: () => cur().x }); Object.defineProperty(it, 'z', { get: () => cur().z });
  list.push(it);
}
function placeBox() {
  const B = G.box, c = B.crates[B.spot];
  B.crates.forEach((k, i) => { k.q.visible = i === B.spot; k.lid.rotation.x = 0; });
  B.beam.position.set(c.x, 25, c.z); B.label.visible = B.glow.visible = B.bear.visible = false;
}
function boxLabel(text, color) {
  const B = G.box, g = B.ctx; g.clearRect(0, 0, 256, 64);
  g.font = 'bold 34px Impact, "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 12; g.fillStyle = '#fff';
  g.fillText(text, 128, 34, 250); B.tex.needsUpdate = true;
}
function updateBox(dt) {
  const B = G.box, c = B.crates[B.spot]; B.t += dt;
  B.beam.material.opacity = 0.18 + Math.sin(G.time * 2) * 0.05; B.beam.rotation.y += dt * 0.4;
  if (B.state === 'idle') return;
  const y = 0.9 + Math.min(1, B.t / 3.4) * 0.7;
  B.label.position.set(c.x, y + 0.45, c.z); B.glow.position.set(c.x, y, c.z); B.bear.position.set(c.x, y, c.z); B.bear.rotation.y += dt * 3;
  if (B.state === 'spin') {
    c.lid.rotation.x = -Math.min(1, B.t * 3) * 1.3; B.label.visible = B.glow.visible = true;
    B.cycle -= dt;
    if (B.cycle <= 0) { B.cycle = 0.09 + B.t * 0.05; boxLabel(WEAPONS[pick(BOX_POOL)].name, '#ffb020'); }
    if (B.t > 3.6) {
      if (B.teddy) { B.state = 'teddy'; B.t = 0; B.label.visible = false; B.bear.visible = true; sfxPlay('teddy'); hud.banner('¡LA CAJA SE MUDA!', '#ffb020'); G.game.points += RULES.BOX; hud.popup('+' + RULES.BOX, ''); }
      else { B.state = 'ready'; B.t = 0; boxLabel(WEAPONS[B.weapon].name, WEAPONS[B.weapon].wonder ? '#40ff80' : '#ffd040'); }
    }
  } else if (B.state === 'ready') { if (B.t > 9) { B.state = 'closing'; B.t = 0; } }
  else if (B.state === 'teddy') {
    B.bear.position.y = y + B.t * 1.2;
    if (B.t > 3) { let n; do { n = (Math.random() * B.crates.length) | 0; } while (n === B.spot); B.spot = n; B.uses = 0; B.state = 'idle'; placeBox(); }
  } else if (B.state === 'closing') {
    B.label.visible = B.glow.visible = false; c.lid.rotation.x = -Math.max(0, 1 - B.t * 3) * 1.3;
    if (B.t > 0.5) { B.state = 'idle'; c.lid.rotation.x = 0; }
  }
}

// ---- power-ups ----
let puGeo = null;
export function spawnPowerup(x, z) {
  const ids = Object.keys(POWERUPS), id = pick(ids), def = POWERUPS[id];
  if (!puGeo) puGeo = new THREE.OctahedronGeometry(0.28);
  const g = new THREE.Group(), m = new THREE.Mesh(puGeo, new THREE.MeshBasicMaterial({ color: def.color }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,.9)', def.color), blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(1.9, 1.9, 1);
  g.add(m, halo); g.position.set(x, 1, z); G.scene.add(g);
  G.powerups.push({ id, x, z, g, life: 26 }); sfxPlay('powerup_spawn');
}
function updatePowerups(dt) {
  const p = G.player;
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const u = G.powerups[i]; u.life -= dt;
    u.g.rotation.y += dt * 2.4; u.g.position.y = 1 + Math.sin(G.time * 3 + i) * 0.12; u.g.visible = u.life > 6 || Math.sin(G.time * 14) > 0;
    if (u.life > 0 && !p.down && Math.hypot(u.x - p.x, u.z - p.z) < 1.3) { u.life = 0; applyPowerup(u.id, false); }
    if (u.life <= 0) { G.scene.remove(u.g); u.g.traverse((o) => o.material && o.material.dispose()); G.powerups.splice(i, 1); }
  }
}

export function updatePickups(dt) {
  const p = G.player;
  updateBox(dt); updatePowerups(dt);
  if (G.upgrading) {
    took('swap'); took('swap1'); took('swap2');
    G.upgrading.t -= dt;
    if (G.upgrading.t <= 0) { const id = G.upgrading.id; G.upgrading = null; const i = p.weapons.findIndex((w) => w.id === id); if (i >= 0) { p.cur = i; giveWeapon(id, true); hud.banner('ARMA MEJORADA: ' + curWeapon().name.toUpperCase(), '#7fe9ff'); } }
  }
  // nearest usable thing
  let best = null, bd = 1e9, text = null;
  if (!p.down) for (const it of G.interactables) {
    const d = Math.hypot(it.x - p.x, it.z - p.z); if (d > it.r || d >= bd) continue;
    const t = it.prompt(); if (!t) continue; best = it; bd = d; text = t;
  }
  hud.prompt(text);
  const padX = took('reloadOrInteract'), tap = took('interact');
  if (best) {
    if (best.hold) { if (I.interactHeld) best.holdUse(dt); }
    else if ((tap || padX) && G.time > G.inputLockUntil) best.use();
  } else if (padX) press('reload');
}
