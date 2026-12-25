// Le grand pré de la balade : relief, eau, chemin, arbres et obstacles. Aucun dessin ici,
// seulement des nombres, pour pouvoir tout vérifier automatiquement.
// Repère : la balade commence en regardant vers +z.

import { des } from '../monde/pre';

export type P2 = [number, number];
/** Ce que le cheval contourne. */
export interface Rond { x: number; z: number; r: number }
/** Ce que le cheval saute : un segment, et la moitié de sa largeur. */
export interface Barriere { a: P2; b: P2; demi: number; genre: 'tronc' | 'barre' | 'ruisseau' }
export interface Arbre { x: number; z: number; s: number; genre: 'feuillu' | 'sapin' | 'pommier' }

/** Jusqu'où le cheval peut aller. La clôture est juste derrière. */
export const RAYON = 33;
export const DEPART = { x: 0, z: -15 };
export const GRANGE = { x: -7, z: -27, porte: [-6, -21.6] as P2 };
export const ETANG = { x: 13, z: 9, r: 6.2, eau: -0.07 };

const lisse = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const ecart = (x: number, z: number, x2: number, z2: number) => Math.hypot(x - x2, z - z2);

/** Courbe douce qui passe par tous les points (Catmull-Rom). */
function courbe(p: P2[], ferme: boolean, pas = 8): P2[] {
  const n = p.length, r: P2[] = [];
  const q = (i: number) => (ferme ? p[(i + n) % n] : p[Math.min(n - 1, Math.max(0, i))]);
  for (let i = 0; i < (ferme ? n : n - 1); i++)
    for (let k = 0; k < pas; k++) {
      const t = k / pas, [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
      r.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3)) as P2);
    }
  r.push(ferme ? r[0] : p[n - 1]);
  return r;
}

export const RUISSEAUX = [
  courbe([[-46, 13], [-36, 10], [-26, 5], [-17, 7.5], [-8, 3], [0, 5.5], [9, 8]], false),
  courbe([[17, 10], [25, 15], [33, 12], [46, 16]], false),
];
export const DEMI_RUISSEAU = 0.55;
export const CHEMIN = courbe([[0, -15], [8, -11], [17, -7], [24, 1], [26, 14], [19, 23], [7, 25.5], [-6, 21], [-15, 14], [-20, 6], [-21, -3], [-15, -12], [-7, -16]], true);
export const ALLEE = courbe([[-6.4, -22], [-5, -18.5], [0, -15]], false);

/** Point d'un segment le plus proche de (x, z), avec sa position de 0 à 1. */
export function projeter(a: P2, b: P2, x: number, z: number) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  const px = a[0] + dx * t, pz = a[1] + dz * t;
  return { t, x: px, z: pz, d: Math.hypot(x - px, z - pz) };
}
export function loinDe(ligne: P2[], x: number, z: number) {
  let d = Infinity;
  for (let i = 1; i < ligne.length; i++) d = Math.min(d, projeter(ligne[i - 1], ligne[i], x, z).d);
  return d;
}
const loinRuisseau = (x: number, z: number) => Math.min(...RUISSEAUX.map((r) => loinDe(r, x, z)));

// --- Le relief, calculé une fois sur une grille ----------------------------------
export const COTE = 108, MAILLES = 72;
const PAS = COTE / MAILLES;
function brut(x: number, z: number) {
  const d = Math.hypot(x, z);
  let h = 0.6 * Math.sin(x * 0.16 + 1) * Math.cos(z * 0.13) + 0.35 * Math.sin(x * 0.25 + z * 0.2);
  h += lisse(35, 52, d) * (4.2 + 2.2 * Math.sin(Math.atan2(z, x) * 5 + 1)); // collines au loin
  h *= lisse(4, 13, Math.min(ecart(x, z, DEPART.x, DEPART.z), ecart(x, z, GRANGE.x, GRANGE.z)));
  h *= lisse(1.5, 8, loinRuisseau(x, z)) * 0.94 + 0.06 * +(d > 36);
  const e = ecart(x, z, ETANG.x, ETANG.z);
  h *= lisse(ETANG.r, ETANG.r + 8, e);
  return h - 0.42 * lisse(ETANG.r + 0.9, ETANG.r - 2, e);
}
const grille = new Float32Array((MAILLES + 1) ** 2);
for (let j = 0; j <= MAILLES; j++)
  for (let i = 0; i <= MAILLES; i++) grille[i + j * (MAILLES + 1)] = brut(i * PAS - COTE / 2, j * PAS - COTE / 2);

/** Hauteur du sol. Suit exactement les triangles dessinés : les sabots ne flottent pas. */
export function hauteur(x: number, z: number) {
  const u = Math.min(MAILLES - 0.001, Math.max(0, (x + COTE / 2) / PAS)), v = Math.min(MAILLES - 0.001, Math.max(0, (z + COTE / 2) / PAS));
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = i + j * (MAILLES + 1);
  const a = grille[k], d = grille[k + 1], b = grille[k + MAILLES + 1], c = grille[k + MAILLES + 2];
  return fu + fv < 1 ? a + fu * (d - a) + fv * (b - a) : c + (1 - fu) * (b - c) + (1 - fv) * (d - c);
}
export const dansLeau = (x: number, z: number) => ecart(x, z, ETANG.x, ETANG.z) < ETANG.r + 1 && hauteur(x, z) < ETANG.eau - 0.03;

/** Où un rayon (le doigt de Ruby) touche le sol. */
export function toucherSol(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }): P2 | null {
  let avant = 0;
  for (let t = 0.5; t < 90; t += 0.4) {
    if (o.y + d.y * t < hauteur(o.x + d.x * t, o.z + d.z * t)) {
      let a = avant, b = t;
      for (let i = 0; i < 8; i++) {
        const m = (a + b) / 2;
        if (o.y + d.y * m < hauteur(o.x + d.x * m, o.z + d.z * m)) b = m;
        else a = m;
      }
      return [o.x + d.x * b, o.z + d.z * b];
    }
    avant = t;
  }
  return null;
}

// --- À sauter ----------------------------------------------------------------
/** En travers du chemin, à une certaine part de la boucle (0 à 1). */
function enTravers(part: number, demiLong: number): [P2, P2] {
  const i = Math.floor(part * (CHEMIN.length - 1)), [x, z] = CHEMIN[i], [x2, z2] = CHEMIN[i + 1];
  const l = Math.hypot(x2 - x, z2 - z), nx = -(z2 - z) / l, nz = (x2 - x) / l;
  return [[x + nx * demiLong, z + nz * demiLong], [x - nx * demiLong, z - nz * demiLong]];
}
export const SAUTS: Barriere[] = [
  ...[0.12, 0.27, 0.45, 0.58, 0.8].map((p): Barriere => { const [a, b] = enTravers(p, 1.35); return { a, b, demi: 0.24, genre: 'tronc' }; }),
  // Le petit parcours : trois barres en ligne
  ...[-9, -3, 3].map((x): Barriere => ({ a: [x, -5.4], b: [x, -2.4], demi: 0.1, genre: 'barre' })),
];
export const BARRIERES: Barriere[] = [
  ...SAUTS,
  ...RUISSEAUX.flatMap((r) => r.slice(1).map((b, i): Barriere => ({ a: r[i], b, demi: DEMI_RUISSEAU, genre: 'ruisseau' }))),
];
const loinSaut = (x: number, z: number) => Math.min(...SAUTS.map((s) => projeter(s.a, s.b, x, z).d));

// --- Les arbres et les rochers ----------------------------------------------------
/** Place libre : loin de l'eau, des chemins, des sauts, de la grange et du départ ? */
export function libre(x: number, z: number, marge: number) {
  return ecart(x, z, ETANG.x, ETANG.z) > ETANG.r + 1.4 + marge && loinRuisseau(x, z) > 1.5 + marge && loinSaut(x, z) > 1.8 + marge &&
    loinDe(CHEMIN, x, z) > 0.7 + marge && loinDe(ALLEE, x, z) > 0.7 + marge && ecart(x, z, GRANGE.x, GRANGE.z) > 5 + marge && ecart(x, z, DEPART.x, DEPART.z) > 4 + marge;
}
const r = des(23);
export const ARBRES: Arbre[] = ([[19, -15], [24.5, -11], [14.5, -20]] as P2[]).map(([x, z]) => ({ x, z, s: 1.05, genre: 'pommier' }));
/** Le petit parcours et le champ de fleurs restent dégagés. */
const clairiere = (x: number, z: number) => x > -13 && x < 8 && z > -9 && z < 2;
for (let essai = 0; essai < 1400; essai++) {
  const foret = essai < 700;
  const x = r(-29, 29), z = foret ? r(12, 30) : r(-29, 10);
  if (Math.hypot(x, z) > RAYON - 3 || !libre(x, z, 1) || clairiere(x, z)) continue;
  if (ARBRES.some((a) => ecart(x, z, a.x, a.z) < (foret ? 3.8 : 6))) continue;
  ARBRES.push({ x, z, s: r(0.95, 1.35), genre: foret && r() < 0.5 ? 'sapin' : 'feuillu' });
}
export const ROCHERS = ([[6.2, 13.2], [19.6, 4.2], [-24, 9.4], [-11.5, 7.6], [27.5, -5], [-26, -10]] as P2[]).map(([x, z], i) => ({ x, z, s: 0.4 + (i % 3) * 0.13 }));

export const RONDS: Rond[] = [
  ...ARBRES.map((a) => ({ x: a.x, z: a.z, r: 0.3 * a.s + 0.6 })),
  ...ROCHERS.map((a) => ({ x: a.x, z: a.z, r: a.s + 0.35 })),
  { x: GRANGE.x, z: GRANGE.z, r: 4.3 },
];
