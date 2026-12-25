// Les trois allures : où va chaque pied, et comment plier la patte pour qu'il y arrive.
// Un pied posé ne glisse pas : la cadence suit exactement la vitesse.

import type { Anatomie } from './anatomie';

/** Un point ou une direction vue de profil : [hauteur, avant]. */
type Profil = [number, number];
export const PATTES = ['ArG', 'AvG', 'ArD', 'AvD'] as const;
export type NomPatte = (typeof PATTES)[number];

interface Reglage {
  /** Demi-longueur du pas au sol, et part du temps où le pied est posé. */
  pas: number;
  appui: number;
  leve: number;
  /** Décalage de chaque patte dans le cycle, dans l'ordre de PATTES. */
  ordre: [number, number, number, number];
  /** Rebond du corps : hauteur, battements par cycle et moment du plus haut. */
  rebond: number;
  temps: number;
  sommet: number;
  bascule: number;
  baisse: number;
}
const PAS: Reglage = { pas: 0.25, appui: 0.62, leve: 0.1, ordre: [0, 0.25, 0.5, 0.75], rebond: 0.012, temps: 2, sommet: 0.1, bascule: 0.012, baisse: 0.05 };
const TROT: Reglage = { pas: 0.3, appui: 0.42, leve: 0.17, ordre: [0, 0.5, 0.5, 1], rebond: 0.035, temps: 2, sommet: 0.46, bascule: 0.01, baisse: 0.085 };
const GALOP: Reglage = { pas: 0.4, appui: 0.3, leve: 0.24, ordre: [0.12, 0.5, 1, 1.38], rebond: 0.065, temps: 1, sommet: 0.9, bascule: 0.085, baisse: 0.13 };

const lisse = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const reste = (x: number) => x - Math.floor(x);

/** Réglages pour une vitesse (en longueurs de cheval « modèle »), avec des passages doux. */
export function reglage(v: number): Reglage {
  const trot = lisse((v - 1.6) / 1.1), galop = lisse((v - 3.7) / 1.2);
  const m = (a: number, b: number, c: number) => a + (b - a) * trot + (c - b) * galop;
  const cles = ['pas', 'appui', 'leve', 'rebond', 'sommet', 'bascule', 'baisse'] as const;
  const r = Object.fromEntries(cles.map((k) => [k, m(PAS[k], TROT[k], GALOP[k])])) as unknown as Reglage;
  r.ordre = PAS.ordre.map((o, i) => m(o, TROT.ordre[i], GALOP.ordre[i])) as Reglage['ordre'];
  r.temps = galop > 0.5 ? 1 : 2;
  r.rebond *= Math.abs(galop * 2 - 1) * +(galop > 0) + +(galop === 0);
  r.pas *= Math.min(1, 0.3 + (0.7 * v) / 1.2);
  return r;
}

/** Cycles par seconde, pour que le pied posé recule à la vitesse où le cheval avance. */
export const cadence = (v: number, r: Reglage, jambe: number) => (r.appui * v) / (2 * r.pas * taillePas(jambe));
const taillePas = (jambe: number) => 0.5 + 0.5 * jambe;

/** Où est un pied dans son cycle : avancée, hauteur, et pli du sabot. */
export function pied(phase: number, r: Reglage, jambe: number) {
  const p = reste(phase), A = r.pas * taillePas(jambe);
  if (p < r.appui) return { z: A * (1 - (2 * p) / r.appui), y: 0, sabot: 0, pose: true };
  const s = (p - r.appui) / (1 - r.appui);
  return { z: -A + 2 * A * lisse(s), y: r.leve * taillePas(jambe) * Math.sin(Math.PI * s) ** 1.2, sabot: 1.1 * Math.sin(Math.PI * s) * (1 - s), pose: false };
}

// --- Plier une patte -------------------------------------------------------------
export interface Chaine {
  os: string[];
  pivot: Profil;
  segments: Profil[];
  /** Part du pli prise par chaque articulation après la première. */
  plis: number[];
  repos: Profil;
  min: number;
  max: number;
}

export function chaines(a: Anatomie): Record<NomPatte, Chaine> {
  const de = (noms: string[], plis: number[], min: number, max: number): Chaine => {
    const p = noms.map((n) => a.os.find((o) => o.nom === n)!.pivot).map(([, y, z]): Profil => [y, z]);
    return { os: noms, pivot: p[0], segments: p.slice(1).map((q, i): Profil => [q[0] - p[i][0], q[1] - p[i][1]]), plis, repos: p[p.length - 1], min, max };
  };
  const r = {} as Record<NomPatte, Chaine>;
  for (const c of ['G', 'D'] as const) {
    r[`Av${c}`] = de(['bras' + c, 'canonAv' + c, 'sabotAv' + c], [1], 0, 2.1);
    r[`Ar${c}`] = de(['cuisse' + c, 'jambe' + c, 'canonAr' + c, 'sabotAr' + c], [1, -1.15], -0.32, 1.5);
  }
  return r;
}

const tourner = ([y, z]: Profil, a: number): Profil => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
/** Du haut de la patte au boulet, une fois pliée de `f`. */
export function deplier(c: Chaine, f: number, base = 0): Profil {
  let a = base, y = 0, z = 0;
  c.segments.forEach((s, i) => {
    if (i) a += c.plis[i - 1] * f;
    const [dy, dz] = tourner(s, a);
    y += dy;
    z += dz;
  });
  return [y, z];
}

/**
 * Angles des articulations pour poser le boulet à `but`, avec un corps déplacé et incliné.
 * `sabot` est l'angle voulu du sabot par rapport au sol. Écrit le résultat dans `angles`.
 */
export function plier(c: Chaine, but: Profil, corps: { y: number; y0: number; pente: number }, sabot: number, angles: number[] = []): number[] {
  const p = tourner([c.pivot[0] - corps.y0, c.pivot[1]], corps.pente);
  const t = tourner([but[0] - corps.y - p[0], but[1] - p[1]], -corps.pente);
  const voulu = Math.hypot(...t);
  // Plus on plie, plus la patte raccourcit : on cherche le bon pli par moitiés
  let a = c.min, b = c.max;
  for (let i = 0; i < 12; i++) {
    const m = (a + b) / 2;
    if (Math.hypot(...deplier(c, m)) > voulu) a = m;
    else b = m;
  }
  const f = (a + b) / 2, q = deplier(c, f);
  let base = Math.atan2(t[1], t[0]) - Math.atan2(q[1], q[0]);
  if (base > Math.PI) base -= Math.PI * 2;
  if (base < -Math.PI) base += Math.PI * 2;
  angles[0] = base;
  let somme = base;
  c.plis.forEach((k, i) => { somme += angles[i + 1] = k * f; });
  angles[c.plis.length + 1] = sabot - somme - corps.pente;
  return angles;
}
