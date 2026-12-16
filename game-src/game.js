// Match flow: rounds, points, power-up timers, going down and game over.
import { G } from './ctx.js';
import { RULES, POWERUPS, zombiesForRound, applyMultiplier } from './rules.js';
import { spawnZombie, aliveZombies, stunZombies } from './zombies.js';
import { sfxPlay } from './audio.js';
import { hud } from './hud.js';
import { damagePlayer, revivePlayer } from './player.js';
import { damageBot, reviveBots, alliesAlive } from './bots.js';
import { spawnPowerup } from './pickups.js';

export function initGame(mode, mapId) {
  G.game = { mode, mapId, round: 0, phase: 'inter', timer: 3.5, toSpawn: 0, spawnCd: 0, points: RULES.START_POINTS, kills: 0, headshots: 0, double: 0, insta: 0, drops: 0, over: false, downs: 0, reviveT: 0 };
}
export function addPoints(n, kind) {
  const g = G.game; n = applyMultiplier(n, g.double > 0);
  g.points += n; hud.popup('+' + n, kind === 'head' ? 'head' : kind === 'knife' ? 'head' : '');
}
export function spend(cost) {
  const g = G.game;
  if (g.points < cost) { sfxPlay('deny'); hud.toast('No tienes suficientes puntos'); return false; }
  g.points -= cost; sfxPlay('buy'); hud.popup('-' + cost, 'spend');
  return true;
}
export function onZombieKilled(z, kind, byPlayer) {
  const g = G.game;
  if (byPlayer) { g.kills++; if (kind === 'head') g.headshots++; }
  const inside = Math.abs(z.x) < G.world.half - 1.5 && Math.abs(z.z) < G.world.half - 1.5;
  if (inside && g.drops < 4 && Math.random() < 0.045) { g.drops++; spawnPowerup(z.x, z.z); }
}
export function damageHuman(h, dmg, z) {
  if (h.isPlayer) damagePlayer(dmg, z); else damageBot(h, dmg);
}

function startRound() {
  const g = G.game, p = G.player;
  g.round++; g.phase = 'active'; g.toSpawn = zombiesForRound(g.round, g.mode === 'grief'); g.spawnCd = 1.5; g.drops = 0;
  p.grenades = Math.min(4, p.grenades + 2); p.tacticals = Math.min(3, p.tacticals + 1);
  for (const w of G.world.windows) w.repairs = 0;
  if (g.mode === 'grief') reviveBots();
  sfxPlay('round_start'); hud.roundIntro(g.round);
}
export function updateGame(dt) {
  const g = G.game; if (g.over) return;
  if (g.double > 0) g.double -= dt; if (g.insta > 0) g.insta -= dt;
  if (g.phase === 'inter') { g.timer -= dt; if (g.timer <= 0) startRound(); }
  else {
    g.spawnCd -= dt;
    if (g.toSpawn > 0 && g.spawnCd <= 0 && aliveZombies() < RULES.MAX_ALIVE) {
      if (spawnZombie()) { g.toSpawn--; g.spawnCd = Math.max(0.35, 2.2 - g.round * 0.14); }
    }
    if (g.toSpawn === 0 && aliveZombies() === 0) { g.phase = 'inter'; g.timer = 8; sfxPlay('round_end'); hud.toast('Ronda ' + g.round + ' superada'); }
  }
  // waiting to get back up
  const p = G.player;
  if (p.down && g.reviveT > 0) {
    g.reviveT -= dt; hud.center('REANIMANDO… ' + Math.ceil(g.reviveT));
    if (g.mode === 'grief' && !alliesAlive()) { hud.center(''); return gameOver(false); }
    if (g.reviveT <= 0) { hud.center(''); revivePlayer(); stunZombies(p.x, p.z, 9, 3.5); }
  }
}
export function playerDowned() {
  const g = G.game, p = G.player; g.downs++;
  if (g.mode === 'grief') {
    if (!alliesAlive()) return gameOver(false);
    g.reviveT = 6; hud.banner('¡HAS CAÍDO!', '#ff4030');
  } else if (p.perks.has('reanim') && p.revives < 3) {
    p.revives++; g.reviveT = 4; hud.banner('REANIMACIÓN RÁPIDA', '#3d86d6');
  } else gameOver(false);
}
export function gameOver(win) {
  const g = G.game; if (g.over) return;
  g.over = true; g.win = win; sfxPlay(win ? 'round_end' : 'game_over');
  if (G.onGameOver) G.onGameOver(win);
}
export function applyPowerup(id, byRival) {
  const g = G.game, def = POWERUPS[id], p = G.player;
  if (byRival) { hud.banner('EL RIVAL SE LLEVÓ: ' + def.name, '#ff5040'); sfxPlay('deny'); if (id !== 'nuke' && id !== 'carpenter') return; }
  else { hud.banner(def.name, def.color); sfxPlay(def.sound); }
  if (id === 'maxammo') { for (const w of p.weapons) { w.reserve = w.stats.reserve; } p.grenades = 4; p.tacticals = 3; }
  else if (id === 'instakill') g.insta = def.time;
  else if (id === 'double') g.double = def.time;
  else if (id === 'nuke') {
    let n = 0; for (const z of G.zombies) if (z.active && z.state !== 'dying') { z.hp = 0; z.state = 'dying'; z.dieT = -Math.random() * 0.8; n++; }
    hud.flash('#ffffff'); if (!byRival) addPoints(400);
  } else if (id === 'carpenter') {
    for (const w of G.world.windows) { w.count = RULES.PLANKS; w.planks.forEach((m) => (m.visible = true)); }
    if (!byRival) addPoints(200);
  }
}
