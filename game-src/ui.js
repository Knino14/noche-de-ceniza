// Menus, settings, touch-layout editor and screen transitions.
import { G, $, el } from './ctx.js';
import { MAPS } from './maps.js';
import { saveSettings, VIDEO_DEFAULTS, quality } from './settings.js';
import { applyVideo } from './video.js';
import { audioInit, applyVolumes, sfxPlay, musicPlay, PACK_EVENTS, packSet, packRemove, packHas, packImportManifest } from './audio.js';
import { applyTouchLayout, resetTouchLayout, refreshTouchVisibility, resetHeldInput } from './input.js';

const sel = { mode: 'survival', map: 'pueblo' };
let tab = 'video', settingsReturn = 'menu';
const TIPS = ['Repara las barricadas: cada tablón da puntos y te compra tiempo.', 'Los tiros a la cabeza valen más y matan antes.', 'La Caja Misteriosa puede darte un Lanzaplasma… o mudarse.', 'Mejora tu arma en la Forja por 5000 puntos.', 'Titán te deja aguantar más golpes. Cómprala pronto.', 'El cuchillo da más puntos, pero solo sirve en las primeras rondas.'];

export function show(name) {
  document.querySelectorAll('.screen.active').forEach((s) => s.classList.remove('active'));
  if (name) $('scr-' + name).classList.add('active');
  G.inputLockUntil = G.time + 0.35; resetHeldInput();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
export function setState(state, screen) {
  G.state = state; show(screen);
  $('hud').classList.toggle('hidden', !(state === 'playing' || state === 'paused'));
  refreshTouchVisibility();
}
function click(id, fn) {
  $(id).addEventListener('click', () => { if (G.time < G.inputLockUntil) return; audioInit(); sfxPlay('ui'); fn(); });
}

export function initUI(api) {
  // embers on the menu backdrops
  document.querySelectorAll('.embers').forEach((box) => {
    for (let i = 0; i < 26; i++) { const e = el('i'); e.style.left = Math.random() * 100 + '%'; e.style.animationDuration = 5 + Math.random() * 8 + 's'; e.style.animationDelay = -Math.random() * 12 + 's'; box.appendChild(e); }
  });
  for (const id in MAPS) {
    const b = el('button', 'card', `<b>${MAPS[id].name.toUpperCase()}</b>${MAPS[id].desc}`); b.dataset.map = id; $('maps').appendChild(b);
  }
  const refreshSel = () => {
    document.querySelectorAll('#modes .card').forEach((c) => c.classList.toggle('sel', c.dataset.mode === sel.mode));
    document.querySelectorAll('#maps .card').forEach((c) => c.classList.toggle('sel', c.dataset.map === sel.map));
  };
  $('modes').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c) { sel.mode = c.dataset.mode; sfxPlay('ui'); refreshSel(); } });
  $('maps').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c) { sel.map = c.dataset.map; sfxPlay('ui'); refreshSel(); } });
  refreshSel();

  click('b-play', () => setState('select', 'select'));
  click('b-settings', () => openSettings('menu'));
  click('b-sel-back', () => toMenu());
  click('b-start', () => api.start(sel.mode, sel.map));
  click('b-set-back', () => { saveSettings(); if (settingsReturn === 'pause') setState('paused', 'pause'); else toMenu(); });
  click('b-ed-done', () => { saveSettings(); G.state = 'settings'; show('settings'); refreshTouchVisibility(); renderSettings(); });
  click('b-resume', () => api.resume());
  click('b-pause-settings', () => openSettings('pause'));
  click('b-quit', () => api.quit());
  click('b-retry', () => api.start(G.game.mode, G.game.mapId));
  click('b-over-menu', () => api.quit());
  // first gesture anywhere unlocks audio
  addEventListener('pointerdown', () => { audioInit(); if (G.state === 'menu' || G.state === 'select' || G.state === 'settings') musicPlay('menu'); }, { passive: true });
  addEventListener('keydown', () => audioInit());
}
export function toMenu() { setState('menu', 'menu'); musicPlay('menu'); }
export function showLoading(mapId) {
  $('load-title').textContent = MAPS[mapId].name.toUpperCase(); $('load-tip').textContent = TIPS[(Math.random() * TIPS.length) | 0];
  const bar = $('scr-loading').querySelector('.bar i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
  setState('loading', 'loading');
}
export function showGameOver(win) {
  const g = G.game, grief = g.mode === 'grief', t = $('over-title');
  t.textContent = grief ? (win ? 'VICTORIA' : 'DERROTA') : 'FIN DE LA PARTIDA'; t.classList.toggle('lose', !win); t.classList.toggle('metal', !!win);
  $('over-sub').textContent = grief ? (win ? 'La escuadra rival ha caído. Sois los últimos en pie.' : 'Tu escuadra ha caído ante la horda.') : `Has sobrevivido ${g.round} ${g.round === 1 ? 'ronda' : 'rondas'} en ${MAPS[g.mapId].name}.`;
  $('over-stats').innerHTML = `<div><b>${g.round}</b>RONDA</div><div><b>${g.kills}</b>BAJAS</div><div><b>${g.headshots}</b>A LA CABEZA</div><div><b>${g.points}</b>PUNTOS</div>`;
  setState('gameover', 'over');
}

// ---- settings ----
function openSettings(from) { settingsReturn = from; G.state = 'settings'; show('settings'); $('hud').classList.add('hidden'); refreshTouchVisibility(); renderSettings(); }
function row(label, hint, control, out) {
  const r = el('div', 'set'), l = el('div', '', label + (hint ? `<small>${hint}</small>` : '')), o = el('output', '', out || '');
  r.append(l, control, o); return [r, o];
}
function slider(parent, label, hint, min, max, step, value, fmt, onChange) {
  const i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = value; i.setAttribute('aria-label', label);
  const [r, o] = row(label, hint, i, fmt(+value));
  i.addEventListener('input', () => { o.textContent = fmt(+i.value); onChange(+i.value); saveSettings(); });
  parent.appendChild(r); return i;
}
function select(parent, label, hint, options, value, onChange) {
  const s = el('select'); s.setAttribute('aria-label', label);
  for (const [v, t] of options) { const o = el('option', '', t); o.value = v; s.appendChild(o); }
  s.value = value;
  s.addEventListener('change', () => { onChange(s.value); saveSettings(); });
  parent.appendChild(row(label, hint, s)[0]); return s;
}
function button(parent, text, fn, cls) {
  const b = el('button', 'btn small ' + (cls || ''), text); b.addEventListener('click', () => { sfxPlay('ui'); fn(); }); parent.appendChild(b); return b;
}
const pct = (v) => Math.round(v) + '%';

const TABS = { video: 'Video', graficos: 'Gráficos', controles: 'Controles', audio: 'Audio' };
function renderSettings() {
  const s = G.settings, v = s.video, tabs = $('tabs'), body = $('set-body');
  tabs.innerHTML = ''; body.innerHTML = '';
  for (const id in TABS) { const b = el('button', 'tab' + (id === tab ? ' sel' : ''), TABS[id].toUpperCase()); b.addEventListener('click', () => { tab = id; sfxPlay('ui'); renderSettings(); }); tabs.appendChild(b); }
  if (tab === 'video') {
    body.appendChild(el('h3', '', 'RESOLUCIÓN'));
    select(body, 'Preajuste', 'Automático elige lo mejor para tu dispositivo', [['auto', 'Automático (Adaptativo)'], ['720', '720p'], ['900', '900p'], ['1080', '1080p'], ['native', 'Nativo']], v.preset, (x) => { v.preset = x; applyVideo(); });
    slider(body, 'Resolución interna', 'Menos resolución, más fluidez', 30, 100, 5, v.scale || 30, (x) => (x < 35 ? 'Auto' : pct(x)), (x) => { v.scale = x < 35 ? 0 : x; applyVideo(); });
    body.appendChild(el('h3', '', 'DIMENSIONES / TAMAÑO DE PANTALLA'));
    select(body, 'Modo de ajuste', '', [['auto', 'Adaptar a pantalla (Auto)'], ['percent', 'Porcentaje de ventana'], ['custom', 'Personalizado (Ancho x Alto en px)']], v.fit, (x) => { v.fit = x; applyVideo(); renderSettings(); });
    if (v.fit === 'percent') slider(body, 'Porcentaje de ventana', '', 50, 100, 5, v.fitPct, pct, (x) => { v.fitPct = x; applyVideo(); });
    if (v.fit === 'custom') {
      const box = el('div', 'row'); box.style.flexWrap = 'nowrap';
      const mk = (key, lab) => { const i = el('input'); i.type = 'number'; i.min = key === 'customW' ? 320 : 200; i.max = 7680; i.value = v[key]; i.setAttribute('aria-label', lab); i.addEventListener('change', () => { v[key] = Math.max(+i.min, Math.min(7680, +i.value || 0)); i.value = v[key]; applyVideo(); saveSettings(); }); return i; };
      box.append(mk('customW', 'Ancho en píxeles'), el('span', '', '×'), mk('customH', 'Alto en píxeles'));
      body.appendChild(row('Ancho x Alto', 'Si no cabe, se reduce entero sin deformarse', box, 'px')[0]);
    }
    const info = el('p', 'note'); info.id = 'video-info'; body.appendChild(info);
    button(body, 'Restablecer video', () => { s.video = { ...VIDEO_DEFAULTS }; saveSettings(); applyVideo(); renderSettings(); });
    applyVideo();
  } else if (tab === 'graficos') {
    select(body, 'Calidad gráfica', 'Sombras, chispas y nitidez. Las sombras y las chispas cambian en la siguiente partida', [['auto', 'Automática'], ['low', 'Baja'], ['medium', 'Media'], ['high', 'Alta']], s.quality, (x) => { s.quality = x; applyVideo(); renderSettings(); });
    body.appendChild(el('p', 'note', `Ahora mismo: <b>${{ low: 'Baja — sin sombras, pocas chispas', medium: 'Media — sin sombras, chispas normales', high: 'Alta — sombras y muchas chispas' }[quality()]}</b>.`));
    slider(body, 'Campo de visión', '', 60, 110, 1, s.fov, (x) => x + '°', (x) => { s.fov = x; });
  } else if (tab === 'controles') {
    const f = (x) => x.toFixed(1) + '×';
    slider(body, 'Sensibilidad del ratón', '', 0.2, 3, 0.1, s.sensMouse, f, (x) => { s.sensMouse = x; });
    slider(body, 'Sensibilidad del mando', '', 0.2, 3, 0.1, s.sensPad, f, (x) => { s.sensPad = x; });
    slider(body, 'Sensibilidad táctil', '', 0.2, 3, 0.1, s.sensTouch, f, (x) => { s.sensTouch = x; });
    select(body, 'Controles táctiles', 'Automático los muestra al tocar la pantalla', [['auto', 'Automático'], ['on', 'Siempre visibles'], ['off', 'Ocultos']], s.touchMode, (x) => { s.touchMode = x; refreshTouchVisibility(); });
    button(body, 'Personalizar Controles Táctiles', () => openEditor());
    body.appendChild(el('h3', '', 'TECLADO Y RATÓN'));
    body.appendChild(el('div', 'keys', '<span><b>WASD</b> moverse</span><span><b>Mayús</b> correr</span><span><b>Clic izq.</b> disparar</span><span><b>Clic der.</b> apuntar</span><span><b>R</b> recargar</span><span><b>F</b> usar / comprar / reparar</span><span><b>V / E</b> cuchillo</span><span><b>1 / 2</b> cambiar arma</span><span><b>G</b> granada</span><span><b>Q</b> aturdidora</span><span><b>Esc / P</b> pausa</span>'));
    body.appendChild(el('h3', '', 'MANDO'));
    body.appendChild(el('div', 'keys', '<span><b>Stick izq.</b> moverse</span><span><b>Stick der.</b> apuntar</span><span><b>RT / R2</b> disparar</span><span><b>LT / L2</b> apuntar</span><span><b>X / □</b> recargar o usar</span><span><b>Y / △</b> cambiar arma</span><span><b>R3</b> cuchillo</span><span><b>RB / R1</b> granada</span><span><b>LB / L1</b> aturdidora</span><span><b>L3</b> correr</span><span><b>Start</b> pausa</span>'));
  } else {
    slider(body, 'Volumen general', '', 0, 100, 5, s.volMaster * 100, pct, (x) => { s.volMaster = x / 100; applyVolumes(); });
    slider(body, 'Efectos', '', 0, 100, 5, s.volSfx * 100, pct, (x) => { s.volSfx = x / 100; applyVolumes(); });
    slider(body, 'Música', '', 0, 100, 5, s.volMusic * 100, pct, (x) => { s.volMusic = x / 100; applyVolumes(); });
    body.appendChild(el('h3', '', 'PAQUETE DE AUDIO LOCAL'));
    body.appendChild(el('p', 'note', 'Todo el sonido del juego se genera al momento; no incluye grabaciones de ningún otro juego. Si tienes tus propios audios, asígnalos aquí a cada evento: se guardan solo en este dispositivo. Lo que dejes vacío sigue sonando con el sintetizador.'));
    const status = el('p', 'note'); status.setAttribute('role', 'status');
    for (const ev in PACK_EVENTS) {
      const r = el('div', 'pack'), st = el('span', 'st' + (packHas(ev) ? ' on' : ''), packHas(ev) ? 'Tu audio' : 'Sintetizado');
      const file = el('input'); file.type = 'file'; file.accept = 'audio/*'; file.hidden = true;
      file.addEventListener('change', async () => {
        const f = file.files[0]; if (!f) return;
        try { await packSet(ev, await f.arrayBuffer()); status.textContent = `«${PACK_EVENTS[ev]}» cargado.`; sfxPlay(ev); } catch (e) { status.textContent = `No se pudo leer ese archivo como audio.`; }
        st.textContent = packHas(ev) ? 'Tu audio' : 'Sintetizado'; st.classList.toggle('on', packHas(ev));
      });
      r.append(el('span', '', `${PACK_EVENTS[ev]} <code>${ev}</code>`), st, file);
      button(r, 'Cargar', () => file.click(), 'ghost');
      button(r, 'Quitar', async () => { await packRemove(ev); st.textContent = 'Sintetizado'; st.classList.remove('on'); }, 'ghost');
      body.appendChild(r);
    }
    const man = el('input'); man.type = 'file'; man.accept = '.json,application/json'; man.hidden = true;
    man.addEventListener('change', async () => {
      const f = man.files[0]; if (!f) return;
      try { const r = await packImportManifest(await f.text()); status.textContent = `Manifiesto importado: ${r.ok} audios cargados${r.bad ? `, ${r.bad} ignorados` : ''}.`; renderSettings(); }
      catch (e) { status.textContent = 'Ese archivo no es un manifiesto JSON válido.'; }
    });
    const rr = el('div', 'row'); rr.style.justifyContent = 'flex-start'; rr.style.marginTop = 'calc(var(--u)*1.4)'; rr.appendChild(man);
    button(rr, 'Importar manifiesto JSON', () => man.click());
    body.append(rr, el('p', 'note', 'Formato del manifiesto: <code>{ "gun_m1911": "data:audio/mpeg;base64,…", "round_start": "data:audio/…" }</code>'), status);
  }
}
function openEditor() {
  const s = G.settings, body = $('ed-body'); body.innerHTML = '';
  slider(body, 'Tamaño', '', 50, 150, 5, s.touchScale, pct, (x) => { s.touchScale = x; applyTouchLayout(); });
  slider(body, 'Opacidad', '', 50, 150, 5, s.touchOpacity, pct, (x) => { s.touchOpacity = x; applyTouchLayout(); });
  button(body, 'Restablecer posiciones', () => { resetTouchLayout(); openEditor(); }, 'ghost');
  G.state = 'editor'; show('editor'); refreshTouchVisibility();
}
