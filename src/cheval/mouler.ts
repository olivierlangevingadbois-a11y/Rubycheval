// Modelage des chevaux. Exécuté à la fabrication du jeu (scripts/modeler.mjs), pas sur
// la tablette : le résultat est rangé dans de petits fichiers binaires.

import type { Silhouette } from '../data/robes';
import { anatomie } from './anatomie';
import { ajouter, distance, fondre, mailler, type Champ, type Maillage, type Piece, type V3 } from './forme';

export const lire = (t: ArrayLike<number>, i: number): V3 => [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]];

/** Positions : 1 unité = 1/8000 m. */
export const FINESSE = 8000;

/** De quels os dépend un point, et dans quelle proportion (4 os au plus). */
export function poids(pieces: Piece[], noms: string[], p: V3): [number, number][] {
  const d = pieces.map((q) => distance(q, ...p));
  const min = Math.min(...d);
  const somme = new Map<number, number>();
  pieces.forEach((q, i) => {
    const w = Math.exp(-(d[i] - min) / 0.03) - 0.05; // les pièces éloignées ne comptent pas
    if (w <= 0) return;
    const o = noms.indexOf(q.os);
    somme.set(o, Math.max(somme.get(o) ?? 0, w));
  });
  const tri = [...somme].sort((x, y) => y[1] - x[1]).slice(0, 4);
  const total = tri.reduce((s, x) => s + x[1], 0);
  return tri.map(([o, w]) => [o, w / total]);
}

/**
 * Format d'une partie : [sommets, indices] en Uint32, puis positions (Int16 × 3),
 * indices (Uint16), normales (Int8 × 3), os (Uint8 × 4), poids (Uint8 × 4),
 * ombre, position le long de la mèche et nuance (Uint8 chacun). Le tout calé sur 4 octets.
 */
function ranger(m: Maillage, tout: Champ, attache: (p: V3) => [number, number][], meche: (p: V3) => [number, number]) {
  const n = m.positions.length / 3;
  if (n > 65535) throw new Error('Trop de sommets');
  const pos = new Int16Array(m.positions.map((x) => Math.round(x * FINESSE)));
  const nor = new Int8Array(m.normales.map((x) => Math.round(x * 127)));
  const os = new Uint8Array(n * 4), w = new Uint8Array(n * 4);
  const ombre = new Uint8Array(n), t = new Uint8Array(n), nuance = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = lire(m.positions, i), g = lire(m.normales, i);
    let reste = 255;
    const liste = attache(p);
    liste.forEach(([o, x], k) => {
      os[i * 4 + k] = o;
      reste -= w[i * 4 + k] = Math.round(x * 255);
    });
    w[i * 4] += reste; // le total fait toujours exactement 255
    // Ombre douce dans les creux
    let occ = 0;
    for (let k = 1; k <= 4; k++) {
      const h = 0.035 * k;
      occ += Math.max(0, h - tout(...ajouter(p, g, h))) / 2 ** k / h;
    }
    ombre[i] = 255 * (1 - 0.55 * Math.min(1, occ));
    [t[i], nuance[i]] = meche(p).map((x) => Math.round(x * 255));
  }
  return [new Uint32Array([n, m.indices.length]), pos, new Uint16Array(m.indices), nor, os, w, ombre, t, nuance];
}

/** `gros` : agrandit les mailles, pour les chevaux qu'on voit de loin. */
export function mouler(s: Silhouette, gros = 1): Uint8Array {
  const a = anatomie(s);
  const crins = fondre(a.crins);
  const tout: Champ = (x, y, z) => Math.min(a.champ(x, y, z), crins(x, y, z));
  const H = a.crane[1] + 0.42;
  const noms = a.os.map((o) => o.nom);
  const peau = a.corps.filter((p) => !p.creuse);
  const queue = a.crins.filter((p) => p.os.startsWith('queue'));
  const meche = (p: V3): [number, number] => {
    let dMin = 1e3, r: [number, number] = [0, 0];
    a.crins.forEach((q, n) => {
      const d = distance(q, ...p);
      if (d < dMin) [dMin, r] = [d, [q.t, (n * 0.618) % 1]];
    });
    return r;
  };
  const parties = [
    ...ranger(mailler(a.champ, [-0.42, -0.06, -0.78], [0.42, H, 1.35], 0.025 * gros), tout, (p) => poids(peau, noms, p), () => [0, 0]),
    // Les crins du cou suivent exactement la peau : mêmes poids que le corps
    ...ranger(mailler(crins, [-0.4, 0.1, -1.1], [0.4, H, 1.2], 0.022 * gros), tout, (p) => poids(p[2] < -0.5 ? queue : peau, noms, p), meche),
  ];
  const caler = (x: number) => Math.ceil(x / 4) * 4;
  const sortie = new Uint8Array(parties.reduce((t, p) => t + caler(p.byteLength), 0));
  let o = 0;
  for (const p of parties) {
    sortie.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), o);
    o += caler(p.byteLength);
  }
  return sortie;
}
