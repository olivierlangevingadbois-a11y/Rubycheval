import { describe, expect, it } from 'vitest';
import { PHRASES } from '../src/data/phrases';
import { aRuban, COULEURS, FIGURES, NOMBRE_MAX, recevoirRuban, tirerCompte, tirerCouleurs, TOURS, TRIOS, voixNombre } from '../src/model/spectacle';
import { coder, decoder, lirePartie, nouvellePartie } from '../src/model/sauvegarde';

const plusieurs = (f: (r: () => number) => void) => { for (let k = 0; k < 400; k++) f(Math.random); };

describe('les couleurs', () => {
  it('demande une, puis deux, puis trois barrières différentes, toutes sur la piste', () => plusieurs((r) => {
    for (let t = 0; t < TOURS; t++) {
      const { barrieres, suite } = tirerCouleurs(t, r);
      expect(new Set(barrieres).size).toBe(3);
      expect(suite).toHaveLength(t + 1);
      expect(new Set(suite).size).toBe(t + 1);
      expect(suite.every((c) => barrieres.includes(c))).toBe(true);
    }
  }));
  it('change de couleurs à chaque tour', () => plusieurs((r) => {
    const { trio } = tirerCouleurs(0, r);
    expect(tirerCouleurs(1, r, trio).trio).not.toBe(trio);
  }));
  it('ne met jamais côte à côte deux couleurs trop proches', () => {
    for (const t of TRIOS) for (const [a, b] of [['rose', 'rouge'], ['rose', 'violet'], ['bleu', 'violet']] as const) expect(t.includes(a) && t.includes(b)).toBe(false);
  });
});

describe('compter', () => {
  it('propose trois nombres qui se suivent, dont le bon', () => plusieurs((r) => {
    let avant = 0;
    for (let t = 0; t < TOURS; t++) {
      const { nombre, choix } = tirerCompte(t, r, avant);
      expect(nombre).not.toBe(avant);
      expect(choix).toContain(nombre);
      expect(choix).toEqual([choix[0], choix[0] + 1, choix[0] + 2]);
      expect(choix[0]).toBeGreaterThanOrEqual(1);
      expect(choix[2]).toBeLessThanOrEqual(NOMBRE_MAX);
      avant = nombre;
    }
  }));
  it('met la bonne réponse à toutes les places', () => {
    const places = new Set<number>();
    plusieurs((r) => { const { nombre, choix } = tirerCompte(2, r); places.add(choix.indexOf(nombre)); });
    expect(places.size).toBe(3);
  });
  it('a une phrase pour chaque nombre, chaque couleur et chaque figure', () => {
    const codes = [...Array.from({ length: NOMBRE_MAX }, (_, i) => voixNombre(i + 1)), ...Object.values(COULEURS).map((c) => c.voix), ...FIGURES.map((f) => f.voix)];
    for (const c of codes) expect(PHRASES[c]).toBeTruthy();
  });
});

describe('les rubans', () => {
  it('se gagnent une fois par cheval et par numéro, et restent', () => {
    const p = nouvellePartie(), c = p.chevaux[0];
    expect(recevoirRuban(c, 'figures')).toBe(true);
    expect(recevoirRuban(c, 'couleurs')).toBe(true);
    expect(recevoirRuban(c, 'figures')).toBe(false);
    expect(c.rubans).toEqual(['couleurs', 'figures']);
    expect(decoder(coder(p))!.chevaux[0].rubans).toEqual(['couleurs', 'figures']);
  });
  it("n'existent pas dans les anciennes parties, et une liste abîmée ne bloque rien", () => {
    const lire = (rubans: unknown) => lirePartie(JSON.stringify({ chevaux: [{ id: 'a', nom: 'Lune', amitie: 4, rubans }] })).chevaux[0];
    expect(lire(undefined).rubans).toBeUndefined();
    expect(aRuban(lire(undefined), 'compter')).toBe(false);
    expect(lire(['compter', 'compter', 3, 'autre']).rubans).toEqual(['compter']);
    expect(lire('oups').rubans).toBeUndefined();
  });
});
