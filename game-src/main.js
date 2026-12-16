import * as THREE from 'three';
import { G, $ } from './ctx.js';
import { loadSettings } from './settings.js';
import { applyVideo, adaptVideo } from './video.js';
import { initInput, pollInput, took, lockPointer, unlockPointer, I } from './input.js';
import { audioInit, sfxPlay, musicPlay, packLoadStored } from './audio.js';
import { appIcon } from './textures.js';
import { buildWorld, updateWorld } from './world.js';
import { initEffects, updateEffects } from './effects.js';
import { initViewmodel, attachWorldLight, renderViewmodel } from './viewmodel.js';
import { initPlayer, updatePlayer, updateProjectiles, damagePlayer, giveWeapon } from './player.js';
import { initZombies, updateZombies, damageZombie } from './zombies.js';
import { initBots, updateBots } from './bots.js';
import { initPickups, updatePickups, spawnPowerup } from './pickups.js';
import { initGame, updateGame, applyPowerup } from './game.js';
import { hud } from './hud.js';
import { initUI, setState, toMenu, showLoading, showGameOver } from './ui.js';
import { quality, QUALITY } from './settings.js';
import { menuStart, menuStop, menuActive, menuStats } from './menu3d.js';

loadSettings();
const icon = document.createElement('link'); icon.rel = 'apple-touch-icon'; icon.href = appIcon(); document.head.appendChild(icon);
const fav = document.createElement('link'); fav.rel = 'icon'; fav.href = icon.href; document.head.appendChild(fav);

let ok = true;
try {
  G.renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' });
} catch (e) { ok = false; }

if (!ok) {
  applyVideo(); $('scr-nogl').classList.add('active');
} else {
  const r = G.renderer;
  r.autoClear = false; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.45; r.shadowMap.type = THREE.PCFSoftShadowMap;
  G.scene = new THREE.Scene();
  G.camera = new THREE.PerspectiveCamera(G.settings.fov, 16 / 9, 0.08, 400);
  G.bots = []; G.powerups = []; G.humans = [];
  initViewmodel();
  initInput(() => {});
  packLoadStored();

  const api = {
    start(mode, mapId) {
      menuStop(); // the backdrop's loop ends and its GPU resources are freed before the map is built
      showLoading(mapId); musicPlay('game');
      if (I.source === 'kbm') lockPointer();
      // let the loading screen paint before the heavy build
      setTimeout(() => {
        r.shadowMap.enabled = QUALITY[quality()].shadows;
        initGame(mode, mapId); buildWorld(mapId); initEffects(); attachWorldLight(); initPlayer(); initBots(); initPickups(); initZombies();
        hud.reset(); hud.perksChanged(); applyVideo(); r.compile(G.scene, G.camera);
        setTimeout(() => { setState('playing', null); $('frame').dataset.sceneReady = '1'; }, 650);
      }, 60);
    },
    resume() { setState('playing', null); if (I.source === 'kbm') lockPointer(); },
    quit() { unlockPointer(); toMenu(); menuStart(); },
  };
  G.onGameOver = (win) => { unlockPointer(); setTimeout(() => showGameOver(win), 900); };
  initUI(api);
  addEventListener('resize', applyVideo); addEventListener('orientationchange', () => setTimeout(applyVideo, 200));
  applyVideo();
  toMenu(); menuStart();

  let lastT = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const raw = (now - lastT) / 1000; lastT = now;
    const dt = Math.min(raw, 0.05); G.time += dt;
    pollInput(dt);
    if (G.state === 'playing') {
      if (took('pause') && !G.game.over) { unlockPointer(); setState('paused', 'pause'); sfxPlay('ui'); }
      else {
        adaptVideo(raw);
        updatePickups(dt); updatePlayer(dt); updateZombies(dt); updateBots(dt); updateProjectiles(dt); updateGame(dt); updateEffects(dt); updateWorld(dt, G.time); hud.update(dt);
      }
    } else if (G.state === 'paused') {
      if (took('pause') || took('back')) api.resume();
    } else I.pressed.delete('pause');
    if (!menuActive() && G.world && (G.state === 'playing' || G.state === 'paused' || G.state === 'gameover' || (G.state === 'settings' && G.game))) {
      r.clear(); r.render(G.scene, G.camera); renderViewmodel();
    }
  };
  requestAnimationFrame(frame);
  // small hook for automated checks
  G.debug = { damageZombie, applyPowerup, spawnPowerup, damagePlayer, giveWeapon, menuStats };
  window.__zg = G;
}
