// Le relief d'un lieu de balade : sol, eau, chemin, arbres et obstacles. Aucun dessin ici,
// seulement des nombres, pour pouvoir tout vérifier automatiquement. Chaque lieu est décrit
// par un plan (voir plans.ts) ; ce fichier en fait un terrain où le cheval peut se promener.
// Repère : la balade commence en regardant vers +z.

import type { IdLieu } from '../data/lieux';
import { des } from '../monde/pre';

export type P2 = [number, number];
/** Ce que le cheval contourne. */
export interface Rond { x: number; z: number; r: number }
/** Ce que le cheval saute : un segment, et la moitié de sa largeur. */
export interface Barriere { a: P2; b: P2; demi: number; genre: 'tronc' | 'barre' | 'ruisseau' }
export interface Arbre { x: number; z: number; s: number; genre: string }
/** Une chose à voir, dessinée par le paysage : `r` est son encombrement. */
export interface Objet { genre: string; x: number; z: number; s: number; r: number; tour?: number }
export interface Etang { x: number; z: number; r: number; eau: number; /** Gelé : on marche dessus. */ glace?: boolean }

export interface Plan {
  id: IdLieu;
  /** Force des collines, 1 pour le pré. */
  bosses: number;
  etang: Etang | null;
  /** Points de passage des ruisseaux. */
  ruisseaux: P2[][];
  /** Où commence la mer (en z), ou rien. */
  mer: number | null;
  chemin: P2[];
  /** Troncs en travers du chemin, à ces parts de la boucle (0 à 1). */
  troncs: number[];
  /** Barres de couleur : les deux bouts de chacune. */
  barres: [P2, P2][];
  graine: number;
  /** Arbres placés à la main, puis semés au hasard dans des zones. */
  arbres: Arbre[];
  bois: { essais: number; x: P2; z: P2; ecart: number; genres: string[] }[];
  /** Reste dégagé, sans arbre. */
  clairiere(x: number, z: number): boolean;
  rochers: P2[];
  objets: Objet[];
}

/** Jusqu'où le cheval peut aller. */
export const RAYON = 33;
export const DEPART = { x: 0, z: -15 };
/** La grange du pré, ou la maison des autres lieux : la toucher ramène à l'écurie. */
export const GRANGE = { x: -7, z: -27, porte: [-6, -21.6] as P2 };
export const EAU_MER = -0.12;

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

export const DEMI_RUISSEAU = 0.55;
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

export const COTE = 108, MAILLES = 72;
const PAS = COTE / MAILLES;

export type Terrain = ReturnType<typeof creerTerrain>;

export function creerTerrain(plan: Plan) {
  const { id, etang, mer } = plan;
  const ruisseaux = plan.ruisseaux.map((l) => courbe(l, false)), chemin = courbe(plan.chemin, true);
  const loinRuisseau = (x: number, z: number) => Math.min(Infinity, ...ruisseaux.map((r) => loinDe(r, x, z)));
  const loinEtang = (x: number, z: number) => (etang ? ecart(x, z, etang.x, etang.z) - etang.r : Infinity);
  /** Distance au rivage : positive dans la mer. Le bord ondule un peu. */
  const versMer = (x: number, z: number) => (mer === null ? -Infinity : z - mer - 1.5 * Math.sin(x * 0.13 + 0.5) - 0.5 * Math.sin(x * 0.33));

  // --- Le relief, calculé une fois sur une grille ----------------------------------
  function brut(x: number, z: number) {
    const d = Math.hypot(x, z), u = versMer(x, z);
    let h = plan.bosses * (0.6 * Math.sin(x * 0.16 + 1) * Math.cos(z * 0.13) + 0.35 * Math.sin(x * 0.25 + z * 0.2));
    h += lisse(35, 52, d) * (4.2 + 2.2 * Math.sin(Math.atan2(z, x) * 5 + 1)) * (1 - lisse(-22, -4, u)); // collines au loin
    h *= lisse(4, 13, Math.min(ecart(x, z, DEPART.x, DEPART.z), ecart(x, z, GRANGE.x, GRANGE.z)));
    h *= lisse(1.5, 8, loinRuisseau(x, z)) * 0.94 + 0.06 * +(d > 36);
    // Au bord de la mer, pas de creux dans le sable : l'eau y ferait des flaques
    if (mer !== null) h = (h + Math.sqrt(h * h + 0.03)) * 0.5 * (1 - lisse(-10, -1, u)) - 0.52 * lisse(-1, 7, u);
    if (!etang) return h;
    const e = loinEtang(x, z) + etang.r;
    h *= lisse(etang.r, etang.r + 8, e);
    return h - (etang.glace ? 0.02 : 0.42) * lisse(etang.r + 0.9, etang.r - 2, e);
  }
  const grille = new Float32Array((MAILLES + 1) ** 2);
  for (let j = 0; j <= MAILLES; j++)
    for (let i = 0; i <= MAILLES; i++) grille[i + j * (MAILLES + 1)] = brut(i * PAS - COTE / 2, j * PAS - COTE / 2);

  /** Hauteur du sol. Suit exactement les triangles dessinés : les sabots ne flottent pas. */
  function hauteur(x: number, z: number) {
    const u = Math.min(MAILLES - 0.001, Math.max(0, (x + COTE / 2) / PAS)), v = Math.min(MAILLES - 0.001, Math.max(0, (z + COTE / 2) / PAS));
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = i + j * (MAILLES + 1);
    const a = grille[k], d = grille[k + 1], b = grille[k + MAILLES + 1], c = grille[k + MAILLES + 2];
    return fu + fv < 1 ? a + fu * (d - a) + fv * (b - a) : c + (1 - fu) * (b - c) + (1 - fv) * (d - c);
  }
  const dansLeau = (x: number, z: number) =>
    (!!etang && !etang.glace && loinEtang(x, z) < 1 && hauteur(x, z) < etang.eau - 0.03) || (versMer(x, z) > -2 && hauteur(x, z) < EAU_MER - 0.03);

  /** Où un rayon (le doigt de Ruby) touche le sol. */
  function toucherSol(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }): P2 | null {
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

  /** Ramène un point dans le lieu : ni trop loin, ni trop profond dans la mer. */
  function borner(x: number, z: number, marge = 0): P2 {
    const d = Math.hypot(x, z), max = RAYON - marge;
    if (d > max) [x, z] = [(x / d) * max, (z / d) * max];
    return [x, Math.min(z, z - versMer(x, z) + 8 - marge)];
  }

  // --- À sauter ----------------------------------------------------------------
  /** En travers du chemin, à une certaine part de la boucle (0 à 1). */
  function enTravers(part: number, demiLong: number): [P2, P2] {
    const i = Math.floor(part * (chemin.length - 1)), [x, z] = chemin[i], [x2, z2] = chemin[i + 1];
    const l = Math.hypot(x2 - x, z2 - z), nx = -(z2 - z) / l, nz = (x2 - x) / l;
    return [[x + nx * demiLong, z + nz * demiLong], [x - nx * demiLong, z - nz * demiLong]];
  }
  const sauts: Barriere[] = [
    ...plan.troncs.map((p): Barriere => { const [a, b] = enTravers(p, 1.35); return { a, b, demi: 0.24, genre: 'tronc' }; }),
    ...plan.barres.map(([a, b]): Barriere => ({ a, b, demi: 0.1, genre: 'barre' })),
  ];
  const barrieres: Barriere[] = [
    ...sauts,
    ...ruisseaux.flatMap((r) => r.slice(1).map((b, i): Barriere => ({ a: r[i], b, demi: DEMI_RUISSEAU, genre: 'ruisseau' }))),
  ];
  const loinSaut = (x: number, z: number) => Math.min(...sauts.map((s) => projeter(s.a, s.b, x, z).d));

  // --- Les arbres et les rochers ----------------------------------------------------
  /** Place libre : loin de l'eau, des chemins, des sauts, de la grange et du départ ? */
  const libre = (x: number, z: number, marge: number) =>
    loinEtang(x, z) > 1.4 + marge && loinRuisseau(x, z) > 1.5 + marge && versMer(x, z) < -1.5 - marge && loinSaut(x, z) > 1.8 + marge &&
    loinDe(chemin, x, z) > 0.7 + marge && loinDe(ALLEE, x, z) > 0.7 + marge && ecart(x, z, GRANGE.x, GRANGE.z) > 5 + marge && ecart(x, z, DEPART.x, DEPART.z) > 4 + marge;
  const r = des(plan.graine), arbres = [...plan.arbres];
  for (const { essais, x: bx, z: bz, ecart: espace, genres } of plan.bois)
    for (let essai = 0; essai < essais; essai++) {
      const x = r(...bx), z = r(...bz);
      if (Math.hypot(x, z) > RAYON - 3 || !libre(x, z, 1) || plan.clairiere(x, z)) continue;
      if (arbres.some((a) => ecart(x, z, a.x, a.z) < espace) || plan.objets.some((o) => ecart(x, z, o.x, o.z) < o.r * 1.9 + 1.1)) continue;
      arbres.push({ x, z, s: r(0.95, 1.35), genre: genres.length > 1 && r() < 0.5 ? genres[1] : genres[0] });
    }
  const rochers = plan.rochers.map(([x, z], i) => ({ x, z, s: 0.4 + (i % 3) * 0.13 }));
  const ronds: Rond[] = [
    ...arbres.map((a) => ({ x: a.x, z: a.z, r: 0.3 * a.s + 0.6 })),
    ...rochers.map((a) => ({ x: a.x, z: a.z, r: a.s + 0.35 })),
    ...plan.objets.map(({ x, z, r }) => ({ x, z, r })),
    { x: GRANGE.x, z: GRANGE.z, r: 4.3 },
  ];

  return { id, plan, etang, ruisseaux, chemin, sauts, barrieres, arbres, rochers, objets: plan.objets, ronds, hauteur, dansLeau, toucherSol, borner, libre, loinEtang, loinRuisseau, versMer };
}
