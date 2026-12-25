import { describe, expect, it } from 'vitest';
import { terrain } from '../src/balade/plans';
import { ALLEE, COTE, DEPART, GRANGE, MAILLES, RAYON, ecart, loinDe, projeter, type P2, type Terrain } from '../src/balade/relief';
import { Trajet, type Allure } from '../src/balade/trajet';
import { cacher, FERS, POMMES } from '../src/balade/tresors';
import { LIEUX } from '../src/data/lieux';
import { des } from '../src/monde/pre';

const pre = terrain('pre'), TOUS = LIEUX.map((l) => [l.id, terrain(l.id)] as const);

/** Fait marcher le cheval jusqu'au but. Vérifie à chaque pas qu'il ne traverse rien. */
function aller(t: Trajet, but: P2, max = 60) {
  t.aller(...but);
  const cible = t.cible!, pas = 1 / 30;
  let temps = 0, sauts = 0;
  t.quandSaute = () => { sauts++; };
  for (; temps < max && (t.cible || t.saut); temps += pas) {
    t.avancer(pas);
    if (t.saut) continue;
    for (const c of t.terrain.ronds) if (ecart(t.x, t.z, c.x, c.z) < c.r - 0.1) throw new Error(`dans un arbre en ${t.x}, ${t.z}`);
    for (const s of t.terrain.barrieres) if (projeter(s.a, s.b, t.x, t.z).d < s.demi + 0.2) throw new Error(`sur un obstacle en ${t.x}, ${t.z}`);
    if (Math.hypot(t.x, t.z) > RAYON + 0.01 || t.terrain.versMer(t.x, t.z) > 8.01) throw new Error('hors du lieu');
  }
  return { reste: ecart(t.x, t.z, ...cible), temps, sauts };
}
const auDepart = (allure: Allure = 1, ou = pre) => {
  const t = new Trajet(ou);
  t.placer(DEPART.x, DEPART.z, 0);
  t.allure = allure;
  return t;
};

describe.each(TOUS)('le terrain : %s', (id, t: Terrain) => {
  it('est bien rempli, et rien ne gêne le chemin, les sauts ni le départ', () => {
    expect(t.arbres.length).toBeGreaterThan(id === 'plage' ? 14 : 28);
    for (const c of t.ronds.slice(0, -1)) {
      const ou = `${c.x}, ${c.z}`;
      expect(ecart(c.x, c.z, DEPART.x, DEPART.z), ou).toBeGreaterThan(3);
      for (const s of t.sauts) expect(projeter(s.a, s.b, c.x, c.z).d - c.r, ou).toBeGreaterThan(1.2);
      expect(Math.min(loinDe(t.chemin, c.x, c.z), loinDe(ALLEE, c.x, c.z)) - c.r, ou).toBeGreaterThan(0.3);
      expect(t.versMer(c.x, c.z), ou).toBeLessThan(0);
    }
    for (const o of t.objets) for (const c of [...t.arbres.map((a) => ({ ...a, r: 0.9 })), ...t.rochers.map((a) => ({ ...a, r: a.s })), ...t.objets])
      if (c.x !== o.x) expect(ecart(c.x, c.z, o.x, o.z), `${o.genre} et ${c.x}, ${c.z}`).toBeGreaterThan(o.r + c.r);
  });
  it('les sauts sont espacés, et loin des ruisseaux', () => {
    t.sauts.forEach((s, i) => t.barrieres.slice(i + 1).forEach((q) => {
      const x = (s.a[0] + s.b[0]) / 2, z = (s.a[1] + s.b[1]) / 2;
      expect(projeter(q.a, q.b, x, z).d, `${x}, ${z}`).toBeGreaterThan(3.4);
    }));
  });
  it('les pentes sont douces, et l’eau est là où on l’attend', () => {
    const pas = COTE / MAILLES;
    let mouille = 0;
    for (let x = -RAYON; x < RAYON; x += pas)
      for (let z = -RAYON; z < RAYON; z += pas) {
        if (Math.hypot(x, z) > RAYON) continue;
        expect(Math.abs(t.hauteur(x + 0.5, z) - t.hauteur(x, z)) / 0.5, `${x}, ${z}`).toBeLessThan(0.45);
        expect(t.hauteur(x, z)).toBeGreaterThan(-1.2);
        if (t.dansLeau(x, z)) mouille++;
      }
    if (id === 'neige') expect(mouille).toBe(0); // l'étang est gelé
    else expect(mouille).toBeGreaterThan(8);
  });
  it('à chaque balade, tout est caché à un endroit accessible', () => {
    for (let g = 1; g < 40; g++) {
      const r = des(g), l = cacher(() => r(), t);
      expect(l.filter((t) => t.genre === 'fer')).toHaveLength(FERS);
      expect(l.filter((t) => t.genre === 'pomme')).toHaveLength(POMMES);
      for (const x of l) {
        expect(ecart(x.x, x.z, ...t.borner(x.x, x.z, 1))).toBeLessThan(0.01);
        for (const c of t.ronds) expect(ecart(x.x, x.z, c.x, c.z)).toBeGreaterThan(c.r);
        for (const s of t.barrieres) expect(projeter(s.a, s.b, x.x, x.z).d).toBeGreaterThan(s.demi + 0.5);
      }
    }
  });
  it.each([0, 1, 2] as const)('allure %i : arrive toujours au but, sans rien traverser', (allure) => {
    const r = des(5 + allure), c = auDepart(allure, t);
    let sauts = 0;
    for (let i = 0; i < 45; i++) {
      const a = r(0, 7), d = Math.sqrt(r()) * 36;
      const x = aller(c, [Math.sin(a) * d, Math.cos(a) * d], 120);
      expect(x.reste, `but ${i}`).toBeLessThan(0.8);
      sauts += x.sauts;
    }
    expect(sauts).toBeGreaterThan(2);
  });
  it('fait le tour du chemin en sautant tous les troncs', () => {
    const c = auDepart(2, t);
    let sauts = 0;
    for (let i = 5; i < t.chemin.length; i += 5) sauts += aller(c, t.chemin[i]).sauts;
    expect(sauts).toBeGreaterThanOrEqual(t.plan.troncs.length);
  });
  it('peut rentrer à la maison depuis partout', () => {
    for (const [x, z] of [[28, 10], [-28, 8], [0, 30], [-20, -20], [20, -20], [-7, -32]] as P2[]) {
      const c = new Trajet(t);
      c.allure = 2;
      c.placer(...t.borner(x, z), 1);
      expect(aller(c, GRANGE.porte).reste).toBeLessThan(0.6);
    }
  });
});

describe('le grand pré', () => {
  it('le doigt touche le sol au bon endroit', () => {
    const o = { x: 0, y: 3, z: -20 }, l = Math.hypot(5, 3, 20);
    const [x, z] = pre.toucherSol(o, { x: 5 / l, y: -3 / l, z: 20 / l })!;
    const t = (z - o.z) / 20;
    expect(3 - 3 * t).toBeCloseTo(pre.hauteur(x, z), 1);
    expect(pre.toucherSol(o, { x: 0, y: 0.6, z: 0.8 })).toBeNull();
  });
});

describe('le trajet', () => {
  it('enchaîne les trois barres du parcours', () => {
    const t = auDepart(1);
    aller(t, [-13, -4]);
    expect(aller(t, [7, -4]).sauts).toBe(3);
  });
  it('toucher un tronc le fait sauter, toucher un arbre l’amène à côté', () => {
    const t = auDepart(), s = pre.sauts[6], m: P2 = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
    aller(t, [m[0] - 3, m[1]]);
    expect(aller(t, m).sauts).toBe(1);
    expect(aller(t, [pre.arbres[0].x, pre.arbres[0].z]).reste).toBeLessThan(0.6);
  });
  it('un but juste derrière lui ne le fait pas tourner en rond', () => {
    for (const a of [0, 1, 2] as const) for (const [dx, dz] of [[0, -2], [1.2, 0], [-0.8, -0.6], [2.5, -1]]) {
      const x = aller(auDepart(a), [DEPART.x + dx, DEPART.z + dz]);
      expect(x.reste).toBeLessThan(0.7);
      expect(x.temps).toBeLessThan(5);
    }
  });
});
