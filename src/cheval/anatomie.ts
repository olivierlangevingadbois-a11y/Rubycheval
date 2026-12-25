// Le « squelette » du cheval et les pièces de pâte à modeler posées dessus.
// Repère : x = côté gauche du cheval, y = haut, z = vers l'avant. Unités : environ 1 m.

import type { Corps } from '../data/robes';
import { ajouter, fondre, melanger, poser, type Champ, type Piece, type V3 } from './forme';

export interface Os {
  nom: string;
  parent: string | null;
  pivot: V3;
}

/** Zone que l'on peut toucher : une sphère qui suit un os. */
export interface Zone {
  nom: 'tete' | 'cou' | 'corps' | 'patte' | 'queue';
  os: string;
  centre: V3;
  rayon: number;
}

export interface Anatomie {
  os: Os[];
  corps: Piece[];
  crins: (Piece & { t: number })[];
  zones: Zone[];
  champ: Champ;
  /** Taille de la tête. */
  t: number;
  /** Hauteur du centre du corps. */
  yCorps: number;
  /** Longueur relative des pattes. */
  jambe: number;
  echelle: number;
  crane: V3;
  museau: V3;
  oeil: V3;
  /** Devant les lèvres, dans le repère de l'os de la tête. */
  bouche: V3;
  hauteur: number;
  /** Où accrocher rubans et fleurs dans la crinière (à la surface de la peau). */
  attaches: { p: V3; cote: number }[];
}

/** `long` : longueur du dos. `fin` : grosseur du cou et des pattes. `poil` : longueur des crins. */
const PROPORTIONS: Record<Corps, { jambe: number; corps: number; cou: number; tete: number; echelle: number; long: number; fin: number; poil: number }> = {
  cheval: { jambe: 1, corps: 1, cou: 1, tete: 1.12, echelle: 1, long: 1, fin: 1, poil: 1 },
  poney: { jambe: 0.66, corps: 1.02, cou: 0.78, tete: 1.24, echelle: 0.86, long: 1, fin: 1, poil: 1 },
  // Un bébé : grandes pattes fines, dos court, grosse tête ronde, crins en brosse
  poulain: { jambe: 1.06, corps: 0.84, cou: 0.72, tete: 1.36, echelle: 0.56, long: 0.72, fin: 0.9, poil: 0.5 },
};

export function anatomie(silhouette: Corps): Anatomie {
  const { jambe: j, corps: c, cou: n, tete: t, echelle, long, fin, poil } = PROPORTIONS[silhouette];
  const av = 0.36 * (long - 1), ar = -av; // un dos plus court rapproche l'avant et l'arrière
  const Y = 0.3 + 0.62 * j;
  const os: Os[] = [];
  const corps: Piece[] = [];
  const zones: Zone[] = [];
  const O = (nom: string, parent: string | null, pivot: V3) => os.push({ nom, parent, pivot });
  const P = (o: string, a: V3, b: V3, ra: number, rb: number, k: number, creuse = false) =>
    corps.push({ os: o, a, b, ra, rb, k, creuse });

  // Corps
  const poitrail: V3 = [0, Y + 0.02, 0.36 + av];
  const ventre: V3 = [0, Y - 0.04, 0];
  const croupe: V3 = [0, Y + 0.03, -0.36 + ar];
  O('corps', null, [0, Y, 0]);
  P('corps', poitrail, ventre, 0.275 * c, 0.3 * c, 0.1);
  P('corps', ventre, croupe, 0.3 * c, 0.285 * c, 0.1);

  // Cou et tête
  const cou0: V3 = [0, Y + 0.13, 0.45 + av];
  const cou1: V3 = [0, Y + 0.15 + 0.24 * n, 0.45 + av + 0.15 * n];
  const cou2: V3 = [0, Y + 0.15 + 0.47 * n, 0.45 + av + 0.24 * n];
  const crane = ajouter(cou2, [0, 0.07, 0.1], t);
  const museau = ajouter(crane, [0, -0.15, 0.25], t);
  O('cou1', 'corps', cou0);
  O('cou2', 'cou1', cou1);
  O('tete', 'cou2', cou2);
  O('machoire', 'tete', ajouter(crane, [0, -0.07, 0.02], t));
  P('cou1', cou0, cou1, 0.215 * c, 0.165 * fin, 0.16);
  P('cou2', cou1, cou2, 0.165 * fin, 0.135 * t * fin, 0.08);
  P('tete', crane, museau, 0.17 * t, 0.112 * t, 0.09);
  P('tete', ajouter(museau, [0, 0.005, 0.02], t), ajouter(museau, [0, -0.01, 0.05], t), 0.115 * t, 0.105 * t, 0.05);
  P('machoire', ajouter(crane, [0, -0.1, 0.06], t), ajouter(museau, [0, -0.045, 0.02], t), 0.095 * t, 0.082 * t, 0.05);

  for (const [cote, s] of [['G', 1], ['D', -1]] as const) {
    P('tete', ajouter(crane, [0.045 * s, -0.035, 0.02], t), ajouter(crane, [0.04 * s, -0.05, 0.06], t), 0.138 * t, 0.12 * t, 0.06);
    // Arcade : un coussin rond où l'œil vient se loger
    P('tete', ajouter(crane, [0.066 * s, 0.03, 0.07], t), ajouter(crane, [0.07 * s, 0.026, 0.085], t), 0.088 * t, 0.084 * t, 0.05);
    // Oreilles, creusées à l'avant
    const o0 = ajouter(crane, [0.085 * s, 0.12, -0.045], t);
    const o1 = ajouter(o0, [0.03 * s, 0.165, 0.005], t);
    O('oreille' + cote, 'tete', o0);
    P('oreille' + cote, o0, o1, 0.055 * t, 0.014 * t, 0.04);
    P('oreille' + cote, ajouter(o0, [0.006 * s, 0.045, 0.05], t), ajouter(o1, [0, -0.035, 0.024], t), 0.034 * t, 0.01 * t, 0.018, true);

    // Pattes avant : épaule, genou, boulet, sabot
    const x = 0.145 * c * s;
    const epaule: V3 = [0.12 * Math.min(1, c) * s, Y - 0.02, 0.35 + av];
    const genou: V3 = [x, 0.15 + 0.32 * j, 0.37 + av];
    const bouletAv: V3 = [x, 0.15, 0.35 + av];
    O('bras' + cote, 'corps', epaule);
    O('canonAv' + cote, 'bras' + cote, genou);
    O('sabotAv' + cote, 'canonAv' + cote, bouletAv);
    P('bras' + cote, epaule, genou, 0.155 * c, 0.088 * fin, 0.09);
    P('canonAv' + cote, genou, bouletAv, 0.088 * fin, 0.076 * fin, 0.03);
    P('sabotAv' + cote, [x, 0.1, 0.36 + av], [x, 0.03, 0.385 + av], 0.086 * fin, 0.108 * fin, 0.025);

    // Pattes arrière : hanche, grasset, jarret, boulet, sabot
    const hanche: V3 = [0.115 * Math.min(1, c) * s, Y, -0.34 + ar];
    const grasset: V3 = [x, Y - 0.25 * j, -0.3 + ar];
    const jarret: V3 = [x, 0.15 + 0.31 * j, -0.46 + ar];
    const bouletAr: V3 = [x, 0.15, -0.42 + ar];
    O('cuisse' + cote, 'corps', hanche);
    O('jambe' + cote, 'cuisse' + cote, grasset);
    O('canonAr' + cote, 'jambe' + cote, jarret);
    O('sabotAr' + cote, 'canonAr' + cote, bouletAr);
    P('cuisse' + cote, hanche, grasset, 0.21 * c, 0.145 * c, 0.09);
    P('jambe' + cote, grasset, jarret, 0.14 * c, 0.086 * fin, 0.06);
    P('canonAr' + cote, jarret, bouletAr, 0.086 * fin, 0.076 * fin, 0.03);
    P('sabotAr' + cote, [x, 0.1, -0.41 + ar], [x, 0.03, -0.385 + ar], 0.086 * fin, 0.108 * fin, 0.025);

    zones.push(
      { nom: 'patte', os: 'canonAv' + cote, centre: [x, 0.22, 0.36 + av], rayon: 0.2 },
      { nom: 'patte', os: 'canonAr' + cote, centre: [x, 0.22, -0.43 + ar], rayon: 0.2 },
    );
  }

  // Queue
  const q: V3[] = [
    [0, Y + 0.14, -0.57],
    [0, Y + 0.13, -0.71],
    [0, Y - 0.08, -0.8],
    [0, Y - 0.14 - 0.2 * j, -0.83],
    [0, Y - 0.22 - 0.42 * j, -0.9],
  ].map((p, i, l): V3 => [0, l[0][1] + (p[1] - l[0][1]) * (i > 1 ? poil : 1), l[0][2] + (p[2] - l[0][2]) * (0.4 + 0.6 * poil) + ar]);
  for (let i = 0; i < 4; i++) O('queue' + i, i ? 'queue' + (i - 1) : 'corps', q[i]);

  zones.push(
    { nom: 'tete', os: 'tete', centre: crane, rayon: 0.24 * t },
    { nom: 'tete', os: 'tete', centre: museau, rayon: 0.19 * t },
    { nom: 'cou', os: 'cou1', centre: cou1, rayon: 0.25 },
    { nom: 'corps', os: 'corps', centre: poitrail, rayon: 0.33 },
    { nom: 'corps', os: 'corps', centre: ventre, rayon: 0.35 },
    { nom: 'corps', os: 'corps', centre: croupe, rayon: 0.34 },
    { nom: 'queue', os: 'queue2', centre: q[2], rayon: 0.2 },
  );

  const champ = fondre(corps, true);
  const attaches: Anatomie['attaches'] = [];
  const crins = [...criniere(champ, cou0, cou1, cou2, crane, t, poil, attaches), ...queue(q)];
  const oeil = poser(champ, ajouter(crane, [0.14, 0.032, 0.14], t), -0.036 * t);

  return {
    os, corps, crins, zones, attaches, champ, t, bouche: ajouter(ajouter(museau, [0, -0.055, 0.15], t), cou2, -1), yCorps: Y, jambe: j, echelle, crane, museau, oeil,
    hauteur: (crane[1] + 0.3 * t) * echelle,
  };
}

/** Grosses mèches le long du cou, qui retombent des deux côtés, plus un toupet. */
function criniere(champ: Champ, cou0: V3, cou1: V3, cou2: V3, crane: V3, t: number, poil: number, attaches: Anatomie['attaches']) {
  const m: (Piece & { t: number })[] = [];
  // Ligne du dessus : du garrot jusqu'au front
  const ligne: V3[] = [
    ajouter(cou0, [0, 0.12, -0.2]),
    ajouter(cou1, [0, 0.07, -0.16]),
    ajouter(cou2, [0, 0.09, -0.12]),
    ajouter(crane, [0, 0.17, -0.03], t),
  ].map((p) => poser(champ, p as V3, 0.012));
  const sur = (u: number): V3 => {
    const x = u * (ligne.length - 1);
    const i = Math.min(Math.floor(x), ligne.length - 2);
    return poser(champ, melanger(ligne[i], ligne[i + 1], x - i), 0.012);
  };
  const N = 9;
  for (let i = 0; i < N; i++) {
    const u = 0.04 + (0.94 * i) / (N - 1);
    const p0 = sur(u);
    const s = i % 2 ? 1 : -1;
    const os = u < 0.4 ? 'cou1' : u < 0.8 ? 'cou2' : 'tete';
    const g = 0.75 + 0.35 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05));
    const pousse = (p: V3, e: number) => (champ(...p) < e ? poser(champ, p, e) : p);
    m.push({ os, a: p0, b: ajouter(p0, [0, 0.02 + 0.14 * (1 - poil), -0.012 - 0.04 * (1 - poil)]), ra: 0.066 * g, rb: 0.055 * g, k: 0.02, t: u });
    for (const cote of [s, -s]) {
      const l = (cote === s ? 1 : 0.72) * poil;
      const p1 = pousse(ajouter(p0, [0.075 * cote, 0.012, -0.012]), 0.028);
      const p2 = pousse(ajouter(p1, [0.075 * cote * l, -0.1 * l, -0.006]), 0.026);
      const p3 = pousse(ajouter(p2, [0.03 * cote, -0.115 * l, 0.012]), 0.03);
      const p4 = pousse(ajouter(p3, [0.022 * cote, -0.06 * l, 0.034]), 0.036);
      attaches.push({ p: p2, cote });
      m.push({ os, a: p0, b: p1, ra: 0.056 * g, rb: 0.058 * g, k: 0.012, t: u });
      m.push({ os, a: p1, b: p2, ra: 0.058 * g, rb: 0.054 * g, k: 0.012, t: u });
      m.push({ os, a: p2, b: p3, ra: 0.054 * g, rb: 0.036 * g, k: 0.012, t: u });
      m.push({ os, a: p3, b: p4, ra: 0.036 * g, rb: 0.01, k: 0.012, t: u });
    }
  }
  // Toupet sur le front
  const haut = poser(champ, ajouter(crane, [0, 0.17, 0.0], t), 0.02);
  for (const [dx, l, z] of [[-0.045, 0.85, 0], [0.05, 0.9, 0], [0.004, 1.1, 0.01]] as const) {
    const p1 = poser(champ, ajouter(haut, [dx * 0.7, 0.0, 0.075 + z], t), 0.03);
    const p2 = poser(champ, ajouter(p1, [dx * 0.7, -0.05 * l, 0.06 * l], t), 0.026);
    const p3 = poser(champ, ajouter(p2, [dx * 0.25 + 0.012, -0.05 * l, 0.045 * l], t), 0.024);
    m.push({ os: 'tete', a: haut, b: p1, ra: 0.055 * t, rb: 0.05 * t, k: 0.012, t: 1 });
    m.push({ os: 'tete', a: p1, b: p2, ra: 0.05 * t, rb: 0.036 * t, k: 0.012, t: 1 });
    m.push({ os: 'tete', a: p2, b: p3, ra: 0.036 * t, rb: 0.008, k: 0.012, t: 1 });
  }
  return m;
}

/** Une queue bien fournie, faite de mèches ondulées côte à côte. */
function queue(q: V3[]) {
  const m: (Piece & { t: number })[] = [];
  const PAS = 9;
  // Écart latéral, écart arrière, longueur, grosseur, décalage de l'ondulation
  const meches = [[0, 0.01, 1, 1, 0], [0.062, 0.012, 0.84, 0.86, 0.6], [-0.062, 0.012, 0.9, 0.86, -0.5], [0.036, -0.055, 0.96, 0.84, 1.1], [-0.04, -0.055, 0.8, 0.82, 0.3]];
  for (const [dx, dz, l, g, phase] of meches) {
    const point = (u: number): V3 => {
      const v = Math.min(u * l * 4, 3.999), i = Math.floor(v), f = v - i;
      const [a, b, c, d] = [q[Math.max(0, i - 1)], q[i], q[i + 1], q[Math.min(4, i + 2)]];
      const e = Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.02));
      const lisse = (k: number) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3);
      const vague = Math.sin(u * 7 + phase) * 0.02 * u;
      return [lisse(0) + dx * e + vague, lisse(1), lisse(2) + dz * e + vague * 0.8];
    };
    const rayon = (u: number) => (0.034 + 0.046 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.06))) * g * (1 - u ** 5 * 0.86);
    for (let k = 0; k < PAS; k++) {
      const u0 = k / PAS, u1 = (k + 1) / PAS;
      const os = Math.min(3, Math.floor((u0 + u1) * 0.5 * l * 4));
      m.push({ os: 'queue' + os, a: point(u0), b: point(u1), ra: rayon(u0), rb: rayon(u1), k: 0.012, t: (u0 + u1) / 2 });
    }
  }
  return m;
}
