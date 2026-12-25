// Les animaux du pré, modelés comme le cheval, « en pâte à modeler ». Le modelage se fait à la
// fabrication du jeu (scripts/modeler.mjs) ; la tablette charge le résultat (moules/betes.bin).
// Repère de chaque animal : pieds à y = 0, regard vers +z.

import { distance, fondre, mailler, type Piece, type V3 } from '../cheval/forme';

export type Espece = 'lapin' | 'lapinBlanc' | 'canard' | 'caneton' | 'renard' | 'faon' | 'ecureuil' | 'herisson' | 'hibou' | 'crabe' | 'tortue' | 'dauphin' | 'renne' | 'manchot' | 'bebeManchot' | 'bonhomme';
type PieceC = Omit<Piece, 'os'> & { teinte: string };
/** Petite boule ajoutée au montage : œil, nez, tache. Avec `pique`, une épine dans cette direction. */
export interface Point { p: V3; r: number; teinte: string; plat?: number; pique?: V3 }
export interface Partie { nom: string; pivot: V3; pieces: PieceC[]; points?: Point[] }

const P = (teinte: string, a: V3, b: V3, ra: number, rb: number, k = 0.03): PieceC => ({ teinte, a, b, ra, rb, k });
const deux = (f: (s: 1 | -1) => PieceC[]) => [...f(1), ...f(-1)];
const yeux = (x: number, y: number, z: number, r: number): Point[] =>
  [1, -1].flatMap((s) => [{ p: [x * s, y, z] as V3, r, teinte: '#2a1a18' }, { p: [x * s + r * 0.35 * s, y + r * 0.42, z + r * 0.62] as V3, r: r * 0.36, teinte: '#ffffff' }]);

const lapin = (poil: string, clair: string): Partie[] => [
  {
    nom: 'corps', pivot: [0, 0, 0],
    pieces: [
      P(poil, [0, 0.17, -0.08], [0, 0.17, 0.07], 0.15, 0.115),
      ...deux((s) => [P(poil, [0.085 * s, 0.12, -0.1], [0.095 * s, 0.1, -0.04], 0.092, 0.075), P(clair, [0.095 * s, 0.032, -0.08], [0.095 * s, 0.03, 0.05], 0.034, 0.036, 0.02), P(poil, [0.05 * s, 0.13, 0.12], [0.05 * s, 0.035, 0.15], 0.04, 0.034, 0.02)]),
      P(clair, [0, 0.13, 0.13], [0, 0.17, 0.15], 0.07, 0.06),
      P(clair, [0, 0.19, -0.24], [0, 0.2, -0.25], 0.062, 0.058, 0.015),
    ],
  },
  {
    nom: 'tete', pivot: [0, 0.24, 0.12],
    pieces: [
      P(poil, [0, 0.33, 0.15], [0, 0.325, 0.19], 0.112, 0.1),
      ...deux((s) => [P(clair, [0.032 * s, 0.29, 0.255], [0.03 * s, 0.285, 0.265], 0.045, 0.042, 0.02), P(poil, [0.045 * s, 0.42, 0.13], [0.075 * s, 0.65, 0.09], 0.036, 0.03, 0.02), P('#ffb9c6', [0.048 * s, 0.46, 0.152], [0.074 * s, 0.63, 0.112], 0.018, 0.016, 0.006)]),
    ],
    points: [...yeux(0.074, 0.355, 0.24, 0.026), { p: [0, 0.316, 0.303], r: 0.016, teinte: '#f2809a' }],
  },
];

const canard = (plume: string, aile: string, bec: string): Partie[] => [{
  nom: 'corps', pivot: [0, 0, 0],
  pieces: [
    P(plume, [0, 0.1, -0.1], [0, 0.11, 0.1], 0.13, 0.125),
    P(plume, [0, 0.14, -0.18], [0, 0.25, -0.31], 0.08, 0.022, 0.05),
    ...deux((s) => [P(aile, [0.115 * s, 0.15, 0.08], [0.12 * s, 0.18, -0.17], 0.062, 0.024, 0.012)]),
    P(plume, [0, 0.18, 0.13], [0, 0.33, 0.16], 0.075, 0.066, 0.05),
    P(plume, [0, 0.37, 0.17], [0, 0.37, 0.19], 0.096, 0.09),
    P(bec, [0, 0.35, 0.27], [0, 0.34, 0.345], 0.036, 0.034, 0.008),
  ],
  points: yeux(0.066, 0.4, 0.25, 0.022),
}];

const patte = (nom: string, x: number, y: number, z: number, haut: number, ra: number, rb: number, poil: string, pied: string): Partie => ({
  nom, pivot: [x, y, z],
  pieces: [P(poil, [x, y - 0.02, z], [x, haut + 0.05, z + 0.005], ra, rb), P(pied, [x, haut, z + 0.005], [x, 0.03, z + 0.015], rb, rb * 1.05, 0.012)],
});
const quatre = (x: number, y: number, av: number, ar: number, ...r: [number, number, number, string, string]) =>
  [patte('AvG', x, y, av, ...r), patte('AvD', -x, y, av, ...r), patte('ArG', x, y, ar, ...r), patte('ArD', -x, y, ar, ...r)];

const ROUX = '#e8813a', CREME = '#fff3e2', BRUN = '#5a3a30', FAUVE = '#c98a52';
const renard: Partie[] = [
  {
    nom: 'corps', pivot: [0, 0.3, 0],
    pieces: [P(ROUX, [0, 0.31, -0.18], [0, 0.32, 0.13], 0.115, 0.12), P(CREME, [0, 0.29, 0.2], [0, 0.36, 0.23], 0.085, 0.07), P(ROUX, [0, 0.36, 0.14], [0, 0.47, 0.22], 0.09, 0.075, 0.05)],
  },
  {
    nom: 'tete', pivot: [0, 0.46, 0.2],
    pieces: [
      P(ROUX, [0, 0.54, 0.25], [0, 0.535, 0.28], 0.13, 0.12),
      ...deux((s) => [P(CREME, [0.07 * s, 0.485, 0.3], [0.04 * s, 0.475, 0.36], 0.058, 0.045, 0.03), P(ROUX, [0.085 * s, 0.62, 0.23], [0.115 * s, 0.75, 0.22], 0.055, 0.02, 0.02), P(BRUN, [0.11 * s, 0.73, 0.222], [0.117 * s, 0.76, 0.22], 0.027, 0.018, 0.01), P(CREME, [0.085 * s, 0.63, 0.267], [0.105 * s, 0.69, 0.25], 0.024, 0.014, 0.006)]),
      P(ROUX, [0, 0.505, 0.36], [0, 0.49, 0.43], 0.052, 0.036, 0.04),
    ],
    points: [...yeux(0.078, 0.555, 0.362, 0.026), { p: [0, 0.497, 0.466], r: 0.023, teinte: '#2a1a18' }],
  },
  { nom: 'queue', pivot: [0, 0.35, -0.27], pieces: [P(ROUX, [0, 0.35, -0.27], [0, 0.37, -0.5], 0.045, 0.1), P(ROUX, [0, 0.37, -0.5], [0, 0.43, -0.66], 0.1, 0.075, 0.05), P(CREME, [0, 0.45, -0.7], [0, 0.49, -0.78], 0.062, 0.02, 0.03)] },
  ...quatre(0.075, 0.27, 0.14, -0.2, 0.13, 0.055, 0.036, ROUX, BRUN),
];
const TACHES: [number, number, number][] = [[0.05, 0.665, -0.2], [-0.06, 0.66, -0.13], [0.06, 0.67, -0.05], [-0.05, 0.668, 0.02], [0.095, 0.63, -0.13], [-0.105, 0.625, -0.04], [0.105, 0.625, 0.03], [-0.1, 0.62, -0.21], [0.0, 0.685, 0.08], [0.115, 0.6, -0.24], [0.13, 0.575, -0.05]];
const faon: Partie[] = [
  {
    nom: 'corps', pivot: [0, 0.5, 0],
    pieces: [P(FAUVE, [0, 0.54, -0.18], [0, 0.545, 0.13], 0.138, 0.128), P(CREME, [0, 0.45, -0.1], [0, 0.46, 0.1], 0.085, 0.085, 0.03), P(FAUVE, [0, 0.6, 0.16], [0, 0.8, 0.26], 0.09, 0.07, 0.06), P(CREME, [0, 0.64, 0.255], [0, 0.72, 0.29], 0.045, 0.04, 0.02), P(CREME, [0, 0.62, -0.31], [0, 0.66, -0.36], 0.05, 0.035, 0.02)],
    points: TACHES.map((p) => ({ p, r: 0.024, teinte: '#fff6ea', plat: 1 })),
  },
  {
    nom: 'tete', pivot: [0, 0.8, 0.26],
    pieces: [
      P(FAUVE, [0, 0.9, 0.29], [0, 0.89, 0.33], 0.12, 0.108),
      P(CREME, [0, 0.845, 0.42], [0, 0.835, 0.46], 0.066, 0.055, 0.04),
      ...deux((s) => [P(FAUVE, [0.1 * s, 0.97, 0.25], [0.25 * s, 1.05, 0.21], 0.04, 0.022, 0.02), P(FAUVE, [0.15 * s, 1.0, 0.24], [0.2 * s, 1.02, 0.225], 0.052, 0.045, 0.03), P('#ffc4c4', [0.15 * s, 1.0, 0.276], [0.215 * s, 1.03, 0.25], 0.024, 0.016, 0.006)]),
    ],
    points: [...yeux(0.088, 0.915, 0.388, 0.034), { p: [0, 0.868, 0.508], r: 0.024, teinte: '#3a2420' }],
  },
  ...quatre(0.085, 0.46, 0.13, -0.2, 0.09, 0.06, 0.032, FAUVE, BRUN),
];

// --- La forêt
const NOISETTE = '#cc6b3a', BRUN_CLAIR = '#ffe9d2';
const ecureuil: Partie[] = [
  {
    nom: 'corps', pivot: [0, 0, 0],
    pieces: [
      P(NOISETTE, [0, 0.13, -0.05], [0, 0.21, 0.04], 0.1, 0.084), P(BRUN_CLAIR, [0, 0.14, 0.06], [0, 0.21, 0.08], 0.062, 0.055, 0.02),
      ...deux((s) => [P(NOISETTE, [0.075 * s, 0.09, -0.04], [0.08 * s, 0.06, 0], 0.066, 0.05), P(BRUN_CLAIR, [0.075 * s, 0.026, -0.03], [0.075 * s, 0.026, 0.07], 0.027, 0.028, 0.015), P(NOISETTE, [0.06 * s, 0.2, 0.09], [0.03 * s, 0.15, 0.155], 0.031, 0.025, 0.015)]),
    ],
  },
  {
    nom: 'tete', pivot: [0, 0.27, 0.06],
    pieces: [
      P(NOISETTE, [0, 0.35, 0.08], [0, 0.345, 0.12], 0.102, 0.09),
      ...deux((s) => [P(BRUN_CLAIR, [0.032 * s, 0.312, 0.175], [0.028 * s, 0.306, 0.185], 0.04, 0.038, 0.02), P(NOISETTE, [0.055 * s, 0.43, 0.06], [0.075 * s, 0.53, 0.05], 0.034, 0.014, 0.02)]),
    ],
    points: [...yeux(0.066, 0.365, 0.172, 0.026), { p: [0, 0.332, 0.222], r: 0.015, teinte: '#3a2420' }],
  },
  { nom: 'queue', pivot: [0, 0.08, -0.13], pieces: [P(NOISETTE, [0, 0.1, -0.14], [0, 0.26, -0.27], 0.05, 0.095), P(NOISETTE, [0, 0.26, -0.27], [0, 0.47, -0.22], 0.095, 0.092, 0.05), P('#f0a06a', [0, 0.53, -0.18], [0, 0.55, -0.12], 0.07, 0.045, 0.03)] },
];
const epines: Point[] = Array.from({ length: 74 }, (_, i) => {
  const a = i * 2.39996, h = 0.05 + (i / 74) * 0.93, k = Math.sqrt(1 - h * h), n: V3 = [Math.cos(a) * k, h, Math.sin(a) * k];
  return { p: [n[0] * 0.15, 0.15 + n[1] * 0.145, -0.03 + n[2] * 0.2] as V3, r: 0.019, teinte: i % 3 ? '#8d6a54' : '#c9a688', pique: [n[0], n[1] + 0.1, n[2] - 0.45] as V3 };
}).filter((e) => e.p[2] < 0.1 || e.p[1] > 0.24);
const herisson: Partie[] = [
  {
    nom: 'corps', pivot: [0, 0, 0],
    pieces: [P('#7a5a48', [0, 0.16, -0.09], [0, 0.16, 0.04], 0.14, 0.135), P('#f3d8b4', [0, 0.1, -0.06], [0, 0.1, 0.1], 0.1, 0.09, 0.02), ...deux((s) => [P('#f3d8b4', [0.07 * s, 0.03, 0.08], [0.07 * s, 0.026, 0.11], 0.027, 0.026, 0.012), P('#f3d8b4', [0.07 * s, 0.03, -0.12], [0.07 * s, 0.026, -0.09], 0.027, 0.026, 0.012)])],
    points: epines,
  },
  {
    nom: 'tete', pivot: [0, 0.14, 0.1],
    pieces: [P('#f3d8b4', [0, 0.15, 0.13], [0, 0.128, 0.25], 0.088, 0.03, 0.03), ...deux((s) => [P('#f3d8b4', [0.065 * s, 0.215, 0.12], [0.07 * s, 0.222, 0.115], 0.032, 0.03, 0.01)])],
    points: [...yeux(0.05, 0.178, 0.196, 0.021), { p: [0, 0.137, 0.285], r: 0.024, teinte: '#2a1a18' }],
  },
];
const PLUME = '#a67c56';
const hibou: Partie[] = [
  {
    nom: 'corps', pivot: [0, 0, 0],
    pieces: [P(PLUME, [0, 0.2, 0], [0, 0.34, 0], 0.15, 0.15), P('#fbe6c6', [0, 0.2, 0.085], [0, 0.3, 0.09], 0.09, 0.08, 0.02), ...deux((s) => [P('#855f41', [0.14 * s, 0.31, -0.01], [0.155 * s, 0.13, -0.03], 0.056, 0.03, 0.015), P('#ffa22e', [0.055 * s, 0.03, 0.06], [0.055 * s, 0.03, 0.1], 0.028, 0.024, 0.01)])],
  },
  {
    nom: 'tete', pivot: [0, 0.42, 0],
    pieces: [P(PLUME, [0, 0.5, 0], [0, 0.5, 0.02], 0.155, 0.15), ...deux((s) => [P('#855f41', [0.1 * s, 0.62, 0], [0.145 * s, 0.72, -0.01], 0.036, 0.012, 0.02), P('#fbe6c6', [0.064 * s, 0.51, 0.118], [0.064 * s, 0.51, 0.124], 0.064, 0.062, 0.008)]), P('#ffa22e', [0, 0.462, 0.178], [0, 0.44, 0.19], 0.024, 0.012, 0.005)],
    points: [1, -1].flatMap((s) => [{ p: [0.064 * s, 0.515, 0.164] as V3, r: 0.04, teinte: '#ffc93d' }, { p: [0.062 * s, 0.515, 0.185] as V3, r: 0.027, teinte: '#2a1a18' }, { p: [0.07 * s, 0.527, 0.206] as V3, r: 0.01, teinte: '#ffffff' }]),
  },
];

// --- La plage
const CORAIL = '#f2644e';
const pince = (nom: string, s: 1 | -1): Partie => ({
  nom, pivot: [0.15 * s, 0.14, 0.07],
  pieces: [P(CORAIL, [0.15 * s, 0.14, 0.07], [0.25 * s, 0.19, 0.17], 0.028, 0.03, 0.01), P('#ff8468', [0.27 * s, 0.22, 0.2], [0.29 * s, 0.29, 0.22], 0.058, 0.026, 0.015), P('#ff8468', [0.22 * s, 0.22, 0.22], [0.2 * s, 0.28, 0.24], 0.036, 0.016, 0.012)],
});
const crabe: Partie[] = [
  {
    nom: 'corps', pivot: [0, 0, 0],
    pieces: [P(CORAIL, [-0.09, 0.14, 0], [0.09, 0.14, 0], 0.108, 0.108, 0.02), P('#ffd9c4', [-0.06, 0.09, 0.05], [0.06, 0.09, 0.05], 0.07, 0.07, 0.02), ...deux((s) => [...[-0.07, 0, 0.07].map((z) => P('#d94c3a', [0.13 * s, 0.1, z], [0.25 * s, 0.022, z * 1.7], 0.024, 0.015, 0.01)), P(CORAIL, [0.055 * s, 0.22, 0.05], [0.06 * s, 0.31, 0.06], 0.017, 0.018, 0.008)])],
    points: [1, -1].flatMap((s) => [{ p: [0.06 * s, 0.335, 0.065] as V3, r: 0.038, teinte: '#ffffff' }, { p: [0.06 * s, 0.338, 0.092] as V3, r: 0.022, teinte: '#2a1a18' }]),
  },
  pince('pinceG', 1), pince('pinceD', -1),
];
const VERT = '#8fd07c';
const nageoire = (nom: string, s: 1 | -1, z: number, l: number): Partie => ({ nom, pivot: [0.12 * s, 0.08, z], pieces: [P(VERT, [0.12 * s, 0.08, z], [(0.14 + l) * s, 0.032, z + (z > 0 ? 0.08 : -0.06)], 0.045, 0.028, 0.02)] });
const tortue: Partie[] = [
  {
    nom: 'corps', pivot: [0, 0, 0],
    pieces: [P('#4f9a5e', [0, 0.16, -0.07], [0, 0.16, 0.06], 0.17, 0.165, 0.02), P('#f3e0a6', [0, 0.085, -0.1], [0, 0.085, 0.1], 0.135, 0.13, 0.01), P(VERT, [0, 0.09, -0.22], [0, 0.08, -0.29], 0.035, 0.012, 0.02)],
    points: ([[0, 0.325, 0], [0.09, 0.29, 0.07], [-0.09, 0.29, 0.07], [0.09, 0.29, -0.09], [-0.09, 0.29, -0.09], [0, 0.29, 0.14], [0, 0.29, -0.16], [0.145, 0.22, -0.01], [-0.145, 0.22, -0.01]] as V3[]).map((p) => ({ p, r: 0.042, teinte: '#a5dd86' })),
  },
  { nom: 'tete', pivot: [0, 0.13, 0.2], pieces: [P(VERT, [0, 0.14, 0.2], [0, 0.23, 0.29], 0.055, 0.074, 0.03), P(VERT, [0, 0.215, 0.33], [0, 0.21, 0.35], 0.05, 0.046, 0.02)], points: yeux(0.052, 0.262, 0.34, 0.023) },
  nageoire('AvG', 1, 0.12, 0.14), nageoire('AvD', -1, 0.12, 0.14), nageoire('ArG', 1, -0.14, 0.06), nageoire('ArD', -1, -0.14, 0.06),
];
const MARIN = '#6ea9dc';
const dauphin: Partie[] = [{
  nom: 'corps', pivot: [0, 0, 0],
  pieces: [
    P(MARIN, [0, 0, -0.22], [0, 0.02, 0.2], 0.165, 0.205, 0.1), P(MARIN, [0, 0, -0.22], [0, 0.03, -0.7], 0.16, 0.05, 0.1), P('#eaf5fd', [0, -0.075, -0.15], [0, -0.065, 0.25], 0.12, 0.155, 0.02),
    P(MARIN, [0, 0.0, 0.36], [0, -0.02, 0.54], 0.075, 0.042, 0.05), P('#5a94c9', [0, 0.17, -0.02], [0, 0.37, -0.17], 0.055, 0.015, 0.04),
    ...deux((s) => [P('#5a94c9', [0.02 * s, 0.03, -0.72], [0.24 * s, 0.04, -0.88], 0.045, 0.018, 0.04), P('#5a94c9', [0.15 * s, -0.07, 0.12], [0.33 * s, -0.17, -0.02], 0.045, 0.015, 0.03)]),
  ],
  points: yeux(0.168, 0.05, 0.29, 0.026),
}];

// --- La montagne enneigée
const POIL = '#b58a68';
const renne: Partie[] = [
  {
    nom: 'corps', pivot: [0, 0.5, 0],
    pieces: [P(POIL, [0, 0.54, -0.18], [0, 0.545, 0.13], 0.15, 0.14), P('#f4e6d4', [0, 0.46, 0.12], [0, 0.66, 0.24], 0.1, 0.085, 0.04), P(POIL, [0, 0.6, 0.14], [0, 0.8, 0.25], 0.095, 0.075, 0.06), P('#f4e6d4', [0, 0.62, -0.32], [0, 0.66, -0.37], 0.052, 0.036, 0.02), P('#e2453f', [-0.05, 0.73, 0.23], [0.05, 0.73, 0.23], 0.09, 0.09, 0.008)],
    points: [{ p: [0, 0.665, 0.345], r: 0.036, teinte: '#ffc93d' }],
  },
  {
    nom: 'tete', pivot: [0, 0.8, 0.26],
    pieces: [
      P(POIL, [0, 0.9, 0.29], [0, 0.89, 0.33], 0.122, 0.11), P('#f4e6d4', [0, 0.845, 0.42], [0, 0.835, 0.47], 0.07, 0.06, 0.04),
      ...deux((s) => [P(POIL, [0.1 * s, 0.94, 0.25], [0.24 * s, 0.97, 0.2], 0.036, 0.022, 0.02), P('#8a6243', [0.05 * s, 0.99, 0.25], [0.12 * s, 1.2, 0.17], 0.025, 0.02, 0.01), P('#8a6243', [0.12 * s, 1.2, 0.17], [0.25 * s, 1.37, 0.2], 0.02, 0.016, 0.01), P('#8a6243', [0.1 * s, 1.12, 0.2], [0.17 * s, 1.2, 0.31], 0.018, 0.015, 0.01), P('#8a6243', [0.17 * s, 1.27, 0.18], [0.13 * s, 1.4, 0.22], 0.018, 0.014, 0.01)]),
    ],
    points: [...yeux(0.09, 0.915, 0.39, 0.034), { p: [0, 0.872, 0.525], r: 0.044, teinte: '#e8413c' }],
  },
  ...quatre(0.088, 0.46, 0.13, -0.2, 0.09, 0.062, 0.036, POIL, '#5a4038'),
];
const aile = (nom: string, s: 1 | -1, c: string): Partie => ({ nom, pivot: [0.115 * s, 0.31, 0], pieces: [P(c, [0.12 * s, 0.3, 0], [0.185 * s, 0.14, -0.01], 0.032, 0.022, 0.01)] });
const manchot = (dos: string, ailes: string): Partie[] => [
  {
    nom: 'corps', pivot: [0, 0, 0],
    pieces: [P(dos, [0, 0.17, 0], [0, 0.29, 0], 0.14, 0.12), P('#ffffff', [0, 0.16, 0.06], [0, 0.28, 0.055], 0.105, 0.088, 0.012), ...deux((s) => [P('#ffa22e', [0.06 * s, 0.026, 0.02], [0.065 * s, 0.024, 0.1], 0.032, 0.03, 0.01)]), P(dos, [0, 0.08, -0.13], [0, 0.06, -0.18], 0.04, 0.015, 0.03)],
  },
  { nom: 'tete', pivot: [0, 0.36, 0], pieces: [P(dos, [0, 0.45, 0], [0, 0.45, 0.02], 0.12, 0.115), ...deux((s) => [P('#ffffff', [0.045 * s, 0.44, 0.07], [0.045 * s, 0.44, 0.076], 0.058, 0.056, 0.01)]), P('#ffa22e', [0, 0.42, 0.125], [0, 0.413, 0.165], 0.027, 0.013, 0.005)], points: yeux(0.047, 0.468, 0.122, 0.021) },
  aile('aileG', 1, ailes), aile('aileD', -1, ailes),
];
const NEIGE = '#fbfdff';
const bonhomme: Partie[] = [
  {
    nom: 'corps', pivot: [0, 0, 0],
    pieces: [
      P(NEIGE, [0, 0.3, 0], [0, 0.31, 0], 0.34, 0.34, 0.02), P(NEIGE, [0, 0.76, 0], [0, 0.77, 0], 0.25, 0.25, 0.02),
      P('#e2453f', [-0.1, 0.99, 0.03], [0.1, 0.99, 0.03], 0.11, 0.11, 0.01), P('#e2453f', [0.12, 0.95, 0.15], [0.16, 0.68, 0.25], 0.055, 0.05, 0.01),
      ...deux((s) => [P('#7a4f35', [0.2 * s, 0.83, 0], [0.52 * s, 1.03, 0.06], 0.026, 0.018, 0.005), P('#7a4f35', [0.45 * s, 0.98, 0.05], [0.5 * s, 1.12, 0.05], 0.016, 0.012, 0.005)]),
    ],
    points: [0.72, 0.84].map((y) => ({ p: [0, y, y > 0.8 ? 0.245 : 0.252] as V3, r: 0.03, teinte: '#3b4a66' })),
  },
  {
    nom: 'tete', pivot: [0, 1.02, 0],
    pieces: [P(NEIGE, [0, 1.2, 0], [0, 1.21, 0], 0.205, 0.205, 0.01), P('#ff8a2e', [0, 1.19, 0.19], [0, 1.17, 0.4], 0.045, 0.014, 0.004), P('#3b4a66', [0, 1.41, -0.02], [0, 1.58, -0.02], 0.135, 0.13, 0.01), P('#3b4a66', [-0.12, 1.38, -0.02], [0.12, 1.38, -0.02], 0.06, 0.06, 0.03), P('#3b4a66', [0, 1.38, -0.14], [0, 1.38, 0.1], 0.06, 0.06, 0.03), P('#e2453f', [-0.05, 1.46, -0.02], [0.05, 1.46, -0.02], 0.1, 0.1, 0.006)],
    points: [...yeux(0.075, 1.26, 0.178, 0.032), ...[-2, -1, 0, 1, 2].map((k) => ({ p: [k * 0.036, 1.105 + k * k * 0.008, 0.188 - k * k * 0.004] as V3, r: 0.014, teinte: '#3b4a66' }))],
  },
];

export const BETES: Record<Espece, Partie[]> = {
  lapin: lapin('#b98a62', '#fbeedd'),
  lapinBlanc: lapin('#f4efe9', '#ffffff'),
  canard: canard('#ffffff', '#e6eef4', '#ffa22e'),
  caneton: canard('#ffd84d', '#f7c22e', '#ff9330'),
  renard,
  faon,
  ecureuil,
  herisson,
  hibou,
  crabe,
  tortue,
  dauphin,
  renne,
  manchot: manchot('#3b4a66', '#2f3c55'),
  bebeManchot: manchot('#a3afc4', '#8f9cb4'),
  bonhomme,
};
/** Taille des mailles et format des nombres : 1 unité = 1/8000 m. */
const MAILLE = 0.027;
export const FINESSE_BETES = 8000;

const rvb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Pour chaque partie : [sommets, indices], positions (Int16 × 3), indices, normales (Int8 × 3), couleurs (Uint8 × 3). */
export function moulerBetes(): Uint8Array {
  const parties: Uint8Array[] = [];
  const caler = (t: { buffer: ArrayBufferLike; byteOffset: number; byteLength: number }) => {
    const o = new Uint8Array(Math.ceil(t.byteLength / 4) * 4);
    o.set(new Uint8Array(t.buffer, t.byteOffset, t.byteLength));
    parties.push(o);
  };
  for (const { pieces } of Object.values(BETES).flat()) {
    const min: V3 = [1e3, 1e3, 1e3], max: V3 = [-1e3, -1e3, -1e3];
    for (const q of pieces) for (const [p, r] of [[q.a, q.ra], [q.b, q.rb]] as const) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k] - r - 0.05);
      max[k] = Math.max(max[k], p[k] + r + 0.05);
    }
    const formes = pieces.map((q) => ({ ...q, os: '' }));
    const m = mailler(fondre(formes), min, max, MAILLE), n = m.positions.length / 3;
    const teintes = pieces.map((q) => rvb(q.teinte)), col = new Uint8Array(n * 3);
    for (let i = 0; i < n; i++) {
      const d = formes.map((q) => distance(q, m.positions[i * 3], m.positions[i * 3 + 1], m.positions[i * 3 + 2]));
      const w = d.map((x) => Math.exp(-(x - Math.min(...d)) / 0.005)), t = w.reduce((a, b) => a + b);
      for (let k = 0; k < 3; k++) col[i * 3 + k] = w.reduce((s, x, j) => s + (x / t) * teintes[j][k], 0);
    }
    caler(new Uint32Array([n, m.indices.length]));
    caler(new Int16Array(m.positions.map((x) => Math.round(x * FINESSE_BETES))));
    caler(new Uint16Array(m.indices));
    caler(new Int8Array(m.normales.map((x) => Math.round(x * 127))));
    caler(col);
  }
  const sortie = new Uint8Array(parties.reduce((t, p) => t + p.length, 0));
  let o = 0;
  for (const p of parties) {
    sortie.set(p, o);
    o += p.length;
  }
  return sortie;
}
