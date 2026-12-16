import { G } from './ctx.js';

const KEY = 'zg_settings_v1';
export const VIDEO_DEFAULTS = { preset: 'auto', scale: 0, fit: 'auto', fitPct: 90, customW: 1280, customH: 720 };
export const TOUCH_DEFAULT_LAYOUT = {
  move: { x: 13, y: 72 }, look: { x: 66, y: 74 },
  fire: { x: 89, y: 60 }, ads: { x: 89, y: 86 }, reload: { x: 79, y: 40 }, interact: { x: 50, y: 52 },
  knife: { x: 78, y: 90 }, swap: { x: 91, y: 30 }, grenade: { x: 66, y: 38 }, tactical: { x: 57, y: 38 }, pause: { x: 95, y: 8 },
};
export const DEFAULTS = {
  video: { ...VIDEO_DEFAULTS },
  quality: 'auto', // auto | low | medium | high
  fov: 75,
  sensMouse: 1, sensPad: 1, sensTouch: 1,
  volMaster: 0.8, volSfx: 0.9, volMusic: 0.6,
  touchMode: 'auto', // auto | on | off
  touchScale: 100, touchOpacity: 100,
  touchLayout: JSON.parse(JSON.stringify(TOUCH_DEFAULT_LAYOUT)),
};

export function loadSettings() {
  let s = JSON.parse(JSON.stringify(DEFAULTS));
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') {
      s = { ...s, ...raw, video: { ...s.video, ...(raw.video || {}) }, touchLayout: { ...s.touchLayout, ...(raw.touchLayout || {}) } };
    }
  } catch (e) { /* corrupted or unavailable storage: keep defaults */ }
  G.settings = s;
  return s;
}
export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(G.settings)); } catch (e) { /* private mode */ }
}

export const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));

// Resolved quality: what "auto" means on this device.
export function quality() {
  const q = G.settings.quality;
  if (q !== 'auto') return q;
  if (isMobile()) return (navigator.deviceMemory || 4) <= 3 ? 'low' : 'medium';
  return 'high';
}
// lights: warm point lights beyond the lava glow; bump: relief on walls and floors
export const QUALITY = {
  low: { dpr: 1, shadows: false, shadowMap: 0, embers: 60, lights: 0, bump: false },
  medium: { dpr: 1.5, shadows: false, shadowMap: 0, embers: 180, lights: 2, bump: false },
  high: { dpr: 2, shadows: true, shadowMap: 2048, embers: 360, lights: 5, bump: true },
};
