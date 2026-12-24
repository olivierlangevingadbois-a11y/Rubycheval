import { describe, expect, it } from 'vitest';
import { anatomie } from '../src/cheval/anatomie';
import { mouler, poids } from '../src/cheval/mouler';
import { mailler, type V3 } from '../src/cheval/forme';
import { CRINIERES, ROBES } from '../src/data/robes';
import { NIVEAUX, Qualite } from '../src/qualite';

describe.each(['cheval', 'poney'] as const)('forme du %s', (s) => {
  const a = anatomie(s);
  const noms = a.os.map((o) => o.nom);
  const m = mailler(a.champ, [-0.42, -0.06, -0.78], [0.42, a.crane[1] + 0.42, 1.35], 0.03);

  it('chaque os a un parent déclaré avant lui, et chaque pièce ou zone suit un os existant', () => {
    a.os.forEach((o, i) => o.parent && expect(noms.slice(0, i)).toContain(o.parent));
    for (const p of [...a.corps, ...a.crins, ...a.zones]) expect(noms).toContain(p.os);
  });

  it('la surface est fermée : aucun trou dans le cheval', () => {
    const aretes = new Map<string, number>();
    for (let i = 0; i < m.indices.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const x = m.indices[i + k], y = m.indices[i + ((k + 1) % 3)];
        aretes.set(`${x},${y}`, (aretes.get(`${x},${y}`) ?? 0) + 1);
      }
    let trous = 0;
    for (const [e, n] of aretes) if (aretes.get(e.split(',').reverse().join(',')) !== n) trous++;
    expect(trous).toBe(0);
  });

  it('le fichier préparé pour la tablette est complet', () => {
    const f = mouler(s);
    const [n, i] = new Uint32Array(f.buffer, 0, 2);
    expect(n).toBeGreaterThan(5000);
    expect(i % 3).toBe(0);
    const indices = new Uint16Array(f.buffer, 8 + Math.ceil((n * 6) / 4) * 4, i);
    expect(indices.reduce((x, y) => Math.max(x, y), 0)).toBe(n - 1);
  });

  it('tient dans la boîte de modelage et a les pieds au sol', () => {
    let bas = 1, large = 0;
    for (let i = 0; i < m.positions.length; i += 3) {
      large = Math.max(large, Math.abs(m.positions[i]));
      bas = Math.min(bas, m.positions[i + 1]);
    }
    expect(Math.abs(bas)).toBeLessThan(0.01);
    expect(large).toBeLessThan(0.4);
  });

  it("les poids des os totalisent 1, et une patte n'entraîne pas l'autre", () => {
    const peau = a.corps.filter((p) => !p.creuse);
    for (let i = 0; i < m.positions.length; i += 30) {
      const p = [m.positions[i], m.positions[i + 1], m.positions[i + 2]] as V3;
      const w = poids(peau, noms, p);
      expect(w.reduce((t, x) => t + x[1], 0)).toBeCloseTo(1, 5);
      if (p[1] < 0.3 && p[0] > 0.05) for (const [o] of w) expect(noms[o].endsWith('G')).toBe(true);
    }
  });
});

describe('couleurs', () => {
  it('chaque robe a une crinière qui existe, et chaque code de voix est unique', () => {
    for (const r of ROBES) expect(CRINIERES.some((c) => c.id === r.criniere)).toBe(true);
    const codes = [...ROBES, ...CRINIERES].map((x) => x.voix);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('qualité automatique', () => {
  const jouer = (q: Qualite, ips: number, secondes: number) => {
    for (let i = 0; i < ips * secondes; i++) q.image(1 / ips);
  };
  it('baisse quand le jeu rame, mais pas en dessous du dernier niveau', () => {
    const q = new Qualite(0, false, () => {});
    jouer(q, 60, 10);
    expect(q.niveau).toBe(0);
    jouer(q, 20, 5);
    expect(q.niveau).toBe(1);
    jouer(q, 20, 60);
    expect(q.niveau).toBe(NIVEAUX.length - 1);
  });
  it('ne bouge pas quand elle est fixée', () => {
    const q = new Qualite(0, true, () => {});
    jouer(q, 10, 30);
    expect(q.niveau).toBe(0);
  });
});
