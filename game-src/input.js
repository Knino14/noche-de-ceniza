// One input state fed by mouse+keyboard, gamepad and touch; the last device used wins.
import { G, $, clamp, el } from './ctx.js';
import { saveSettings, TOUCH_DEFAULT_LAYOUT, isMobile } from './settings.js';

export const I = {
  mx: 0, my: 0, lookX: 0, lookY: 0, rateX: 0, rateY: 0,
  fire: false, ads: false, sprint: false, interactHeld: false,
  pressed: new Set(), source: 'kbm',
};
const keys = new Set();
const mouse = { fire: false, ads: false, latch: false };
const touch = { mx: 0, my: 0, rx: 0, ry: 0, fire: false, ads: false, interact: false, latch: false };
const pad = { prev: [], navT: 0 };
let onSource = () => {};

export function press(a) { I.pressed.add(a); }
export function took(a) { if (I.pressed.has(a)) { I.pressed.delete(a); return true; } return false; }
function setSource(s) { if (I.source !== s) { I.source = s; refreshTouchVisibility(); onSource(s); } }
const playing = () => G.state === 'playing' && G.time > G.inputLockUntil;

export function initInput(cb) {
  onSource = cb || onSource;
  const canvas = G.renderer.domElement;
  addEventListener('keydown', (e) => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (G.state === 'playing' || G.state === 'paused') { if (['Space', 'Tab', 'KeyF', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); }
    if (e.repeat) return;
    keys.add(e.code); setSource('kbm');
    const map = { KeyR: 'reload', KeyF: 'interact', KeyV: 'knife', KeyE: 'knife', Digit1: 'swap1', Digit2: 'swap2', KeyG: 'grenade', KeyQ: 'tactical', KeyP: 'pause', Escape: 'pause' };
    if (map[e.code]) press(map[e.code]);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); mouse.fire = mouse.ads = false; if (G.state === 'playing') press('pause'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'playing') press('pause'); });
  canvas.addEventListener('mousedown', (e) => {
    if (!playing()) return;
    setSource('kbm');
    if (!G.noLock && document.pointerLockElement !== canvas) { lockPointer(); return; }
    if (e.button === 0) { mouse.fire = true; mouse.latch = true; } if (e.button === 2) mouse.ads = true;
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.ads = false; });
  addEventListener('contextmenu', (e) => { if (G.state === 'playing') e.preventDefault(); });
  addEventListener('mousemove', (e) => {
    if (!playing()) return;
    if (document.pointerLockElement === canvas || (G.noLock && I.source === 'kbm')) {
      const k = 0.0022 * G.settings.sensMouse;
      I.lookX += clamp(e.movementX || 0, -200, 200) * k; I.lookY += clamp(e.movementY || 0, -200, 200) * k;
    }
  });
  addEventListener('wheel', (e) => { if (playing() && Math.abs(e.deltaY) > 20) press('swap'); }, { passive: true });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) { lockFails = 0; G.noLock = false; }
    else if (G.state === 'playing' && I.source === 'kbm' && !G.noLock) press('pause');
  });
  // one failure can be the browser's cooldown after Esc; repeated failures mean locking is not allowed here
  document.addEventListener('pointerlockerror', lockFailed);
  addEventListener('gamepadconnected', () => {});
  buildTouch();
}
export function lockPointer() {
  if (I.source !== 'kbm' || G.noLock) return;
  const c = G.renderer.domElement;
  if (!c.requestPointerLock) { G.noLock = true; return; }
  try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { lockFailed(); }
}
let lockFails = 0;
function lockFailed() { if (++lockFails >= 2) G.noLock = true; }
export function unlockPointer() { if (document.pointerLockElement) document.exitPointerLock(); }

function dz(v, d) { const a = Math.abs(v); return a < d ? 0 : Math.sign(v) * (a - d) / (1 - d); }

// Called every frame: merges devices into I.
export function pollInput(dt) {
  // gamepad
  let gp = null;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) if (p && p.connected && p.buttons.length >= 10) { gp = p; break; }
  let gmx = 0, gmy = 0, grx = 0, gry = 0, gfire = false, gads = false, gsprint = false, gint = false;
  if (gp) {
    const b = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.4));
    gmx = dz(gp.axes[0] || 0, 0.18); gmy = -dz(gp.axes[1] || 0, 0.18); grx = dz(gp.axes[2] || 0, 0.14); gry = dz(gp.axes[3] || 0, 0.14);
    gfire = b(7); gads = b(6); gsprint = b(10); gint = b(2);
    const edges = { 2: 'reloadOrInteract', 3: 'swap', 11: 'knife', 5: 'grenade', 4: 'tactical', 9: 'pause', 0: 'ok', 1: 'back', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
    let any = Math.abs(gmx) + Math.abs(gmy) + Math.abs(grx) + Math.abs(gry) > 0.3;
    for (const k in edges) { const now = b(+k); if (now && !pad.prev[k]) { press(edges[k]); any = true; } pad.prev[k] = now; }
    if (any || gfire || gads) setSource('pad');
    if (G.state !== 'playing') padMenu(gmx, gmy, dt);
  }
  // keyboard
  let kx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), ky = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  if (kx && ky) { kx *= 0.7071; ky *= 0.7071; }
  if (I.source === 'kbm') {
    I.mx = kx; I.my = ky; I.fire = mouse.fire || mouse.latch; I.ads = mouse.ads; I.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight'); I.interactHeld = keys.has('KeyF'); I.rateX = I.rateY = 0;
  } else if (I.source === 'pad') {
    I.mx = gmx; I.my = gmy; I.fire = gfire; I.ads = gads; I.sprint = gsprint || Math.hypot(gmx, gmy) > 0.97; I.interactHeld = gint;
    const s = 2.9 * G.settings.sensPad; I.rateX = Math.sign(grx) * grx * grx * s; I.rateY = Math.sign(gry) * gry * gry * s * 0.7;
  } else {
    I.mx = touch.mx; I.my = touch.my; I.fire = touch.fire || touch.latch; I.ads = touch.ads; I.sprint = Math.hypot(touch.mx, touch.my) > 0.92; I.interactHeld = touch.interact;
    const s = 2.6 * G.settings.sensTouch; I.rateX = touch.rx * s; I.rateY = touch.ry * s * 0.7;
  }
  // a press shorter than one frame still counts as one shot
  mouse.latch = touch.latch = false;
  if (!playing()) { I.lookX = I.lookY = 0; I.fire = false; mouse.fire = false; }
}

// Minimal gamepad navigation for menus: d-pad or stick moves focus, A activates, B goes back.
function padMenu(mx, my, dt) {
  pad.navT -= dt;
  const scr = document.querySelector('.screen.active'); if (!scr) return;
  const items = [...scr.querySelectorAll('button, input, select')].filter((e) => e.offsetParent !== null && !e.disabled);
  if (!items.length) return;
  let idx = items.indexOf(document.activeElement), step = 0, side = 0;
  if (took('up')) step = -1; if (took('down')) step = 1; if (took('left')) side = -1; if (took('right')) side = 1;
  if (pad.navT <= 0) { if (my > 0.6) step = -1; else if (my < -0.6) step = 1; else if (mx > 0.6) side = 1; else if (mx < -0.6) side = -1; if (step || side) pad.navT = 0.22; }
  const cur = items[idx];
  if (side && cur && (cur.type === 'range' || cur.tagName === 'SELECT')) {
    if (cur.type === 'range') { cur.value = +cur.value + side * (+cur.step || 1); cur.dispatchEvent(new Event('input', { bubbles: true })); }
    else { cur.selectedIndex = clamp(cur.selectedIndex + side, 0, cur.options.length - 1); cur.dispatchEvent(new Event('change', { bubbles: true })); }
  } else if (side) step = side;
  if (step) { idx = idx < 0 ? 0 : (idx + step + items.length) % items.length; items[idx].focus(); items[idx].scrollIntoView({ block: 'nearest' }); }
  if (took('ok') && G.time > G.inputLockUntil) { const t = document.activeElement; if (t && items.includes(t)) t.click(); else items[0].focus(); }
  if (took('back')) { const b = scr.querySelector('[data-back]'); if (b) b.click(); }
}

// ---- touch controls ----
const TOUCH_DEFS = {
  move: { label: '', stick: true }, look: { label: '', stick: true },
  fire: { label: 'FUEGO', size: 84 }, ads: { label: 'MIRA', size: 62 }, reload: { label: 'RECARGA', size: 56 }, interact: { label: 'USAR', size: 60 },
  knife: { label: 'CUCHILLO', size: 54 }, swap: { label: 'CAMBIO', size: 54 }, grenade: { label: 'GRANADA', size: 54 }, tactical: { label: 'ATURD.', size: 50 }, pause: { label: 'II', size: 44 },
};
const tEls = {};
function buildTouch() {
  const root = $('touch');
  for (const id in TOUCH_DEFS) {
    const d = TOUCH_DEFS[id], e = el('div', 'tc ' + (d.stick ? 'tc-stick' : 'tc-btn'), d.stick ? '<i></i>' : `<span>${d.label}</span>`);
    e.dataset.id = id; const size = d.stick ? 132 : d.size; e.style.width = e.style.height = size + 'px';
    root.appendChild(e); tEls[id] = e;
    if (d.stick) bindStick(e, id); else bindButton(e, id);
  }
  // free look: drag anywhere on the right side that is not a control
  const canvas = G.renderer.domElement; let lookId = null, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    setSource('touch'); if (!playing() || lookId !== null) return;
    lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    const k = 0.0052 * G.settings.sensTouch; I.lookX += (e.clientX - lx) * k; I.lookY += (e.clientY - ly) * k; lx = e.clientX; ly = e.clientY;
  });
  const end = (e) => { if (e.pointerId === lookId) lookId = null; };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  addEventListener('touchstart', () => setSource('touch'), { passive: true });
  applyTouchLayout(); refreshTouchVisibility();
}
function editing() { return G.state === 'editor'; }
function dragEdit(e, id) {
  const elx = tEls[id], fr = $('frame').getBoundingClientRect();
  elx.setPointerCapture(e.pointerId);
  const mv = (ev) => {
    const L = G.settings.touchLayout[id];
    L.x = clamp(((ev.clientX - fr.left) / fr.width) * 100, 3, 97); L.y = clamp(((ev.clientY - fr.top) / fr.height) * 100, 4, 96);
    applyTouchLayout();
  };
  const up = () => { elx.removeEventListener('pointermove', mv); elx.removeEventListener('pointerup', up); elx.removeEventListener('pointercancel', up); saveSettings(); };
  elx.addEventListener('pointermove', mv); elx.addEventListener('pointerup', up); elx.addEventListener('pointercancel', up);
}
function bindStick(e, id) {
  const knob = e.firstChild; let pid = null;
  const set = (x, y) => {
    knob.style.transform = `translate(${x * 38}px, ${y * 38}px)`;
    if (id === 'move') { touch.mx = x; touch.my = -y; } else { touch.rx = x * Math.abs(x); touch.ry = y * Math.abs(y); }
  };
  const upd = (ev) => {
    const r = e.getBoundingClientRect(), half = r.width / 2;
    let x = (ev.clientX - (r.left + half)) / (half * 0.75), y = (ev.clientY - (r.top + half)) / (half * 0.75);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    set(x, y);
  };
  e.addEventListener('pointerdown', (ev) => {
    ev.preventDefault(); if (editing()) return dragEdit(ev, id);
    setSource('touch'); pid = ev.pointerId; e.setPointerCapture(pid); upd(ev);
  });
  e.addEventListener('pointermove', (ev) => { if (ev.pointerId === pid && !editing()) upd(ev); });
  const end = (ev) => { if (ev.pointerId === pid) { pid = null; set(0, 0); } };
  e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
}
function bindButton(e, id) {
  let pid = null, lx = 0, ly = 0;
  e.addEventListener('pointerdown', (ev) => {
    ev.preventDefault(); if (editing()) return dragEdit(ev, id);
    setSource('touch'); pid = ev.pointerId; e.setPointerCapture(pid); e.classList.add('on'); lx = ev.clientX; ly = ev.clientY;
    if (id === 'fire') { touch.fire = true; touch.latch = true; }
    else if (id === 'ads') { touch.ads = !touch.ads; e.classList.toggle('held', touch.ads); }
    else if (id === 'interact') { touch.interact = true; press('interact'); }
    else press(id);
  });
  e.addEventListener('pointermove', (ev) => {
    if (ev.pointerId !== pid || id !== 'fire' || editing()) return;
    const k = 0.0052 * G.settings.sensTouch; I.lookX += (ev.clientX - lx) * k; I.lookY += (ev.clientY - ly) * k; lx = ev.clientX; ly = ev.clientY;
  });
  const end = (ev) => {
    if (ev.pointerId !== pid) return; pid = null; e.classList.remove('on');
    if (id === 'fire') touch.fire = false; if (id === 'interact') touch.interact = false;
  };
  e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
}
export function applyTouchLayout() {
  const s = G.settings, sc = s.touchScale / 100;
  for (const id in tEls) {
    const L = s.touchLayout[id] || TOUCH_DEFAULT_LAYOUT[id], e = tEls[id];
    e.style.left = L.x + '%'; e.style.top = L.y + '%'; e.style.transform = `translate(-50%,-50%) scale(${sc})`;
  }
  $('touch').style.setProperty('--tc-op', Math.min(1, 0.6 * s.touchOpacity / 100));
}
export function resetTouchLayout() {
  G.settings.touchLayout = JSON.parse(JSON.stringify(TOUCH_DEFAULT_LAYOUT)); G.settings.touchScale = 100; G.settings.touchOpacity = 100;
  saveSettings(); applyTouchLayout();
}
export function touchActive() {
  const m = G.settings.touchMode;
  return m === 'on' || (m === 'auto' && (I.source === 'touch' || (isMobile() && I.source !== 'pad')));
}
export function refreshTouchVisibility() {
  const root = $('touch'); if (!root) return;
  const show = G.state === 'editor' || (touchActive() && (G.state === 'playing'));
  root.classList.toggle('show', show); root.classList.toggle('editing', G.state === 'editor');
  document.body.classList.toggle('touch-on', touchActive());
  if (!touchActive()) { touch.mx = touch.my = touch.rx = touch.ry = 0; touch.fire = touch.ads = touch.interact = false; }
}
export function resetHeldInput() {
  keys.clear(); mouse.fire = mouse.ads = false; touch.fire = false; touch.interact = false; touch.ads = false; I.pressed.clear(); I.lookX = I.lookY = 0;
  if (tEls.ads) tEls.ads.classList.remove('held');
}
