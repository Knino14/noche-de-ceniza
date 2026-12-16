// Weapon table. kind: bullet | pellets | plasma | burst | explosive
// shape drives the procedural viewmodel.
export const WEAPONS = {
  m1911: { name: 'M1911', up: 'Gemelas Infernales', shape: 'pistol', kind: 'bullet', dmg: 40, rpm: 420, mag: 8, reserve: 80, reload: 1.6, auto: false, spread: 0.012, recoil: 0.035, sound: 'gun_m1911',
    upg: { kind: 'explosive', dual: true, dmg: 900, splash: 3.6, rpm: 330, mag: 12, reserve: 60, auto: false } },
  olympia: { name: 'Olympia', up: 'Doble Trueno', shape: 'shotgun', kind: 'pellets', pellets: 8, dmg: 55, rpm: 190, mag: 2, reserve: 38, reload: 2.2, auto: false, spread: 0.07, recoil: 0.09, cost: 500, sound: 'gun_shotgun',
    upg: { dmg: 130, reserve: 60, fire: true } },
  m14: { name: 'M14', up: 'Centinela', shape: 'rifle', kind: 'bullet', dmg: 105, rpm: 380, mag: 8, reserve: 96, reload: 2.2, auto: false, spread: 0.006, recoil: 0.05, cost: 500, sound: 'gun_rifle',
    upg: { dmg: 260, mag: 16, reserve: 192 } },
  mp5: { name: 'MP5', up: 'Avispón', shape: 'smg', kind: 'bullet', dmg: 42, rpm: 750, mag: 30, reserve: 120, reload: 2.4, auto: true, spread: 0.02, recoil: 0.022, cost: 1000, sound: 'gun_smg',
    upg: { dmg: 95, mag: 40, reserve: 200 } },
  ak74u: { name: 'AK-74u', up: 'Tormenta Corta', shape: 'smg', kind: 'bullet', dmg: 55, rpm: 720, mag: 20, reserve: 160, reload: 2.1, auto: true, spread: 0.02, recoil: 0.026, cost: 1200, sound: 'gun_smg',
    upg: { dmg: 120, mag: 40, reserve: 280 } },
  galil: { name: 'Galil', up: 'Segadora', shape: 'rifle', kind: 'bullet', dmg: 90, rpm: 700, mag: 35, reserve: 315, reload: 2.8, auto: true, spread: 0.014, recoil: 0.026, sound: 'gun_rifle',
    upg: { dmg: 190, reserve: 490 } },
  an94: { name: 'AN-94', up: 'Eco Gemelo', shape: 'rifle', kind: 'bullet', dmg: 100, rpm: 620, mag: 30, reserve: 300, reload: 2.9, auto: true, spread: 0.012, recoil: 0.024, sound: 'gun_rifle',
    upg: { dmg: 210, mag: 50, reserve: 600 } },
  rpd: { name: 'RPD', up: 'Diluvio', shape: 'lmg', kind: 'bullet', dmg: 95, rpm: 650, mag: 100, reserve: 400, reload: 5.2, auto: true, spread: 0.022, recoil: 0.022, sound: 'gun_lmg',
    upg: { dmg: 200, mag: 125, reserve: 500 } },
  verdugo: { name: 'Verdugo', up: 'Juez Final', shape: 'revolver', kind: 'pellets', pellets: 6, dmg: 70, rpm: 200, mag: 5, reserve: 60, reload: 2.6, auto: false, spread: 0.05, recoil: 0.1, sound: 'gun_shotgun',
    upg: { dmg: 160, reserve: 100 } },
  plasma: { name: 'Lanzaplasma', up: 'Lanzaplasma Voraz', shape: 'raygun', kind: 'plasma', dmg: 1000, splash: 2.4, rpm: 180, mag: 20, reserve: 160, reload: 2.8, auto: false, spread: 0.004, recoil: 0.05, sound: 'raygun_shot', wonder: true,
    upg: { dmg: 2000, mag: 40, reserve: 200 } },
  plasma2: { name: 'Lanzaplasma Mk II', up: 'Lanzaplasma Mk II Voraz', shape: 'raygun2', kind: 'burst', burst: 3, dmg: 900, rpm: 170, mag: 21, reserve: 162, reload: 2.9, auto: false, spread: 0.006, recoil: 0.03, sound: 'raygun_shot', wonder: true,
    upg: { dmg: 1800, mag: 42, reserve: 201 } },
};

export const BOX_POOL = ['olympia', 'm14', 'mp5', 'ak74u', 'galil', 'an94', 'rpd', 'verdugo', 'plasma', 'plasma2', 'galil', 'an94', 'rpd'];

// A weapon instance the player carries.
export function makeWeapon(id, upgraded) {
  const base = WEAPONS[id];
  const s = Object.assign({}, base, upgraded ? base.upg : null);
  return { id, upgraded: !!upgraded, stats: s, name: upgraded ? base.up : base.name, mag: s.mag * (s.dual ? 1 : 1), reserve: s.reserve };
}
