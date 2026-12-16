// First-person weapons: voxel guns built from many small parts, in their own scene drawn over the world.
// Each gun is a merged body plus separate moving pieces (magazine, slide or bolt, support hand)
// so recoil and reloads read as mechanical motion.
import * as THREE from 'three';
import { G, lerp, clamp, rand } from './ctx.js';
import { T, glowTexture, flashTexture } from './textures.js';
import { Kit, kitMats } from './kit.js';

const VM = { guns: [], t: 0, shells: [], si: 0 };
const HIP = new THREE.Vector3(0.17, -0.19, -0.42), ADS = new THREE.Vector3(0, -0.108, -0.3);
const C = { steel: 0x474d56, dark: 0x1f2125, poly: 0x2d3137, wood: 0x80583a, wood2: 0x5a3c26, chrome: 0x8e949c, brass: 0xc09a3e, red: 0xa02c22, bake: 0x8c4a22, olive: 0x3d4a38, glove: 0x1c1d20, sleeve: 0x424a38, sleeve2: 0x2c3226, green: 0x66ff88 };
let camo = null;

// Shared small pieces.
function grip(B, c, rx, y, z) { B.b(0.034, 0.1, 0.044, 0, y == null ? -0.05 : y, z == null ? 0.022 : z, c, { rx: rx || 0.3 }); }
function guard(B, z) { B.b(0.01, 0.005, 0.06, 0, -0.03, z, C.dark).b(0.01, 0.024, 0.005, 0, -0.019, z - 0.03, C.dark).b(0.005, 0.02, 0.005, 0, -0.012, z, C.dark, { rx: 0.2 }); }
function frontSight(B, z, top, hood) { B.b(0.005, 0.03, 0.006, 0, top - 0.015, z, C.dark); if (hood) B.b(0.004, 0.034, 0.012, -0.012, top - 0.013, z, C.dark).b(0.004, 0.034, 0.012, 0.012, top - 0.013, z, C.dark); B.b(0.03, 0.012, 0.016, 0, top - 0.034, z, C.dark); }
function rearSight(B, z, top) { B.b(0.006, 0.02, 0.01, -0.011, top - 0.008, z, C.dark).b(0.006, 0.02, 0.01, 0.011, top - 0.008, z, C.dark).b(0.03, 0.01, 0.018, 0, top - 0.02, z, C.dark); }
function curvedMag(M, c, x, y, z, rz) { M.b(0.03, 0.095, 0.05, x, y, z, c, { rx: -0.22, rz }).b(0.03, 0.075, 0.049, x + (rz ? 0.014 : 0), y - 0.072, z - 0.036, c, { rx: -0.48, rz }).b(0.032, 0.012, 0.052, x + (rz ? 0.022 : 0), y - 0.108, z - 0.06, C.dark, { rx: -0.48, rz }); }

// Each builder fills B (body), M (magazine or its stand-in) and S (slide, bolt or barrels) and returns its measurements.
// Grip at the origin, barrel along -z. anim: mag | break | cyl | belt | cell.
const GUNS = {
  m1911(B, M, S) {
    S.b(0.03, 0.036, 0.2, 0, 0.04, -0.07, C.steel);
    for (let i = 0; i < 5; i++) S.b(0.032, 0.03, 0.004, 0, 0.04, 0.004 + i * 0.008, C.dark);
    S.b(0.006, 0.012, 0.012, 0, 0.064, -0.16, C.dark).b(0.007, 0.012, 0.008, -0.009, 0.064, 0.022, C.dark).b(0.007, 0.012, 0.008, 0.009, 0.064, 0.022, C.dark).b(0.004, 0.014, 0.045, 0.0145, 0.046, -0.065, C.dark);
    B.b(0.028, 0.024, 0.17, 0, 0.012, -0.055, C.steel).b(0.014, 0.014, 0.02, 0, 0.04, -0.176, C.chrome);
    guard(B, -0.04);
    B.b(0.028, 0.105, 0.046, 0, -0.05, 0.014, C.steel, { rx: 0.22 }).b(0.035, 0.07, 0.034, 0, -0.052, 0.014, C.wood, { rx: 0.22 }).b(0.036, 0.008, 0.008, 0, -0.04, 0.012, C.brass);
    B.b(0.008, 0.016, 0.012, 0, 0.052, 0.04, C.dark, { rx: -0.4 }).b(0.016, 0.01, 0.03, 0, 0.022, 0.046, C.steel).b(0.006, 0.006, 0.012, 0.016, 0.02, -0.02, C.dark);
    M.b(0.024, 0.012, 0.044, 0, -0.106, 0.027, C.chrome, { rx: 0.22 }).b(0.02, 0.085, 0.034, 0, -0.06, 0.017, C.dark, { rx: 0.22 });
    return { muzzle: -0.18, sightY: 0.07, bolt: 0.04, eject: [0.02, 0.046, -0.06], flash: 0.2, anim: 'mag' };
  },
  verdugo(B, M) {
    B.b(0.032, 0.036, 0.2, 0, 0.042, -0.16, C.steel).b(0.022, 0.022, 0.17, 0, 0.016, -0.145, C.steel).b(0.012, 0.008, 0.2, 0, 0.064, -0.16, C.dark).b(0.036, 0.04, 0.01, 0, 0.042, -0.262, C.chrome);
    B.b(0.006, 0.016, 0.02, 0, 0.076, -0.245, C.dark).b(0.007, 0.006, 0.008, 0, 0.082, -0.24, C.red);
    B.b(0.032, 0.078, 0.045, 0, 0.03, 0.045, C.steel).b(0.026, 0.012, 0.115, 0, 0.068, -0.01, C.steel).b(0.026, 0.012, 0.09, 0, -0.006, -0.02, C.steel).b(0.03, 0.06, 0.02, 0, 0.03, -0.066, C.steel);
    rearSight(B, 0.045, 0.086);
    B.b(0.01, 0.03, 0.016, 0, 0.074, 0.07, C.dark, { rx: -0.5 }); guard(B, 0.0);
    B.b(0.036, 0.115, 0.052, 0, -0.055, 0.062, C.wood, { rx: 0.35 }).b(0.038, 0.012, 0.054, 0, -0.108, 0.082, C.chrome, { rx: 0.35 }).b(0.038, 0.012, 0.012, 0, -0.03, 0.055, C.brass);
    M.origin(0, -0.032, 0.02);
    M.b(0.058, 0.058, 0.066, 0, 0.032, -0.02, C.chrome).b(0.047, 0.047, 0.067, 0, 0.032, -0.02, C.chrome, { rz: 0.785 }).b(0.012, 0.061, 0.05, 0, 0.032, -0.02, C.dark).b(0.061, 0.012, 0.05, 0, 0.032, -0.02, C.dark);
    return { muzzle: -0.265, sightY: 0.084, flash: 0.34, anim: 'cyl', mPivot: [0, 0.032, -0.02] };
  },
  olympia(B, M, S) {
    S.origin(0, -0.012, 0.03);
    for (const x of [-0.0145, 0.0145]) S.b(0.027, 0.028, 0.5, x, 0.036, -0.285, C.steel);
    S.b(0.008, 0.006, 0.5, 0, 0.052, -0.285, C.dark).b(0.06, 0.032, 0.012, 0, 0.036, -0.53, C.chrome).b(0.06, 0.032, 0.01, 0, 0.036, -0.3, C.chrome).b(0.006, 0.008, 0.006, 0, 0.06, -0.525, C.brass);
    S.b(0.06, 0.038, 0.2, 0, 0.006, -0.2, C.wood).b(0.062, 0.02, 0.12, 0, 0.004, -0.2, C.wood2).b(0.02, 0.02, 0.004, -0.0145, 0.036, -0.036, C.dark).b(0.02, 0.02, 0.004, 0.0145, 0.036, -0.036, C.dark);
    B.b(0.058, 0.062, 0.11, 0, 0.024, 0.02, C.steel).b(0.06, 0.03, 0.07, 0, 0.03, 0.02, C.chrome).b(0.01, 0.008, 0.05, 0, 0.058, 0.05, C.dark).b(0.062, 0.012, 0.012, 0, 0.008, -0.03, C.chrome);
    B.b(0.005, 0.02, 0.005, -0.006, -0.016, 0.02, C.dark).b(0.005, 0.02, 0.005, 0.006, -0.016, 0.035, C.dark).b(0.01, 0.005, 0.07, 0, -0.03, 0.03, C.dark).b(0.01, 0.02, 0.005, 0, -0.02, -0.005, C.dark);
    B.b(0.04, 0.05, 0.13, 0, -0.005, 0.12, C.wood, { rx: -0.22 }).b(0.044, 0.085, 0.2, 0, -0.04, 0.27, C.wood, { rx: -0.14 }).b(0.046, 0.09, 0.015, 0, -0.055, 0.372, C.dark, { rx: -0.14 });
    for (const x of [-0.0145, 0.0145]) M.b(0.02, 0.02, 0.045, x, 0.036, 0, C.red).b(0.021, 0.021, 0.01, x, 0.036, 0.027, C.brass);
    return { muzzle: -0.54, sightY: 0.066, long: true, flash: 0.46, anim: 'break', sPivot: [0, 0.012, -0.03], hand: [0, -0.022, -0.2] };
  },
  m14(B, M, S) {
    B.b(0.044, 0.05, 0.2, 0, 0.035, -0.02, C.steel).b(0.05, 0.045, 0.36, 0, 0.004, -0.2, C.wood).b(0.04, 0.022, 0.2, 0, 0.05, -0.26, C.wood2);
    for (let i = 0; i < 4; i++) B.b(0.042, 0.006, 0.02, 0, 0.062, -0.19 - i * 0.045, C.dark);
    B.b(0.016, 0.016, 0.3, 0, 0.042, -0.5, C.steel).b(0.014, 0.014, 0.14, 0, 0.022, -0.44, C.steel).b(0.03, 0.05, 0.012, 0, 0.03, -0.38, C.steel);
    B.b(0.024, 0.024, 0.06, 0, 0.042, -0.66, C.dark).b(0.026, 0.008, 0.03, 0, 0.042, -0.66, C.steel).b(0.008, 0.026, 0.03, 0, 0.042, -0.66, C.steel);
    frontSight(B, -0.62, 0.083, true); rearSight(B, 0.07, 0.09);
    guard(B, 0.02);
    B.b(0.042, 0.05, 0.14, 0, -0.008, 0.12, C.wood, { rx: -0.25 }).b(0.046, 0.09, 0.24, 0, -0.045, 0.28, C.wood, { rx: -0.12 }).b(0.048, 0.095, 0.012, 0, -0.058, 0.398, C.steel, { rx: -0.12 }).b(0.008, 0.02, 0.02, 0.026, -0.03, 0.3, C.steel);
    S.b(0.012, 0.012, 0.03, 0.027, 0.042, -0.03, C.chrome).b(0.03, 0.012, 0.06, 0.008, 0.062, -0.02, C.dark).b(0.006, 0.006, 0.14, 0.026, 0.03, -0.1, C.steel);
    M.b(0.03, 0.09, 0.058, 0, -0.05, -0.065, C.dark, { rx: -0.08 }).b(0.032, 0.01, 0.06, 0, -0.096, -0.069, C.steel, { rx: -0.08 });
    return { muzzle: -0.69, sightY: 0.082, long: true, bolt: 0.05, eject: [0.03, 0.05, -0.02], flash: 0.34, anim: 'mag', hand: [0, -0.03, -0.24] };
  },
  mp5(B, M, S) {
    B.b(0.042, 0.042, 0.3, 0, 0.045, -0.1, C.steel).b(0.036, 0.04, 0.16, 0, 0.008, -0.02, C.poly).b(0.05, 0.05, 0.14, 0, 0.03, -0.26, C.poly);
    for (let i = 0; i < 3; i++) B.b(0.052, 0.008, 0.03, 0, 0.03, -0.22 - i * 0.04, C.dark);
    B.b(0.014, 0.014, 0.07, 0, 0.03, -0.365, C.steel).b(0.02, 0.02, 0.17, 0, 0.074, -0.265, C.steel).b(0.022, 0.022, 0.012, 0, 0.074, -0.352, C.dark);
    frontSight(B, -0.335, 0.108, true); B.b(0.028, 0.004, 0.012, 0, 0.11, -0.335, C.dark);
    B.b(0.024, 0.022, 0.024, 0, 0.078, 0.02, C.dark).b(0.006, 0.014, 0.012, -0.01, 0.094, 0.02, C.dark).b(0.006, 0.014, 0.012, 0.01, 0.094, 0.02, C.dark);
    grip(B, C.poly, 0.3); guard(B, -0.035);
    B.b(0.008, 0.008, 0.004, 0.019, 0.012, 0.0, C.red).b(0.006, 0.006, 0.02, 0.02, 0.016, 0.01, C.dark);
    B.b(0.034, 0.05, 0.2, 0, 0.03, 0.17, C.poly).b(0.036, 0.095, 0.03, 0, 0.012, 0.27, C.poly).b(0.03, 0.03, 0.03, 0, 0.045, 0.06, C.dark);
    S.b(0.022, 0.01, 0.012, -0.022, 0.074, -0.25, C.dark).b(0.008, 0.008, 0.012, -0.034, 0.074, -0.25, C.chrome);
    curvedMag(M, C.steel, 0, -0.055, -0.115);
    return { muzzle: -0.4, sightY: 0.1, long: true, bolt: 0.04, eject: [0.025, 0.05, -0.06], flash: 0.26, anim: 'mag', hand: [0, -0.008, -0.26] };
  },
  ak74u(B, M, S) {
    B.b(0.044, 0.055, 0.26, 0, 0.03, -0.04, C.steel).b(0.04, 0.02, 0.2, 0, 0.066, -0.03, C.dark);
    for (let i = 0; i < 4; i++) B.b(0.042, 0.004, 0.012, 0, 0.078, -0.09 + i * 0.035, C.steel);
    B.b(0.05, 0.04, 0.12, 0, 0.02, -0.24, C.wood).b(0.04, 0.026, 0.1, 0, 0.056, -0.235, C.wood2).b(0.052, 0.008, 0.06, 0, 0.012, -0.24, C.wood2);
    B.b(0.03, 0.05, 0.016, 0, 0.04, -0.31, C.steel).b(0.016, 0.016, 0.06, 0, 0.034, -0.34, C.steel).b(0.03, 0.03, 0.05, 0, 0.034, -0.385, C.dark).b(0.022, 0.022, 0.02, 0, 0.034, -0.415, C.dark);
    frontSight(B, -0.312, 0.1, true); B.b(0.02, 0.012, 0.03, 0, 0.084, -0.145, C.dark).b(0.006, 0.012, 0.008, -0.008, 0.094, -0.135, C.dark).b(0.006, 0.012, 0.008, 0.008, 0.094, -0.135, C.dark);
    grip(B, C.bake, 0.3); guard(B, -0.035);
    B.b(0.008, 0.012, 0.22, 0.02, 0.046, 0.2, C.steel).b(0.008, 0.012, 0.2, 0.02, 0.006, 0.19, C.steel, { rx: 0.2 }).b(0.012, 0.085, 0.014, 0.02, 0.014, 0.31, C.steel).b(0.03, 0.03, 0.02, 0, 0.03, 0.095, C.dark);
    B.b(0.004, 0.02, 0.08, 0.0235, 0.03, -0.02, C.dark);
    S.b(0.022, 0.012, 0.014, 0.032, 0.046, -0.07, C.steel).b(0.004, 0.02, 0.06, 0.0238, 0.05, -0.09, C.chrome);
    curvedMag(M, C.bake, 0, -0.05, -0.1);
    return { muzzle: -0.43, sightY: 0.1, long: true, bolt: 0.05, eject: [0.03, 0.05, -0.08], flash: 0.3, anim: 'mag', hand: [0, -0.012, -0.24] };
  },
  galil(B, M, S) {
    B.b(0.046, 0.056, 0.3, 0, 0.03, -0.06, C.steel).b(0.042, 0.02, 0.24, 0, 0.066, -0.05, C.dark);
    B.b(0.054, 0.052, 0.2, 0, 0.028, -0.31, C.poly).b(0.02, 0.02, 0.2, 0, 0.064, -0.31, C.steel);
    for (let i = 0; i < 4; i++) B.b(0.056, 0.01, 0.026, 0, 0.034, -0.24 - i * 0.045, C.dark);
    B.b(0.015, 0.015, 0.2, 0, 0.036, -0.5, C.steel).b(0.024, 0.024, 0.05, 0, 0.036, -0.615, C.dark).b(0.026, 0.006, 0.03, 0, 0.036, -0.615, C.steel);
    frontSight(B, -0.43, 0.1, true);
    for (const x of [-0.02, 0.02]) B.b(0.008, 0.008, 0.18, x, -0.006, -0.33, C.chrome).b(0.012, 0.012, 0.02, x, -0.006, -0.43, C.dark);
    grip(B, C.poly, 0.3); guard(B, -0.035);
    B.b(0.01, 0.01, 0.26, 0.012, 0.046, 0.2, C.steel).b(0.01, 0.01, 0.25, 0.012, 0.0, 0.2, C.steel, { rx: 0.14 }).b(0.03, 0.09, 0.02, 0.008, 0.012, 0.33, C.poly).b(0.03, 0.03, 0.02, 0, 0.03, 0.1, C.dark);
    // reflex optic: open frame, glowing dot
    B.b(0.03, 0.012, 0.07, 0, 0.082, -0.04, C.dark).b(0.03, 0.012, 0.024, 0, 0.094, -0.01, C.poly).b(0.004, 0.04, 0.008, -0.017, 0.108, -0.07, C.dark).b(0.004, 0.04, 0.008, 0.017, 0.108, -0.07, C.dark).b(0.038, 0.004, 0.008, 0, 0.13, -0.07, C.dark);
    B.b(0.005, 0.005, 0.002, 0, 0.112, -0.07, 0xff3020, { glow: 1 });
    S.b(0.022, 0.012, 0.014, 0.033, 0.05, -0.08, C.steel).b(0.004, 0.02, 0.06, 0.0245, 0.05, -0.1, C.chrome);
    curvedMag(M, C.steel, 0, -0.055, -0.11);
    return { muzzle: -0.65, sightY: 0.112, optic: true, long: true, bolt: 0.05, eject: [0.03, 0.05, -0.08], flash: 0.34, anim: 'mag', hand: [0, -0.008, -0.31] };
  },
  an94(B, M, S) {
    B.b(0.046, 0.06, 0.3, 0, 0.03, -0.06, C.poly).b(0.05, 0.055, 0.22, 0, 0.026, -0.32, C.poly);
    for (let i = 0; i < 3; i++) B.b(0.054, 0.006, 0.2, 0, 0.008 + i * 0.018, -0.32, C.dark);
    B.b(0.016, 0.016, 0.24, 0, 0.04, -0.54, C.steel).b(0.014, 0.014, 0.1, 0, 0.018, -0.48, C.steel).b(0.026, 0.026, 0.03, 0, 0.04, -0.63, C.dark).b(0.02, 0.032, 0.03, 0, 0.04, -0.67, C.dark).b(0.022, 0.006, 0.07, 0, 0.04, -0.65, C.steel);
    frontSight(B, -0.57, 0.086, true);
    grip(B, C.poly, 0.3); guard(B, -0.035);
    B.b(0.036, 0.06, 0.24, 0, 0.02, 0.2, C.poly).b(0.04, 0.1, 0.03, 0, 0.0, 0.32, C.dark).b(0.038, 0.01, 0.16, 0, 0.052, 0.2, C.dark);
    // boxy holographic sight with a green ring
    B.b(0.024, 0.01, 0.16, 0, 0.066, -0.04, C.dark).b(0.044, 0.012, 0.07, 0, 0.078, -0.05, C.dark).b(0.004, 0.044, 0.05, -0.02, 0.104, -0.05, C.dark).b(0.004, 0.044, 0.05, 0.02, 0.104, -0.05, C.dark).b(0.044, 0.004, 0.05, 0, 0.126, -0.05, C.dark);
    B.b(0.012, 0.002, 0.002, 0, 0.11, -0.05, C.green, { glow: 1 }).b(0.012, 0.002, 0.002, 0, 0.098, -0.05, C.green, { glow: 1 }).b(0.002, 0.012, 0.002, -0.006, 0.104, -0.05, C.green, { glow: 1 }).b(0.002, 0.012, 0.002, 0.006, 0.104, -0.05, C.green, { glow: 1 }).b(0.003, 0.003, 0.002, 0, 0.104, -0.05, C.green, { glow: 1 });
    S.b(0.022, 0.012, 0.014, 0.032, 0.045, -0.06, C.steel).b(0.004, 0.02, 0.06, 0.0238, 0.046, -0.08, C.chrome);
    curvedMag(M, 0x2a2420, 0.006, -0.06, -0.1, -0.2);
    return { muzzle: -0.7, sightY: 0.104, optic: true, long: true, bolt: 0.05, eject: [0.03, 0.05, -0.06], flash: 0.34, anim: 'mag', hand: [0, -0.01, -0.32] };
  },
  rpd(B, M, S) {
    B.b(0.058, 0.085, 0.36, 0, 0.03, -0.08, C.steel).b(0.06, 0.05, 0.18, 0, 0.015, -0.34, C.wood).b(0.062, 0.01, 0.12, 0, 0.01, -0.34, C.wood2);
    B.b(0.02, 0.02, 0.34, 0, 0.045, -0.56, C.steel).b(0.016, 0.016, 0.26, 0, 0.02, -0.5, C.steel).b(0.03, 0.05, 0.016, 0, 0.032, -0.6, C.dark).b(0.026, 0.026, 0.03, 0, 0.045, -0.745, C.dark);
    frontSight(B, -0.7, 0.108, true); rearSight(B, 0.085, 0.116);
    for (const x of [-0.022, 0.022]) B.b(0.008, 0.008, 0.26, x, 0.0, -0.56, C.dark).b(0.014, 0.008, 0.02, x, 0.0, -0.69, C.dark);
    grip(B, C.dark, 0.3, -0.055, 0.04); guard(B, -0.02);
    B.b(0.044, 0.06, 0.2, 0, 0.01, 0.2, C.wood, { rx: -0.08 }).b(0.046, 0.1, 0.08, 0, -0.02, 0.32, C.wood).b(0.048, 0.104, 0.01, 0, -0.02, 0.365, C.steel);
    B.b(0.02, 0.012, 0.014, 0.038, 0.03, -0.1, C.chrome).b(0.03, 0.04, 0.05, 0, -0.012, -0.13, C.dark);
    S.origin(0, -0.075, -0.08);
    S.b(0.054, 0.02, 0.2, 0, 0.083, -0.02, C.dark).b(0.02, 0.008, 0.06, 0, 0.096, -0.02, C.steel).b(0.056, 0.01, 0.02, 0, 0.08, 0.07, C.steel);
    M.b(0.11, 0.1, 0.07, 0, -0.065, -0.13, C.olive).b(0.082, 0.082, 0.072, 0, -0.065, -0.13, C.olive, { rz: 0.785 }).b(0.03, 0.03, 0.076, 0, -0.065, -0.13, C.dark).b(0.112, 0.012, 0.03, 0, -0.065, -0.13, C.dark);
    for (let i = 0; i < 5; i++) M.b(0.012, 0.012, 0.03, -0.04 - Math.sin(i * 0.7) * 0.012, -0.02 + i * 0.016, -0.13, C.brass);
    return { muzzle: -0.76, sightY: 0.108, long: true, eject: [0.03, 0.02, -0.1], flash: 0.4, anim: 'belt', sPivot: [0, 0.075, 0.08], hand: [0, -0.022, -0.34] };
  },
  plasma(B, M) {
    B.b(0.06, 0.06, 0.16, 0, 0.035, -0.06, C.red).b(0.048, 0.048, 0.161, 0, 0.035, -0.06, C.red, { rz: 0.785 }).b(0.07, 0.07, 0.04, 0, 0.035, 0.04, C.chrome).b(0.05, 0.05, 0.03, 0, 0.035, 0.07, C.chrome).b(0.062, 0.012, 0.1, 0, 0.035, -0.06, C.chrome);
    B.b(0.016, 0.016, 0.2, 0, 0.035, -0.24, C.chrome).b(0.006, 0.03, 0.08, 0, 0.076, -0.07, C.red).b(0.006, 0.026, 0.08, 0, -0.004, -0.09, C.red);
    for (let i = 0; i < 3; i++) B.b(0.05 - i * 0.008, 0.05 - i * 0.008, 0.008, 0, 0.035, -0.2 - i * 0.045, C.green, { glow: 1 });
    B.b(0.022, 0.022, 0.022, 0, 0.035, -0.35, C.green, { glow: 1 }).b(0.012, 0.012, 0.004, 0.032, 0.035, -0.03, C.green, { glow: 1 }).b(0.004, 0.014, 0.004, 0, 0.098, -0.105, C.green, { glow: 1 });
    grip(B, C.dark, 0.3, -0.045, 0.02); guard(B, -0.03);
    M.b(0.024, 0.034, 0.044, 0, 0.088, 0.0, C.green, { glow: 1 }).b(0.028, 0.006, 0.048, 0, 0.107, 0.0, C.chrome).b(0.028, 0.008, 0.048, 0, 0.069, 0.0, C.chrome);
    return { muzzle: -0.36, sightY: 0.1, flash: 0.32, anim: 'cell' };
  },
  plasma2(B, M) {
    B.b(0.056, 0.07, 0.32, 0, 0.03, -0.1, C.chrome).b(0.058, 0.012, 0.26, 0, 0.03, -0.1, C.green, { glow: 1 }).b(0.02, 0.012, 0.3, 0, 0.07, -0.1, C.dark);
    for (let i = 0; i < 6; i++) B.b(0.066, 0.05, 0.008, 0, 0.03, -0.285 - i * 0.022, C.dark);
    B.b(0.03, 0.03, 0.2, 0, 0.03, -0.36, C.chrome).b(0.02, 0.02, 0.02, 0, 0.03, -0.47, C.green, { glow: 1 });
    grip(B, C.dark, 0.3); guard(B, -0.035);
    B.b(0.036, 0.05, 0.2, 0, 0.025, 0.16, C.dark).b(0.04, 0.1, 0.03, 0, 0.005, 0.27, C.dark).b(0.058, 0.02, 0.04, 0, 0.03, 0.06, C.dark);
    B.b(0.004, 0.014, 0.004, -0.008, 0.083, 0.0, C.green, { glow: 1 }).b(0.004, 0.014, 0.004, 0.008, 0.083, 0.0, C.green, { glow: 1 }).b(0.004, 0.016, 0.004, 0, 0.084, -0.24, C.green, { glow: 1 });
    M.b(0.03, 0.07, 0.04, 0, -0.045, -0.14, C.green, { glow: 1 }).b(0.034, 0.008, 0.044, 0, -0.084, -0.14, C.chrome).b(0.034, 0.008, 0.044, 0, -0.008, -0.14, C.chrome);
    return { muzzle: -0.49, sightY: 0.09, long: true, flash: 0.36, anim: 'cell', hand: [0, -0.012, -0.24] };
  },
};

// Gloved hands with sleeve, cuff and knuckle pads. The support hand is its own mesh so it can follow a reload.
function gripHand(K) {
  K.b(0.05, 0.07, 0.062, 0.004, -0.05, 0.03, C.glove, { rx: 0.28 });
  for (let i = 0; i < 3; i++) K.b(0.054, 0.017, 0.03, 0.002, -0.03 - i * 0.022, -0.002 + i * 0.006, C.glove);
  K.b(0.016, 0.02, 0.05, -0.027, -0.012, 0.01, C.glove).b(0.056, 0.012, 0.012, 0.002, -0.022, -0.016, 0x3a3d42);
  K.b(0.058, 0.06, 0.3, 0.024, -0.1, 0.2, C.sleeve, { rx: -0.25 }).b(0.066, 0.068, 0.04, 0.012, -0.066, 0.075, C.sleeve2, { rx: -0.25 }).b(0.06, 0.02, 0.06, 0.03, -0.085, 0.24, C.sleeve2, { rx: -0.25 });
}
function supportHand(K) {
  K.b(0.062, 0.03, 0.085, 0, -0.012, 0, C.glove).b(0.016, 0.05, 0.08, 0.036, 0.008, 0, C.glove).b(0.016, 0.04, 0.03, -0.034, 0.004, 0.02, C.glove);
  for (let i = 0; i < 4; i++) K.b(0.012, 0.012, 0.016, 0.046, 0.024, -0.03 + i * 0.02, 0x3a3d42);
  K.b(0.058, 0.058, 0.34, -0.105, -0.045, 0.16, C.sleeve, { ry: -0.58, rx: 0.12 }).b(0.066, 0.066, 0.04, -0.036, -0.03, 0.06, C.sleeve2, { ry: -0.58, rx: 0.12 });
}

function buildGun(id, up) {
  const m = kitMats(), B = new Kit(8), M = new Kit(8), S = new Kit(8), H = new Kit(8), HL = new Kit(8);
  const meta = (GUNS[id] || GUNS.m1911)(B, M, S);
  gripHand(H); supportHand(HL);
  const g = new THREE.Group(), mat = up ? camo : m.solid;
  const add = (kit, mt, parent) => {
    const geo = kit.build(), grp = new THREE.Group();
    if (geo.solid) grp.add(new THREE.Mesh(geo.solid, mt));
    if (geo.glow) grp.add(new THREE.Mesh(geo.glow, m.glow));
    (parent || g).add(grp); return grp;
  };
  const gun = Object.assign({ group: g, muzzleZ: meta.muzzle }, meta);
  add(B, mat); add(H, m.solid);
  gun.mag = add(M, mat); gun.mPivot = meta.mPivot || [0, 0, 0]; gun.mag.position.fromArray(gun.mPivot);
  gun.slide = add(S, mat); gun.sPivot = meta.sPivot || [0, 0, 0]; gun.slide.position.fromArray(gun.sPivot);
  if (meta.hand) {
    // on a break-action the hand rides the barrels as they hinge open
    gun.handL = add(HL, m.solid, meta.anim === 'break' ? gun.slide : g);
    gun.handRest = meta.anim === 'break' ? [meta.hand[0] - gun.sPivot[0], meta.hand[1] - gun.sPivot[1], meta.hand[2] - gun.sPivot[2]] : meta.hand;
    gun.handL.position.fromArray(gun.handRest);
  }
  if (meta.anim === 'break') gun.mag.visible = false;
  return gun;
}

export function initViewmodel() {
  VM.scene = new THREE.Scene();
  VM.camera = new THREE.PerspectiveCamera(55, 1, 0.01, 6);
  // cool fill from above, warm bounce from below, a warm key from the right
  VM.scene.add(new THREE.HemisphereLight(0xb8c6ff, 0x9a5a2c, 2.1));
  const d = new THREE.DirectionalLight(0xffe0c0, 2.3); d.position.set(1.2, 2, 1); VM.scene.add(d);
  VM.light = new THREE.PointLight(0xffb060, 0, 3, 1.5); VM.light.position.set(0.15, -0.1, -0.8); VM.scene.add(VM.light);
  VM.root = new THREE.Group(); VM.scene.add(VM.root);
  camo = new THREE.MeshLambertMaterial({ vertexColors: true, map: T('grain', 1, 1), color: 0x8a86b8, emissive: 0xffffff, emissiveMap: T('circuit', 1, 1), emissiveIntensity: 1.2 });
  VM.flashMat = new THREE.SpriteMaterial({ map: flashTexture(), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0 });
  // knife: blade with fuller and edge, guard, wrapped handle, gloved hand
  const K = new Kit(8);
  K.b(0.01, 0.042, 0.22, 0, 0, -0.17, 0xc4c9d0).b(0.012, 0.01, 0.2, 0, 0.004, -0.16, 0x8a9098).b(0.008, 0.03, 0.05, 0, -0.006, -0.3, 0xc4c9d0, { rx: 0.4 }).b(0.004, 0.006, 0.2, 0, -0.022, -0.17, 0xe8ecf0);
  K.b(0.03, 0.07, 0.014, 0, 0, -0.055, C.steel).b(0.026, 0.032, 0.1, 0, 0, 0.0, C.dark);
  for (let i = 0; i < 4; i++) K.b(0.028, 0.034, 0.008, 0, 0, -0.035 + i * 0.022, C.olive);
  K.b(0.03, 0.036, 0.014, 0, 0, 0.056, C.steel).b(0.056, 0.06, 0.07, 0, -0.012, 0.0, C.glove).b(0.058, 0.06, 0.3, 0, -0.03, 0.2, C.sleeve).b(0.066, 0.068, 0.04, 0, -0.03, 0.06, C.sleeve2);
  const k = new THREE.Group(); k.add(new THREE.Mesh(K.build().solid, kitMats().solid));
  k.visible = false; VM.scene.add(k); VM.knife = k;
  // spent brass
  const sg = new THREE.BoxGeometry(0.008, 0.008, 0.022), sm = new THREE.MeshLambertMaterial({ color: 0xd0a040 });
  VM.shells = [];
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(sg, sm); s.visible = false; VM.scene.add(s); VM.shells.push({ m: s, life: 0, v: new THREE.Vector3(), spin: 0 }); }
  // world-space muzzle light
  VM.worldLight = new THREE.PointLight(0xffb060, 0, 14, 1.6);
  VM.state = { kick: 0, kickR: 0, swayX: 0, swayY: 0, drop: 0, flash: 0 };
}
export function attachWorldLight() { G.camera.add(VM.worldLight); VM.worldLight.position.set(0.2, -0.1, -1); }

export function setViewWeapon(w) {
  for (const gun of VM.guns) { VM.root.remove(gun.group); gun.group.traverse((o) => o.geometry && o.geometry.dispose()); }
  VM.guns = [];
  const n = w.stats.dual ? 2 : 1;
  VM.plasma = w.stats.kind === 'plasma' || w.stats.kind === 'burst';
  for (let i = 0; i < n; i++) {
    const gun = buildGun(w.id, w.upgraded);
    gun.side = n === 2 ? (i ? -1 : 1) : 1;
    gun.flashS = new THREE.Sprite(VM.flashMat.clone()); gun.flashS.position.set(0, 0.035, gun.muzzleZ - 0.05); gun.flashSize = gun.flash * (VM.plasma ? 0.8 : 1); gun.group.add(gun.flashS);
    gun.kick = 0; VM.root.add(gun.group); VM.guns.push(gun);
  }
  VM.dual = n === 2;
  const col = VM.plasma ? 0x66ff88 : w.upgraded ? 0xc080ff : 0xffb060;
  VM.guns.forEach((g) => g.flashS.material.color.set(VM.plasma ? 0x88ffaa : w.upgraded ? 0xd0a0ff : 0xffffff));
  VM.light.color.set(col); VM.worldLight.color.set(col);
}
const sv = new THREE.Vector3();
export function vmKick(amount, side) {
  const gun = VM.guns[VM.dual ? (side > 0 ? 0 : 1) : 0]; if (!gun) return;
  gun.kick = Math.min(1.6, gun.kick + amount * 14);
  const fm = gun.flashS.material, s = gun.flashSize * rand(0.8, 1.25); fm.opacity = 1; fm.rotation = Math.random() * 6.28; gun.flashS.scale.set(s, s, 1);
  VM.light.intensity = 6; VM.worldLight.intensity = 70;
  if (gun.eject) {
    const sh = VM.shells[VM.si]; VM.si = (VM.si + 1) % VM.shells.length;
    gun.group.updateMatrixWorld(); sv.fromArray(gun.eject); gun.group.localToWorld(sv);
    sh.m.position.copy(sv); sh.m.visible = true; sh.life = 0.6; sh.v.set(rand(0.7, 1.3) * gun.side, rand(0.9, 1.5), rand(-0.1, 0.4)); sh.spin = rand(10, 30);
  }
}
// World position of the muzzle, for tracers.
const v = new THREE.Vector3();
export function muzzleWorld(side, out) {
  const gun = VM.guns[VM.dual ? (side > 0 ? 0 : 1) : 0];
  v.set(0, 0.035, gun ? gun.muzzleZ : -0.4); if (gun) gun.group.localToWorld(v);
  // viewmodel space equals camera space
  out.copy(v).applyMatrix4(G.camera.matrixWorld);
  return out;
}

// 0 outside a..d, 1 between b and c, smooth ramps between.
function win(r, a, b, c, d) { const k = r < b ? (r - a) / (b - a) : r > c ? (d - r) / (d - c) : 1, t = clamp(k, 0, 1); return t * t * (3 - 2 * t); }

// p: { ads 0..1, moving 0..1, sprint, reload 0..1 or -1, swap 0..1 (0 = hidden), knife 0..1 or -1, lookDX, lookDY, bob }
export function updateViewmodel(dt, p) {
  const s = VM.state; VM.t += dt;
  s.swayX = lerp(s.swayX, clamp(-p.lookDX * 1.6, -0.06, 0.06), 1 - Math.exp(-10 * dt));
  s.swayY = lerp(s.swayY, clamp(p.lookDY * 1.6, -0.05, 0.05), 1 - Math.exp(-10 * dt));
  const bobAmt = p.moving * (1 - p.ads * 0.85) * (p.sprint ? 1.9 : 1);
  const bx = Math.sin(p.bob) * 0.012 * bobAmt, by = Math.abs(Math.cos(p.bob)) * -0.012 * bobAmt + Math.sin(VM.t * 1.4) * 0.0025;
  let drop = 0, tilt = 0, roll = 0;
  const r = p.reload >= 0 ? Math.min(1, p.reload) : -1;
  // the gun tips up and rolls so the magazine well faces the player, then the parts do the work
  if (r >= 0) { const k = win(r, 0, 0.14, 0.84, 1); drop = k * 0.05; tilt = k * 0.3; roll = k * 0.5; }
  const out = r < 0 ? 0 : win(r, 0.14, 0.36, 0.5, 0.76), open = r < 0 ? 0 : win(r, 0.1, 0.28, 0.72, 0.9), rack = r < 0 ? 0 : Math.sin(clamp((r - 0.8) / 0.16, 0, 1) * Math.PI);
  if (p.swap < 1) { drop += (1 - p.swap) * 0.3; tilt += (1 - p.swap) * 0.5; }
  const sprintK = p.sprint && p.reload < 0 ? 1 : 0; s.sprint = lerp(s.sprint || 0, sprintK, 1 - Math.exp(-9 * dt));
  const knifing = p.knife >= 0;
  VM.knife.visible = knifing;
  if (knifing) { const k = p.knife; VM.knife.position.set(lerp(0.4, -0.25, k), -0.14 - Math.abs(k - 0.5) * 0.1, -0.42 + Math.sin(k * Math.PI) * -0.12); VM.knife.rotation.set(0.2, lerp(-0.9, 1.1, k), 0.6); drop += 0.12; }
  for (const gun of VM.guns) {
    gun.kick = Math.max(0, gun.kick - dt * (6 + gun.kick * 10));
    const g = gun.group, ads = VM.dual ? p.ads * 0.35 : p.ads, side = VM.dual ? gun.side : 1;
    const hx = VM.dual ? side * 0.2 : HIP.x, ax = VM.dual ? side * 0.13 : ADS.x, ay = VM.dual ? -0.16 : -gun.sightY - (gun.optic ? 0 : 0.012);
    g.position.set(lerp(hx, ax, ads) + bx + s.swayX + s.sprint * -0.08 * side, lerp(HIP.y, ay, ads) + by + s.swayY - drop - s.sprint * 0.05, lerp(HIP.z, ADS.z, ads) + gun.kick * 0.045);
    g.rotation.set(gun.kick * 0.09 + tilt * (r >= 0 ? 1 : -1) + s.swayY * 1.5, s.swayX * -2 + s.sprint * 0.7 * side + (VM.dual ? side * -0.05 : 0), -roll * side + s.swayX * -1.5);
    gun.flashS.material.opacity = Math.max(0, gun.flashS.material.opacity - dt * 22);
    // moving parts
    const mp = gun.mPivot, sp = gun.sPivot, mg = gun.mag, sl = gun.slide, a = gun.anim;
    let hy = 0, hz = 0;
    if (a === 'mag') { mg.position.set(mp[0], mp[1] - out * 0.24, mp[2] + out * 0.03); mg.rotation.x = out * 0.35; sl.position.z = sp[2] + Math.min(1, gun.kick) * (gun.bolt || 0) + rack * (gun.bolt || 0); hy = -out * 0.2; hz = out * 0.12; }
    else if (a === 'break') { sl.rotation.x = -open * 0.6; mg.visible = open > 0.3; mg.position.set(0, 0.03 * (1 - win(r, 0.34, 0.6, 2, 3)), 0.16 * (1 - win(r, 0.34, 0.6, 2, 3))); sl.position.z = sp[2]; }
    else if (a === 'cyl') { mg.position.set(mp[0] - open * 0.05, mp[1] - open * 0.012, mp[2]); mg.rotation.z = open * 0.6 + (r >= 0 ? r * 6 : 0) * open + gun.kick * 0.5; }
    else if (a === 'belt') { sl.rotation.x = open * 0.95; mg.position.set(mp[0], mp[1] - out * 0.26, mp[2]); mg.rotation.z = out * 0.3; hy = -out * 0.2; hz = out * 0.16; }
    else if (a === 'cell') { mg.position.set(mp[0], mp[1] + (gun.long ? -1 : 1) * out * 0.13, mp[2]); mg.rotation.y = out * 1.2; hy = gun.long ? -out * 0.14 : 0; hz = out * 0.08; }
    if (gun.handL && a !== 'break') gun.handL.position.set(gun.handRest[0], gun.handRest[1] + hy, gun.handRest[2] + hz);
  }
  for (const sh of VM.shells) {
    if (sh.life <= 0) continue;
    sh.life -= dt; sh.v.y -= 6 * dt; sh.m.position.addScaledVector(sh.v, dt); sh.m.rotation.x += sh.spin * dt; sh.m.rotation.z += sh.spin * 0.6 * dt;
    if (sh.life <= 0) sh.m.visible = false;
  }
  VM.light.intensity = Math.max(0, VM.light.intensity - dt * 70); VM.worldLight.intensity = Math.max(0, VM.worldLight.intensity - dt * 800);
  camo.emissiveMap.offset.y = VM.t * 0.25; camo.emissiveIntensity = 1.0 + Math.sin(VM.t * 5) * 0.35;
}
export function renderViewmodel() {
  const r = G.renderer; VM.camera.aspect = G.camera.aspect; VM.camera.updateProjectionMatrix();
  r.clearDepth(); r.render(VM.scene, VM.camera);
}
