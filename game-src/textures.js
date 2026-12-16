// Every texture is drawn on a canvas at startup: no image files.
import * as THREE from 'three';

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function speckle(g, w, h, n, colors, min, max) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(Math.random() * colors.length) | 0];
    g.globalAlpha = 0.15 + Math.random() * 0.5;
    const s = min + Math.random() * (max - min);
    g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
  g.globalAlpha = 1;
}
function cracks(g, w, h, n, color, lw) {
  g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = Math.random() * w, y = Math.random() * h;
    g.beginPath(); g.moveTo(x, y);
    const steps = 6 + ((Math.random() * 10) | 0); let a = Math.random() * 6.28;
    for (let s = 0; s < steps; s++) { a += (Math.random() - 0.5) * 1.3; x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); }
    g.stroke();
  }
}
function tex(c, rx, ry) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry || rx); }
  t.anisotropy = 4;
  return t;
}

const DRAW = {
  concrete(g, w, h) {
    g.fillStyle = '#6b6862'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2600, ['#7d7a73', '#55524d', '#8a867d', '#403e3a'], 1, 4);
    speckle(g, w, h, 30, ['#2c2a27'], 10, 40);
    cracks(g, w, h, 7, 'rgba(20,18,16,.8)', 1.5);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  },
  asphalt(g, w, h) {
    g.fillStyle = '#4a4a4d'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 4000, ['#5a5a5e', '#38383b', '#68686b', '#2c2c2e'], 1, 3);
    cracks(g, w, h, 5, 'rgba(8,8,8,.9)', 2);
    cracks(g, w, h, 2, 'rgba(255,110,20,.55)', 2.5);
    speckle(g, w, h, 20, ['#151414'], 12, 46);
  },
  dirt(g, w, h) {
    g.fillStyle = '#4a3b28'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3500, ['#5c4a32', '#3a2e1f', '#66553b', '#2b2217', '#4f5230'], 1, 5);
    speckle(g, w, h, 40, ['#231c13'], 8, 30);
    cracks(g, w, h, 3, 'rgba(255,100,20,.4)', 2);
  },
  wood(g, w, h) {
    g.fillStyle = '#3b2a1c'; g.fillRect(0, 0, w, h);
    const pw = w / 4;
    for (let p = 0; p < 4; p++) {
      g.fillStyle = ['#4a3423', '#3a2819', '#523a27', '#33231a'][p]; g.fillRect(p * pw + 1, 0, pw - 2, h);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
      for (let i = 0; i < 9; i++) { const x = p * pw + Math.random() * pw; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); g.stroke(); }
    }
    // charring
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 50, gr = g.createRadialGradient(x, y, 2, x, y, r);
      gr.addColorStop(0, 'rgba(5,4,3,.85)'); gr.addColorStop(1, 'rgba(5,4,3,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    speckle(g, w, h, 60, ['#ff7a20', '#ffb040'], 1, 2);
  },
  brick(g, w, h) {
    g.fillStyle = '#2a2320'; g.fillRect(0, 0, w, h);
    const bh = h / 8, bw = w / 4;
    for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
      const x = c * bw + (r % 2 ? bw / 2 : 0);
      g.fillStyle = ['#6d3a2c', '#5e3226', '#7a4433', '#54291f', '#4a3a34'][(Math.random() * 5) | 0];
      g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
    }
    speckle(g, w, h, 1500, ['#201a17', '#8a5a48', '#141110'], 1, 3);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(0.4, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  },
  metal(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#565d63'); gr.addColorStop(0.5, '#3a4045'); gr.addColorStop(1, '#4c5258');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.06)';
    for (let i = 0; i < 120; i++) { const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (Math.random() - 0.5) * 6); g.stroke(); }
    speckle(g, w, h, 500, ['#6b3d1f', '#52301a', '#22262a'], 2, 9);
    g.fillStyle = '#23272b';
    for (let x = 12; x < w; x += w / 4) for (let y = 12; y < h; y += h / 4) { g.beginPath(); g.arc(x, y, 4, 0, 6.3); g.fill(); }
  },
  siding(g, w, h) {
    g.fillStyle = '#5a5648'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += h / 8) { g.fillStyle = ['#666151', '#514d40', '#5d594a'][(Math.random() * 3) | 0]; g.fillRect(0, y, w, h / 8 - 2); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, y + h / 8 - 2, w, 2); }
    speckle(g, w, h, 900, ['#3a372e', '#77715f', '#201e19'], 1, 4);
    const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(10,8,6,.7)'); gr.addColorStop(0.35, 'rgba(10,8,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  },
  barn(g, w, h) {
    DRAW.wood(g, w, h);
    g.fillStyle = 'rgba(140,30,22,.55)'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 500, ['#1c0d0a', '#a03a2c'], 2, 6);
  },
  lava(g, w, h) {
    g.fillStyle = '#1a0a04'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 14 + Math.random() * 44, gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(255,220,90,.95)'); gr.addColorStop(0.35, 'rgba(255,110,10,.8)'); gr.addColorStop(1, 'rgba(120,20,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    cracks(g, w, h, 16, 'rgba(20,8,4,.95)', 7);
    speckle(g, w, h, 400, ['#120602', '#2a0e05'], 4, 14);
    cracks(g, w, h, 10, 'rgba(255,200,80,.8)', 1.5);
  },
  bus(g, w, h) {
    g.fillStyle = '#7c8a94'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#39566e'; g.fillRect(0, h * 0.62, w, h * 0.1);
    g.fillStyle = '#0c1014';
    for (let i = 0; i < 6; i++) g.fillRect(10 + i * (w / 6), h * 0.14, w / 6 - 14, h * 0.34);
    g.fillStyle = 'rgba(255,170,60,.25)'; for (let i = 0; i < 6; i += 2) g.fillRect(10 + i * (w / 6), h * 0.14, w / 6 - 14, h * 0.34);
    speckle(g, w, h, 900, ['#4a2d1a', '#22272b', '#96a2ab'], 2, 7);
    g.fillStyle = '#101214'; g.fillRect(0, h * 0.9, w, h * 0.1);
  },
  circuit(g, w, h) {
    g.fillStyle = '#05060c'; g.fillRect(0, 0, w, h);
    g.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = ['#38e8ff', '#b050ff', '#ff40c0', '#40ffb0'][i % 4];
      let x = ((Math.random() * 8) | 0) * (w / 8), y = ((Math.random() * 8) | 0) * (h / 8);
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 4; s++) { if (Math.random() < 0.5) x += (w / 8) * (Math.random() < 0.5 ? -1 : 1); else y += (h / 8) * (Math.random() < 0.5 ? -1 : 1); g.lineTo(x, y); }
      g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(x, y, 4, 0, 6.3); g.fill();
    }
  },
  zskin(g, w, h) {
    g.fillStyle = '#6f7a5c'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 500, ['#58634a', '#8a9370', '#3d2a22', '#4b1612'], 2, 7);
    speckle(g, w, h, 14, ['#3a0a08'], 8, 20);
  },
  zcloth(g, w, h) {
    g.fillStyle = '#3d3a36'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 600, ['#4d4943', '#2a2826', '#5a4334', '#35100c'], 2, 8);
    speckle(g, w, h, 10, ['#4a0c08'], 10, 26);
  },
};

const cache = {};
export function T(name, rx, ry) {
  const key = name + '|' + (rx || 0) + '|' + (ry || 0);
  if (cache[key]) return cache[key];
  const size = name === 'lava' || name === 'asphalt' || name === 'dirt' || name === 'concrete' ? 512 : 256;
  const [c, g] = cv(size, size);
  DRAW[name](g, size, size);
  return (cache[key] = tex(c, rx, ry));
}

export function glowTexture(inner, outer) {
  const [c, g] = cv(64, 64), gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return tex(c);
}
export function bloodTexture() {
  const [c, g] = cv(128, 128);
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * 6.28, d = Math.random() * 38, r = 5 + Math.random() * 20;
    g.fillStyle = `rgba(${90 + Math.random() * 50},${4 + Math.random() * 8},4,${0.6 + Math.random() * 0.4})`;
    g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, 6.3); g.fill();
  }
  for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, d = 40 + Math.random() * 22; g.fillStyle = 'rgba(110,8,6,.8)'; g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + Math.random() * 3, 0, 6.3); g.fill(); }
  return tex(c);
}
// Text sign painted like chalk or a painted panel.
export function signTexture(lines, opt) {
  opt = opt || {};
  const [c, g] = cv(256, 128);
  if (opt.bg) { g.fillStyle = opt.bg; g.fillRect(0, 0, 256, 128); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = opt.color || '#e8e4d8'; g.shadowColor = opt.glow || 'transparent'; g.shadowBlur = opt.glow ? 14 : 0;
  lines.forEach((l, i) => {
    let size = i === 0 ? 40 : 28;
    g.font = `bold ${size}px Impact, "Arial Narrow", sans-serif`;
    while (g.measureText(l).width > 240 && size > 12) { size -= 2; g.font = `bold ${size}px Impact, "Arial Narrow", sans-serif`; }
    g.fillText(l, 128, lines.length === 1 ? 64 : 40 + i * 48);
  });
  if (opt.chalk) { g.globalCompositeOperation = 'destination-out'; speckle(g, 256, 128, 900, ['#000'], 1, 3); }
  return tex(c);
}
// Chalk outline of a gun for wall buys.
export function chalkGunTexture(shape) {
  const [c, g] = cv(256, 128);
  g.strokeStyle = '#eeeadc'; g.lineWidth = 5; g.lineJoin = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 6;
  g.beginPath();
  if (shape === 'shotgun') { g.rect(30, 50, 160, 12); g.rect(30, 62, 160, 10); g.moveTo(190, 56); g.lineTo(236, 70); g.lineTo(232, 92); g.lineTo(186, 74); }
  else if (shape === 'smg') { g.rect(50, 46, 130, 22); g.rect(20, 52, 30, 8); g.rect(110, 68, 16, 44); g.moveTo(160, 68); g.lineTo(172, 100); g.lineTo(186, 96); g.lineTo(178, 68); g.rect(180, 50, 50, 10); }
  else { g.rect(60, 48, 120, 18); g.rect(14, 53, 46, 7); g.rect(118, 66, 18, 30); g.moveTo(180, 48); g.lineTo(244, 54); g.lineTo(244, 84); g.lineTo(180, 66); }
  g.stroke();
  g.globalCompositeOperation = 'destination-out'; speckle(g, 256, 128, 700, ['#000'], 1, 3);
  return tex(c);
}
// Perk bottle icon as a data URL for the HUD badges.
export function perkIcon(color, letter) {
  const [c, g] = cv(64, 64);
  g.fillStyle = '#141414'; g.beginPath(); g.arc(32, 32, 31, 0, 6.3); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(32, 32, 27, 0, 6.3); g.fill();
  const gr = g.createLinearGradient(0, 0, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 27, 0, 6.3); g.fill();
  // bottle
  g.fillStyle = 'rgba(10,10,10,.85)';
  g.fillRect(28, 10, 8, 10); g.beginPath(); g.moveTo(28, 20); g.lineTo(22, 28); g.lineTo(22, 52); g.lineTo(42, 52); g.lineTo(42, 28); g.lineTo(36, 20); g.fill();
  g.fillStyle = '#f2ead8'; g.font = 'bold 18px Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 32, 41);
  return c.toDataURL();
}
export function appIcon() {
  const [c, g] = cv(180, 180);
  const gr = g.createRadialGradient(90, 120, 10, 90, 90, 130); gr.addColorStop(0, '#ff7a1a'); gr.addColorStop(0.5, '#5a1406'); gr.addColorStop(1, '#07090f');
  g.fillStyle = gr; g.fillRect(0, 0, 180, 180);
  g.fillStyle = '#0a0a0a'; g.font = 'bold 120px Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 90, 96);
  g.strokeStyle = '#ffb040'; g.lineWidth = 3; g.strokeText('Z', 90, 96);
  return c.toDataURL();
}
