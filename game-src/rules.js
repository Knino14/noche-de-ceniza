// Pure game rules: no DOM, no three.js. Tested in src/test/zombie-rules.test.ts.
export const RULES = {
  START_POINTS: 500,
  HIT: 10,
  KILL: 60,
  HEADSHOT: 100,
  KNIFE: 130,
  REPAIR: 10,
  BOX: 950,
  UPGRADE: 5000,
  MAX_ALIVE: 24,
  PLANKS: 5,
};

export const PERKS = {
  titan: { name: 'Titán', cost: 2500, color: '#c8322b', desc: 'Más resistencia' },
  presti: { name: 'Prestidigitación', cost: 3000, color: '#2f9e55', desc: 'Recarga rápida' },
  doble: { name: 'Doble Tiro', cost: 2000, color: '#d49a2a', desc: 'Más cadencia y daño' },
  reanim: { name: 'Reanimación Rápida', cost: 500, color: '#3d86d6', desc: 'Te levantas solo' },
};

export const POWERUPS = {
  maxammo: { name: 'MUNICIÓN MÁXIMA', color: '#5fd35f', sound: 'powerup_maxammo' },
  instakill: { name: 'BAJA INSTANTÁNEA', color: '#e8e8e8', sound: 'powerup_instakill', time: 30 },
  double: { name: 'PUNTOS DOBLES', color: '#f0c020', sound: 'powerup_double', time: 30 },
  nuke: { name: 'BOMBA NUCLEAR', color: '#ff7a1a', sound: 'powerup_kaboom' },
  carpenter: { name: 'CARPINTERO', color: '#c08a4a', sound: 'powerup_carpenter' },
};

export function zombiesForRound(round, grief) {
  const base = [6, 8, 13, 18, 24];
  const n = round <= 5 ? base[round - 1] : Math.min(24 + (round - 5) * 5, 90);
  return grief ? Math.round(n * 1.6) : n;
}

export function zombieHealth(round) {
  if (round <= 9) return 150 + 100 * (round - 1);
  return Math.round(950 * Math.pow(1.1, round - 9));
}

export function zombieRunChance(round) {
  return Math.max(0, Math.min(1, (round - 2) * 0.14));
}

// Points for a kill; the +10 hit points are awarded separately per hit.
export function killPoints(kind) {
  if (kind === 'knife') return RULES.KNIFE;
  if (kind === 'head') return RULES.HEADSHOT;
  return RULES.KILL;
}

export function applyMultiplier(points, doublePoints) {
  return doublePoints ? points * 2 : points;
}

// Rounds 1-5 are chalk tallies, later rounds are numbers.
export function roundDisplay(round) {
  return round <= 5 ? { type: 'tally', marks: round } : { type: 'number', value: round };
}

export function perkCost(id, grief) {
  if (id === 'reanim') return grief ? 1500 : 500;
  return PERKS[id].cost;
}
