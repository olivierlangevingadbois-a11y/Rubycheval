import { describe, expect, it } from 'vitest';
import { ALLEE, ARBRES, BARRIERES, CHEMIN, COTE, DEPART, ETANG, GRANGE, MAILLES, RAYON, RONDS, SAUTS, dansLeau, ecart, hauteur, loinDe, projeter, toucherSol, type P2 } from '../src/balade/relief';
import { Trajet, type Allure } from '../src/balade/trajet';
import { cacher, FERS, POMMES } from '../src/balade/tresors';
import { des } from '../src/monde/pre';

/** Fait marcher le cheval jusqu'au but. Vérifie à chaque pas qu'il ne traverse rien. */
function aller(t: Trajet, but: P2, max = 60) {
  t.aller(...but);
  const cible = t.cible!, pas = 1 / 30;
  let temps = 0, sauts = 0;
  t.quandSaute = () => { sauts++; };
  for (; temps < max && (t.cible || t.saut); temps += pas) {
    t.avancer(pas);
    if (t.saut) continue;
    for (const c of RONDS) if (ecart(t.x, t.z, c.x, c.z) < c.r - 0.1) throw new Error(`dans un arbre en ${t.x}, ${t.z}`);
    for (const s of BARRIERES) if (projeter(s.a, s.b, t.x, t.z).d < s.demi + 0.2) throw new Error(`sur un obstacle en ${t.x}, ${t.z}`);
    if (Math.hypot(t.x, t.z) > RAYON + 0.01) throw new Error('hors du pré');
  }
  return { reste: ecart(t.x, t.z, ...cible), temps, sauts };
}
const auDepart = (allure: Allure = 1) => {
  const t = new Trajet();
  t.placer(DEPART.x, DEPART.z, 0);
  t.allure = allure;
  return t;
};

describe('le grand pré', () => {
  it('est bien rempli, et rien ne gêne le chemin, les sauts ni le départ', () => {
    expect(ARBRES.length).toBeGreaterThan(28);
    for (const c of RONDS.slice(0, -1)) {
      expect(ecart(c.x, c.z, DEPART.x, DEPART.z)).toBeGreaterThan(3);
      for (const s of SAUTS) expect(projeter(s.a, s.b, c.x, c.z).d - c.r).toBeGreaterThan(1.2);
      expect(Math.min(loinDe(CHEMIN, c.x, c.z), loinDe(ALLEE, c.x, c.z)) - c.r).toBeGreaterThan(0.3);
    }
  });
  it('les sauts sont espacés, et loin des ruisseaux', () => {
    SAUTS.forEach((s, i) => BARRIERES.slice(i + 1).forEach((q) => {
      const m = projeter(q.a, q.b, (s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2);
      expect(m.d).toBeGreaterThan(3.4);
    }));
  });
  it('les pentes sont douces, et seul l’étang est sous l’eau', () => {
    const pas = COTE / MAILLES;
    let mouille = 0;
    for (let x = -RAYON; x < RAYON; x += pas)
      for (let z = -RAYON; z < RAYON; z += pas) {
        if (Math.hypot(x, z) > RAYON) continue;
        expect(Math.abs(hauteur(x + 0.5, z) - hauteur(x, z)) / 0.5).toBeLessThan(0.36);
        if (dansLeau(x, z)) mouille++;
      }
    expect(mouille).toBeGreaterThan(20);
    expect(hauteur(ETANG.x, ETANG.z)).toBeGreaterThan(-0.5);
  });
  it('le doigt touche le sol au bon endroit', () => {
    const o = { x: 0, y: 3, z: -20 }, l = Math.hypot(5, 3, 20);
    const [x, z] = toucherSol(o, { x: 5 / l, y: -3 / l, z: 20 / l })!;
    const t = (z - o.z) / 20;
    expect(3 - 3 * t).toBeCloseTo(hauteur(x, z), 1);
    expect(toucherSol(o, { x: 0, y: 0.6, z: 0.8 })).toBeNull();
  });
});

describe('les trésors', () => {
  it('à chaque balade, tout est caché à un endroit accessible', () => {
    for (let g = 1; g < 60; g++) {
      const r = des(g), l = cacher(() => r());
      expect(l.filter((t) => t.genre === 'fer')).toHaveLength(FERS);
      expect(l.filter((t) => t.genre === 'pomme')).toHaveLength(POMMES);
      for (const t of l) {
        expect(Math.hypot(t.x, t.z)).toBeLessThan(RAYON - 2);
        for (const c of RONDS) expect(ecart(t.x, t.z, c.x, c.z)).toBeGreaterThan(c.r);
        for (const s of BARRIERES) expect(projeter(s.a, s.b, t.x, t.z).d).toBeGreaterThan(s.demi + 0.5);
      }
    }
  });
});

describe('le trajet', () => {
  it.each([0, 1, 2] as const)('allure %i : arrive toujours au but, sans rien traverser', (allure) => {
    const r = des(5 + allure), t = auDepart(allure);
    let sauts = 0;
    for (let i = 0; i < 60; i++) {
      const a = r(0, 7), d = Math.sqrt(r()) * 36;
      const x = aller(t, [Math.sin(a) * d, Math.cos(a) * d], 120);
      expect(x.reste, `but ${i}`).toBeLessThan(0.8);
      sauts += x.sauts;
    }
    expect(sauts).toBeGreaterThan(20);
  });
  it('fait le tour du chemin en sautant tous les troncs', () => {
    const t = auDepart(2);
    let sauts = 0;
    for (let i = 5; i < CHEMIN.length; i += 5) sauts += aller(t, CHEMIN[i]).sauts;
    expect(sauts).toBeGreaterThanOrEqual(7); // 5 troncs et 2 passages du ruisseau
  });
  it('enchaîne les trois barres du parcours', () => {
    const t = auDepart(1);
    aller(t, [-13, -4]);
    expect(aller(t, [7, -4]).sauts).toBe(3);
  });
  it('toucher un tronc le fait sauter, toucher un arbre l’amène à côté', () => {
    const t = auDepart(), s = SAUTS[6], m: P2 = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
    aller(t, [m[0] - 3, m[1]]);
    expect(aller(t, m).sauts).toBe(1);
    expect(aller(t, [ARBRES[0].x, ARBRES[0].z]).reste).toBeLessThan(0.6);
  });
  it('peut rentrer à la grange depuis partout', () => {
    for (const [x, z] of [[28, 10], [-28, 8], [0, 30], [-20, -20], [20, -20], [-7, -32]] as P2[]) {
      const t = new Trajet();
      t.allure = 2;
      t.placer(x, z, 1);
      expect(aller(t, GRANGE.porte).reste).toBeLessThan(0.6);
    }
  });
  it('un but juste derrière lui ne le fait pas tourner en rond', () => {
    for (const a of [0, 1, 2] as const) for (const [dx, dz] of [[0, -2], [1.2, 0], [-0.8, -0.6], [2.5, -1]]) {
      const x = aller(auDepart(a), [DEPART.x + dx, DEPART.z + dz]);
      expect(x.reste).toBeLessThan(0.7);
      expect(x.temps).toBeLessThan(5);
    }
  });
});
