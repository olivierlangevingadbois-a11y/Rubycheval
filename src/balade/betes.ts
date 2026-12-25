// Les animaux du pré, modelés comme le cheval, « en pâte à modeler ». Le modelage se fait à la
// fabrication du jeu (scripts/modeler.mjs) ; la tablette charge le résultat (moules/betes.bin).
// Repère de chaque animal : pieds à y = 0, regard vers +z.

import { distance, fondre, mailler, type Piece, type V3 } from '../cheval/forme';

export type Espece = 'lapin' | 'lapinBlanc' | 'canard' | 'caneton' | 'renard' | 'faon';
type PieceC = Omit<Piece, 'os'> & { teinte: string };
/** Petite boule ajoutée au montage : œil, nez, tache. */
export interface Point { p: V3; r: number; teinte: string; plat?: number }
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

export const BETES: Record<Espece, Partie[]> = {
  lapin: lapin('#b98a62', '#fbeedd'),
  lapinBlanc: lapin('#f4efe9', '#ffffff'),
  canard: canard('#ffffff', '#e6eef4', '#ffa22e'),
  caneton: canard('#ffd84d', '#f7c22e', '#ff9330'),
  renard,
  faon,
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
