// DOM heads-up display. Values are written only when they change.
import { G, $, el } from './ctx.js';
import { PERKS, POWERUPS, roundDisplay } from './rules.js';
import { perkIcon } from './textures.js';
import { teamCounts } from './bots.js';

const last = {}; let toastT = 0, icons = null;
function set(id, v) { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } }
function retrigger(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }

function drawTally(round) {
  const c = $('h-tally'), g = c.getContext('2d'), d = roundDisplay(round);
  g.clearRect(0, 0, c.width, c.height);
  if (d.type === 'number') {
    g.font = '130px Impact, "Arial Narrow", sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#e0261c'; g.shadowColor = '#ff2a10'; g.shadowBlur = 22;
    g.fillText(String(d.value), 8, 78); return;
  }
  // chalk strokes: four uprights and a diagonal for the fifth
  g.lineCap = 'round'; g.strokeStyle = '#ece6d8'; g.shadowColor = '#c8201a'; g.shadowBlur = 10;
  const stroke = (x1, y1, x2, y2) => { for (let k = 0; k < 3; k++) { g.lineWidth = 9 - k * 2.5; g.globalAlpha = 0.55 + k * 0.2; g.beginPath(); g.moveTo(x1 + k, y1); g.quadraticCurveTo((x1 + x2) / 2 + (k - 1) * 4, (y1 + y2) / 2, x2 - k, y2); g.stroke(); } };
  for (let i = 0; i < Math.min(4, d.marks); i++) stroke(26 + i * 44 + (i % 2) * 5, 16 + (i % 2) * 6, 22 + i * 44, 130 - (i % 2) * 5);
  if (d.marks >= 5) stroke(4, 104, 190, 34);
  g.globalAlpha = 1;
}

export const hud = {
  reset() {
    for (const k in last) delete last[k];
    $('h-perks').innerHTML = ''; $('h-pops').innerHTML = ''; $('h-timers').innerHTML = ''; $('h-center').textContent = ''; $('h-toast').classList.remove('show');
    $('h-banner').classList.remove('show'); $('h-intro').classList.remove('show'); $('h-prompt').classList.add('hidden'); $('h-vig').style.opacity = 0;
    $('h-grief').classList.toggle('hidden', G.game.mode !== 'grief');
    drawTally(1); $('h-round').style.opacity = 0;
  },
  popup(text, cls) {
    const box = $('h-pops'); if (box.childElementCount > 10) box.firstChild.remove();
    const e = el('div', 'pop ' + (cls || ''), text), a = Math.PI * (0.55 + Math.random() * 0.7);
    e.style.setProperty('--dx', Math.cos(a) * 9 + 'vmin'); e.style.setProperty('--dy', -Math.abs(Math.sin(a)) * 9 - 3 + 'vmin');
    box.appendChild(e); setTimeout(() => e.remove(), 1000);
  },
  toast(text) { const e = $('h-toast'); e.textContent = text; e.classList.add('show'); toastT = 2.2; },
  banner(text, color) { const e = $('h-banner'); e.textContent = text; e.style.color = color || '#fff'; retrigger(e, 'show'); },
  center(text) { set('h-center', text); },
  hitmarker(kill) { const e = $('h-hit'); e.classList.toggle('kill', !!kill); retrigger(e, 'show'); },
  hurt() { G.player.hurtFlash = 1; },
  flash(color) { const e = $('h-flash'); e.style.background = color; retrigger(e, 'show'); },
  roundIntro(n) { drawTally(n); $('h-round').style.opacity = 1; const e = $('h-intro'); e.textContent = 'Ronda ' + n; retrigger(e, 'show'); },
  perksChanged() {
    if (!icons) { icons = {}; for (const id in PERKS) icons[id] = perkIcon(PERKS[id].color, PERKS[id].name[0]); }
    const box = $('h-perks'), have = [...G.player.perks];
    [...box.children].forEach((c) => { if (!have.includes(c.dataset.id)) c.remove(); });
    for (const id of have) if (!box.querySelector(`[data-id=${id}]`)) { const i = el('img'); i.src = icons[id]; i.alt = PERKS[id].name; i.dataset.id = id; box.appendChild(i); }
  },
  prompt(text) {
    const e = $('h-prompt');
    if (last.prompt === text) return; last.prompt = text;
    e.classList.toggle('hidden', !text); if (text) e.textContent = text;
  },
  update(dt) {
    const p = G.player, g = G.game, w = p.weapons[p.cur];
    set('h-points', String(g.points)); set('h-weapon', w.name); set('h-mag', String(w.mag)); set('h-res', String(w.reserve));
    set('h-frag', '●'.repeat(p.grenades) || '—'); set('h-stun', '◆'.repeat(p.tacticals) || '—');
    const low = w.mag <= Math.max(1, w.stats.mag * 0.25); if (last.low !== low) { last.low = low; $('h-ammo').classList.toggle('low', low); }
    // crosshair opens with movement and recoil, hides when aiming
    const cross = $('h-cross'), gap = (0.7 + p.speed * 0.16 + p.kick * 14 + w.stats.spread * 30).toFixed(1);
    if (last.gap !== gap) { last.gap = gap; cross.style.setProperty('--gap', `calc(var(--u)*${gap})`); }
    const op = p.down ? 0 : p.ads > 0.6 && !w.stats.dual ? 0 : 1; if (last.cop !== op) { last.cop = op; cross.style.opacity = op; }
    p.hurtFlash = Math.max(0, (p.hurtFlash || 0) - dt * 1.5);
    const vig = Math.min(1, (1 - p.hp / p.maxHp) * 0.9 + p.hurtFlash * 0.5 + (p.down ? 0.6 : 0)).toFixed(2);
    if (last.vig !== vig) { last.vig = vig; $('h-vig').style.opacity = vig; }
    let timers = '';
    if (g.insta > 0) timers += `<span style="color:${POWERUPS.instakill.color}">BAJA INSTANTÁNEA ${Math.ceil(g.insta)}</span>`;
    if (g.double > 0) timers += `<span style="color:${POWERUPS.double.color}">PUNTOS DOBLES ${Math.ceil(g.double)}</span>`;
    if (last.timers !== timers) { last.timers = timers; $('h-timers').innerHTML = timers; }
    if (g.mode === 'grief') { const [a, r] = teamCounts(), t = `TU ESCUADRA ${a}/4 · RIVALES ${r}/4`; set('h-grief', t); }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('h-toast').classList.remove('show'); }
  },
};
