import { describe, expect, it } from 'vitest';
import { terrain } from '../src/balade/plans';
import { DEPART, ecart, projeter } from '../src/balade/relief';
import { Suiveur } from '../src/balade/suiveur';
import { Trajet, type Allure } from '../src/balade/trajet';
import { LIEUX } from '../src/data/lieux';
import { seuil } from '../src/model/amitie';
import { attendu, bebeDe, lookBebe, naitre, SEUIL_POULAIN } from '../src/model/poulain';
import { coder, decoder, lirePartie, nouvellePartie } from '../src/model/sauvegarde';
import { des } from '../src/monde/pre';

describe('le poulain', () => {
  const ecurie = (amitie = SEUIL_POULAIN) => {
    const p = nouvellePartie();
    Object.assign(p.chevaux[0], { nom: 'Lune', amitie, robe: 'bai' });
    p.chevaux.push({ ...p.chevaux[0], id: 'cheval-2', nom: 'Biscuit', silhouette: 'poney', robe: 'pie', amitie: 0 });
    return p;
  };
  it('arrive une seule fois, quand il y a assez d’amitié, loin des autres surprises', () => {
    expect(attendu(ecurie(SEUIL_POULAIN - 1))).toBe(false);
    const p = ecurie();
    expect(attendu(p)).toBe(true);
    naitre(p, p.chevaux[1]);
    expect(attendu(p)).toBe(false);
    expect(p.poulain).toMatchObject({ maman: 'cheval-2', robe: 'pie', nom: '', silhouette: 'poulain' });
    for (const s of [...LIEUX.map((l) => l.seuil), 1, 2, 3, 4, 5].map((s, i) => (i < LIEUX.length ? s : seuil(s)))) expect(Math.abs(s - SEUIL_POULAIN)).toBeGreaterThan(5);
  });
  it('reste avec sa maman, et porte une corne et des ailes comme elle', () => {
    const p = ecurie(), b = naitre(p, p.chevaux[1]);
    expect(bebeDe(p, p.chevaux[1])).toBe(b);
    expect(bebeDe(p, p.chevaux[0])).toBeNull();
    p.chevaux[1].accessoires = ['corne', 'selle', 'ailes'];
    expect(lookBebe(p, b)).toMatchObject({ accessoires: ['corne', 'ailes'], taille: 0.84 });
    expect(b.accessoires).toEqual([]);
  });
  it('se sauvegarde, et une sauvegarde d’avant ou abîmée ne bloque rien', () => {
    const p = ecurie(), b = naitre(p, p.chevaux[1]);
    b.nom = 'Flocon';
    expect(lirePartie(JSON.stringify(p))).toEqual(p);
    expect(decoder(coder(p))?.poulain?.nom).toBe('Flocon');
    expect(lirePartie(JSON.stringify(ecurie())).poulain).toBeUndefined();
    expect(lirePartie(JSON.stringify({ ...p, poulain: 'oups' })).poulain).toBeUndefined();
    expect(lirePartie(JSON.stringify({ ...p, poulain: { ...b, robe: 'fluo', silhouette: 'cheval', maman: 'cheval-9' } })).poulain).toMatchObject({ robe: 'alezan', silhouette: 'poulain', maman: 'cheval-1' });
  });
});

describe.each(LIEUX.map((l) => [l.id] as const))('le poulain en balade : %s', (id) => {
  const ici = terrain(id);
  it.each([0, 1, 2] as Allure[])('suit sa maman partout, sans la traverser ni entrer dans un arbre (allure %i)', (allure) => {
    const r = des(7 + allure), t = new Trajet(ici), s = new Suiveur(r), pas = 1 / 30;
    t.placer(DEPART.x, DEPART.z, 0);
    t.allure = allure;
    s.placer(t);
    let sauts = 0, siens = 0, loin = 0, recule = 0, images = 0, cote = 0, enBalade = 0;
    t.quandRetombe = () => { sauts++; };
    s.quandRetombe = () => { siens++; };
    for (let k = 0; k < 26; k++) {
      t.aller(...(k % 3 ? ici.chemin[Math.floor(r(0, ici.chemin.length))] : [r(-25, 25), r(-25, 25)] as [number, number]));
      const pause = k % 5 === 4 ? 14 : k % 2;
      for (let apres = 0, n = 0; apres < pause || t.cible || t.saut; n++) {
        if (n > 3000) throw new Error('la maman est perdue');
        if (!t.cible && !t.saut) apres += pas;
        const [ax, az] = [s.x, s.z];
        t.avancer(pas);
        s.avancer(pas, t);
        images++;
        if (![s.x, s.z, s.cap, s.v, s.vol, s.enLair].every(Number.isFinite)) throw new Error('position perdue');
        const d = ecart(s.x, s.z, t.x, t.z), sx = Math.sin(t.cap), sz = Math.cos(t.cap);
        loin = Math.max(loin, d);
        expect(ecart(ax, az, s.x, s.z) / pas).toBeLessThan(14); // il ne se téléporte jamais
        if (s.vol || t.saut) continue;
        for (const c of ici.ronds) if (ecart(s.x, s.z, c.x, c.z) < c.r - 0.45) throw new Error(`dans un arbre en ${s.x}, ${s.z}`);
        const p = projeter([t.x - sx * 0.65, t.z - sz * 0.65], [t.x + sx * 0.85, t.z + sz * 0.85], s.x, s.z);
        if (p.d < 0.5) throw new Error(`dans sa maman (${p.d})`);
        if (t.v > 1) {
          enBalade++;
          if ((s.x - t.x) * sz - (s.z - t.z) * sx > 0.6) cote++;
        }
        const v = ecart(ax, az, s.x, s.z) / pas;
        if (v > 0.6 && ((s.x - ax) * Math.sin(s.cap) + (s.z - az) * Math.cos(s.cap)) / pas < -0.2) recule++;
      }
    }
    expect(s.vol).toBe(0); // jamais suspendu en l'air
    expect(siens).toBe(sauts);
    expect(loin).toBeLessThan(5);
    expect(recule / images).toBeLessThan(0.01);
    expect(cote / enBalade).toBeGreaterThan(0.45); // le plus souvent bien visible, à côté d'elle
  });
});
