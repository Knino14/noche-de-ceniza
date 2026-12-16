// Display sizing: the game frame inside a dark letterbox, and the internal render resolution.
import { G, $, clamp } from './ctx.js';
import { quality, QUALITY } from './settings.js';

const dyn = { scale: 1, slow: 0, fast: 0 };
export const videoInfo = { w: 0, h: 0, cssW: 0, cssH: 0 };

export function applyVideo() {
  const v = G.settings.video, ww = window.innerWidth, wh = window.innerHeight, frame = $('frame');
  let cw = ww, ch = wh;
  if (v.fit === 'percent') { const k = clamp(v.fitPct, 50, 100) / 100; cw = Math.round(ww * k); ch = Math.round(wh * k); }
  else if (v.fit === 'custom') {
    const W = clamp(v.customW | 0, 320, 7680), H = clamp(v.customH | 0, 200, 4320), k = Math.min(1, ww / W, wh / H);
    cw = Math.round(W * k); ch = Math.round(H * k); // shrinks as a whole, so the aspect ratio never breaks
  }
  frame.style.width = cw + 'px'; frame.style.height = ch + 'px';
  frame.style.setProperty('--u', (Math.min(ch, cw * 0.62) / 100).toFixed(3) + 'px');
  if (!G.renderer) return;
  const dpr = window.devicePixelRatio || 1, auto = v.preset === 'auto';
  let pr = auto ? Math.min(dpr, QUALITY[quality()].dpr) : v.preset === 'native' ? dpr : Math.min(dpr, parseInt(v.preset, 10) / ch);
  pr *= v.scale ? clamp(v.scale, 35, 100) / 100 : auto ? dyn.scale : 1;
  const w = Math.max(160, Math.round(cw * pr)), h = Math.max(100, Math.round(ch * pr));
  if (w !== videoInfo.w || h !== videoInfo.h) G.renderer.setSize(w, h, false);
  videoInfo.w = w; videoInfo.h = h; videoInfo.cssW = cw; videoInfo.cssH = ch;
  G.camera.aspect = cw / ch; G.camera.updateProjectionMatrix();
  const info = $('video-info'); if (info) info.textContent = `Pantalla ${cw}×${ch} · Render ${w}×${h}`;
}
// Fully automatic mode trades resolution for frame rate while playing.
export function adaptVideo(dt) {
  const v = G.settings.video; if (v.preset !== 'auto' || v.scale) return;
  if (dt > 0.024) { dyn.slow += dt; dyn.fast = 0; } else if (dt < 0.0135) { dyn.fast += dt; dyn.slow = 0; } else { dyn.slow = Math.max(0, dyn.slow - dt); dyn.fast = 0; }
  if (dyn.slow > 1.5 && dyn.scale > 0.5) { dyn.scale = Math.max(0.5, dyn.scale - 0.1); dyn.slow = 0; applyVideo(); }
  else if (dyn.fast > 5 && dyn.scale < 1) { dyn.scale = Math.min(1, dyn.scale + 0.05); dyn.fast = 0; applyVideo(); }
}
