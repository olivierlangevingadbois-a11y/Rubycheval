import { describe, expect, it } from 'vitest';
import { formeMarque, formes, formesAiles, TRESSES } from '../src/cheval/accessoires';
import { anatomie } from '../src/cheval/anatomie';
import type { V3 } from '../src/cheval/forme';
import { ACCESSOIRES, basculer, TEINTES } from '../src/data/accessoires';
import { LONGUEUR_NOM, NOMS } from '../src/data/noms';
import { basculerMarque } from '../src/data/robes';
import { lirePartie } from '../src/model/sauvegarde';

describe('tenue', () => {
  it('un accessoire se met, se remplace à la même place et s’enlève', () => {
    let t = basculer([], 'selle');
    t = basculer(t, 'bonnet');
    t = basculer(t, 'lunettes');
    expect(t).toEqual(['selle', 'bonnet', 'lunettes']);
    t = basculer(t, 'couverture'); // remplace la selle
    t = basculer(t, 'couronne'); // remplace le bonnet
    expect(t).toEqual(['lunettes', 'couverture', 'couronne']);
    expect(basculer(t, 'lunettes')).toEqual(['couverture', 'couronne']);
  });
  it("l'étoile et la liste se remplacent, les balzanes s'ajoutent", () => {
    let m = basculerMarque([], 'etoile');
    m = basculerMarque(m, 'balzanes');
    m = basculerMarque(m, 'liste');
    expect(m.sort()).toEqual(['balzanes', 'liste']);
    expect(basculerMarque(m, 'liste')).toEqual(['balzanes']);
  });
  it('les identifiants sont uniques et les noms tiennent sur la plaque', () => {
    for (const l of [ACCESSOIRES.map((a) => a.id), TEINTES.map((t) => t.id), NOMS.map((n) => n.nom)]) expect(new Set<string>(l).size).toBe(l.length);
    for (const n of NOMS) expect(n.nom.length).toBeLessThanOrEqual(LONGUEUR_NOM);
  });
});

describe('sauvegarde de la tenue', () => {
  const lire = (c: object) => lirePartie(JSON.stringify({ version: 1, actif: 'a', chevaux: [{ id: 'a', ...c }] })).chevaux[0];
  it('une partie de la version précédente garde son cheval et son amitié', () => {
    expect(lire({ silhouette: 'poney', robe: 'pie', criniere: 'violet', amitie: 27 })).toEqual({
      id: 'a', nom: '', silhouette: 'poney', robe: 'pie', criniere: 'violet', amitie: 27, marques: [], accessoires: [], teinte: 'rose',
    });
  });
  it('ignore ce qui est inconnu, en double ou impossible', () => {
    const c = lire({ nom: '  Un nom beaucoup trop long  ', marques: ['etoile', 'liste', 'zèbre', 4], accessoires: ['selle', 'selle', 'fusée', 'tapis', 'corne'], teinte: 'fluo' });
    expect(c).toMatchObject({ marques: ['liste'], accessoires: ['tapis', 'corne'], teinte: 'rose' });
    expect(c.nom.length).toBeLessThanOrEqual(LONGUEUR_NOM);
  });
});

describe.each(['cheval', 'poney'] as const)('accessoires du %s', (s) => {
  const a = anatomie(s);
  const verifier = (g: ReturnType<typeof formeMarque>, suitLesOs = true) => {
    const p = g.attributes.position;
    for (const k of ['position', 'normal']) expect(g.attributes[k].array.every(Number.isFinite)).toBe(true);
    if (suitLesOs) {
      const { skinWeight: w, skinIndex: o } = g.attributes;
      for (let i = 0; i < p.count; i++) expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 4);
      expect(Math.max(...o.array)).toBeLessThan(a.os.length);
    }
    return p;
  };

  it.each(ACCESSOIRES.map((x) => x.id).filter((x) => x !== 'ailes'))('%s : bien formé, près du corps', (id) => {
    for (const m of formes(id, a)) {
      const p = verifier(m.forme);
      let loin = 0;
      for (let i = 0; i < p.count; i++) loin = Math.max(loin, a.champ(p.getX(i), p.getY(i), p.getZ(i)));
      expect(loin).toBeLessThan(id === 'corne' || id === 'bonnet' ? 0.4 * a.t : 0.27);
    }
  });

  it.each(['selle', 'tapis', 'couverture'] as const)('%s : le tissu ne rentre pas dans la peau', (id) => {
    const g = formes(id, a)[0].forme, p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal;
    let dessous = 0, envers = 0;
    for (let i = 0; i < p.count; i++) {
      const bord = Math.min(uv.getX(i), 1 - uv.getX(i), uv.getY(i), 1 - uv.getY(i));
      if (bord < 0.06) continue;
      if (a.champ(p.getX(i), p.getY(i), p.getZ(i)) < 0.004) dessous++;
      if (n.getX(i) * p.getX(i) + n.getY(i) * (p.getY(i) - a.yCorps) < 0) envers++;
    }
    expect([dessous, envers]).toEqual([0, 0]);
  });

  it('les tresses se montrent une par une, du garrot vers la tête', () => {
    for (const { forme: g } of formes('tresses', a)) {
      const n = (g.index ?? g.attributes.position).count / TRESSES;
      expect(Number.isInteger(n / 3)).toBe(true);
      const milieu = Array.from({ length: TRESSES }, (_, t) => {
        let z = 0;
        for (let i = t * n; i < (t + 1) * n; i++) z += g.attributes.position.getZ(g.index ? g.index.getX(i) : i) / n;
        return z;
      });
      expect([...milieu].sort((x, y) => x - y)).toEqual(milieu);
    }
  });

  it('marques et ailes sont bien formées', () => {
    for (const id of ['etoile', 'liste'] as const) {
      const p = verifier(formeMarque(id, a));
      for (let i = 0; i < p.count; i++) expect(Math.abs(a.champ(...([p.getX(i), p.getY(i), p.getZ(i)] as V3)))).toBeLessThan(0.02);
    }
    const [g, d] = formesAiles(a);
    verifier(g.forme, false);
    expect(g.epaule[0]).toBeCloseTo(-d.epaule[0], 3);
  });
});
