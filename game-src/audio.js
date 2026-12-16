// Two-tier audio: procedural Web Audio synthesis by default, plus an optional
// local audio pack (user files or a JSON manifest of data URIs) kept in IndexedDB.
import { G } from './ctx.js';

export const PACK_EVENTS = {
  menu_theme: 'Tema del menú', round_start: 'Inicio de ronda', round_end: 'Fin de ronda',
  gun_m1911: 'Disparo M1911', raygun_shot: 'Disparo de plasma', pap_shot: 'Disparo mejorado',
  box_jingle: 'Melodía de la caja', teddy: 'Oso de peluche', perk_drink: 'Beber ventaja',
  powerup_maxammo: 'Munición Máxima', powerup_instakill: 'Baja Instantánea', powerup_kaboom: 'Bomba Nuclear',
  zombie_hit: 'Impacto a zombi',
};

let ac = null, master, sfx, music, noiseBuf, musicNodes = null, musicKind = null;
const pack = new Map(); // event -> AudioBuffer
const packRaw = new Map(); // event -> ArrayBuffer (for persistence)

export function audioInit() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); sfx = ac.createGain(); music = ac.createGain();
  const comp = ac.createDynamicsCompressor();
  sfx.connect(master); music.connect(master); master.connect(comp); comp.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolumes();
  decodePack();
}
export function applyVolumes() {
  if (!ac) return;
  const s = G.settings;
  master.gain.value = s.volMaster; sfx.gain.value = s.volSfx; music.gain.value = s.volMusic;
}

// ---- synthesis helpers ----
function env(g, t, a, peak, dec) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
}
function noise(t, dur, peak, type, f0, f1, q, out) {
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q || 0.7;
  f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); env(g, t, 0.003, peak, dur);
  src.connect(f); f.connect(g); g.connect(out || sfx);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
function tone(t, dur, peak, type, f0, f1, out, attack) {
  const o = ac.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); env(g, t, attack || 0.004, peak, dur);
  o.connect(g); g.connect(out || sfx); o.start(t); o.stop(t + dur + 0.05);
}
function arp(t, notes, step, type, peak, dur) {
  notes.forEach((n, i) => tone(t + i * step, dur || 0.35, peak || 0.18, type || 'triangle', n, null));
}
function gunshot(t, body, crack, len, punch) {
  noise(t, len, 0.9, 'lowpass', crack, 300, 0.6);
  noise(t, len * 0.4, 0.5, 'highpass', 2500, 6000, 0.5);
  tone(t, len * 0.7, punch, 'sine', body, 40);
}

const SYNTH = {
  gun_m1911: (t) => gunshot(t, 170, 5200, 0.16, 0.8),
  gun_smg: (t) => gunshot(t, 150, 6000, 0.11, 0.6),
  gun_rifle: (t) => gunshot(t, 120, 4500, 0.2, 0.9),
  gun_lmg: (t) => gunshot(t, 100, 3800, 0.18, 1),
  gun_shotgun: (t) => { gunshot(t, 90, 3000, 0.34, 1.1); noise(t + 0.02, 0.3, 0.5, 'bandpass', 900, 200, 0.8); },
  raygun_shot: (t) => { tone(t, 0.28, 0.4, 'sawtooth', 1800, 180); tone(t, 0.22, 0.25, 'square', 2600, 320); noise(t, 0.12, 0.25, 'bandpass', 3000, 800, 3); },
  pap_shot: (t) => { gunshot(t, 110, 5000, 0.2, 0.8); tone(t, 0.3, 0.3, 'sawtooth', 2400, 300); tone(t + 0.01, 0.35, 0.18, 'square', 3200, 900); noise(t, 0.3, 0.2, 'bandpass', 5000, 1500, 6); },
  explosion: (t) => { noise(t, 0.9, 1, 'lowpass', 1800, 80, 0.5); tone(t, 0.7, 1, 'sine', 110, 28); noise(t, 0.25, 0.5, 'highpass', 1500, 4000, 0.5); },
  empty: (t) => tone(t, 0.04, 0.2, 'square', 1400, 900),
  reload: (t) => { noise(t, 0.05, 0.3, 'bandpass', 2400, 1800, 4); noise(t + 0.22, 0.06, 0.35, 'bandpass', 1500, 1200, 4); tone(t + 0.4, 0.05, 0.25, 'square', 700, 400); },
  knife: (t) => { noise(t, 0.16, 0.35, 'bandpass', 5000, 1200, 2); },
  zombie_hit: (t) => { noise(t, 0.09, 0.4, 'lowpass', 900, 200, 1); tone(t, 0.08, 0.3, 'sine', 160, 70); },
  zombie_groan: (t) => {
    const f = 70 + Math.random() * 50, o = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.7, t + 0.9);
    o2.frequency.setValueAtTime(f * 1.03, t); o2.frequency.linearRampToValueAtTime(f * 0.66, t + 0.9);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(700, t + 0.3); lp.frequency.linearRampToValueAtTime(250, t + 0.9); lp.Q.value = 6;
    env(g, t, 0.15, 0.22, 0.8); o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(sfx); o.start(t); o2.start(t); o.stop(t + 1.1); o2.stop(t + 1.1);
  },
  zombie_death: (t) => { tone(t, 0.5, 0.3, 'sawtooth', 180, 50); noise(t, 0.3, 0.25, 'lowpass', 700, 150, 2); },
  player_hurt: (t) => { tone(t, 0.2, 0.5, 'sine', 90, 45); noise(t, 0.15, 0.4, 'lowpass', 600, 150, 1); },
  round_start: (t) => { [55, 82.4, 110].forEach((f) => tone(t, 3.2, 0.3, 'sawtooth', f, f * 0.98, null, 0.6)); arp(t + 0.6, [220, 207.6, 196, 174.6], 0.45, 'triangle', 0.22, 0.9); },
  round_end: (t) => { arp(t, [196, 233, 293.6, 392, 466], 0.16, 'triangle', 0.22, 0.8); tone(t + 0.8, 1.6, 0.25, 'sine', 98, 98, null, 0.2); },
  box_jingle: (t) => arp(t, [523, 659, 784, 1047, 784, 659, 523, 659, 784, 1047, 1319, 1047, 784, 1047, 1319, 1568], 0.2, 'triangle', 0.14, 0.4),
  teddy: (t) => { arp(t, [880, 784, 698, 622, 554, 466], 0.13, 'square', 0.1, 0.3); tone(t + 0.8, 0.9, 0.2, 'sawtooth', 300, 70); },
  perk_drink: (t) => { for (let i = 0; i < 4; i++) tone(t + i * 0.16, 0.1, 0.2, 'sine', 300 + i * 40, 180); arp(t + 0.8, [392, 494, 587, 784], 0.1, 'triangle', 0.18, 0.5); },
  buy: (t) => arp(t, [660, 880], 0.07, 'square', 0.12, 0.15),
  deny: (t) => arp(t, [180, 140], 0.1, 'square', 0.12, 0.15),
  repair: (t) => { noise(t, 0.07, 0.5, 'bandpass', 700, 400, 2); tone(t, 0.08, 0.3, 'sine', 220, 120); },
  plank_break: (t) => { noise(t, 0.2, 0.5, 'bandpass', 1100, 300, 1.5); },
  powerup_spawn: (t) => arp(t, [784, 988, 1175], 0.08, 'sine', 0.14, 0.4),
  powerup_maxammo: (t) => arp(t, [392, 523, 659, 784, 1047], 0.09, 'triangle', 0.2, 0.5),
  powerup_instakill: (t) => { arp(t, [220, 220, 330], 0.14, 'sawtooth', 0.16, 0.4); tone(t + 0.4, 0.8, 0.2, 'square', 110, 55); },
  powerup_double: (t) => arp(t, [523, 784, 523, 784, 1047], 0.08, 'square', 0.1, 0.3),
  powerup_carpenter: (t) => { for (let i = 0; i < 4; i++) noise(t + i * 0.12, 0.06, 0.4, 'bandpass', 800, 500, 3); arp(t + 0.5, [523, 659], 0.1, 'triangle', 0.16, 0.4); },
  powerup_kaboom: (t) => { SYNTH.explosion(t); tone(t, 1.6, 0.5, 'sine', 60, 25); noise(t + 0.1, 1.6, 0.5, 'lowpass', 900, 60, 0.5); },
  upgrade: (t) => { for (let i = 0; i < 10; i++) tone(t + i * 0.2, 0.18, 0.12, 'square', 200 + i * 90, 400 + i * 120); noise(t, 2.2, 0.15, 'bandpass', 800, 5000, 8); arp(t + 2.2, [523, 784, 1047, 1568], 0.08, 'sawtooth', 0.14, 0.6); },
  game_over: (t) => { arp(t, [220, 207.6, 174.6, 146.8, 110], 0.5, 'sawtooth', 0.18, 1.4); tone(t, 4, 0.3, 'sine', 55, 41, null, 0.5); },
  ui: (t) => tone(t, 0.05, 0.12, 'square', 520, 380),
  stun: (t) => { tone(t, 0.6, 0.3, 'sine', 2400, 1800); noise(t, 0.2, 0.4, 'highpass', 3000, 6000, 1); },
};

// Play an event: a mapped pack clip when present, the synth otherwise.
export function sfxPlay(ev, vol) {
  if (!ac || ac.state !== 'running') return;
  const buf = pack.get(ev);
  if (buf) {
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = buf; g.gain.value = vol == null ? 1 : vol; s.connect(g); g.connect(sfx); s.start();
    return;
  }
  const fn = SYNTH[ev];
  if (!fn) return;
  if (vol != null && vol !== 1) {
    // scaled one-shots route through a temporary gain
    const g = ac.createGain(); g.gain.value = vol; g.connect(sfx);
    const prev = sfx; sfx = g; try { fn(ac.currentTime + 0.001); } finally { sfx = prev; }
    setTimeout(() => g.disconnect(), 5000);
  } else fn(ac.currentTime + 0.001);
}

// ---- music: dark drone for the menu, sparse ambience in game ----
export function musicPlay(kind) {
  if (!ac || musicKind === kind) return;
  musicStop();
  musicKind = kind;
  const out = ac.createGain(); out.gain.value = 0; out.connect(music);
  out.gain.linearRampToValueAtTime(1, ac.currentTime + 2);
  const nodes = [out];
  const buf = kind === 'menu' ? pack.get('menu_theme') : null;
  if (buf) {
    const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(out); s.start(); nodes.push(s);
  } else {
    const base = kind === 'menu' ? 55 : 41.2;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'menu' ? 420 : 240; lp.Q.value = 3; lp.connect(out);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 160; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(); nodes.push(lfo);
    [1, 1.005, 1.5, 2.01, kind === 'menu' ? 2.4 : 1.19].forEach((m, i) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = i < 2 ? 'sawtooth' : 'triangle';
      o.frequency.value = base * m; g.gain.value = i < 2 ? 0.16 : 0.08; o.connect(g); g.connect(lp); o.start(); nodes.push(o);
    });
    const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain();
    n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 300; nf.Q.value = 0.4; ng.gain.value = 0.05;
    n.connect(nf); nf.connect(ng); ng.connect(out); n.start(); nodes.push(n);
  }
  musicNodes = nodes;
}
export function musicStop() {
  if (!musicNodes) return;
  const nodes = musicNodes, out = nodes[0];
  musicNodes = null; musicKind = null;
  out.gain.cancelScheduledValues(ac.currentTime); out.gain.setValueAtTime(out.gain.value, ac.currentTime);
  out.gain.linearRampToValueAtTime(0, ac.currentTime + 0.6);
  setTimeout(() => { nodes.forEach((n) => { try { n.stop && n.stop(); } catch (e) { /* already stopped */ } n.disconnect(); }); }, 800);
}

// ---- local audio pack (IndexedDB) ----
function db() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('sin IndexedDB'));
    const r = indexedDB.open('zg_audio_pack', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('clips');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function dbOp(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('clips', mode), st = tx.objectStore('clips'), out = fn(st);
    tx.oncomplete = () => res(out && out.result); tx.onerror = () => rej(tx.error);
  });
}
export async function packLoadStored() {
  try {
    const keys = await dbOp('readonly', (st) => st.getAllKeys());
    for (const k of keys || []) {
      const v = await dbOp('readonly', (st) => st.get(k));
      if (v instanceof ArrayBuffer && PACK_EVENTS[k]) packRaw.set(k, v);
    }
  } catch (e) { /* storage unavailable: synth only */ }
  decodePack();
}
async function decodePack() {
  if (!ac) return;
  for (const [k, raw] of packRaw) {
    if (pack.has(k)) continue;
    try { pack.set(k, await ac.decodeAudioData(raw.slice(0))); } catch (e) { packRaw.delete(k); }
  }
}
export async function packSet(ev, arrayBuffer) {
  if (!PACK_EVENTS[ev]) throw new Error('Evento desconocido');
  audioInit();
  if (!ac) throw new Error('Audio no disponible');
  const buf = await ac.decodeAudioData(arrayBuffer.slice(0)); // throws on a file that is not audio
  pack.set(ev, buf); packRaw.set(ev, arrayBuffer);
  try { await dbOp('readwrite', (st) => st.put(arrayBuffer, ev)); } catch (e) { /* kept for this session only */ }
}
export async function packRemove(ev) {
  pack.delete(ev); packRaw.delete(ev);
  try { await dbOp('readwrite', (st) => st.delete(ev)); } catch (e) { /* nothing stored */ }
}
export const packHas = (ev) => packRaw.has(ev);
// Manifest: { "gun_m1911": "data:audio/mpeg;base64,...." , ... }
export async function packImportManifest(text) {
  const obj = JSON.parse(text);
  let ok = 0, bad = 0;
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (!PACK_EVENTS[k] || typeof v !== 'string' || !/^data:audio\/[\w.+-]+;base64,/.test(v)) { bad++; continue; }
    try {
      const bin = atob(v.slice(v.indexOf(',') + 1)), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      await packSet(k, u8.buffer); ok++;
    } catch (e) { bad++; }
  }
  return { ok, bad };
}
