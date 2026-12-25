import { describe, expect, it } from 'vitest';
import { cadence, chaines, deplier, PATTES, pied, plier, reglage } from '../src/cheval/allures';
import { anatomie } from '../src/cheval/anatomie';

describe.each(['cheval', 'poney'] as const)('allures du %s', (s) => {
  const a = anatomie(s), c = chaines(a);

  it('plier la patte la raccourcit toujours', () => {
    for (const n of PATTES) {
      let avant = Infinity;
      for (let f = c[n].min; f <= c[n].max; f += 0.05) {
        const l = Math.hypot(...deplier(c[n], f));
        expect(l).toBeLessThan(avant + 1e-6);
        avant = l;
      }
    }
  });

  it.each([0.4, 1.25, 2, 3, 4.3, 5.6, 6.5])('à %f m/s, les pieds suivent le sol sans glisser', (v) => {
    const r = reglage(v), f = cadence(v, r, a.jambe);
    expect(f).toBeGreaterThan(0.4);
    expect(f).toBeLessThan(3);
    let pire = 0, bond = 0;
    const avant: Record<string, number[]> = {};
    for (let i = 0; i <= 120; i++) {
      const phase = i / 120;
      const pente = -r.bascule * Math.cos(2 * Math.PI * (phase - 0.12));
      const y = a.yCorps - r.baisse + r.rebond * Math.cos(2 * Math.PI * r.temps * (phase - r.sommet));
      PATTES.forEach((n, k) => {
        const p = pied(phase - r.ordre[k], r, a.jambe), q = c[n];
        const but: [number, number] = [q.repos[0] + p.y, q.repos[1] + p.z];
        const g = plier(q, but, { y, y0: a.yCorps, pente }, p.sabot);
        // Refait le chemin depuis le corps pour voir où le pied arrive vraiment
        const t = (o: [number, number], x: number): [number, number] => [o[0] * Math.cos(x) - o[1] * Math.sin(x), o[0] * Math.sin(x) + o[1] * Math.cos(x)];
        const h = t([q.pivot[0] - a.yCorps, q.pivot[1]], pente), d = deplier(q, g[1], g[0] + pente);
        const e = Math.hypot(y + h[0] + d[0] - but[0], h[1] + d[1] - but[1]);
        if (p.pose) pire = Math.max(pire, e);
        if (avant[n]) g.slice(0, -1).forEach((x, j) => { bond = Math.max(bond, Math.abs(x - avant[n][j])); });
        avant[n] = [...g];
      });
    }
    expect(pire, 'pied posé').toBeLessThan(0.03);
    expect(bond, 'mouvement doux').toBeLessThan(0.4);
  });
});
