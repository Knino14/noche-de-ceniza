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
// Fake relief: a light edge up-left and a dark edge down-right around a rectangle.
function bevel(g, x, y, w, h, a) {
  g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
  g.fillStyle = `rgba(0,0,0,${a * 2})`; g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h);
}
// Vertical streaks running down from random points: rust, soot, water marks.
function streaks(g, w, h, n, color, len) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h * 0.7, l = len * (0.4 + Math.random()), gr = g.createLinearGradient(0, y, 0, y + l);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + Math.random() * 5, l);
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
  // near-white micro-grime multiplied over vertex-coloured kit models
  grain(g, w, h) {
    g.fillStyle = '#e9e6e0'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 1800, ['#ffffff', '#cfcbc3', '#b9b4aa', '#f6f3ee'], 1, 3);
    speckle(g, w, h, 90, ['#8f8a80', '#a49d90'], 2, 6);
    g.strokeStyle = 'rgba(60,55,48,.22)'; g.lineWidth = 1;
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.28, l = 6 + Math.random() * 22; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    speckle(g, w, h, 14, ['#6e675c'], 6, 16);
  },
  concrete(g, w, h) {
    g.fillStyle = '#6b6862'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2600, ['#7d7a73', '#55524d', '#8a867d', '#403e3a'], 1, 4);
    // poured slabs with form seams and tie holes
    for (let y = 0; y < h; y += h / 2) for (let x = 0; x < w; x += w / 2) {
      bevel(g, x, y, w / 2, h / 2, 0.07);
      g.fillStyle = 'rgba(20,18,16,.6)'; for (const [ax, ay] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) { g.beginPath(); g.arc(x + ax * w / 2, y + ay * h / 2, 3, 0, 6.3); g.fill(); }
    }
    speckle(g, w, h, 30, ['#2c2a27'], 10, 40);
    streaks(g, w, h, 16, 'rgba(25,22,18,.45)', h * 0.4); streaks(g, w, h, 6, 'rgba(110,60,25,.4)', h * 0.3);
    cracks(g, w, h, 7, 'rgba(20,18,16,.8)', 1.5);
    speckle(g, w, h, 500, ['#a39d90'], 1, 2);
  },
  asphalt(g, w, h) {
    g.fillStyle = '#4a4a4d'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 4000, ['#5a5a5e', '#38383b', '#68686b', '#2c2c2e'], 1, 3);
    // tar patches and repair seams
    for (let i = 0; i < 2; i++) { g.fillStyle = 'rgba(28,28,30,.22)'; const pw = 40 + Math.random() * 90, ph = 30 + Math.random() * 70, x = Math.random() * w, y = Math.random() * h; g.fillRect(x, y, pw, ph); g.strokeStyle = 'rgba(10,10,10,.3)'; g.lineWidth = 2; g.strokeRect(x, y, pw, ph); }
    cracks(g, w, h, 5, 'rgba(8,8,8,.9)', 2);
    cracks(g, w, h, 5, 'rgba(120,120,125,.35)', 1);
    cracks(g, w, h, 2, 'rgba(255,110,20,.55)', 2.5);
    speckle(g, w, h, 5, ['#1c1b1b'], 10, 30);
    speckle(g, w, h, 700, ['#8a8478'], 1, 2);
  },
  dirt(g, w, h) {
    g.fillStyle = '#4a3b28'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3500, ['#5c4a32', '#3a2e1f', '#66553b', '#2b2217', '#4f5230'], 1, 5);
    speckle(g, w, h, 40, ['#231c13'], 8, 30);
    // pebbles with a lit side, dry straw
    for (let i = 0; i < 70; i++) { const x = Math.random() * w, y = Math.random() * h, r = 2 + Math.random() * 4; g.fillStyle = '#2a2219'; g.beginPath(); g.arc(x + 1, y + 1, r, 0, 6.3); g.fill(); g.fillStyle = '#7d705c'; g.beginPath(); g.arc(x, y, r * 0.8, 0, 6.3); g.fill(); }
    g.strokeStyle = 'rgba(190,160,80,.5)'; g.lineWidth = 1.5;
    for (let i = 0; i < 90; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); g.stroke(); }
    cracks(g, w, h, 3, 'rgba(255,100,20,.4)', 2);
  },
  wood(g, w, h) {
    g.fillStyle = '#241910'; g.fillRect(0, 0, w, h);
    const pw = w / 4;
    for (let p = 0; p < 4; p++) {
      g.fillStyle = ['#4a3423', '#3a2819', '#523a27', '#33231a'][p]; g.fillRect(p * pw + 1, 0, pw - 2, h);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
      for (let i = 0; i < 9; i++) { const x = p * pw + Math.random() * pw; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); g.stroke(); }
      // knots, bevelled edges and nail heads
      for (let i = 0; i < 2; i++) { const x = p * pw + pw * (0.3 + Math.random() * 0.4), y = Math.random() * h; g.strokeStyle = 'rgba(20,12,6,.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 5, 9, 0, 0, 6.3); g.stroke(); }
      bevel(g, p * pw + 1, 0, pw - 2, h, 0.08);
      for (const y of [h * 0.06, h * 0.94]) { g.fillStyle = '#15100b'; g.beginPath(); g.arc(p * pw + pw / 2, y, 3, 0, 6.3); g.fill(); g.fillStyle = 'rgba(200,190,170,.5)'; g.fillRect(p * pw + pw / 2 - 1, y - 1.5, 1.5, 1.5); }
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
      if (Math.random() < 0.04) continue; // a missing brick leaves a dark hole
      g.fillStyle = ['#6d3a2c', '#5e3226', '#7a4433', '#54291f', '#4a3a34'][(Math.random() * 5) | 0];
      g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
      bevel(g, x + 2, r * bh + 2, bw - 4, bh - 4, 0.1);
    }
    speckle(g, w, h, 1500, ['#201a17', '#8a5a48', '#141110'], 1, 3);
    streaks(g, w, h, 12, 'rgba(15,12,10,.5)', h * 0.5);
    speckle(g, w, h, 260, ['#b9ad9c'], 1, 3); // mortar dust and efflorescence
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,.4)'); gr.addColorStop(0.4, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  },
  metal(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#565d63'); gr.addColorStop(0.5, '#3a4045'); gr.addColorStop(1, '#4c5258');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.06)';
    for (let i = 0; i < 120; i++) { const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (Math.random() - 0.5) * 6); g.stroke(); }
    // riveted panels
    for (let x = 0; x < w; x += w / 2) for (let y = 0; y < h; y += h / 2) bevel(g, x, y, w / 2, h / 2, 0.09);
    speckle(g, w, h, 500, ['#6b3d1f', '#52301a', '#22262a'], 2, 9);
    streaks(g, w, h, 22, 'rgba(120,62,24,.6)', h * 0.35);
    g.fillStyle = '#23272b';
    for (let x = 12; x < w; x += w / 4) for (let y = 12; y < h; y += h / 4) { g.beginPath(); g.arc(x, y, 4, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x - 2, y - 3, 2, 2); g.fillStyle = '#23272b'; }
  },
  siding(g, w, h) {
    g.fillStyle = '#5a5648'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += h / 8) {
      g.fillStyle = ['#666151', '#514d40', '#5d594a'][(Math.random() * 3) | 0]; g.fillRect(0, y, w, h / 8 - 2);
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, y, w, 2);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y + h / 8 - 7, w, 5);
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, y + h / 8 - 2, w, 2);
    }
    // peeling paint shows grey wood underneath
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(58,50,40,.75)'; g.fillRect(Math.random() * w, ((Math.random() * 8) | 0) * (h / 8) + 3, 8 + Math.random() * 40, h / 8 - 10); }
    speckle(g, w, h, 900, ['#3a372e', '#77715f', '#201e19'], 1, 4);
    streaks(g, w, h, 10, 'rgba(20,18,14,.45)', h * 0.4);
    const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(10,8,6,.7)'); gr.addColorStop(0.35, 'rgba(10,8,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  },
  barn(g, w, h) {
    DRAW.wood(g, w, h);
    g.fillStyle = 'rgba(140,30,22,.55)'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 500, ['#1c0d0a', '#a03a2c'], 2, 6);
    streaks(g, w, h, 10, 'rgba(230,220,200,.18)', h * 0.3);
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

const cache = {}, bases = {};
export function T(name, rx, ry) {
  const key = name + '|' + (rx || 0) + '|' + (ry || 0);
  if (cache[key]) return cache[key];
  if (!bases[name]) {
    const size = name === 'lava' || name === 'asphalt' || name === 'dirt' || name === 'concrete' ? 512 : 256;
    const [c, g] = cv(size, size);
    DRAW[name](g, size, size);
    bases[name] = tex(c, 1, 1);
  }
  // clones share the canvas upload: one GPU texture per surface, any number of tilings
  const t = bases[name].clone(); t.repeat.set(rx || 1, ry || rx || 1); t.needsUpdate = true;
  return (cache[key] = t);
}

// Spiky muzzle flash.
export function flashTexture() {
  const [c, g] = cv(128, 128); g.translate(64, 64);
  const gr = g.createRadialGradient(0, 0, 1, 0, 0, 60); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,220,150,.9)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
  g.fillStyle = gr;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + Math.random() * 0.3, l = 34 + Math.random() * 28, wd = 0.16 + Math.random() * 0.12; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - wd) * l * 0.5, Math.sin(a - wd) * l * 0.5); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + wd) * l * 0.5, Math.sin(a + wd) * l * 0.5); g.fill(); }
  g.beginPath(); g.arc(0, 0, 20, 0, 6.3); g.fill();
  return tex(c);
}
// Night sky wrapped round the horizon: stars, a pale moon, an ember glow and a burnt ridge line.
export function skyTexture() {
  const W = 2048, H = 1024, [c, g] = cv(W, H), gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#04060d'); gr.addColorStop(0.36, '#0b1326'); gr.addColorStop(0.455, '#3a1c1c'); gr.addColorStop(0.495, '#c2561a'); gr.addColorStop(0.52, '#e87a22'); gr.addColorStop(0.6, '#30100a'); gr.addColorStop(1, '#120604');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 700; i++) { const y = Math.pow(Math.random(), 1.4) * H * 0.42; g.globalAlpha = (0.15 + Math.random() * 0.6) * (1 - y / (H * 0.45)); g.fillStyle = ['#ffffff', '#cfd8ff', '#ffe2c0'][i % 3]; const s = Math.random() < 0.06 ? 2 : 1; g.fillRect(Math.random() * W, y, s, s); }
  g.globalAlpha = 1;
  const mx = W * 0.62, my = H * 0.2, mg = g.createRadialGradient(mx, my, 8, mx, my, 140); mg.addColorStop(0, 'rgba(190,205,255,.55)'); mg.addColorStop(1, 'rgba(190,205,255,0)'); g.fillStyle = mg; g.fillRect(mx - 140, my - 140, 280, 280);
  g.fillStyle = '#dfe6ff'; g.beginPath(); g.arc(mx, my, 26, 0, 6.3); g.fill(); g.fillStyle = 'rgba(120,135,180,.5)'; g.beginPath(); g.arc(mx - 8, my - 6, 6, 0, 6.3); g.arc(mx + 10, my + 8, 4, 0, 6.3); g.fill();
  // smoke bands
  for (let i = 0; i < 14; i++) { const x = Math.random() * W, y = H * (0.3 + Math.random() * 0.17), r = 120 + Math.random() * 240, sg = g.createRadialGradient(x, y, 4, x, y, r); sg.addColorStop(0, 'rgba(18,12,12,.5)'); sg.addColorStop(1, 'rgba(18,12,12,0)'); g.fillStyle = sg; g.save(); g.translate(0, y); g.scale(1, 0.28); g.translate(0, -y); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  // two ridge layers, periodic so the seam does not show
  const ph = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
  [[0.468, 32, '#2a1410'], [0.486, 22, '#0c0706']].forEach(([base, amp, colr], li) => {
    g.fillStyle = colr; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) { const a = (x / W) * 6.283; const y = H * base - amp * (Math.sin(a * 3 + ph[0] + li) + 0.6 * Math.sin(a * 7 + ph[1]) + 0.35 * Math.sin(a * 17 + ph[2] + li * 2)) - ((x / 8 + li * 3) % 9 === 0 ? 16 : 0); g.lineTo(x, y); }
    g.lineTo(W, H); g.fill();
  });
  g.fillStyle = '#0c0706'; g.fillRect(0, H * 0.5, W, H * 0.5);
  const t = tex(c); t.wrapS = THREE.RepeatWrapping; return t;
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
