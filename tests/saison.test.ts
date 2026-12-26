import { describe, expect, it } from 'vitest';
import { PHRASES } from '../src/data/phrases';
import { choisirDecor, decorActuel, DECORS, dimancheDePaques, feteDuJour } from '../src/model/saison';
import { coder, decoder, lirePartie, nouvellePartie } from '../src/model/sauvegarde';

const le = (j: number, m: number, a = 2026) => new Date(a, m - 1, j, 9);

describe('le calendrier', () => {
  it('trouve le bon dimanche de Pâques', () => {
    for (const [a, m, j] of [[2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2028, 4, 16], [2030, 4, 21], [2038, 4, 25]]) {
      const d = dimancheDePaques(a);
      expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([a, m, j]);
      expect(d.getDay()).toBe(0);
    }
  });
  it('décore pour chaque fête, puis range', () => {
    const attendus = [[30, 11, 'aucun'], [1, 12, 'noel'], [25, 12, 'noel'], [6, 1, 'noel'], [7, 1, 'aucun'], [30, 9, 'aucun'], [1, 10, 'halloween'], [31, 10, 'halloween'], [2, 11, 'halloween'], [3, 11, 'aucun'], [14, 3, 'aucun'], [15, 3, 'paques'], [5, 4, 'paques'], [12, 4, 'paques'], [13, 4, 'aucun'], [1, 7, 'aucun']] as const;
    for (const [j, m, f] of attendus) expect(`${j}/${m} ${feteDuJour(le(j, m))}`).toBe(`${j}/${m} ${f}`);
  });
});

describe('le choix de Ruby', () => {
  it('passe avant le calendrier, même pour tout enlever', () => {
    const p = nouvellePartie();
    expect(decorActuel(p, le(20, 12))).toBe('noel');
    choisirDecor(p, 'aucun', le(20, 12));
    expect(decorActuel(p, le(24, 12))).toBe('aucun');
    choisirDecor(p, 'halloween', le(24, 12));
    expect(decorActuel(p, le(2, 1, 2027))).toBe('halloween');
  });
  it('laisse la place quand le calendrier change de fête', () => {
    const p = nouvellePartie();
    choisirDecor(p, 'noel', le(10, 7));
    expect(decorActuel(p, le(30, 9))).toBe('noel');
    expect(decorActuel(p, le(1, 10))).toBe('halloween');
  });
  it('est sauvegardé, et un choix abîmé ne bloque rien', () => {
    const p = nouvellePartie();
    choisirDecor(p, 'paques', le(10, 7));
    expect(decoder(coder(p))!.decor).toEqual({ id: 'paques', pendant: 'aucun' });
    for (const decor of [undefined, null, 'noel', 3, { id: 'lune', pendant: 'noel' }, { id: 'noel' }]) expect(lirePartie(JSON.stringify({ ...nouvellePartie(), decor })).decor).toBeUndefined();
  });
  it('a une phrase pour chaque décor', () => { for (const d of DECORS) expect(PHRASES[d.voix]).toBeTruthy(); });
});
